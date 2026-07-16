import { type M4HandoffRecord, type M4RejectionRecord } from "./types.js";
import { validateM4HandoffRecord, validateM4RejectionRecord } from "./validation.js";

/** Fresh allowlist projection; raw values never enter this module's output. */
export function projectM4HandoffRecord(value: unknown): M4HandoffRecord {
  const admitted = validateM4HandoffRecord(value);
  return {
    record_kind: admitted.record_kind,
    schema_version: admitted.schema_version,
    assessment_id: admitted.assessment_id,
    target_ref: admitted.target_ref,
    created_at: admitted.created_at,
    finding_codes: [...admitted.finding_codes],
    limitation_codes: [...admitted.limitation_codes],
  };
}

/** Typed rejection contains only already-admitted classification metadata. */
export function createM4RejectionRecord(value: unknown): M4RejectionRecord {
  const admitted = validateM4RejectionRecord(value);
  return {
    record_kind: admitted.record_kind,
    schema_version: admitted.schema_version,
    assessment_id: admitted.assessment_id,
    target_ref: admitted.target_ref,
    rejection_code: admitted.rejection_code,
    category: admitted.category,
    rejection_field: admitted.rejection_field,
    count: admitted.count,
  };
}
