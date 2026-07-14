import {
  canonicalWebsiteReadinessReport,
  createWebsiteReadinessReportEnvelope,
  type WebsiteReadinessReportEnvelope,
  type WebsiteReadinessReportPayload,
} from "./index.js";
import { evaluateFixture, type FixtureEvaluationInput } from "./evaluate.js";
import { FIXTURE_SCORE_ALGORITHM_ID } from "./fixture-profile.js";

export type FixtureReportPayload = WebsiteReadinessReportPayload;
export type FixtureReportEnvelope = WebsiteReadinessReportEnvelope;

export function canonicalFixtureReport(report: FixtureReportPayload): string {
  return canonicalWebsiteReadinessReport(report);
}

/** A2 fixture projection. Raw evidence metadata is never emitted unless fresh. */
export function createFixtureReport(input: FixtureEvaluationInput): FixtureReportEnvelope {
  const evaluation = evaluateFixture(input);
  const ascii = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);
  const severity = { critical: 0, major: 1, minor: 2, info: 3 } as const;
  const findings = evaluation.findings
    .map((finding) => ({
      severity:
        finding.reason_code === "gate_blocked" || finding.reason_code === "gate_error"
          ? ("critical" as const)
          : ("major" as const),
      reason_code: finding.reason_code,
      gate_id: finding.gate_id,
      check_id: null,
    }))
    .sort(
      (left, right) =>
        severity[left.severity] - severity[right.severity] ||
        ascii(left.reason_code, right.reason_code) ||
        ascii(left.gate_id ?? "", right.gate_id ?? "") ||
        ascii(left.check_id ?? "", right.check_id ?? ""),
    );
  const next_actions = findings
    .map((finding, index) => ({
      priority: index + 1,
      action_code: `review_${finding.gate_id ?? "assessment"}`,
    }))
    .sort(
      (left, right) => left.priority - right.priority || ascii(left.action_code, right.action_code),
    );
  return createWebsiteReadinessReportEnvelope({
    module_id: "website_readiness",
    schema_version: 1,
    assessment_id: input.assessment_id,
    profile_id: evaluation.profile_id,
    profile_version: evaluation.profile_version,
    evaluated_at: evaluation.evaluated_at,
    state: "completed",
    kernel_version: 1,
    profile_digest: evaluation.profile_digest,
    policy_version: 1,
    score_algorithm_id: FIXTURE_SCORE_ALGORITHM_ID,
    eligibility: evaluation.eligibility,
    diagnostic_score: { value: evaluation.score, reason: evaluation.score_reason },
    checks: evaluation.checks,
    gates: evaluation.gates.map((gate) => ({
      gate_id: gate.gate_id,
      verdict: gate.verdict,
      reason_code: `gate_${gate.verdict}`,
    })),
    findings,
    limitations: [
      "fixture_only",
      "not_product_support",
      `eligibility_${evaluation.eligibility}`,
      ...evaluation.findings.map((finding) => `gate_${finding.gate_id}_${finding.reason_code}`),
    ],
    next_actions,
    lineage_digest: null,
  });
}
