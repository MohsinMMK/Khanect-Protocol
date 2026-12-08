import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { createM42SelectedTarget } from "./authorization.js";
import { M42_LIMITS } from "./policy.js";
import {
  assertM42GloballyReachable,
  isM42GloballyReachable,
  parseM42IpAddress,
} from "./ip-policy.js";
import {
  assertM42PinnedPeer,
  assertM42ResolverOperationCountForTest,
  resolveM42PinnedTargetForTest,
} from "./resolver.js";
import { dnsResult, fixtureExecution, scriptedResolver } from "./test-fixtures.js";
import { normalizeM42SelectedTarget } from "./url-policy.js";

function expectRejected(run: () => unknown, path?: string): void {
  assert.throws(run, (error: unknown) => {
    if (!(error instanceof WebsiteReadinessValidationError)) return false;
    return path === undefined || error.path === path;
  });
}

function resolver(
  a: readonly string[] = ["8.8.8.8"],
  aaaa: readonly string[] = [],
): ReturnType<typeof scriptedResolver> {
  return scriptedResolver(
    [dnsResult("nodata")],
    [dnsResult("answers", a)],
    [aaaa.length ? dnsResult("answers", aaaa) : dnsResult("nodata")],
  );
}

function hostnameWithLength(length: number): string {
  const labels: string[] = [];
  let remaining = length;
  while (remaining > 0) {
    const labelLength = Math.min(M42_LIMITS.hostnameLabelBytes, remaining);
    labels.push("a".repeat(labelLength));
    remaining -= labelLength;
    if (remaining > 0) remaining--;
  }
  return labels.join(".");
}

test("M4.2 URL policy rejects non-HTTPS, credentials, IP literals, fragments, IDN ambiguity, and ports", () => {
  const accepted = normalizeM42SelectedTarget("https://Example.COM:443/a?transient=1");
  assert.equal(accepted.origin, "https://example.com");
  assert.equal(accepted.hostname, "example.com");
  for (const value of [
    "http://example.com/",
    "https://user@example.com/",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://example.com/#fragment",
    "https://example.com:444/",
    "https://2130706433/",
    "https://example.com./",
    "https://example。com/",
  ])
    expectRejected(() => normalizeM42SelectedTarget(value));
  const queryCanary = normalizeM42SelectedTarget("https://example.com/?token=m42-secret-canary");
  assert.equal(queryCanary.hostname, "example.com");
  assert.equal(queryCanary.origin.includes("canary"), false);
});

test("M4.2 URL raw, serialized, hostname, and label byte limits enforce N-1/N/N+1", () => {
  const rawPrefix = "https://example.com/";
  const rawAtLimit = `${rawPrefix}${"a".repeat(M42_LIMITS.rawUrlBytes - rawPrefix.length)}`;
  assert.doesNotThrow(() => normalizeM42SelectedTarget(rawAtLimit.slice(0, -1)));
  assert.doesNotThrow(() => normalizeM42SelectedTarget(rawAtLimit));
  expectRejected(() => normalizeM42SelectedTarget(`${rawAtLimit}a`), "$.url");

  const serializedPrefix = "https://example.com?";
  const serializedAtLimit = `${serializedPrefix}${"a".repeat(M42_LIMITS.serializedUrlBytes - serializedPrefix.length - 1)}`;
  assert.doesNotThrow(() => normalizeM42SelectedTarget(serializedAtLimit.slice(0, -1)));
  assert.doesNotThrow(() => normalizeM42SelectedTarget(serializedAtLimit));
  expectRejected(() => normalizeM42SelectedTarget(`${serializedAtLimit}a`), "$.url");

  for (const length of [M42_LIMITS.hostnameBytes - 1, M42_LIMITS.hostnameBytes])
    assert.doesNotThrow(() => normalizeM42SelectedTarget(`https://${hostnameWithLength(length)}/`));
  expectRejected(
    () =>
      normalizeM42SelectedTarget(`https://${hostnameWithLength(M42_LIMITS.hostnameBytes + 1)}/`),
    "$.url.hostname",
  );
  for (const length of [M42_LIMITS.hostnameLabelBytes - 1, M42_LIMITS.hostnameLabelBytes])
    assert.doesNotThrow(() => normalizeM42SelectedTarget(`https://${"a".repeat(length)}.com/`));
  expectRejected(
    () =>
      normalizeM42SelectedTarget(`https://${"a".repeat(M42_LIMITS.hostnameLabelBytes + 1)}.com/`),
    "$.url.hostname",
  );
});

test("M4.2 resolver operation limit seam enforces 11/12/13 boundary", () => {
  const execution = fixtureExecution(resolver());
  assert.doesNotThrow(() => assertM42ResolverOperationCountForTest(execution.runtime, 11));
  assert.doesNotThrow(() => assertM42ResolverOperationCountForTest(execution.runtime, 12));
  expectRejected(
    () => assertM42ResolverOperationCountForTest(execution.runtime, 13),
    "$.resolver.operations",
  );
});

test("M4.2 IANA longest-prefix policy rejects special, exceptions, mapped, compatible, translatable, and site-local ranges", () => {
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "100.64.0.1",
    "169.254.169.254",
    "192.0.2.1",
    "198.18.0.1",
    "224.0.0.1",
    "::1",
    "::127.0.0.1",
    "::192.168.1.1",
    "::ffff:127.0.0.1",
    "::ffff:0:127.0.0.1",
    "::ffff:0:192.168.1.1",
    "64:ff9b::808:808",
    "2001:db8::1",
    "2002:c000:0204::1",
    "fec0::1",
    "fc00::1",
    "fe80::1",
    "ff02::1",
  ]) {
    assert.equal(isM42GloballyReachable(address), false, address);
    expectRejected(() => assertM42GloballyReachable(address), "$.ip_policy");
  }
  assert.equal(isM42GloballyReachable("8.8.8.8"), true);
  assert.equal(parseM42IpAddress("2001:4860:4860::8888").family, 6);
});

test("M4.2 resolver rejects mixed answers, rebinding, invalid rooted chain, and peer mismatch", async () => {
  const target = createM42SelectedTarget("https://example.com/");
  await assert.rejects(
    () =>
      resolveM42PinnedTargetForTest(fixtureExecution(resolver(["8.8.8.8", "10.0.0.1"])), target),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && error.path === "$.ip_policy",
  );
  await assert.rejects(
    () =>
      resolveM42PinnedTargetForTest(
        fixtureExecution(
          scriptedResolver(
            [dnsResult("answers", ["a.example"]), dnsResult("answers", ["example.com"])],
            [dnsResult("answers", ["8.8.8.8"])],
            [dnsResult("nodata")],
          ),
        ),
        target,
      ),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && error.path === "$.resolver.cname_chain",
  );
  const rebind = fixtureExecution(
    scriptedResolver(
      [dnsResult("nodata"), dnsResult("nodata")],
      [dnsResult("answers", ["8.8.8.8"]), dnsResult("answers", ["10.0.0.1"])],
      [dnsResult("nodata"), dnsResult("nodata")],
    ),
  );
  const first = await resolveM42PinnedTargetForTest(rebind, target);
  assert.deepEqual(first.addresses, ["8.8.8.8"]);
  await assert.rejects(
    () => resolveM42PinnedTargetForTest(rebind, target),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && error.path === "$.ip_policy",
  );
  expectRejected(() => assertM42PinnedPeer(first, "1.1.1.1", 443), "$.peer.address");
  expectRejected(() => assertM42PinnedPeer(first, "8.8.8.8", 444), "$.peer.port");
  assert.doesNotThrow(() => assertM42PinnedPeer(first, "8.8.8.8", 443));
});

test("M4.2 resolver owns N-1/N/N+1 CNAME, answer, and deterministic peer boundaries", async () => {
  const target = createM42SelectedTarget("https://example.com/");
  const publicIps = Array.from(
    { length: M42_LIMITS.dnsAnswers },
    (_, index) => `8.8.8.${index + 1}`,
  );
  await assert.doesNotReject(() =>
    resolveM42PinnedTargetForTest(fixtureExecution(resolver(publicIps.slice(0, -1))), target),
  );
  await assert.doesNotReject(() =>
    resolveM42PinnedTargetForTest(fixtureExecution(resolver(publicIps)), target),
  );
  await assert.rejects(
    () =>
      resolveM42PinnedTargetForTest(fixtureExecution(resolver([...publicIps, "1.1.1.1"])), target),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && error.path === "$.resolver.a.answers",
  );
  const chain7 = Array.from({ length: 7 }, (_, index) => `a${index}.example`);
  const chain8 = Array.from({ length: 8 }, (_, index) => `b${index}.example`);
  const cname7 = [...chain7.map((name) => dnsResult("answers", [name])), dnsResult("nodata")];
  const cname8 = [...chain8.map((name) => dnsResult("answers", [name])), dnsResult("nodata")];
  await assert.doesNotReject(() =>
    resolveM42PinnedTargetForTest(
      fixtureExecution(
        scriptedResolver(cname7, [dnsResult("answers", ["8.8.8.8"])], [dnsResult("nodata")]),
      ),
      target,
    ),
  );
  await assert.doesNotReject(() =>
    resolveM42PinnedTargetForTest(
      fixtureExecution(
        scriptedResolver(cname8, [dnsResult("answers", ["8.8.8.8"])], [dnsResult("nodata")]),
      ),
      target,
    ),
  );
  const chain9 = Array.from({ length: 9 }, (_, index) => `c${index}.example`);
  await assert.rejects(
    () =>
      resolveM42PinnedTargetForTest(
        fixtureExecution(
          scriptedResolver(
            chain9.map((name) => dnsResult("answers", [name])),
            [dnsResult("answers", ["8.8.8.8"])],
            [dnsResult("nodata")],
          ),
        ),
        target,
      ),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && error.path === "$.resolver.cname_chain",
  );
  const expanded = "2001:4860:4860:0:0:0:0:8888";
  const compressed = "2001:4860:4860::8888";
  const resolution = await resolveM42PinnedTargetForTest(
    fixtureExecution(resolver(["8.8.8.8"], [expanded, compressed])),
    target,
  );
  const reverseResolution = await resolveM42PinnedTargetForTest(
    fixtureExecution(resolver(["8.8.8.8"], [compressed, expanded])),
    target,
  );
  assert.deepEqual(resolution.addresses, ["8.8.8.8", compressed]);
  assert.deepEqual(reverseResolution, resolution);
  assert.doesNotThrow(() => assertM42PinnedPeer(resolution, expanded, 443));
  assert.doesNotThrow(() => assertM42PinnedPeer(resolution, compressed, 443));
});
