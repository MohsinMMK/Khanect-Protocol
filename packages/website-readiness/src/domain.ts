export const WEBSITE_READINESS_MODULE_ID = "website_readiness" as const;
export const WEBSITE_READINESS_SCHEMA_VERSION = 1 as const;
export const WEBSITE_READINESS_REPORT_RECORD_KIND = "website_readiness_report" as const;

export const ASSESSMENT_STATES = ["pending", "running", "completed", "blocked", "failed"] as const;
export const CHECK_OUTCOMES = [
  "pass",
  "fail",
  "warning",
  "unknown",
  "error",
  "not_applicable",
] as const;
export const EVIDENCE_TIERS = ["none", "self_reported", "static", "runtime", "external"] as const;
export const GATE_VERDICTS = [
  "pass",
  "fail",
  "blocked",
  "unknown",
  "error",
  "not_applicable",
] as const;
export const REMEDIATION_STATES = [
  "not_proposed",
  "proposed",
  "applied_local",
  "verified_local",
  "rejected",
] as const;

export type AssessmentState = (typeof ASSESSMENT_STATES)[number];
export type CheckOutcome = (typeof CHECK_OUTCOMES)[number];
export type EvidenceTier = (typeof EVIDENCE_TIERS)[number];
export type GateVerdict = (typeof GATE_VERDICTS)[number];
export type RemediationState = (typeof REMEDIATION_STATES)[number];

export interface AssessmentInput {
  module_id: typeof WEBSITE_READINESS_MODULE_ID;
  schema_version: typeof WEBSITE_READINESS_SCHEMA_VERSION;
  assessment_id: string;
  profile_id: string;
  profile_version: number;
  evaluated_at: string;
  state: AssessmentState;
}

export interface WebsiteReadinessReportPayload extends AssessmentInput {
  limitations: string[];
}

export interface WebsiteReadinessReportEnvelope {
  report: WebsiteReadinessReportPayload;
  report_digest: string;
}
