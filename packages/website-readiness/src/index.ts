import type { WebsiteReadinessReportEnvelope, WebsiteReadinessReportPayload } from "./domain.js";
import { canonicalizeReportPayload, reportDigest } from "./internal/canonical.js";
import {
  validateWebsiteReadinessReportEnvelope,
  validateWebsiteReadinessReportPayload,
} from "./validation.js";

export {
  ASSESSMENT_STATES,
  CHECK_OUTCOMES,
  EVIDENCE_TIERS,
  GATE_VERDICTS,
  REMEDIATION_STATES,
  WEBSITE_READINESS_MODULE_ID,
  WEBSITE_READINESS_REPORT_RECORD_KIND,
  WEBSITE_READINESS_SCHEMA_VERSION,
  type AssessmentInput,
  type AssessmentState,
  type CheckOutcome,
  type EvidenceTier,
  type GateVerdict,
  type RemediationState,
  type WebsiteReadinessReportEnvelope,
  type WebsiteReadinessReportPayload,
} from "./domain.js";
export { WebsiteReadinessValidationError, type WebsiteReadinessErrorCode } from "./errors.js";
export {
  CLOSED_ENUMS,
  LIMITS,
  validateAssessmentInput,
  validateWebsiteReadinessReportEnvelope,
  validateWebsiteReadinessReportPayload,
} from "./validation.js";

export const WEBSITE_READINESS_DESCRIPTOR = {
  name: "@khanect/website-readiness",
  summary: "private website readiness validation and report-integrity kernel",
  layer: "private package",
  mockSafe: true,
} as const;

export function describeWebsiteReadiness(): typeof WEBSITE_READINESS_DESCRIPTOR {
  return WEBSITE_READINESS_DESCRIPTOR;
}

export function createWebsiteReadinessReportEnvelope(
  value: unknown,
): WebsiteReadinessReportEnvelope {
  const report = validateWebsiteReadinessReportPayload(value);
  return { report, report_digest: reportDigest(report) };
}

export function verifyWebsiteReadinessReportEnvelope(value: unknown): boolean {
  try {
    const envelope = validateWebsiteReadinessReportEnvelope(value);
    return reportDigest(envelope.report) === envelope.report_digest;
  } catch {
    return false;
  }
}

export function canonicalWebsiteReadinessReport(value: unknown): string {
  return canonicalizeReportPayload(value as WebsiteReadinessReportPayload);
}
