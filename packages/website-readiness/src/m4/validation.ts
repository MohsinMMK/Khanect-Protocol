import { types } from "node:util";
import { parseUniqueJson } from "../internal/raw-json.js";
import { WebsiteReadinessValidationError, fail } from "../errors.js";
import {
  M4_FINDING_CODES,
  M4_HANDOFF_RECORD_KIND,
  M4_LIMITATION_CODES,
  M4_REJECTION_CATEGORIES,
  M4_REJECTION_CODES,
  M4_REJECTION_FIELDS,
  M4_REJECTION_RECORD_KIND,
  M4_SCHEMA_VERSION,
  type M4HandoffRecord,
  type M4RejectionRecord,
} from "./types.js";

export const M4_LIMITS = {
  opaqueReference: 41,
  codes: 3,
  count: 1_000_000,
} as const;

const opaqueReference =
  /^m41[at]_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const normalizedUtcMilliseconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
type DescriptorMap = Record<string, PropertyDescriptor>;

function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}

function hasLoneSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}

function descriptorMap(value: object, path: string): DescriptorMap {
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  const descriptors = safe(path, () => Object.getOwnPropertyDescriptors(value));
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || hasLoneSurrogate(key) || key === "toJSON")
      fail("invalid_type", path);
    const descriptor = Object.getOwnPropertyDescriptor(descriptors, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("invalid_type", path);
  }
  return descriptors;
}

function ownDescriptor(input: DescriptorMap, key: string, path: string): PropertyDescriptor {
  if (!Object.hasOwn(input, key)) fail("missing_field", `${path}.${key}`);
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("missing_field", `${path}.${key}`);
  return descriptor.value as PropertyDescriptor;
}

function plainObject(value: unknown, path: string): DescriptorMap {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (Array.isArray(value)) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Object.prototype)
    fail("invalid_type", path);
  const descriptors = descriptorMap(value, path);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string") fail("invalid_type", path);
    if (!ownDescriptor(descriptors, key, path).enumerable) fail("invalid_type", path);
  }
  return descriptors;
}

function closed(input: DescriptorMap, required: readonly string[], path: string): void {
  for (const key of Object.keys(input)) if (!required.includes(key)) fail("unknown_field", path);
  for (const key of required) ownDescriptor(input, key, path);
}

function field(input: DescriptorMap, key: string, path: string): unknown {
  const descriptor = ownDescriptor(input, key, path);
  if (!Object.hasOwn(descriptor, "value")) fail("missing_field", `${path}.${key}`);
  return descriptor.value;
}

function denseArray(value: unknown, path: string, maximum: number): DescriptorMap {
  if (typeof value !== "object" || value === null) fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (!Array.isArray(value)) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Array.prototype)
    fail("invalid_type", path);
  const entries = descriptorMap(value, path);
  const lengthDescriptor = ownDescriptor(entries, "length", path);
  if (
    !Object.hasOwn(lengthDescriptor, "value") ||
    !Number.isSafeInteger(lengthDescriptor.value) ||
    lengthDescriptor.value < 0
  )
    fail("invalid_type", path);
  const length = lengthDescriptor.value as number;
  if (length > maximum) fail("limit_exceeded", path);
  for (const key of Reflect.ownKeys(entries)) {
    if (typeof key !== "string" || key === "length") continue;
    if (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length) fail("invalid_type", path);
    const descriptor = ownDescriptor(entries, key, path);
    if (!Object.hasOwn(descriptor, "value") || !descriptor.enumerable) fail("invalid_type", path);
  }
  for (let index = 0; index < length; index++) ownDescriptor(entries, String(index), path);
  return entries;
}

function enumValue<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  path: string,
): T[number] {
  if (typeof value !== "string" || hasLoneSurrogate(value) || !allowed.includes(value))
    fail("invalid_value", path);
  return value as T[number];
}

function opaque(
  value: unknown,
  expected: "assessment" | "target" | "either",
  path: string,
): string {
  if (typeof value !== "string" || value.length !== M4_LIMITS.opaqueReference)
    fail("invalid_value", path);
  if (!opaqueReference.test(value) || hasLoneSurrogate(value)) fail("invalid_value", path);
  if (expected === "assessment" && !value.startsWith("m41a_")) fail("invalid_value", path);
  if (expected === "target" && !value.startsWith("m41t_")) fail("invalid_value", path);
  return value;
}

function timestamp(value: unknown, path: string): string {
  if (
    typeof value !== "string" ||
    !normalizedUtcMilliseconds.test(value) ||
    hasLoneSurrogate(value)
  )
    fail("invalid_value", path);
  const parsed = safe(path, () => new Date(value));
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString() !== value) fail("invalid_value", path);
  return value;
}

function count(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > M4_LIMITS.count
  )
    fail("invalid_value", path);
  return Object.is(value, -0) ? 0 : value;
}

function codeArray<T extends readonly string[]>(
  value: unknown,
  path: string,
  allowed: T,
): T[number][] {
  const entries = denseArray(value, path, Math.min(M4_LIMITS.codes, allowed.length));
  const lengthDescriptor = ownDescriptor(entries, "length", path);
  const length = lengthDescriptor.value as number;
  const result: T[number][] = [];
  const seen = new Set<string>();
  for (let index = 0; index < length; index++) {
    const descriptor = ownDescriptor(entries, String(index), path);
    const item = enumValue(descriptor.value, allowed, `${path}[${index}]`);
    if (seen.has(item)) fail("invalid_value", `${path}[${index}]`);
    seen.add(item);
    result.push(item);
  }
  return result.sort();
}

function digest(value: unknown, path: string): string {
  if (typeof value !== "string" || !/^sha256:[a-f0-9]{64}$/.test(value))
    fail("invalid_value", path);
  return value;
}

function validateHandoffUnsafe(value: unknown, path: string): M4HandoffRecord {
  const input = plainObject(value, path);
  const keys = [
    "record_kind",
    "schema_version",
    "assessment_id",
    "target_ref",
    "created_at",
    "finding_codes",
    "limitation_codes",
  ] as const;
  closed(input, keys, path);
  if (field(input, "record_kind", path) !== M4_HANDOFF_RECORD_KIND)
    fail("invalid_value", `${path}.record_kind`);
  if (field(input, "schema_version", path) !== M4_SCHEMA_VERSION)
    fail("unsupported_version", `${path}.schema_version`);
  return {
    record_kind: M4_HANDOFF_RECORD_KIND,
    schema_version: M4_SCHEMA_VERSION,
    assessment_id: opaque(
      field(input, "assessment_id", path),
      "assessment",
      `${path}.assessment_id`,
    ),
    target_ref: opaque(field(input, "target_ref", path), "target", `${path}.target_ref`),
    created_at: timestamp(field(input, "created_at", path), `${path}.created_at`),
    finding_codes: codeArray(
      field(input, "finding_codes", path),
      `${path}.finding_codes`,
      M4_FINDING_CODES,
    ),
    limitation_codes: codeArray(
      field(input, "limitation_codes", path),
      `${path}.limitation_codes`,
      M4_LIMITATION_CODES,
    ),
  };
}

function validateRejectionUnsafe(value: unknown, path: string): M4RejectionRecord {
  const input = plainObject(value, path);
  const keys = [
    "record_kind",
    "schema_version",
    "assessment_id",
    "target_ref",
    "rejection_code",
    "category",
    "rejection_field",
    "count",
  ] as const;
  closed(input, keys, path);
  if (field(input, "record_kind", path) !== M4_REJECTION_RECORD_KIND)
    fail("invalid_value", `${path}.record_kind`);
  if (field(input, "schema_version", path) !== M4_SCHEMA_VERSION)
    fail("unsupported_version", `${path}.schema_version`);
  return {
    record_kind: M4_REJECTION_RECORD_KIND,
    schema_version: M4_SCHEMA_VERSION,
    assessment_id: opaque(
      field(input, "assessment_id", path),
      "assessment",
      `${path}.assessment_id`,
    ),
    target_ref: opaque(field(input, "target_ref", path), "target", `${path}.target_ref`),
    rejection_code: enumValue(
      field(input, "rejection_code", path),
      M4_REJECTION_CODES,
      `${path}.rejection_code`,
    ),
    category: enumValue(
      field(input, "category", path),
      M4_REJECTION_CATEGORIES,
      `${path}.category`,
    ),
    rejection_field: enumValue(
      field(input, "rejection_field", path),
      M4_REJECTION_FIELDS,
      `${path}.rejection_field`,
    ),
    count: count(field(input, "count", path), `${path}.count`),
  };
}

export function validateM4HandoffRecord(value: unknown): M4HandoffRecord {
  return safe("$", () => validateHandoffUnsafe(value, "$"));
}

export function validateM4RejectionRecord(value: unknown): M4RejectionRecord {
  return safe("$", () => validateRejectionUnsafe(value, "$"));
}

export function validateM4HandoffEnvelopeShape(value: unknown): M4HandoffEnvelopeShape {
  return safe("$", () => {
    const input = plainObject(value, "$");
    closed(input, ["record", "record_digest"], "$");
    return {
      record: validateHandoffUnsafe(field(input, "record", "$"), "$.record"),
      record_digest: digest(field(input, "record_digest", "$"), "$.record_digest"),
    };
  });
}

export function validateM4RejectionEnvelopeShape(value: unknown): M4RejectionEnvelopeShape {
  return safe("$", () => {
    const input = plainObject(value, "$");
    closed(input, ["record", "record_digest"], "$");
    return {
      record: validateRejectionUnsafe(field(input, "record", "$"), "$.record"),
      record_digest: digest(field(input, "record_digest", "$"), "$.record_digest"),
    };
  });
}

export interface M4HandoffEnvelopeShape {
  record: M4HandoffRecord;
  record_digest: string;
}
export interface M4RejectionEnvelopeShape {
  record: M4RejectionRecord;
  record_digest: string;
}

export function parseM4HandoffRecord(input: string | Uint8Array): M4HandoffRecord {
  return validateM4HandoffRecord(parseUniqueJson(input));
}

export function parseM4RejectionRecord(input: string | Uint8Array): M4RejectionRecord {
  return validateM4RejectionRecord(parseUniqueJson(input));
}
