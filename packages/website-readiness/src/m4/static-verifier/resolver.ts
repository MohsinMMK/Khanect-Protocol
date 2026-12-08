import { fail, WebsiteReadinessValidationError } from "../../errors.js";
import { selectedM42TargetForTransport } from "./authorization.js";
import { assertM42GloballyReachable, compareM42IpAddresses } from "./ip-policy.js";
import { assertM42FixtureRuntimeForTest, M42_LIMITS } from "./policy.js";
import type {
  M42DnsPrimitiveResult,
  M42FixtureExecution,
  M42PinnedResolution,
  M42SelectedTarget,
  M42SelectedTargetHandle,
} from "./types.js";
import { validateM42DnsPrimitiveResult } from "./validation.js";

function hostname(value: string, path: string): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > M42_LIMITS.hostnameBytes ||
    value.endsWith(".")
  )
    fail("invalid_value", path);
  const labels = value.split(".");
  for (const label of labels) {
    if (
      label.length === 0 ||
      label.length > M42_LIMITS.hostnameLabelBytes ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
    )
      fail("invalid_value", path);
  }
  return value.toLowerCase();
}

function consume(execution: M42FixtureExecution, operations: { count: number }): void {
  operations.count++;
  if (operations.count > M42_LIMITS.resolverOperations)
    fail("limit_exceeded", "$.resolver.operations");
  execution.budget.consumeResolver();
}

async function primitive(
  execution: M42FixtureExecution,
  kind: "cname" | "a" | "aaaa",
  hostnameValue: string,
  operations: { count: number },
): Promise<M42DnsPrimitiveResult> {
  consume(execution, operations);
  try {
    const result =
      kind === "cname"
        ? await execution.resolver.resolveCname(hostnameValue)
        : kind === "a"
          ? await execution.resolver.resolveA(hostnameValue)
          : await execution.resolver.resolveAAAA(hostnameValue);
    return validateM42DnsPrimitiveResult(result, `$.resolver.${kind}`);
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_value", `$.resolver.${kind}`);
  }
}

async function resolveChain(
  execution: M42FixtureExecution,
  target: M42SelectedTarget,
  operations: { count: number },
): Promise<string> {
  const names = [target.hostname];
  let current = target.hostname;
  for (;;) {
    const result = await primitive(execution, "cname", current, operations);
    if (result.state === "nodata") return current;
    if (result.state !== "answers" || result.answers.length !== 1)
      fail("invalid_value", "$.resolver.cname");
    const next = hostname(result.answers[0]!, "$.resolver.cname.answers[0]");
    if (names.includes(next)) fail("invalid_value", "$.resolver.cname_chain");
    names.push(next);
    if (names.length > M42_LIMITS.cnameNames || names.length - 1 > M42_LIMITS.cnameHops)
      fail("limit_exceeded", "$.resolver.cname_chain");
    current = next;
  }
}

function publicAddresses(result: M42DnsPrimitiveResult, path: string): readonly string[] {
  if (result.state === "timeout" || result.state === "servfail") fail("invalid_value", path);
  if (result.state === "nodata") return Object.freeze([]);
  if (result.answers.length === 0 || result.answers.length > M42_LIMITS.dnsAnswers)
    fail("invalid_value", path);
  const parsed = result.answers.map((address) => assertM42GloballyReachable(address));
  return Object.freeze(parsed.map((address) => address.normalized));
}

/** Fixture-only boundary seam for deterministic resolver-operation limit tests. */
export function assertM42ResolverOperationCountForTest(
  fixtureRuntime: M42FixtureExecution["runtime"],
  operations: number,
): void {
  assertM42FixtureRuntimeForTest(fixtureRuntime);
  if (!Number.isSafeInteger(operations) || operations < 0)
    fail("invalid_value", "$.resolver.operations");
  if (operations > M42_LIMITS.resolverOperations) fail("limit_exceeded", "$.resolver.operations");
}

function validateExecution(execution: M42FixtureExecution): void {
  if (!execution || typeof execution !== "object") fail("invalid_type", "$.fixture_execution");
  assertM42FixtureRuntimeForTest(execution.runtime);
  if (
    !execution.resolver ||
    typeof execution.resolver.resolveCname !== "function" ||
    typeof execution.resolver.resolveA !== "function" ||
    typeof execution.resolver.resolveAAAA !== "function"
  )
    fail("invalid_type", "$.resolver");
  if (!execution.connector || typeof execution.connector !== "object")
    fail("invalid_type", "$.connector");
  if (!execution.clock || typeof execution.clock.nowMs !== "function")
    fail("invalid_type", "$.clock");
  if (!execution.budget || typeof execution.budget.consumeResolver !== "function")
    fail("invalid_type", "$.budget");
  const now = execution.clock.nowMs();
  if (!Number.isSafeInteger(now) || now < 0) fail("invalid_value", "$.clock");
}

/** Fixture-only injected resolver. Policy, not fixture, owns CNAME/A/AAAA operation count. */
export async function resolveM42PinnedTargetForTest(
  execution: M42FixtureExecution,
  targetHandle: M42SelectedTargetHandle,
): Promise<M42PinnedResolution> {
  validateExecution(execution);
  const target = selectedM42TargetForTransport(targetHandle);
  const operations = { count: 0 };
  const finalName = await resolveChain(execution, target, operations);
  const a = await primitive(execution, "a", finalName, operations);
  const aaaa = await primitive(execution, "aaaa", finalName, operations);
  const parsed = [
    ...publicAddresses(a, "$.resolver.a"),
    ...publicAddresses(aaaa, "$.resolver.aaaa"),
  ].map((address) => assertM42GloballyReachable(address));
  if (parsed.length === 0 || parsed.length > M42_LIMITS.dnsAnswers)
    fail("invalid_value", "$.resolver.answers");
  const deduped = new Map<string, (typeof parsed)[number]>();
  for (const address of parsed) deduped.set(address.key, address);
  const ordered = [...deduped.values()].sort(compareM42IpAddresses);
  return Object.freeze({
    hostname: target.hostname,
    addresses: Object.freeze(ordered.map((address) => address.normalized)),
  });
}

/** Pure policy check for later injected connector; Phase A opens no connection. */
export function assertM42PinnedPeer(
  resolution: M42PinnedResolution,
  peerAddress: string,
  peerPort: number,
): void {
  if (!Number.isSafeInteger(peerPort) || peerPort !== 443) fail("invalid_value", "$.peer.port");
  const parsed = assertM42GloballyReachable(peerAddress);
  const pinned = resolution.addresses.map((address) => assertM42GloballyReachable(address));
  if (!pinned.some((address) => address.key === parsed.key))
    fail("invalid_value", "$.peer.address");
}
