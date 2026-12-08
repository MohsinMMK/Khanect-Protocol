import { types } from "node:util";
import { fail } from "../../errors.js";
import {
  M42_POLICY_ID,
  type M42FixtureRuntimeHandle,
  type M42RuntimeEnvironment,
  type M42ValidatedRuntimeProfile,
} from "./types.js";
import { M42_IANA_SNAPSHOTS } from "./iana-generated.js";
import { validateM42RuntimeEnvironment, validateM42RuntimeProfile } from "./validation.js";

export const M42_LIMITS = {
  authorizationAgeMs: 300_000,
  rawUrlBytes: 4_096,
  serializedUrlBytes: 4_096,
  hostnameBytes: 253,
  hostnameLabelBytes: 63,
  redirects: 3,
  requests: 5,
  cnameHops: 8,
  cnameNames: 9,
  resolverOperations: 12,
  dnsAnswers: 32,
  totalDeadlineMs: 30_000,
  rateAcquireMs: 2_000,
  dnsDeadlineMs: 3_000,
  tcpDeadlineMs: 3_000,
  tlsDeadlineMs: 4_000,
  headersDeadlineMs: 5_000,
  bodyIdleDeadlineMs: 2_000,
  bodyCompleteDeadlineMs: 8_000,
  terminationDeadlineMs: 500,
  originActiveRequests: 1,
  globalActiveRequests: 4,
  originTokenCapacity: 1,
  globalTokenCapacity: 4,
  tokenRefillPerSecond: 1,
  globalTokenRefillPerSecond: 4,
  responseHeaders: 100,
  responseHeaderBytes: 32_768,
  responseHeaderNameBytes: 256,
  responseHeaderValueBytes: 8_192,
  htmlWireBodyBytes: 1_048_576,
  robotsWireBodyBytes: 512_000,
} as const;

/** Production remains deny-all until exact runtime evidence is added by later proof. */
export const VALIDATED_RUNTIME_PROFILES: readonly M42ValidatedRuntimeProfile[] = Object.freeze([]);

const fixtureHandles = new WeakSet<object>();

function safeProxy(value: object, path: string): boolean {
  try {
    return types.isProxy(value);
  } catch {
    fail("invalid_type", path);
  }
}

/** Private test-only runtime capability. It is not serialized or exposed from package root. */
export function createM42FixtureRuntimeForTest(): M42FixtureRuntimeHandle {
  const handle = Object.freeze({});
  fixtureHandles.add(handle);
  return handle as M42FixtureRuntimeHandle;
}

export function assertM42FixtureRuntimeForTest(value: unknown): void {
  if (typeof value !== "object" || value === null || safeProxy(value, "$.fixture_runtime"))
    fail("invalid_type", "$.fixture_runtime");
  if (!fixtureHandles.has(value)) fail("invalid_value", "$.fixture_runtime");
}

function parseVersion(value: string): readonly [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value.replace(/^v/, ""));
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isSafeInteger)) return null;
  return [major, minor, patch];
}

export function isM42EligibleRuntimeFamily(value: M42RuntimeEnvironment): boolean {
  const environment = validateM42RuntimeEnvironment(value);
  const version = parseVersion(environment.nodeVersion);
  if (!version) return false;
  const [major, minor] = version;
  if (major < 24 || major >= 26 || (major === 24 && minor < 18)) return false;
  if (environment.architecture !== "arm64" && environment.architecture !== "x64") return false;
  if (environment.platform === "darwin")
    return (
      /^26(?:\.|$)/.test(environment.osVersion) && /^25(?:\.|$)/.test(environment.kernelRelease)
    );
  if (environment.platform === "linux")
    return (
      /^24\.04(?:\.|$)/.test(environment.osVersion) &&
      /^6\.(?:[89]|[1-9][0-9])(?:\.|$)/.test(environment.kernelRelease) &&
      environment.libcVersion !== null &&
      /^(?:2\.(?:39|[4-9][0-9])(?:\.[0-9]+)?|[3-9]\.[0-9]+(?:\.[0-9]+)?)$/.test(
        environment.libcVersion,
      )
    );
  return false;
}

function profileMatches(
  environment: M42RuntimeEnvironment,
  profile: M42ValidatedRuntimeProfile,
): boolean {
  return (
    environment.nodeVersion.replace(/^v/, "") === profile.nodeVersion &&
    environment.platform === profile.platform &&
    environment.osVersion === profile.osVersion &&
    environment.kernelRelease === profile.kernelRelease &&
    environment.libcVersion === profile.libcVersion &&
    environment.architecture === profile.architecture
  );
}

/** Production admission closes over immutable policy data and has no caller profile input. */
export function assertM42RuntimeAuthorized(environment: M42RuntimeEnvironment): void {
  const validatedEnvironment = validateM42RuntimeEnvironment(environment);
  if (!isM42EligibleRuntimeFamily(validatedEnvironment)) fail("invalid_value", "$.runtime");
  for (let index = 0; index < VALIDATED_RUNTIME_PROFILES.length; index++) {
    const profile = VALIDATED_RUNTIME_PROFILES[index];
    if (profile && profileMatches(validatedEnvironment, profile)) return;
  }
  fail("invalid_value", "$.validated_runtime_profiles");
}

/** Private fixture-only bypass. It can never authorize production admission. */
export function assertM42RuntimeAuthorizedForTest(
  fixtureRuntime: M42FixtureRuntimeHandle,
  environment: M42RuntimeEnvironment,
  profiles: readonly M42ValidatedRuntimeProfile[],
): void {
  assertM42FixtureRuntimeForTest(fixtureRuntime);
  const validatedEnvironment = validateM42RuntimeEnvironment(environment);
  if (!isM42EligibleRuntimeFamily(validatedEnvironment)) fail("invalid_value", "$.runtime");
  if (!Array.isArray(profiles)) fail("invalid_type", "$.validated_runtime_profiles");
  for (let index = 0; index < profiles.length; index++) {
    const profile = validateM42RuntimeProfile(profiles[index]);
    if (profileMatches(validatedEnvironment, profile)) return;
  }
  fail("invalid_value", "$.validated_runtime_profiles");
}

const ENVIRONMENT_OVERRIDES = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "ALL_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "all_proxy",
  "no_proxy",
  "NODE_TLS_REJECT_UNAUTHORIZED",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
] as const;

export function assertM42NoAmbientOverrides(
  environment: Readonly<Record<string, string | undefined>>,
  execArguments: readonly string[],
): void {
  for (const key of ENVIRONMENT_OVERRIDES) {
    if (environment[key] !== undefined && environment[key] !== "")
      fail("invalid_value", "$.environment");
  }
  // ADR-020 defines no neutral NODE_OPTIONS or execArgv allowlist. Any value fails closed.
  if (environment.NODE_OPTIONS !== undefined && environment.NODE_OPTIONS !== "")
    fail("invalid_value", "$.environment");
  if (!Array.isArray(execArguments) || execArguments.length !== 0)
    fail("invalid_value", "$.exec_arguments");
}

export const M42_POLICY_METADATA = Object.freeze({
  policyId: M42_POLICY_ID,
  snapshots: M42_IANA_SNAPSHOTS,
});
