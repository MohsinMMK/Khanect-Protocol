import { fail, WebsiteReadinessValidationError } from "../errors.js";
import { buildM4HandoffEnvelope } from "./records.js";
import {
  M4_PROJECTION_LIMITS,
  M4_PROJECTION_VERSION,
  type M4HandoffProjectionPreview,
  type M4ProjectionItem,
} from "./projection-types.js";
import { m4TemplateForTrustedCode } from "./templates.js";
import type { M4HandoffEnvelope, M4HandoffRecord } from "./types.js";

function safe<T>(path: string, operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}

function shield<T extends object>(value: T): T {
  Object.defineProperty(value, "toJSON", {
    configurable: false,
    enumerable: false,
    value: undefined,
    writable: false,
  });
  return value;
}

function freeze<T>(value: T): T {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index++) freeze(value[index]);
  } else if (typeof value === "object" && value !== null) {
    for (const key of Object.keys(value)) freeze((value as Record<string, unknown>)[key]);
  }
  if (typeof value === "object" && value !== null) shield(value);
  return Object.freeze(value);
}

/** Copy trusted M4.1b values into a serialization-safe, independently frozen projection. */
function copyCodes<T extends string>(values: readonly T[]): readonly T[] {
  const result: T[] = [];
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (typeof value !== "string") fail("invalid_type", "$.record");
    result.push(value as T);
  }
  return result;
}

function copyEnvelope(value: M4HandoffEnvelope): M4HandoffEnvelope {
  const record: M4HandoffRecord = {
    record_kind: value.record.record_kind,
    schema_version: value.record.schema_version,
    assessment_id: value.record.assessment_id,
    target_ref: value.record.target_ref,
    created_at: value.record.created_at,
    finding_codes: copyCodes(value.record.finding_codes),
    limitation_codes: copyCodes(value.record.limitation_codes),
  };
  return freeze({ record, record_digest: value.record_digest });
}

function copyItem(template: M4ProjectionItem): M4ProjectionItem {
  return freeze({
    kind: template.kind,
    code: template.code,
    template_id: template.template_id,
    discovery_code: template.discovery_code,
    desired_state_code: template.desired_state_code,
    rerun_code: template.rerun_code,
    text: template.text,
  });
}

function assertUtf8ByteLimit(value: string, limit: number, path: string): void {
  if (Buffer.byteLength(value, "utf8") > limit) fail("limit_exceeded", path);
}

/** Internal-only byte-bound seam. It is never exported from the package root. */
export function validateM4ProjectionByteBoundsForTest(
  itemSerialized: string,
  projectionSerialized: string,
): void {
  assertUtf8ByteLimit(itemSerialized, M4_PROJECTION_LIMITS.itemBytes, "$.items");
  assertUtf8ByteLimit(projectionSerialized, M4_PROJECTION_LIMITS.projectionBytes, "$.projection");
}

function validateOutput(value: M4HandoffProjectionPreview): M4HandoffProjectionPreview {
  if (value.items.length > M4_PROJECTION_LIMITS.items) fail("limit_exceeded", "$.items");
  for (let index = 0; index < value.items.length; index++) {
    const item = value.items[index];
    if (!item) fail("invalid_type", "$.items");
    const serialized = JSON.stringify(item);
    if (typeof serialized !== "string") fail("invalid_type", "$.items");
    assertUtf8ByteLimit(serialized, M4_PROJECTION_LIMITS.itemBytes, "$.items");
  }
  assertUtf8ByteLimit(value.human_summary, M4_PROJECTION_LIMITS.projectionBytes, "$.projection");
  const serialized = JSON.stringify(value);
  if (typeof serialized !== "string") fail("invalid_type", "$.projection");
  assertUtf8ByteLimit(serialized, M4_PROJECTION_LIMITS.projectionBytes, "$.projection");
  return value;
}

/**
 * Internal trusted preview constructor. It accepts only M4.1b construction input;
 * raw records, wire envelopes, text, template IDs, locale, and parameter bags fail
 * before any projection can be created.
 */
export function createM4HandoffProjectionPreview(input: unknown): M4HandoffProjectionPreview {
  return safe("$.projection", () => {
    const trusted = buildM4HandoffEnvelope(input);
    const items: M4ProjectionItem[] = [];
    for (let index = 0; index < trusted.record.finding_codes.length; index++) {
      const code = trusted.record.finding_codes[index];
      if (!code) fail("invalid_value", "$.finding_codes");
      items.push(copyItem(m4TemplateForTrustedCode("finding", code)));
    }
    for (let index = 0; index < trusted.record.limitation_codes.length; index++) {
      const code = trusted.record.limitation_codes[index];
      if (!code) fail("invalid_value", "$.limitation_codes");
      items.push(copyItem(m4TemplateForTrustedCode("limitation", code)));
    }
    let human_summary = "";
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (!item) fail("invalid_value", "$.items");
      human_summary += `${index === 0 ? "" : "\n"}${item.text}`;
    }
    const preview = freeze({
      projection_version: M4_PROJECTION_VERSION,
      envelope: copyEnvelope(trusted),
      items,
      human_summary,
    });
    return validateOutput(preview);
  });
}
