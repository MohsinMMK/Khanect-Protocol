import type { M4FindingCode, M4HandoffEnvelope, M4LimitationCode } from "./types.js";

export const M4_PROJECTION_VERSION = 1 as const;

export const M4_HUMAN_TEMPLATE_IDS = [
  "m41c.finding.evidence-unavailable.v1",
  "m41c.finding.manual-review-required.v1",
  "m41c.finding.policy-limited.v1",
  "m41c.limitation.no-live-verifier.v1",
  "m41c.limitation.no-source-correlation.v1",
  "m41c.limitation.private-contract-only.v1",
] as const;

export const M4_DISCOVERY_CODES = [
  "evidence_availability_review",
  "manual_review",
  "policy_scope_review",
  "live_verifier_availability_review",
  "source_context_review",
  "support_status_review",
] as const;

export const M4_DESIRED_STATE_CODES = [
  "evidence_available",
  "manual_review_complete",
  "policy_scope_confirmed",
  "live_evidence_available",
  "source_context_available",
  "support_status_explicit",
] as const;

export const M4_RERUN_CODES = [
  "after_evidence_update",
  "after_manual_review",
  "after_policy_update",
  "when_live_verifier_available",
  "after_source_context_update",
  "after_capability_update",
] as const;

export type M4ProjectionKind = "finding" | "limitation";
export type M4HumanTemplateId = (typeof M4_HUMAN_TEMPLATE_IDS)[number];
export type M4DiscoveryCode = (typeof M4_DISCOVERY_CODES)[number];
export type M4DesiredStateCode = (typeof M4_DESIRED_STATE_CODES)[number];
export type M4RerunCode = (typeof M4_RERUN_CODES)[number];
export type M4ProjectionCode = M4FindingCode | M4LimitationCode;

/** Static catalog data only; no caller text, parameters, or delivery state exists here. */
export interface M4ProjectionItem {
  readonly kind: M4ProjectionKind;
  readonly code: M4ProjectionCode;
  readonly template_id: M4HumanTemplateId;
  readonly discovery_code: M4DiscoveryCode;
  readonly desired_state_code: M4DesiredStateCode;
  readonly rerun_code: M4RerunCode;
  readonly text: string;
}

/** Private English-only observation-summary preview, not a delivered handoff. */
export interface M4HandoffProjectionPreview {
  readonly projection_version: typeof M4_PROJECTION_VERSION;
  readonly envelope: M4HandoffEnvelope;
  readonly items: readonly M4ProjectionItem[];
  readonly human_summary: string;
}

export const M4_PROJECTION_LIMITS = {
  items: 6,
  templateIdBytes: 96,
  textBytes: 256,
  itemBytes: 1024,
  projectionBytes: 6144,
} as const;
