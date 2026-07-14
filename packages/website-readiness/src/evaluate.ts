import { types } from "node:util";
import { WebsiteReadinessValidationError, fail } from "./errors.js";
import {
  FIXTURE_GATE_IDS,
  FIXTURE_PROFILE,
  FIXTURE_PROFILE_DIGEST,
  FIXTURE_PROFILE_VERSION,
  type FixtureGateId,
  type FixtureProfile,
  isBoundFixtureProfile,
} from "./fixture-profile.js";
import { validateAssessmentInput } from "./validation.js";
import type { CheckOutcome, GateVerdict } from "./domain.js";

export type CheckEvidenceOutcome = CheckOutcome;
export type GateEvaluation = GateVerdict;

export interface FixtureEvidence {
  check_id: string;
  outcome: CheckEvidenceOutcome;
  captured_at?: string;
  evidence_id?: string;
  evidence_digest?: string;
  producer_version?: string;
  config_version?: string;
}
export interface FixtureEvaluationInput {
  assessment_id: string;
  evaluated_at: string;
  evidence: readonly FixtureEvidence[];
  blocked_gates?: readonly FixtureGateId[];
  profile?: FixtureProfile;
}
export interface FixtureGateEvaluation {
  gate_id: FixtureGateId;
  verdict: GateEvaluation;
}
export interface FixtureEvaluation {
  profile_id: "fixture-audit-v1";
  profile_version: 1;
  profile_digest: string;
  evaluated_at: string;
  gates: FixtureGateEvaluation[];
  score: number;
  score_reason: string | null;
  eligibility: "pass" | "non-passing";
  findings: Array<{ gate_id: FixtureGateId; reason_code: string }>;
  checks: Array<{
    check_id: string;
    outcome: CheckEvidenceOutcome;
    freshness: "fresh" | "unavailable";
    reason_code: string;
    evidence_id: string | null;
    evidence_digest: string | null;
  }>;
  next_actions: Array<{ priority: number; action_code: string }>;
}

const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const evidenceOutcomes = ["pass", "fail", "warning", "unknown", "error", "not_applicable"] as const;
const scoreOutcomes = evidenceOutcomes;
function validTime(value: string): boolean {
  const date = new Date(value);
  return timestamp.test(value) && !Number.isNaN(date.getTime()) && date.toISOString() === value;
}
function plain(value: unknown, path: string): Record<string, unknown> {
  try {
    if (
      typeof value !== "object" ||
      value === null ||
      Array.isArray(value) ||
      types.isProxy(value) ||
      Object.getPrototypeOf(value) !== Object.prototype ||
      "toJSON" in value
    )
      fail("invalid_type", path);
    const d = Object.getOwnPropertyDescriptors(value);
    for (const key of Reflect.ownKeys(d))
      if (typeof key !== "string" || !d[key] || !("value" in d[key]!)) fail("invalid_type", path);
    return value as Record<string, unknown>;
  } catch {
    fail("invalid_type", path);
  }
}
function dense(value: unknown, path: string, maximum: number): unknown[] {
  try {
    if (
      !Array.isArray(value) ||
      types.isProxy(value) ||
      Object.getPrototypeOf(value) !== Array.prototype ||
      "toJSON" in value
    )
      fail("invalid_type", path);
    const length = Object.getOwnPropertyDescriptor(value, "length");
    const arrayLength = length?.value;
    if (
      typeof arrayLength !== "number" ||
      !Number.isSafeInteger(arrayLength) ||
      arrayLength < 0 ||
      arrayLength > maximum
    )
      fail("limit_exceeded", path);
    const d = Object.getOwnPropertyDescriptors(value);
    for (const key of Reflect.ownKeys(d)) {
      if (typeof key !== "string" || (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))
        fail("invalid_type", path);
      if (!d[key] || !("value" in d[key]!)) fail("invalid_type", path);
    }
    for (let index = 0; index < arrayLength; index++)
      if (!(String(index) in d) || !("value" in d[String(index)]!)) fail("invalid_type", path);
    return value;
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_type", path);
  }
}
function closed(
  v: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  path: string,
): void {
  const allowed = new Set([...required, ...optional]);
  if (!Object.keys(v).every((k) => allowed.has(k))) fail("unknown_field", path);
  for (const k of required) if (!(k in v)) fail("missing_field", `${path}.${k}`);
}
function evidence(value: unknown, path: string, ids: Set<string>): FixtureEvidence {
  const v = plain(value, path);
  closed(
    v,
    ["check_id", "outcome"],
    ["captured_at", "evidence_id", "evidence_digest", "producer_version", "config_version"],
    path,
  );
  if (
    typeof v.check_id !== "string" ||
    v.check_id.length === 0 ||
    v.check_id.length > 128 ||
    !/^[\x20-\x7e]+$/.test(v.check_id) ||
    !ids.has(v.check_id)
  )
    fail("invalid_value", `${path}.check_id`);
  if (
    typeof v.outcome !== "string" ||
    !evidenceOutcomes.includes(v.outcome as (typeof evidenceOutcomes)[number])
  )
    fail("invalid_value", `${path}.outcome`);
  for (const key of [
    "captured_at",
    "evidence_id",
    "evidence_digest",
    "producer_version",
    "config_version",
  ] as const)
    if (
      v[key] !== undefined &&
      (typeof v[key] !== "string" ||
        (key !== "captured_at" &&
          (!(v[key] as string).length ||
            (v[key] as string).length > 128 ||
            !/^[\x20-\x7e]+$/.test(v[key] as string))))
    )
      fail("invalid_value", `${path}.${key}`);
  if (typeof v.evidence_digest === "string" && !/^sha256:[a-f0-9]{64}$/.test(v.evidence_digest))
    fail("invalid_value", `${path}.evidence_digest`);
  return {
    check_id: v.check_id,
    outcome: v.outcome as CheckEvidenceOutcome,
    ...(v.captured_at === undefined ? {} : { captured_at: v.captured_at as string }),
    ...(v.evidence_id === undefined ? {} : { evidence_id: v.evidence_id as string }),
    ...(v.evidence_digest === undefined ? {} : { evidence_digest: v.evidence_digest as string }),
    ...(v.producer_version === undefined ? {} : { producer_version: v.producer_version as string }),
    ...(v.config_version === undefined ? {} : { config_version: v.config_version as string }),
  };
}
function validateInput(value: FixtureEvaluationInput): FixtureEvaluationInput {
  const v = plain(value, "$");
  closed(v, ["assessment_id", "evaluated_at", "evidence"], ["blocked_gates", "profile"], "$");
  if (typeof v.assessment_id !== "string") fail("invalid_type", "$.assessment_id");
  if (typeof v.evaluated_at !== "string") fail("invalid_type", "$.evaluated_at");
  const profile = (v.profile ?? FIXTURE_PROFILE) as unknown;
  if (!isBoundFixtureProfile(profile)) fail("invalid_value", "$.profile");
  const ids = new Set(profile.checks.map((c) => c.check_id));
  const list = dense(v.evidence, "$.evidence", 4096).map((item, index) =>
    evidence(item, `$.evidence[${index}]`, ids),
  );
  if (new Set(list.map((item) => item.check_id)).size !== list.length)
    fail("invalid_value", "$.evidence");
  const blocked =
    v.blocked_gates === undefined ? [] : dense(v.blocked_gates, "$.blocked_gates", 64);
  if (
    !blocked.every((id) => typeof id === "string" && FIXTURE_GATE_IDS.includes(id as FixtureGateId))
  )
    fail("invalid_value", "$.blocked_gates");
  if (new Set(blocked).size !== blocked.length) fail("invalid_value", "$.blocked_gates");
  return {
    assessment_id: v.assessment_id,
    evaluated_at: v.evaluated_at,
    evidence: list,
    blocked_gates: blocked as FixtureGateId[],
    profile,
  };
}
function evidenceFresh(e: FixtureEvidence | undefined, evaluated: string, ttl: number): boolean {
  if (!e || !e.captured_at || !validTime(e.captured_at)) return false;
  const delta = Date.parse(evaluated) - Date.parse(e.captured_at);
  return delta >= 0 && delta <= ttl * 1000;
}
function fresh(
  e: FixtureEvidence | undefined,
  evaluated: string,
  ttl: number,
): CheckEvidenceOutcome {
  return evidenceFresh(e, evaluated, ttl) ? e!.outcome : "unknown";
}
function reduceRequired(values: CheckEvidenceOutcome[], blocked: boolean): GateEvaluation {
  if (blocked) return "blocked";
  if (values.includes("fail")) return "fail";
  if (values.includes("error")) return "error";
  if (values.includes("unknown") || values.includes("warning")) return "unknown";
  if (values.every((v) => v === "not_applicable")) return "not_applicable";
  if (values.includes("not_applicable")) return "unknown";
  return "pass";
}
export function scoreFixture(value: readonly { outcome: CheckEvidenceOutcome; weight: number }[]): {
  score: number;
  reason: string | null;
} {
  const items = dense(value, "$", 1000);
  let numerator = 0n,
    denominator = 0n;
  for (let i = 0; i < items.length; i++) {
    const item = plain(items[i], `$[${i}]`);
    closed(item, ["outcome", "weight"], [], `$[${i}]`);
    if (
      typeof item.outcome !== "string" ||
      !scoreOutcomes.includes(item.outcome as (typeof scoreOutcomes)[number])
    )
      fail("invalid_value", `$[${i}].outcome`);
    if (typeof item.weight !== "number" || !Number.isSafeInteger(item.weight) || item.weight < 0)
      fail("invalid_value", `$[${i}].weight`);
    const w = BigInt(item.weight);
    denominator += w;
    numerator += w * BigInt(item.outcome === "pass" ? 100 : item.outcome === "warning" ? 50 : 0);
  }
  return denominator === 0n
    ? { score: 0, reason: "score_no_applicable_weight" }
    : { score: Number((numerator + denominator / 2n) / denominator), reason: null };
}
export function evaluateFixture(input: FixtureEvaluationInput): FixtureEvaluation {
  const closedInput = validateInput(input);
  const profile = closedInput.profile!;
  const assessment = validateAssessmentInput({
    module_id: "website_readiness",
    schema_version: 1,
    assessment_id: closedInput.assessment_id,
    profile_id: profile.profile_id,
    profile_version: profile.profile_version,
    evaluated_at: closedInput.evaluated_at,
    state: "completed",
  });
  const byId = new Map(closedInput.evidence.map((item) => [item.check_id, item]));
  const blocked = new Set(closedInput.blocked_gates ?? []);
  const gates = FIXTURE_GATE_IDS.map((gate_id) => {
    const checks = profile.checks.filter((c) => c.gate_id === gate_id && c.required);
    const values = checks.map((c) => {
      const value = fresh(byId.get(c.check_id), assessment.evaluated_at, c.ttl_seconds);
      if (value === "not_applicable") {
        const applicable = fresh(
          byId.get(c.applicability_check_id ?? ""),
          assessment.evaluated_at,
          c.ttl_seconds,
        );
        return c.allows_not_applicable && applicable === "pass" ? "not_applicable" : "unknown";
      }
      return value;
    });
    return { gate_id, verdict: reduceRequired(values, blocked.has(gate_id)) };
  });
  const scored = profile.checks
    .filter((c) => c.weight > 0)
    .map((c) => ({
      outcome: fresh(byId.get(c.check_id), assessment.evaluated_at, c.ttl_seconds),
      weight: c.weight,
    }));
  const score = scoreFixture(scored);
  const findings = gates
    .filter((g) => g.verdict !== "pass" && g.verdict !== "not_applicable")
    .map((g) => ({ gate_id: g.gate_id, reason_code: `gate_${g.verdict}` }));
  const checks = profile.checks.map((check) => {
    const item = byId.get(check.check_id);
    const isFresh = evidenceFresh(item, assessment.evaluated_at, check.ttl_seconds);
    const outcome = fresh(item, assessment.evaluated_at, check.ttl_seconds);
    return {
      check_id: check.check_id,
      outcome,
      freshness: isFresh ? ("fresh" as const) : ("unavailable" as const),
      reason_code: isFresh ? `check_${outcome}` : "evidence_unavailable",
      evidence_id: isFresh ? (item?.evidence_id ?? null) : null,
      evidence_digest: isFresh ? (item?.evidence_digest ?? null) : null,
    };
  });
  const next_actions = findings.map((finding, index) => ({
    priority: index + 1,
    action_code: `review_${finding.gate_id}`,
  }));
  return {
    profile_id: FIXTURE_PROFILE.profile_id,
    profile_version: FIXTURE_PROFILE_VERSION,
    profile_digest: FIXTURE_PROFILE_DIGEST,
    evaluated_at: assessment.evaluated_at,
    gates,
    score: score.score,
    score_reason: score.reason,
    eligibility: gates.every((g) => g.verdict === "pass" || g.verdict === "not_applicable")
      ? "pass"
      : "non-passing",
    findings,
    checks,
    next_actions,
  };
}
