import { types } from "node:util";
import {
  ASSESSMENT_STATES,
  CHECK_OUTCOMES,
  EVIDENCE_TIERS,
  GATE_VERDICTS,
  REMEDIATION_STATES,
  WEBSITE_READINESS_MODULE_ID,
  WEBSITE_READINESS_SCHEMA_VERSION,
  type AssessmentInput,
  type WebsiteReadinessReportEnvelope,
  type WebsiteReadinessReportPayload,
} from "./domain.js";
import { WebsiteReadinessValidationError, fail } from "./errors.js";

export const LIMITS = {
  id: 128,
  code: 128,
  parameter: 1024,
  checks: 1000,
  gates: 64,
  evidenceRefs: 4096,
  findingsActions: 2048,
  parentRefs: 256,
  ttlSeconds: 31_536_000,
} as const;

const normalizedUtcMilliseconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ascii = /^[\x20-\x7e]+$/;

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

function descriptors(value: object, path: string): DescriptorMap {
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  const result = safe(path, () => Object.getOwnPropertyDescriptors(value));
  for (const key of Reflect.ownKeys(result)) {
    if (typeof key !== "string") fail("invalid_type", path);
    const descriptor = result[key];
    if (!descriptor || "get" in descriptor || "set" in descriptor) fail("invalid_type", path);
    if (hasLoneSurrogate(key) || key === "toJSON") fail("invalid_type", path);
  }
  return result;
}

function plainObject(value: unknown, path: string): DescriptorMap {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    fail("invalid_type", path);
  if (safe(path, () => types.isProxy(value))) fail("invalid_type", path);
  if (safe(path, () => Object.getPrototypeOf(value)) !== Object.prototype)
    fail("invalid_type", path);
  if (safe(path, () => "toJSON" in value)) fail("invalid_type", path);
  return descriptors(value, path);
}

function closed(value: DescriptorMap, required: readonly string[], path: string): void {
  for (const key of Object.keys(value)) if (!required.includes(key)) fail("unknown_field", path);
  for (const key of required) if (!(key in value)) fail("missing_field", `${path}.${key}`);
}

function field(value: DescriptorMap, key: string, path: string): unknown {
  const descriptor = value[key];
  if (!descriptor || !("value" in descriptor)) fail("missing_field", `${path}.${key}`);
  return descriptor.value;
}

function assertDenseArray(value: unknown, path: string, maximum: number): DescriptorMap {
  if (!Array.isArray(value) || safe(path, () => Object.getPrototypeOf(value)) !== Array.prototype)
    fail("invalid_type", path);
  if (safe(path, () => "toJSON" in value)) fail("invalid_type", path);
  const entries = descriptors(value, path);
  const lengthDescriptor = entries.length;
  if (
    !lengthDescriptor ||
    !Number.isSafeInteger(lengthDescriptor.value) ||
    lengthDescriptor.value < 0
  )
    fail("invalid_type", path);
  const length = lengthDescriptor.value as number;
  if (length > maximum) fail("limit_exceeded", path);
  const allowed = new Set<string>(["length"]);
  for (let index = 0; index < length; index++) allowed.add(String(index));
  for (const key of Object.keys(entries)) if (!allowed.has(key)) fail("invalid_type", path);
  for (let index = 0; index < length; index++) {
    const descriptor = entries[String(index)];
    if (!descriptor || !("value" in descriptor)) fail("invalid_type", path);
  }
  return entries;
}

function boundedAscii(value: unknown, path: string, maximum = LIMITS.id): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > maximum ||
    !ascii.test(value) ||
    hasLoneSurrogate(value)
  )
    fail("invalid_value", path);
  return value;
}

function unicodeString(value: unknown, path: string, maximum = LIMITS.parameter): string {
  if (typeof value !== "string" || value.length > maximum || hasLoneSurrogate(value))
    fail("invalid_value", path);
  return value;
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

function integer(value: unknown, path: string, maximum: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > maximum)
    fail("invalid_value", path);
  return Object.is(value, -0) ? 0 : value;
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

function stringArray(value: unknown, path: string, maximum: number): string[] {
  const entries = assertDenseArray(value, path, maximum);
  const length = entries.length?.value as number;
  const result: string[] = [];
  for (let index = 0; index < length; index++)
    result.push(unicodeString(entries[String(index)]?.value, `${path}[${index}]`));
  return result;
}

function validateAssessmentInputUnsafe(value: unknown): AssessmentInput {
  const input = plainObject(value, "$");
  const keys = [
    "module_id",
    "schema_version",
    "assessment_id",
    "profile_id",
    "profile_version",
    "evaluated_at",
    "state",
  ] as const;
  closed(input, keys, "$");
  if (field(input, "module_id", "$") !== WEBSITE_READINESS_MODULE_ID)
    fail("invalid_value", "$.module_id");
  if (field(input, "schema_version", "$") !== WEBSITE_READINESS_SCHEMA_VERSION)
    fail("unsupported_version", "$.schema_version");
  return {
    module_id: WEBSITE_READINESS_MODULE_ID,
    schema_version: WEBSITE_READINESS_SCHEMA_VERSION,
    assessment_id: boundedAscii(field(input, "assessment_id", "$"), "$.assessment_id"),
    profile_id: boundedAscii(field(input, "profile_id", "$"), "$.profile_id"),
    profile_version: integer(
      field(input, "profile_version", "$"),
      "$.profile_version",
      Number.MAX_SAFE_INTEGER,
    ),
    evaluated_at: timestamp(field(input, "evaluated_at", "$"), "$.evaluated_at"),
    state: enumValue(field(input, "state", "$"), ASSESSMENT_STATES, "$.state"),
  };
}

export function validateAssessmentInput(value: unknown): AssessmentInput {
  return safe("$", () => validateAssessmentInputUnsafe(value));
}

export function validateWebsiteReadinessReportPayload(
  value: unknown,
): WebsiteReadinessReportPayload {
  return safe("$", () => {
    const input = plainObject(value, "$");
    const keys = [
      "module_id",
      "schema_version",
      "assessment_id",
      "profile_id",
      "profile_version",
      "evaluated_at",
      "state",
      "limitations",
    ] as const;
    closed(input, keys, "$");
    const assessment = validateAssessmentInputUnsafe({
      module_id: field(input, "module_id", "$"),
      schema_version: field(input, "schema_version", "$"),
      assessment_id: field(input, "assessment_id", "$"),
      profile_id: field(input, "profile_id", "$"),
      profile_version: field(input, "profile_version", "$"),
      evaluated_at: field(input, "evaluated_at", "$"),
      state: field(input, "state", "$"),
    });
    return {
      ...assessment,
      limitations: stringArray(
        field(input, "limitations", "$"),
        "$.limitations",
        LIMITS.findingsActions,
      ),
    };
  });
}

export function validateWebsiteReadinessReportEnvelope(
  value: unknown,
): WebsiteReadinessReportEnvelope {
  return safe("$", () => {
    const input = plainObject(value, "$");
    closed(input, ["report", "report_digest"], "$");
    const report_digest = field(input, "report_digest", "$");
    if (typeof report_digest !== "string" || !/^sha256:[a-f0-9]{64}$/.test(report_digest))
      fail("invalid_value", "$.report_digest");
    return {
      report: validateWebsiteReadinessReportPayload(field(input, "report", "$")),
      report_digest,
    };
  });
}

export const CLOSED_ENUMS = {
  ASSESSMENT_STATES,
  CHECK_OUTCOMES,
  EVIDENCE_TIERS,
  GATE_VERDICTS,
  REMEDIATION_STATES,
} as const;
