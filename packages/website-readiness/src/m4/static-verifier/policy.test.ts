import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import {
  assertM42FixtureRuntimeForTest,
  assertM42NoAmbientOverrides,
  assertM42RuntimeAuthorized,
  assertM42RuntimeAuthorizedForTest,
  createM42FixtureRuntimeForTest,
  isM42EligibleRuntimeFamily,
  VALIDATED_RUNTIME_PROFILES,
} from "./policy.js";
import { M42_FIXTURE_PROFILE, M42_FIXTURE_RUNTIME } from "./test-fixtures.js";

function expectRejected(run: () => unknown, path?: string): void {
  assert.throws(run, (error: unknown) => {
    if (!(error instanceof WebsiteReadinessValidationError)) return false;
    return path === undefined || error.path === path;
  });
}

test("M4.2 production runtime allowlist is immutable empty and rejects before DNS", () => {
  assert.equal(VALIDATED_RUNTIME_PROFILES.length, 0);
  assert.equal(Object.isFrozen(VALIDATED_RUNTIME_PROFILES), true);
  assert.equal(isM42EligibleRuntimeFamily(M42_FIXTURE_RUNTIME), true);
  expectRejected(
    () => assertM42RuntimeAuthorized(M42_FIXTURE_RUNTIME),
    "$.validated_runtime_profiles",
  );
  expectRejected(
    () =>
      (
        assertM42RuntimeAuthorized as unknown as (
          environment: typeof M42_FIXTURE_RUNTIME,
          profiles: readonly (typeof M42_FIXTURE_PROFILE)[],
        ) => void
      )(M42_FIXTURE_RUNTIME, [M42_FIXTURE_PROFILE]),
    "$.validated_runtime_profiles",
  );
  assert.doesNotThrow(() =>
    assertM42RuntimeAuthorizedForTest(createM42FixtureRuntimeForTest(), M42_FIXTURE_RUNTIME, [
      M42_FIXTURE_PROFILE,
    ]),
  );
});

test("M4.2 runtime family only permits approved Node 24/25 family tuples", () => {
  assert.equal(isM42EligibleRuntimeFamily({ ...M42_FIXTURE_RUNTIME, nodeVersion: "25.9.0" }), true);
  assert.equal(
    isM42EligibleRuntimeFamily({ ...M42_FIXTURE_RUNTIME, nodeVersion: "24.17.9" }),
    false,
  );
  assert.equal(
    isM42EligibleRuntimeFamily({ ...M42_FIXTURE_RUNTIME, nodeVersion: "26.0.0" }),
    false,
  );
  assert.equal(
    isM42EligibleRuntimeFamily({ ...M42_FIXTURE_RUNTIME, architecture: "ppc64" }),
    false,
  );
  assert.equal(isM42EligibleRuntimeFamily({ ...M42_FIXTURE_RUNTIME, platform: "win32" }), false);
});

test("M4.2 fixture runtime handle is opaque and unforgeable", () => {
  const handle = createM42FixtureRuntimeForTest();
  assert.equal(typeof handle, "object");
  assert.doesNotThrow(() => assertM42FixtureRuntimeForTest(handle));
  expectRejected(() => assertM42FixtureRuntimeForTest({}), "$.fixture_runtime");
});

test("M4.2 ambient proxy and TLS override policy rejects before DNS", () => {
  assert.doesNotThrow(() => assertM42NoAmbientOverrides({}, []));
  expectRejected(
    () => assertM42NoAmbientOverrides({ HTTPS_PROXY: "http://fixture.invalid" }, []),
    "$.environment",
  );
  expectRejected(
    () => assertM42NoAmbientOverrides({ NODE_OPTIONS: "--openssl-config=x" }, []),
    "$.environment",
  );
  expectRejected(
    () => assertM42NoAmbientOverrides({ NODE_OPTIONS: "--trace-warnings" }, []),
    "$.environment",
  );
  expectRejected(() => assertM42NoAmbientOverrides({}, ["--use-openssl-ca"]), "$.exec_arguments");
  expectRejected(() => assertM42NoAmbientOverrides({}, ["--trace-warnings"]), "$.exec_arguments");
});
