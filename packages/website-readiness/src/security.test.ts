import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "./errors.js";
import { evaluateFixture } from "./evaluate.js";
import { FIXTURE_PROFILE } from "./fixture-profile.js";
import { createFixtureReport } from "./report.js";
import { validateWebsiteReadinessReportPayload } from "./validation.js";

const canary = `canary-${Math.random().toString(36).slice(2)}`;
const evaluated_at = "2026-07-14T12:00:00.000Z";

test("candidate canary rejects unknown evidence without leaking candidate data", () => {
  let error: unknown;
  try {
    validateWebsiteReadinessReportPayload({
      module_id: "website_readiness",
      schema_version: 1,
      assessment_id: "a",
      profile_id: "p",
      profile_version: 1,
      evaluated_at,
      state: "completed",
      limitations: [],
      [canary]: canary,
    });
  } catch (caught) {
    error = caught;
  }
  assert.equal(JSON.stringify(error).includes(canary), false);
  const evidence = FIXTURE_PROFILE.checks.map((check) => ({
    check_id: check.check_id,
    outcome: "pass" as const,
    captured_at: evaluated_at,
  }));
  assert.throws(
    () =>
      createFixtureReport({
        assessment_id: "fixture-assessment",
        evaluated_at,
        evidence: [...evidence, { check_id: canary, outcome: "pass", captured_at: evaluated_at }],
      }),
    (caught: unknown) =>
      caught instanceof WebsiteReadinessValidationError &&
      caught.code === "invalid_value" &&
      caught.path === `$.evidence[${evidence.length}].check_id` &&
      !caught.message.includes(canary),
  );
});

test("hostile profile candidates reject without source values", () => {
  const profile = { ...FIXTURE_PROFILE, toJSON: () => canary };
  assert.throws(
    () => evaluateFixture({ assessment_id: "a", evaluated_at, evidence: [], profile }),
    (caught: unknown) =>
      caught instanceof WebsiteReadinessValidationError &&
      caught.code === "invalid_value" &&
      caught.path === "$.profile" &&
      !caught.message.includes(canary),
  );
});
