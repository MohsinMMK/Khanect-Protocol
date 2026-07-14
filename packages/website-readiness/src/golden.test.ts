import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "./errors.js";
import { evaluateFixture, type FixtureEvaluationInput } from "./evaluate.js";
import { parseUniqueJson, RAW_JSON_LIMITS } from "./internal/raw-json.js";
import { FIXTURE_PROFILE_DIGEST, isBoundFixtureProfile } from "./fixture-profile.js";
import { createFixtureReport } from "./report.js";
import { createWebsiteReadinessReportEnvelope } from "./index.js";
import { validateAssessmentInput } from "./validation.js";

const fixtureRoot = new URL("../../../fixtures/readiness/policies/", import.meta.url);
function read<T>(relative: string): T {
  return parseUniqueJson(readFileSync(new URL(relative, fixtureRoot), "utf8")) as T;
}
function readRaw(relative: string): string {
  return readFileSync(new URL(relative, fixtureRoot), "utf8");
}

test("reviewed static golden matrix has one input and one static expectation per case", () => {
  const profile = read<{ profile: unknown; canonical_digest: string }>(
    "profile/fixture-audit-v1.json",
  );
  assert.equal(isBoundFixtureProfile(profile.profile), true);
  assert.equal(profile.canonical_digest, FIXTURE_PROFILE_DIGEST);
  const manifest = read<{
    cases: Array<{
      id: string;
      operation: "report" | "assessment_error" | "profile_error" | "raw_error";
      input: string;
      expected_report?: string;
      expected_error?: string;
    }>;
  }>("manifest.json");
  const expectedIds = [
    "all-pass-score-100",
    "score-100-policy-blocked",
    "low-score-all-gates-pass",
    "required-warning-unknown",
    "missing-evidence-unknown",
    "stale-evidence-unknown",
    "future-evidence-unknown",
    "invalid-timestamp-evidence-unknown",
    "tool-error",
    "confirmed-fail",
    "valid-na",
    "invalid-na-unknown",
    "ordering-permutation-a",
    "ordering-permutation-b",
    "unsupported-schema-version",
    "unsupported-profile",
    "unknown-enum",
    "unknown-field",
    "non-normalized-evaluated-at",
    "duplicate-equal",
    "duplicate-different",
    "duplicate-nested",
    "duplicate-escaped",
  ];
  assert.deepEqual(
    manifest.cases.map((item) => item.id),
    expectedIds,
  );
  for (const item of manifest.cases) {
    assert.notEqual(Boolean(item.expected_report), Boolean(item.expected_error), item.id);
    if (item.operation === "report") {
      assert.ok(item.expected_report, item.id);
      const input = read<FixtureEvaluationInput>(item.input);
      const actual = createFixtureReport(input);
      const expected = read<{ report: unknown; report_digest: string }>(item.expected_report);
      assert.deepEqual(actual, expected, item.id);
      assert.equal(
        expected.report_digest,
        createWebsiteReadinessReportEnvelope(expected.report).report_digest,
        `${item.id}: static digest`,
      );
      assert.equal(actual.report_digest, expected.report_digest, `${item.id}: evaluator digest`);
      continue;
    }
    assert.ok(item.expected_error, item.id);
    const expected = read<{ code: string; path: string }>(item.expected_error);
    assert.throws(
      () => {
        if (item.operation === "assessment_error")
          validateAssessmentInput(read<unknown>(item.input));
        else if (item.operation === "profile_error")
          evaluateFixture(read<FixtureEvaluationInput>(item.input));
        else parseUniqueJson(readRaw(item.input));
      },
      (error: unknown) =>
        error instanceof WebsiteReadinessValidationError &&
        error.code === expected.code &&
        error.path === expected.path,
      item.id,
    );
  }
});

test("addendum override: generated raw limit cases remain outside static golden fixtures", () => {
  const expect = (raw: string, code: string, path = "$") =>
    assert.throws(
      () => parseUniqueJson(raw),
      (error: unknown) =>
        error instanceof WebsiteReadinessValidationError &&
        error.code === code &&
        error.path === path,
    );
  expect(" ".repeat(RAW_JSON_LIMITS.bytes + 1), "limit_exceeded");
  expect(
    `${"[".repeat(RAW_JSON_LIMITS.depth + 1)}0${"]".repeat(RAW_JSON_LIMITS.depth + 1)}`,
    "limit_exceeded",
    `$${"[0]".repeat(RAW_JSON_LIMITS.depth + 1)}`,
  );
  expect(
    `[${Array.from({ length: RAW_JSON_LIMITS.tokens }, () => "0").join(",")}]`,
    "limit_exceeded",
    `$[${RAW_JSON_LIMITS.tokens - 1}]`,
  );
  expect(
    `{"x":"${"a".repeat(RAW_JSON_LIMITS.decodedStringCodeUnits + 1)}"}`,
    "limit_exceeded",
    "$.*",
  );
});

test("ordering permutations produce identical full envelope and digest", () => {
  const left = createFixtureReport(
    read<FixtureEvaluationInput>("inputs/ordering-permutation-a.json"),
  );
  const right = createFixtureReport(
    read<FixtureEvaluationInput>("inputs/ordering-permutation-b.json"),
  );
  assert.deepEqual(right, left);
  assert.equal(right.report_digest, left.report_digest);
});
