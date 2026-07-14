import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { verifyWebsiteReadinessReportEnvelope } from "./index.js";
import { FIXTURE_PROFILE } from "./fixture-profile.js";
import { canonicalFixtureReport, createFixtureReport } from "./report.js";

const evaluated_at = "2026-07-14T12:00:00.000Z";
const evidence = FIXTURE_PROFILE.checks.map((check) => ({
  check_id: check.check_id,
  outcome: "pass" as const,
  captured_at: evaluated_at,
}));

test("fixture report uses A1 schema-specific envelope and excludes raw evidence", () => {
  const input = { assessment_id: "fixture-assessment", evaluated_at, evidence };
  const first = createFixtureReport(input);
  const second = createFixtureReport({ ...input, evidence: [...evidence].reverse() });
  assert.equal(first.report_digest, second.report_digest);
  assert.equal(canonicalFixtureReport(first.report), canonicalFixtureReport(second.report));
  assert.equal(verifyWebsiteReadinessReportEnvelope(first), true);
  assert.equal(JSON.stringify(first.report).includes(evaluated_at), true);
  assert.equal(JSON.stringify(first.report).includes("captured_at"), false);
  assert.equal(first.report.module_id, "website_readiness");
  assert.equal(first.report.schema_version, 1);
  assert.equal(first.report.profile_id, "fixture-audit-v1");
  assert.equal(first.report.limitations.includes("eligibility_pass"), true);
  const mutation = createFixtureReport({
    ...input,
    evidence: evidence.map((item) =>
      item.check_id.includes("security_baseline") ? { ...item, outcome: "fail" as const } : item,
    ),
  });
  assert.notEqual(first.report_digest, mutation.report_digest);
  assert.equal(mutation.report.limitations.includes("eligibility_non-passing"), true);
});

test("full closed envelope projects score, gates, freshness, metadata, findings, and actions", () => {
  const digest = `sha256:${"a".repeat(64)}`;
  const full = createFixtureReport({
    assessment_id: "fixture-full-report",
    evaluated_at,
    evidence: evidence.map((item, index) =>
      index === 0
        ? {
            ...item,
            evidence_id: "evidence-1",
            evidence_digest: digest,
            producer_version: "producer-1",
            config_version: "config-1",
          }
        : item.check_id.includes("security_baseline")
          ? { ...item, outcome: "fail" as const }
          : item,
    ),
  });
  assert.equal(full.report.kernel_version, 1);
  assert.equal(full.report.policy_version, 1);
  assert.equal(full.report.score_algorithm_id, "fixture-weighted-percent-v1");
  assert.equal(full.report.diagnostic_score.value < 100, true);
  assert.equal(
    full.report.gates.some((gate) => gate.verdict === "fail"),
    true,
  );
  const first = full.report.checks.find((check) => check.evidence_id === "evidence-1");
  assert.deepEqual(first?.evidence_digest, digest);
  assert.equal(first?.freshness, "fresh");
  assert.equal(
    full.report.checks.every(
      (check) => check.freshness === "fresh" || check.freshness === "unavailable",
    ),
    true,
  );
  assert.equal(
    full.report.findings.some((finding) => finding.gate_id === "security_baseline"),
    true,
  );
  assert.equal(full.report.next_actions.length > 0, true);
  assert.equal(full.report.lineage_digest, null);
  assert.equal(verifyWebsiteReadinessReportEnvelope(full), true);
});

test("findings use severity then ASCII deterministic ordering", () => {
  const mixed = createFixtureReport({
    assessment_id: "mixed",
    evaluated_at,
    evidence: evidence.map((item) =>
      item.check_id.includes("security_baseline")
        ? { ...item, outcome: "error" as const }
        : item.check_id.includes("scope_completeness")
          ? { ...item, outcome: "fail" as const }
          : item,
    ),
  });
  assert.equal(mixed.report.findings[0]?.severity, "critical");
  assert.equal(mixed.report.findings[1]?.severity, "major");
  assert.deepEqual(mixed.report.next_actions[0], {
    priority: 1,
    action_code: "review_security_baseline",
  });
  assert.deepEqual(mixed.report.next_actions[1], {
    priority: 2,
    action_code: "review_scope_completeness",
  });
});
