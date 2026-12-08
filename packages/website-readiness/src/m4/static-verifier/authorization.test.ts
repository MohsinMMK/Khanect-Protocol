import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { M42_LIMITS } from "./policy.js";
import {
  consumeM42Authorization,
  createM42Authorization,
  createM42SelectedTarget,
  M42_AUTHORIZATION_ASSERTION,
  selectedM42TargetForTransport,
} from "./authorization.js";

function expectRejected(run: () => unknown, path: string): void {
  assert.throws(
    run,
    (error: unknown) => error instanceof WebsiteReadinessValidationError && error.path === path,
  );
}

test("M4.2 authorization binds exact target and enforces age N-1/N/N+1 plus single use", () => {
  const target = createM42SelectedTarget("https://example.com/a?x=1");
  const nMinusOne = createM42Authorization(M42_AUTHORIZATION_ASSERTION, target, 1_000);
  consumeM42Authorization(nMinusOne, target, 1_000 + M42_LIMITS.authorizationAgeMs - 1);
  const atLimit = createM42Authorization(M42_AUTHORIZATION_ASSERTION, target, 1_000);
  consumeM42Authorization(atLimit, target, 1_000 + M42_LIMITS.authorizationAgeMs);
  const handle = createM42Authorization(M42_AUTHORIZATION_ASSERTION, target, 1_000);
  expectRejected(
    () => consumeM42Authorization(handle, target, 1_000 + M42_LIMITS.authorizationAgeMs + 1),
    "$.authorization.expiry",
  );
  expectRejected(
    () => consumeM42Authorization(atLimit, target, 1_000 + M42_LIMITS.authorizationAgeMs),
    "$.authorization",
  );

  const mismatch = createM42Authorization(
    M42_AUTHORIZATION_ASSERTION,
    createM42SelectedTarget("https://example.com/a"),
    0,
  );
  expectRejected(
    () => consumeM42Authorization(mismatch, createM42SelectedTarget("https://example.com/b"), 1),
    "$.authorization.target",
  );
  const expiredTarget = createM42SelectedTarget("https://example.com/a");
  const expired = createM42Authorization(M42_AUTHORIZATION_ASSERTION, expiredTarget, 0);
  expectRejected(
    () => consumeM42Authorization(expired, expiredTarget, 300_001),
    "$.authorization.expiry",
  );
});

test("M4.2 target and authorization handles reject forged, proxy, and accessor values without canary leaks", () => {
  expectRejected(
    () =>
      createM42Authorization(
        "I own this target",
        createM42SelectedTarget("https://example.com/"),
        0,
      ),
    "$.authorization.assertion",
  );
  expectRejected(() => selectedM42TargetForTransport({}), "$.selected_target");
  const canary = "m42-secret-canary";
  let calls = 0;
  const accessor = {};
  Object.defineProperty(accessor, "normalizedUrl", {
    enumerable: true,
    get: () => {
      calls++;
      throw new Error(canary);
    },
  });
  expectRejected(() => consumeM42Authorization({}, accessor as never, 0), "$.authorization");
  expectRejected(() => selectedM42TargetForTransport(new Proxy({}, {})), "$.selected_target");
  assert.equal(calls, 0);
});
