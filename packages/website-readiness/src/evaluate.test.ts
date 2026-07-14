import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import {
  FIXTURE_GATE_IDS,
  FIXTURE_PROFILE,
  FIXTURE_PROFILE_DIGEST,
  isBoundFixtureProfile,
} from "./fixture-profile.js";
import { parseUniqueJson } from "./internal/raw-json.js";
import { evaluateFixture, scoreFixture } from "./evaluate.js";

const evaluated_at = "2026-07-14T12:00:00.000Z";
const passingEvidence = FIXTURE_PROFILE.checks.map((check) => ({
  check_id: check.check_id,
  outcome: "pass" as const,
  captured_at: evaluated_at,
}));

test("committed static profile parses uniquely, matches frozen runtime profile, and pins digest", () => {
  const raw = readFileSync(
    new URL("../../../fixtures/readiness/policies/profile/fixture-audit-v1.json", import.meta.url),
    "utf8",
  );
  const parsed = parseUniqueJson(raw) as { profile: unknown; canonical_digest: string };
  assert.deepEqual(parsed.profile, FIXTURE_PROFILE);
  assert.equal(parsed.canonical_digest, FIXTURE_PROFILE_DIGEST);
  assert.equal(Object.isFrozen(FIXTURE_PROFILE), true);
  assert.equal(isBoundFixtureProfile(parsed.profile), true);
  assert.equal(isBoundFixtureProfile({ ...FIXTURE_PROFILE, profile_id: "fixture-audit-v1" }), true);
  assert.equal(
    isBoundFixtureProfile({ ...FIXTURE_PROFILE, checks: [...FIXTURE_PROFILE.checks].slice(1) }),
    false,
  );
});

test("fixture gate identifiers are frozen", () => {
  assert.equal(Object.isFrozen(FIXTURE_GATE_IDS), true);
  assert.throws(() => (FIXTURE_GATE_IDS as unknown as string[]).push("canary"), TypeError);
  assert.equal(FIXTURE_GATE_IDS.length, 9);
});

test("fixture profile is exact bound non-product composition", () => {
  assert.equal(FIXTURE_PROFILE.gates.length, 9);
  assert.equal(FIXTURE_PROFILE_DIGEST.startsWith("sha256:"), true);
  assert.equal(
    evaluateFixture({ assessment_id: "a", evaluated_at, evidence: passingEvidence }).score,
    100,
  );
  const altered = { ...FIXTURE_PROFILE, checks: FIXTURE_PROFILE.checks.slice(1) };
  assert.throws(
    () =>
      evaluateFixture({
        assessment_id: "a",
        evaluated_at,
        evidence: passingEvidence,
        profile: altered,
      }),
    /invalid_value:\$\.profile/,
  );
});

test("freshness, precedence, warning and N/A are pure and deterministic", () => {
  const failed = passingEvidence.map((item) =>
    item.check_id.includes("security_baseline") ? { ...item, outcome: "fail" as const } : item,
  );
  const result = evaluateFixture({
    assessment_id: "a",
    evaluated_at,
    evidence: failed,
    blocked_gates: ["security_baseline"],
  });
  assert.equal(
    result.gates.find((gate) => gate.gate_id === "security_baseline")?.verdict,
    "blocked",
  );
  const warning = passingEvidence.map((item) =>
    item.check_id.includes("scope_completeness") ? { ...item, outcome: "warning" as const } : item,
  );
  assert.equal(
    evaluateFixture({ assessment_id: "a", evaluated_at, evidence: warning }).gates.find(
      (gate) => gate.gate_id === "scope_completeness",
    )?.verdict,
    "unknown",
  );
  const unavailable = passingEvidence.map((item) =>
    item.check_id.includes("evidence_integrity") ? { ...item, captured_at: "bad" } : item,
  );
  assert.equal(
    evaluateFixture({ assessment_id: "a", evaluated_at, evidence: unavailable }).gates[0]?.verdict,
    "unknown",
  );
  const notApplicable = passingEvidence.map((item) =>
    item.check_id === "fixture.remediation_safety.required"
      ? { ...item, outcome: "not_applicable" as const }
      : item,
  );
  assert.equal(
    evaluateFixture({ assessment_id: "a", evaluated_at, evidence: notApplicable }).gates.find(
      (gate) => gate.gate_id === "remediation_safety",
    )?.verdict,
    "not_applicable",
  );
});

test("evidence and scorer reject policy-only blocked outcome", () => {
  assert.throws(
    () =>
      evaluateFixture({
        assessment_id: "a",
        evaluated_at,
        evidence: [
          { check_id: "fixture.evidence_integrity.required", outcome: "blocked" },
        ] as never,
      }),
    /invalid_value:\$\.evidence\[0\]\.outcome/,
  );
  assert.throws(
    () => scoreFixture([{ outcome: "blocked", weight: 1 }] as never),
    /invalid_value:\$\[0\]\.outcome/,
  );
});

test("scorer rejects invalid dense items with deterministic code and path", () => {
  for (const value of [
    [{ outcome: "pass", weight: -1 }],
    [{ outcome: "pass", weight: 0.5 }],
    [{ outcome: "bogus", weight: 1 }],
  ]) {
    assert.throws(() => scoreFixture(value as never), /invalid_value:\$\[0\]\.(weight|outcome)/);
  }
});

test("profile binding rejects same-id mutations and hostile candidates", () => {
  const base = structuredClone(FIXTURE_PROFILE) as unknown as Record<string, unknown>;
  const candidates: unknown[] = [
    { ...base, profile_version: 2 },
    {
      ...base,
      checks: (base.checks as Array<Record<string, unknown>>).map((check, index) =>
        index === 0 ? { ...check, weight: 2 } : check,
      ),
    },
    {
      ...base,
      checks: (base.checks as Array<Record<string, unknown>>).map((check, index) =>
        index === 0 ? { ...check, ttl_seconds: 2 } : check,
      ),
    },
    { ...base, unknown: true },
    {
      ...base,
      toJSON() {
        return base;
      },
    },
    new Proxy(base, {}),
  ];
  const sparse = [...(base.gates as string[])];
  delete sparse[1];
  candidates.push({ ...base, gates: sparse });
  for (const candidate of candidates) assert.equal(isBoundFixtureProfile(candidate), false);
});

test("evaluator rejects hostile closed inputs without retaining source data", () => {
  const canary = `canary-${Math.random().toString(36).slice(2)}`;
  const cases: Array<[unknown, string]> = [
    [{ assessment_id: "a", evaluated_at, evidence: [], unknown: canary }, "unknown_field:$"],
    [
      {
        assessment_id: "a",
        evaluated_at,
        evidence: [
          { check_id: "fixture.evidence_integrity.required", outcome: "pass", extra: canary },
        ],
      },
      "unknown_field:$.evidence[0]",
    ],
    [
      { assessment_id: "a", evaluated_at, evidence: [{ check_id: canary, outcome: "pass" }] },
      "invalid_value:$.evidence[0].check_id",
    ],
    [
      { assessment_id: "a", evaluated_at, evidence: [passingEvidence[0], passingEvidence[0]] },
      "invalid_value:$.evidence",
    ],
    [
      {
        assessment_id: "a",
        evaluated_at,
        evidence: [],
        blocked_gates: ["security_baseline", "security_baseline"],
      },
      "invalid_value:$.blocked_gates",
    ],
  ];
  for (const [value, expected] of cases) {
    assert.throws(
      () => evaluateFixture(value as never),
      (error: unknown) =>
        error instanceof Error && error.message === expected && !error.message.includes(canary),
    );
  }
  const sparse: unknown[] = [];
  sparse.length = 1;
  assert.throws(
    () => evaluateFixture({ assessment_id: "a", evaluated_at, evidence: sparse as never }),
    /invalid_type:\$\.evidence/,
  );
  assert.throws(
    () => evaluateFixture(new Proxy({ assessment_id: "a", evaluated_at, evidence: [] }, {})),
    /invalid_type:\$/,
  );
  const captured: Record<string, unknown> = {
    check_id: "fixture.evidence_integrity.required",
    outcome: "pass",
  };
  Object.defineProperty(captured, "captured_at", {
    enumerable: true,
    get() {
      throw new Error(canary);
    },
  });
  assert.throws(
    () => evaluateFixture({ assessment_id: "a", evaluated_at, evidence: [captured as never] }),
    (error: unknown) => !String(error).includes(canary),
  );
});

test("scorer reports direct zero-applicable-weight result", () => {
  assert.deepEqual(
    scoreFixture([
      { outcome: "pass", weight: 0 },
      { outcome: "fail", weight: 0 },
      { outcome: "warning", weight: 0 },
    ]),
    { score: 0, reason: "score_no_applicable_weight" },
  );
});

test("scoring uses fixed integer half-up semantics and no eligibility rescue", () => {
  assert.deepEqual(scoreFixture([]), { score: 0, reason: "score_no_applicable_weight" });
  assert.deepEqual(
    scoreFixture([
      { outcome: "pass", weight: 1 },
      { outcome: "fail", weight: 1 },
    ]),
    { score: 50, reason: null },
  );
  assert.deepEqual(
    scoreFixture([
      { outcome: "pass", weight: 1 },
      { outcome: "fail", weight: 2 },
    ]),
    { score: 33, reason: null },
  );
  const low = evaluateFixture({
    assessment_id: "a",
    evaluated_at,
    evidence: passingEvidence.map((item) =>
      item.check_id.includes("optional_diagnostic") ? { ...item, outcome: "fail" as const } : item,
    ),
  });
  assert.equal(low.eligibility, "pass");
  assert.equal(low.score < 100, true);
  assert.deepEqual(
    FIXTURE_GATE_IDS,
    low.gates.map((gate) => gate.gate_id),
  );
});

test("bounded dense arrays reject before traversal", () => {
  const evidence = Array.from({ length: 4097 }, () => ({
    check_id: "fixture.evidence_integrity.required",
    outcome: "pass" as const,
  }));
  assert.throws(
    () => evaluateFixture({ assessment_id: "a", evaluated_at, evidence }),
    /limit_exceeded:\$\.evidence/,
  );
  assert.throws(
    () =>
      evaluateFixture({
        assessment_id: "a",
        evaluated_at,
        evidence: [],
        blocked_gates: Array.from({ length: 65 }, () => "security_baseline"),
      }),
    /limit_exceeded:\$\.blocked_gates/,
  );
  assert.throws(
    () =>
      scoreFixture(Array.from({ length: 1001 }, () => ({ outcome: "pass" as const, weight: 1 }))),
    /limit_exceeded:\$/,
  );
});
