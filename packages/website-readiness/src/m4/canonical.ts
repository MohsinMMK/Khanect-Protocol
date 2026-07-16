import { createHash } from "node:crypto";
import { types } from "node:util";
import canonicalize from "canonicalize";
import { fail, WebsiteReadinessValidationError } from "../errors.js";
import {
  M4_HANDOFF_RECORD_KIND,
  M4_REJECTION_RECORD_KIND,
  M4_SCHEMA_VERSION,
  type M4HandoffRecord,
  type M4RejectionRecord,
} from "./types.js";
import { validateM4HandoffRecord, validateM4RejectionRecord } from "./validation.js";

type M4Record = M4HandoffRecord | M4RejectionRecord;

function shieldInheritedToJson<T extends object>(value: T): T {
  Object.defineProperty(value, "toJSON", {
    configurable: false,
    enumerable: false,
    value: undefined,
    writable: false,
  });
  return value;
}

function pollutionIndependentArray(values: readonly string[]): readonly string[] {
  return Object.freeze(shieldInheritedToJson(Array.from(values)));
}

function pollutionIndependentRecord(record: M4Record): Record<string, unknown> {
  const result = Object.create(null) as Record<string, unknown>;
  result.record_kind = record.record_kind;
  result.schema_version = record.schema_version;
  result.assessment_id = record.assessment_id;
  result.target_ref = record.target_ref;
  if (record.record_kind === M4_HANDOFF_RECORD_KIND) {
    result.created_at = record.created_at;
    result.finding_codes = pollutionIndependentArray(record.finding_codes);
    result.limitation_codes = pollutionIndependentArray(record.limitation_codes);
  } else {
    result.rejection_code = record.rejection_code;
    result.category = record.category;
    result.rejection_field = record.rejection_field;
    result.count = record.count;
  }
  return Object.freeze(shieldInheritedToJson(result));
}

function canonicalizeValidatedRecord(record: M4Record): string {
  try {
    const result = canonicalize(pollutionIndependentRecord(record));
    if (typeof result !== "string") fail("invalid_type", "$");
    return result;
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_type", "$");
  }
}

function domain(record: M4Record): string {
  return `${record.record_kind}\u0000${M4_SCHEMA_VERSION}\u0000`;
}

function validated(value: unknown): M4Record {
  if (typeof value !== "object" || value === null) fail("invalid_type", "$");
  try {
    if (types.isProxy(value)) fail("invalid_type", "$");
    const kind = Object.getOwnPropertyDescriptor(value, "record_kind");
    if (!kind || !Object.hasOwn(kind, "value")) fail("missing_field", "$.record_kind");
    if (kind.value === M4_HANDOFF_RECORD_KIND) return validateM4HandoffRecord(value);
    if (kind.value === M4_REJECTION_RECORD_KIND) return validateM4RejectionRecord(value);
    fail("invalid_value", "$.record_kind");
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_type", "$");
  }
}

export function canonicalizeM4Record(value: unknown): string {
  return canonicalizeValidatedRecord(validated(value));
}

export function m4RecordDigest(value: unknown): string {
  const record = validated(value);
  return `sha256:${createHash("sha256")
    .update(domain(record), "utf8")
    .update(canonicalizeValidatedRecord(record), "utf8")
    .digest("hex")}`;
}
