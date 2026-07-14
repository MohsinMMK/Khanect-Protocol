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
export interface WebsiteReadinessDiagnosticScore {
  value: number;
  reason: string | null;
}
export interface WebsiteReadinessReportCheck {
  check_id: string;
  outcome: CheckOutcome;
  freshness: "fresh" | "unavailable";
  reason_code: string;
  evidence_id: string | null;
  evidence_digest: string | null;
}
export interface WebsiteReadinessReportGate {
  gate_id: string;
  verdict: GateVerdict;
  reason_code: string;
}
export interface WebsiteReadinessReportFinding {
  severity: "critical" | "major" | "minor" | "info";
  reason_code: string;
  gate_id: string | null;
  check_id: string | null;
}
export interface WebsiteReadinessReportAction {
  priority: number;
  action_code: string;
}

export interface WebsiteReadinessReportPayload extends AssessmentInput {
  kernel_version: 1;
  profile_digest: string;
  policy_version: 1;
  score_algorithm_id: "fixture-weighted-percent-v1";
  eligibility: "pass" | "non-passing";
  diagnostic_score: WebsiteReadinessDiagnosticScore;
  checks: WebsiteReadinessReportCheck[];
  gates: WebsiteReadinessReportGate[];
  findings: WebsiteReadinessReportFinding[];
  limitations: string[];
  next_actions: WebsiteReadinessReportAction[];
  lineage_digest: string | null;
}
export interface WebsiteReadinessReportEnvelope {
  report: WebsiteReadinessReportPayload;
  report_digest: string;
}
