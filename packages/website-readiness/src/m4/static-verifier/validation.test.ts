import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { M42_FIXTURE_RUNTIME } from "./test-fixtures.js";
import {
  validateM42DnsPrimitiveResult,
  validateM42RuntimeEnvironment,
  validateM42RuntimeProfile,
} from "./validation.js";

function expectRejected(run: () => unknown): void {
  assert.throws(run, (error: unknown) => error instanceof WebsiteReadinessValidationError);
}

test("M4.2 closed validation rejects unknown fields, accessors, proxies, symbols, and custom prototypes", () => {
  expectRejected(() => validateM42RuntimeEnvironment({ ...M42_FIXTURE_RUNTIME, extra: "x" }));
  const accessor = { ...M42_FIXTURE_RUNTIME };
  let calls = 0;
  Object.defineProperty(accessor, "nodeVersion", {
    enumerable: true,
    get: () => {
      calls++;
      throw new Error("m42-secret-canary");
    },
  });
  expectRejected(() => validateM42RuntimeEnvironment(accessor));
  assert.equal(calls, 0);
  expectRejected(() => validateM42RuntimeEnvironment(new Proxy(M42_FIXTURE_RUNTIME, {})));
  expectRejected(() =>
    validateM42RuntimeEnvironment({ ...M42_FIXTURE_RUNTIME, [Symbol("m42")]: "x" }),
  );
  expectRejected(() =>
    validateM42RuntimeEnvironment(Object.assign(Object.create(null), M42_FIXTURE_RUNTIME)),
  );
});

test("M4.2 DNS primitive validation rejects sparse, extended, symbol-keyed, and hostile arrays", () => {
  const sparse: string[] = [];
  sparse.length = 1;
  expectRejected(() =>
    validateM42DnsPrimitiveResult({ state: "answers", answers: sparse }, "$.resolver.a"),
  );
  const extended = ["8.8.8.8"] as string[] & { extra?: string };
  extended.extra = "m42-secret-canary";
  expectRejected(() =>
    validateM42DnsPrimitiveResult({ state: "answers", answers: extended }, "$.resolver.a"),
  );
  const symbol = ["8.8.8.8"] as string[] & { [key: symbol]: string };
  symbol[Symbol("m42")] = "m42-secret-canary";
  expectRejected(() =>
    validateM42DnsPrimitiveResult({ state: "answers", answers: symbol }, "$.resolver.a"),
  );
  expectRejected(() =>
    validateM42DnsPrimitiveResult({ state: "timeout", answers: ["8.8.8.8"] }, "$.resolver.a"),
  );
});

test("M4.2 runtime profile needs exact evidence fields and real calendar date", () => {
  const profile = {
    ...M42_FIXTURE_RUNTIME,
    validationDate: "2026-07-16",
    evidenceDigest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  };
  assert.equal(validateM42RuntimeProfile(profile).nodeVersion, "24.18.0");
  expectRejected(() => validateM42RuntimeProfile({ ...profile, evidenceDigest: "invalid" }));
  expectRejected(() => validateM42RuntimeProfile({ ...profile, validationDate: "2026-02-30" }));
});
