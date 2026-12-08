import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { acquireM42RateForTest, resetM42RateForTest } from "./rate.js";

function clock(now: number): { nowMs(): number } {
  return { nowMs: () => now };
}
function rejected(run: () => unknown): void {
  assert.throws(
    run,
    (error: unknown) => error instanceof WebsiteReadinessValidationError && error.path === "$.rate",
  );
}

test("M4.2 process-local exact-origin token bucket and semaphores enforce capacity and refill", () => {
  resetM42RateForTest();
  const release = acquireM42RateForTest("https://example.com", clock(0));
  rejected(() => acquireM42RateForTest("https://example.com", clock(0)));
  release();
  rejected(() => acquireM42RateForTest("https://example.com", clock(999)));
  assert.doesNotThrow(() => acquireM42RateForTest("https://example.com", clock(1000)));
});

test("M4.2 global token bucket rejects fifth distinct origin", () => {
  resetM42RateForTest();
  for (const origin of ["a", "b", "c", "d"])
    acquireM42RateForTest(`https://${origin}.example`, clock(0));
  rejected(() => acquireM42RateForTest("https://e.example", clock(0)));
});
