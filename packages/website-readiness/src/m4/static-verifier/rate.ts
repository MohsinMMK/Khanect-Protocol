import { fail } from "../../errors.js";
import { M42_LIMITS } from "./policy.js";
import type { M42MonotonicClock } from "./transport-types.js";

type Bucket = { tokens: number; updated: number; active: number };
const origins = new Map<string, Bucket>();
let global: Bucket = { tokens: M42_LIMITS.globalTokenCapacity, updated: 0, active: 0 };
function refill(bucket: Bucket, now: number, capacity: number, perSecond: number): void {
  if (now < bucket.updated) fail("invalid_value", "$.rate.clock");
  bucket.tokens = Math.min(
    capacity,
    bucket.tokens + (Math.max(0, now - bucket.updated) * perSecond) / 1000,
  );
  bucket.updated = now;
}
export function acquireM42RateForTest(origin: string, clock: M42MonotonicClock): () => void {
  const now = clock.nowMs();
  if (!Number.isSafeInteger(now) || now < 0 || !/^https:\/\/[a-z0-9.-]+$/i.test(origin))
    fail("invalid_value", "$.rate.origin");
  const local = origins.get(origin) ?? {
    tokens: M42_LIMITS.originTokenCapacity,
    updated: now,
    active: 0,
  };
  origins.set(origin, local);
  refill(local, now, M42_LIMITS.originTokenCapacity, M42_LIMITS.tokenRefillPerSecond);
  refill(global, now, M42_LIMITS.globalTokenCapacity, M42_LIMITS.globalTokenRefillPerSecond);
  if (
    local.active >= M42_LIMITS.originActiveRequests ||
    global.active >= M42_LIMITS.globalActiveRequests ||
    local.tokens < 1 ||
    global.tokens < 1
  )
    fail("limit_exceeded", "$.rate");
  local.tokens--;
  global.tokens--;
  local.active++;
  global.active++;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      local.active--;
      global.active--;
    }
  };
}
export function resetM42RateForTest(): void {
  origins.clear();
  global = { tokens: M42_LIMITS.globalTokenCapacity, updated: 0, active: 0 };
}
