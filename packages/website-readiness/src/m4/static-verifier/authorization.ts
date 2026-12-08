import { types } from "node:util";
import { fail } from "../../errors.js";
import { M42_LIMITS } from "./policy.js";
import { normalizeM42SelectedTarget } from "./url-policy.js";
import type {
  M42AuthorizationHandle,
  M42SelectedTarget,
  M42SelectedTargetHandle,
} from "./types.js";

const ASSERTION = "I am authorized to assess this target.";
const targetHandles = new WeakSet<object>();
const targets = new WeakMap<object, M42SelectedTarget>();
const authorizationHandles = new WeakSet<object>();
const grants = new WeakMap<
  object,
  { readonly target: object; readonly issuedAtMs: number; used: boolean }
>();

function assertObjectHandle(value: unknown, path: string): object {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  try {
    if (types.isProxy(value)) fail("invalid_type", path);
  } catch {
    fail("invalid_type", path);
  }
  return value;
}

/** Trusted URL admission mints an opaque runtime target capability. */
export function createM42SelectedTarget(rawTarget: string): M42SelectedTargetHandle {
  const target = normalizeM42SelectedTarget(rawTarget);
  const handle = Object.freeze({});
  targetHandles.add(handle);
  targets.set(handle, target);
  return handle as M42SelectedTargetHandle;
}

/** Internal transport accessor for later phase; raw handles cannot reconstruct URL data. */
export function selectedM42TargetForTransport(handle: unknown): M42SelectedTarget {
  const object = assertObjectHandle(handle, "$.selected_target");
  if (!targetHandles.has(object)) fail("invalid_value", "$.selected_target");
  const target = targets.get(object);
  if (!target) fail("invalid_value", "$.selected_target");
  return target;
}

export function createM42Authorization(
  assertion: string,
  targetHandle: M42SelectedTargetHandle,
  nowMs: number,
): M42AuthorizationHandle {
  if (assertion !== ASSERTION) fail("invalid_value", "$.authorization.assertion");
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) fail("invalid_value", "$.authorization.clock");
  const target = assertObjectHandle(targetHandle, "$.selected_target");
  if (!targetHandles.has(target)) fail("invalid_value", "$.selected_target");
  const handle = Object.freeze({});
  authorizationHandles.add(handle);
  grants.set(handle, { target, issuedAtMs: nowMs, used: false });
  return handle as M42AuthorizationHandle;
}

/** Consumes exactly once before DNS without property reads from caller-controlled targets. */
export function consumeM42Authorization(
  handle: unknown,
  targetHandle: M42SelectedTargetHandle,
  nowMs: number,
): void {
  const authorization = assertObjectHandle(handle, "$.authorization");
  const target = assertObjectHandle(targetHandle, "$.selected_target");
  if (!authorizationHandles.has(authorization)) fail("invalid_value", "$.authorization");
  if (!targetHandles.has(target)) fail("invalid_value", "$.selected_target");
  const grant = grants.get(authorization);
  if (!grant || grant.used) fail("invalid_value", "$.authorization");
  if (!Number.isSafeInteger(nowMs) || nowMs < grant.issuedAtMs)
    fail("invalid_value", "$.authorization.clock");
  if (nowMs - grant.issuedAtMs > M42_LIMITS.authorizationAgeMs)
    fail("invalid_value", "$.authorization.expiry");
  if (grant.target !== target) fail("invalid_value", "$.authorization.target");
  grant.used = true;
}

export const M42_AUTHORIZATION_ASSERTION = ASSERTION;
