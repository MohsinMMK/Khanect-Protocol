export const M4_SCHEMA_VERSION = 1 as const;
export const M4_HANDOFF_RECORD_KIND = "website_readiness_m4_handoff" as const;
export const M4_REJECTION_RECORD_KIND = "website_readiness_m4_rejection" as const;

export const M4_FINDING_CODES = [
  "evidence_unavailable",
  "manual_review_required",
  "policy_limited",
] as const;
export const M4_LIMITATION_CODES = [
  "no_live_verifier",
  "no_source_correlation",
  "private_contract_only",
] as const;
export const M4_REJECTION_CODES = [
  "admission_rejected",
  "prohibited_value",
  "uncertain_value",
] as const;
export const M4_REJECTION_CATEGORIES = [
  "closed_schema",
  "identifier",
  "prohibited_data",
  "validation",
] as const;
export const M4_REJECTION_FIELDS = [
  "record",
  "assessment_id",
  "target_ref",
  "created_at",
  "finding_codes",
  "limitation_codes",
  "record_digest",
  "schema_version",
] as const;

export type M4FindingCode = (typeof M4_FINDING_CODES)[number];
export type M4LimitationCode = (typeof M4_LIMITATION_CODES)[number];
export type M4RejectionCode = (typeof M4_REJECTION_CODES)[number];
export type M4RejectionCategory = (typeof M4_REJECTION_CATEGORIES)[number];
export type M4RejectionField = (typeof M4_REJECTION_FIELDS)[number];

/** Serialized references are pseudonymous/potentially identifying wire values. */
export type M4OpaqueReference = string;

/** Private runtime-only handles; structural typing alone never establishes issuance. */
export interface M4AssessmentReferenceHandle {
  readonly __m4_assessment_handle?: never;
}
export interface M4TargetReferenceHandle {
  readonly __m4_target_handle?: never;
}
export interface M4IssuedReferences {
  readonly assessment: M4AssessmentReferenceHandle;
  readonly target: M4TargetReferenceHandle;
}

export interface M4HandoffRecord {
  record_kind: typeof M4_HANDOFF_RECORD_KIND;
  schema_version: typeof M4_SCHEMA_VERSION;
  assessment_id: M4OpaqueReference;
  target_ref: M4OpaqueReference;
  created_at: string;
  finding_codes: readonly M4FindingCode[];
  limitation_codes: readonly M4LimitationCode[];
}

export interface M4RejectionRecord {
  record_kind: typeof M4_REJECTION_RECORD_KIND;
  schema_version: typeof M4_SCHEMA_VERSION;
  assessment_id: M4OpaqueReference;
  target_ref: M4OpaqueReference;
  rejection_code: M4RejectionCode;
  category: M4RejectionCategory;
  rejection_field: M4RejectionField;
  count: number;
}

export interface M4HandoffEnvelope {
  record: M4HandoffRecord;
  record_digest: string;
}

export interface M4RejectionEnvelope {
  record: M4RejectionRecord;
  record_digest: string;
}

/** Valid wire data says nothing about who minted its serialized references. */
export interface M4WireHandoffEnvelope {
  envelope: M4HandoffEnvelope;
  issuance_provenance: "unknown";
}
export interface M4WireRejectionEnvelope {
  envelope: M4RejectionEnvelope;
  issuance_provenance: "unknown";
}
