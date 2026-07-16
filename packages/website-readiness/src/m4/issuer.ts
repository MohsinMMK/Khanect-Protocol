import { randomUUID } from "node:crypto";
import { types } from "node:util";
import { fail } from "../errors.js";
import {
  type M4AssessmentReferenceHandle,
  type M4IssuedReferences,
  type M4TargetReferenceHandle,
} from "./types.js";

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const assessmentHandles = new WeakSet<object>();
const targetHandles = new WeakSet<object>();
const values = new WeakMap<object, string>();

function safe(path: string, operation: () => boolean): boolean {
  try {
    return operation();
  } catch {
    fail("invalid_type", path);
  }
}

function mint(prefix: "m41a_" | "m41t_", uuid: string): { readonly token: string } {
  if (!uuidV4.test(uuid)) fail("invalid_value", "$.uuid");
  return Object.freeze({ token: `${prefix}${uuid}` });
}

function issue(random: () => string): M4IssuedReferences {
  const assessment = mint("m41a_", random());
  const target = mint("m41t_", random());
  assessmentHandles.add(assessment);
  targetHandles.add(target);
  values.set(assessment, assessment.token);
  values.set(target, target.token);
  return Object.freeze({
    assessment: assessment as M4AssessmentReferenceHandle,
    target: target as M4TargetReferenceHandle,
  });
}

/** Production issuer accepts no target, account, repository, or caller payload. */
export function issueM4References(): M4IssuedReferences {
  return issue(randomUUID);
}

/** Private deterministic test seam; production callers use issueM4References(). */
export function issueM4ReferencesForTest(random: () => string): M4IssuedReferences {
  return issue(random);
}

function token(handle: unknown, expected: "assessment" | "target", path: string): string {
  if (typeof handle !== "object" || handle === null || safe(path, () => types.isProxy(handle)))
    fail("invalid_type", path);
  const accepted =
    expected === "assessment" ? assessmentHandles.has(handle) : targetHandles.has(handle);
  if (!accepted) fail("invalid_value", path);
  const result = values.get(handle);
  if (!result) fail("invalid_value", path);
  return result;
}

export function issuedAssessmentToken(handle: unknown): string {
  return token(handle, "assessment", "$.references.assessment");
}

export function issuedTargetToken(handle: unknown): string {
  return token(handle, "target", "$.references.target");
}
