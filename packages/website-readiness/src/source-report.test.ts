import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSourceRepository } from "@khanect/source-analysis";
import fc from "fast-check";
import { test } from "vite-plus/test";
import {
  SOURCE_REPORT_PROFILE_DIGEST,
  SOURCE_REPORT_PROFILE_ID,
  SOURCE_REPORT_RECORD_KIND,
  SOURCE_REPORT_SCHEMA_VERSION,
  canonicalSourceAnalysisReport,
  createSourceAnalysisReport,
  validateSourceAnalysisReportEnvelope,
  verifySourceAnalysisReportEnvelope,
} from "./source-report.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const VITE_FIXTURE = realpathSync(join(REPO_ROOT, "fixtures", "readiness", "sites", "vite"));
const ASSESSMENT = `assessment:sha256:${"a".repeat(64)}`;
const GOLDEN = join(REPO_ROOT, "fixtures", "readiness", "source-reports", "vite-v2.json");

function fixtureReport() {
  return createSourceAnalysisReport({
    assessment_id: ASSESSMENT,
    evaluated_at: "2026-07-15T00:00:00.000Z",
    source_analysis: analyzeSourceRepository({ root: VITE_FIXTURE }),
  });
}

test("source report v2 preserves explicit profile and remains unscored", () => {
  const envelope = fixtureReport();
  assert.equal(envelope.report.schema_version, SOURCE_REPORT_SCHEMA_VERSION);
  assert.equal(envelope.report.record_kind, SOURCE_REPORT_RECORD_KIND);
  assert.equal(envelope.report.profile_id, SOURCE_REPORT_PROFILE_ID);
  assert.equal(envelope.report.profile_digest, SOURCE_REPORT_PROFILE_DIGEST);
  assert.deepEqual(envelope.report.diagnostic_score, {
    value: null,
    reason: "source_analysis_preview_not_scored",
  });
  assert.equal(envelope.report.eligibility, "not_evaluated");
  assert.deepEqual(envelope.report.checks, []);
  assert.deepEqual(envelope.report.gates, []);
  assert.equal(envelope.report.limitations.includes("not_product_support"), true);
  assert.equal(Object.isFrozen(envelope), true);
  assert.equal(Object.isFrozen(envelope.report.source_analysis), true);
});

test("source report v2 static golden and digest remain pinned", () => {
  const expected = JSON.parse(readFileSync(GOLDEN, "utf8"));
  const actual = fixtureReport();
  assert.deepEqual(actual, expected);
  assert.equal(
    actual.report_digest,
    "sha256:8512505c937f2e230321b0b330fda8f9df9fef599d36bcee5e332eab97e4cf26",
  );
});

test("source report v2 canonical envelope roundtrips and detects every bound mutation", () => {
  const envelope = fixtureReport();
  assert.deepEqual(validateSourceAnalysisReportEnvelope(envelope), envelope);
  assert.equal(verifySourceAnalysisReportEnvelope(JSON.parse(JSON.stringify(envelope))), true);
  const canonical = canonicalSourceAnalysisReport(envelope.report);
  assert.equal(canonicalSourceAnalysisReport(JSON.parse(canonical)), canonical);
  assert.equal(
    verifySourceAnalysisReportEnvelope({
      ...envelope,
      report_digest: `sha256:${"0".repeat(64)}`,
    }),
    false,
  );
  assert.equal(
    verifySourceAnalysisReportEnvelope({
      ...envelope,
      report: { ...envelope.report, profile_id: "fixture-audit-v1" },
    }),
    false,
  );
  assert.equal(
    verifySourceAnalysisReportEnvelope({
      ...envelope,
      report: {
        ...envelope.report,
        source_analysis: {
          ...envelope.report.source_analysis,
          result_digest: `sha256:${"0".repeat(64)}`,
        },
      },
    }),
    false,
  );
  assert.equal(verifySourceAnalysisReportEnvelope({ ...envelope, extra: true }), false);
  assert.equal(verifySourceAnalysisReportEnvelope(new Proxy(envelope, {})), false);
});

test("source report v2 rejects accessors, inherited toJSON, malformed IDs, and timestamps", () => {
  const envelope = fixtureReport();
  const accessor = { ...envelope } as Record<string, unknown>;
  Object.defineProperty(accessor, "report_digest", {
    get: () => envelope.report_digest,
    enumerable: true,
  });
  assert.equal(verifySourceAnalysisReportEnvelope(accessor), false);
  assert.throws(() =>
    createSourceAnalysisReport({
      assessment_id: "raw-assessment",
      evaluated_at: "2026-07-15",
      source_analysis: envelope.report.source_analysis,
    }),
  );
  Object.defineProperty(Object.prototype, "toJSON", {
    value: () => ({ polluted: true }),
    configurable: true,
  });
  try {
    assert.equal(verifySourceAnalysisReportEnvelope(envelope), false);
  } finally {
    Reflect.deleteProperty(Object.prototype, "toJSON");
  }
});

test("source report v2 fixed-seed property preserves canonical and digest determinism", () => {
  const analysis = analyzeSourceRepository({ root: VITE_FIXTURE });
  const result = fc.check(
    fc.property(
      fc
        .array(fc.constantFrom(..."0123456789abcdef"), { minLength: 64, maxLength: 64 })
        .map((characters) => characters.join("")),
      (hex) => {
        const input = {
          assessment_id: `assessment:sha256:${hex}`,
          evaluated_at: "2026-07-15T00:00:00.000Z",
          source_analysis: analysis,
        };
        const first = createSourceAnalysisReport(input);
        const second = createSourceAnalysisReport(input);
        return (
          first.report_digest === second.report_digest &&
          canonicalSourceAnalysisReport(first.report) ===
            canonicalSourceAnalysisReport(second.report) &&
          verifySourceAnalysisReportEnvelope(first)
        );
      },
    ),
    { seed: 20260715, numRuns: 500 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 source-report=2`,
  );
});
