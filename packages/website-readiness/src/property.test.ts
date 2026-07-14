import assert from "node:assert/strict";
import fc from "fast-check";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "./errors.js";
import { evaluateFixture, scoreFixture } from "./evaluate.js";
import { FIXTURE_PROFILE, isBoundFixtureProfile } from "./fixture-profile.js";
import {
  canonicalWebsiteReadinessReport,
  createWebsiteReadinessReportEnvelope,
  validateAssessmentInput,
  verifyWebsiteReadinessReportEnvelope,
} from "./index.js";
import { canonicalFixtureReport, createFixtureReport } from "./report.js";

const evaluated_at = "2026-07-14T12:00:00.000Z";
const evidence = FIXTURE_PROFILE.checks.map((check) => ({
  check_id: check.check_id,
  outcome: "pass" as const,
  captured_at: evaluated_at,
}));
function check(property: fc.IProperty<unknown>): void {
  const result = fc.check(property, { seed: 20260714, numRuns: 500 });
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 fixture=1`,
  );
}
function sanitizedReject(run: () => unknown): boolean {
  try {
    run();
    return false;
  } catch (error) {
    return (
      error instanceof WebsiteReadinessValidationError &&
      error.message === `${error.code}:${error.path}` &&
      error.stack === undefined &&
      !("cause" in error)
    );
  }
}

test("fixture score property is bounded with fixed seed", () => {
  check(
    fc.property(
      fc.array(
        fc.record({
          outcome: fc.constantFrom("pass", "warning", "fail", "unknown", "error", "not_applicable"),
          weight: fc.integer({ min: 0, max: 100 }),
        }),
        { maxLength: 32 },
      ),
      (items) => {
        const score = scoreFixture(
          items.map((item) => ({ outcome: item.outcome, weight: item.weight })),
        ).score;
        return Number.isInteger(score) && score >= 0 && score <= 100;
      },
    ),
  );
});

test("fixture properties preserve gate authorization, caller order, canonical bytes, and digest mutation", () => {
  const required = evidence.filter(
    (item) =>
      !item.check_id.includes("optional_diagnostic") && !item.check_id.includes("applicability"),
  );
  check(
    fc.property(
      fc.integer({ min: 0, max: required.length - 1 }),
      fc.shuffledSubarray(evidence, { minLength: evidence.length, maxLength: evidence.length }),
      (index, shuffled) => {
        const failed = evidence.map((item) =>
          item.check_id === required[index]?.check_id
            ? { ...item, outcome: "fail" as const }
            : item,
        );
        const result = evaluateFixture({
          assessment_id: "property",
          evaluated_at,
          evidence: failed,
        });
        if (result.eligibility === "pass") return false;
        const left = createFixtureReport({
          assessment_id: "order",
          evaluated_at,
          evidence: shuffled,
        });
        const right = createFixtureReport({
          assessment_id: "order",
          evaluated_at,
          evidence: [...shuffled].reverse(),
        });
        return (
          left.report_digest === right.report_digest &&
          canonicalFixtureReport(left.report) ===
            canonicalFixtureReport(JSON.parse(JSON.stringify(left.report)))
        );
      },
    ),
  );
});

test("fixed-seed properties reject versions/fields and preserve insertion and report roundtrips", () => {
  check(
    fc.property(
      fc.integer({ min: 2, max: 1000 }),
      fc.constantFrom("extra", "unknown", "canary"),
      (version, field) => {
        const base = {
          module_id: "website_readiness",
          schema_version: 1,
          assessment_id: "a",
          profile_id: "p",
          profile_version: 1,
          evaluated_at,
          state: "completed",
        };
        const profile = { ...FIXTURE_PROFILE, profile_version: version };
        return (
          sanitizedReject(() => validateAssessmentInput({ ...base, schema_version: version })) &&
          sanitizedReject(() => validateAssessmentInput({ ...base, [field]: field })) &&
          !isBoundFixtureProfile(profile)
        );
      },
    ),
  );
  check(
    fc.property(
      fc.shuffledSubarray(evidence, { minLength: evidence.length, maxLength: evidence.length }),
      (shuffled) => {
        const envelope = createFixtureReport({
          assessment_id: "roundtrip",
          evaluated_at,
          evidence: shuffled,
        });
        const reordered = Object.fromEntries(Object.entries(envelope.report).reverse());
        const parsed = JSON.parse(JSON.stringify(envelope));
        return (
          canonicalWebsiteReadinessReport(envelope.report) ===
            canonicalWebsiteReadinessReport(reordered) &&
          canonicalFixtureReport(envelope.report) === canonicalFixtureReport(parsed.report) &&
          verifyWebsiteReadinessReportEnvelope(parsed)
        );
      },
    ),
  );
});

test("named mutations and generated invalid evaluator/scorer/profile candidates stay sanitized", () => {
  const report = createFixtureReport({ assessment_id: "mutation", evaluated_at, evidence });
  for (const [name, value] of [
    ["diagnostic_score", { value: 99, reason: null }],
    ["eligibility", "non-passing"],
    ["limitations", ["fixture_only", "changed"]],
    ["next_actions", [{ priority: 1, action_code: "review_changed" }]],
  ] as const) {
    const mutated = createWebsiteReadinessReportEnvelope({ ...report.report, [name]: value });
    assert.notEqual(mutated.report_digest, report.report_digest, name);
  }
  check(
    fc.property(
      fc.oneof(
        fc.integer({ max: -1 }),
        fc.double({ noNaN: true, min: 0.1, max: 0.9 }),
        fc.constant("bad"),
      ),
      (weight) =>
        sanitizedReject(() => scoreFixture([{ outcome: "pass", weight } as never])) &&
        sanitizedReject(() =>
          evaluateFixture({
            assessment_id: "a",
            evaluated_at,
            evidence: [{ check_id: "unknown", outcome: "pass" }] as never,
          }),
        ) &&
        !isBoundFixtureProfile({ ...FIXTURE_PROFILE, unknown: weight }),
    ),
  );
});
