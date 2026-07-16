import { types } from "node:util";
import { fail, WebsiteReadinessValidationError } from "../errors.js";
import { m4RecordDigest } from "./canonical.js";
import { issuedAssessmentToken, issuedTargetToken } from "./issuer.js";
import {
  M4_HANDOFF_RECORD_KIND,
  M4_SCHEMA_VERSION,
  type M4HandoffEnvelope,
  type M4HandoffRecord,
  type M4RejectionEnvelope,
  type M4RejectionRecord,
  type M4WireHandoffEnvelope,
  type M4WireRejectionEnvelope,
} from "./types.js";
import {
  validateM4HandoffEnvelopeShape,
  validateM4HandoffRecord,
  validateM4RejectionEnvelopeShape,
  validateM4RejectionRecord,
} from "./validation.js";

type DescriptorMap = Record<string, PropertyDescriptor>;

function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}

function dataObject(value: unknown, required: readonly string[], path: string): DescriptorMap {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (Array.isArray(value)) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Object.prototype)
    fail("invalid_type", path);
  const descriptors = safe(path, () => Object.getOwnPropertyDescriptors(value));
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !required.includes(key)) fail("unknown_field", path);
    const descriptor = Object.getOwnPropertyDescriptor(descriptors, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("invalid_type", path);
    const property = descriptor.value as PropertyDescriptor;
    if (!Object.hasOwn(property, "value") || !property.enumerable) fail("invalid_type", path);
  }
  for (const key of required) {
    if (!Object.hasOwn(descriptors, key)) fail("missing_field", `${path}.${key}`);
  }
  return descriptors;
}

function value(input: DescriptorMap, key: string, path: string): unknown {
  if (!Object.hasOwn(input, key)) fail("missing_field", `${path}.${key}`);
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("missing_field", `${path}.${key}`);
  const property = descriptor.value as PropertyDescriptor;
  if (!Object.hasOwn(property, "value")) fail("missing_field", `${path}.${key}`);
  return property.value;
}

function freeze<T>(value: T): T {
  if (Array.isArray(value)) for (const item of value) freeze(item);
  else if (typeof value === "object" && value !== null)
    for (const key of Object.keys(value)) freeze((value as Record<string, unknown>)[key]);
  return Object.freeze(value);
}

function handoffCopy(value: M4HandoffRecord): M4HandoffRecord {
  return freeze({
    record_kind: value.record_kind,
    schema_version: value.schema_version,
    assessment_id: value.assessment_id,
    target_ref: value.target_ref,
    created_at: value.created_at,
    finding_codes: [...value.finding_codes],
    limitation_codes: [...value.limitation_codes],
  });
}

function rejectionCopy(value: M4RejectionRecord): M4RejectionRecord {
  return freeze({
    record_kind: value.record_kind,
    schema_version: value.schema_version,
    assessment_id: value.assessment_id,
    target_ref: value.target_ref,
    rejection_code: value.rejection_code,
    category: value.category,
    rejection_field: value.rejection_field,
    count: value.count,
  });
}

function trustedReferences(input: unknown): { assessment_id: string; target_ref: string } {
  const references = dataObject(input, ["assessment", "target"], "$.references");
  return {
    assessment_id: issuedAssessmentToken(value(references, "assessment", "$.references")),
    target_ref: issuedTargetToken(value(references, "target", "$.references")),
  };
}

/**
 * Trusted local construction accepts only module-issued runtime handles. It cannot
 * construct a handoff from serialized references or caller-provided target data.
 */
export function buildM4HandoffEnvelope(input: unknown): M4HandoffEnvelope {
  const candidate = dataObject(
    input,
    ["references", "created_at", "finding_codes", "limitation_codes"],
    "$",
  );
  const references = trustedReferences(value(candidate, "references", "$"));
  const record = handoffCopy(
    validateM4HandoffRecord({
      record_kind: M4_HANDOFF_RECORD_KIND,
      schema_version: M4_SCHEMA_VERSION,
      ...references,
      created_at: value(candidate, "created_at", "$"),
      finding_codes: value(candidate, "finding_codes", "$"),
      limitation_codes: value(candidate, "limitation_codes", "$"),
    }),
  );
  return freeze({ record, record_digest: m4RecordDigest(record) });
}

/** Trusted rejection construction mirrors handoff handle requirements. */
export function buildM4RejectionEnvelope(input: unknown): M4RejectionEnvelope {
  const candidate = dataObject(
    input,
    ["references", "rejection_code", "category", "rejection_field", "count"],
    "$",
  );
  const references = trustedReferences(value(candidate, "references", "$"));
  const record = rejectionCopy(
    validateM4RejectionRecord({
      record_kind: "website_readiness_m4_rejection",
      schema_version: M4_SCHEMA_VERSION,
      ...references,
      rejection_code: value(candidate, "rejection_code", "$"),
      category: value(candidate, "category", "$"),
      rejection_field: value(candidate, "rejection_field", "$"),
      count: value(candidate, "count", "$"),
    }),
  );
  return freeze({ record, record_digest: m4RecordDigest(record) });
}

/** Wire verification is grammar/digest validation only; issuance remains unknown. */
export function verifyM4HandoffEnvelope(value: unknown): M4WireHandoffEnvelope {
  const parsed = validateM4HandoffEnvelopeShape(value);
  const record = handoffCopy(parsed.record);
  if (m4RecordDigest(record) !== parsed.record_digest) fail("invalid_value", "$.record_digest");
  return freeze({
    envelope: freeze({ record, record_digest: parsed.record_digest }),
    issuance_provenance: "unknown" as const,
  });
}

/** Wire verification is grammar/digest validation only; issuance remains unknown. */
export function verifyM4RejectionEnvelope(value: unknown): M4WireRejectionEnvelope {
  const parsed = validateM4RejectionEnvelopeShape(value);
  const record = rejectionCopy(parsed.record);
  if (m4RecordDigest(record) !== parsed.record_digest) fail("invalid_value", "$.record_digest");
  return freeze({
    envelope: freeze({ record, record_digest: parsed.record_digest }),
    issuance_provenance: "unknown" as const,
  });
}
