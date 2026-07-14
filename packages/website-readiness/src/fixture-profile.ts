import { createHash } from "node:crypto";
import { types } from "node:util";
import canonicalize from "canonicalize";

export const FIXTURE_PROFILE_ID = "fixture-audit-v1" as const;
export const FIXTURE_PROFILE_VERSION = 1 as const;
export const FIXTURE_SCORE_ALGORITHM_ID = "fixture-weighted-percent-v1" as const;
/** Pinned from committed fixtures/readiness/policies/profile/fixture-audit-v1.json. */
export const FIXTURE_PROFILE_DIGEST =
  "sha256:819a9a625346e2380b7337e0197052562bd7264229a39ebafb5974314e623f90" as const;

export const FIXTURE_GATE_IDS = Object.freeze([
  "evidence_integrity",
  "scope_completeness",
  "privacy_egress_safety",
  "security_baseline",
  "accessibility_baseline",
  "performance_budget",
  "search_readiness_baseline",
  "agent_readability_baseline",
  "remediation_safety",
] as const);
export type FixtureGateId = (typeof FIXTURE_GATE_IDS)[number];

export interface FixtureCheckDefinition {
  check_id: string;
  gate_id: FixtureGateId;
  required: boolean;
  weight: number;
  ttl_seconds: 3600;
  allows_not_applicable?: boolean;
  applicability_check_id?: string;
}
export interface FixtureProfile {
  profile_id: typeof FIXTURE_PROFILE_ID;
  profile_version: typeof FIXTURE_PROFILE_VERSION;
  score_algorithm_id: typeof FIXTURE_SCORE_ALGORITHM_ID;
  gates: readonly FixtureGateId[];
  checks: readonly FixtureCheckDefinition[];
}

function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) freeze(nested);
  }
  return value;
}

const requiredChecks = FIXTURE_GATE_IDS.map((gate_id) => ({
  check_id: `fixture.${gate_id}.required`,
  gate_id,
  required: true,
  weight: 1,
  ttl_seconds: 3600 as const,
  ...(gate_id === "remediation_safety"
    ? {
        allows_not_applicable: true,
        applicability_check_id: "fixture.remediation_safety.applicability",
      }
    : {}),
}));

/** Reviewed, frozen runtime projection of fixture-audit-v1.json. */
export const FIXTURE_PROFILE: FixtureProfile = freeze({
  profile_id: FIXTURE_PROFILE_ID,
  profile_version: FIXTURE_PROFILE_VERSION,
  score_algorithm_id: FIXTURE_SCORE_ALGORITHM_ID,
  gates: [...FIXTURE_GATE_IDS],
  checks: [
    ...requiredChecks,
    {
      check_id: "fixture.performance_budget.optional_diagnostic",
      gate_id: "performance_budget",
      required: false,
      weight: 91,
      ttl_seconds: 3600,
    },
    {
      check_id: "fixture.remediation_safety.applicability",
      gate_id: "remediation_safety",
      required: false,
      weight: 0,
      ttl_seconds: 3600,
    },
  ],
});

function plain(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  try {
    if (
      types.isProxy(value) ||
      Object.getPrototypeOf(value) !== Object.prototype ||
      "toJSON" in value
    )
      return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    return Reflect.ownKeys(descriptors).every((key) => {
      const descriptor = typeof key === "string" ? descriptors[key] : undefined;
      return typeof key === "string" && descriptor !== undefined && "value" in descriptor;
    });
  } catch {
    return false;
  }
}
function dense(value: unknown, maximum: number): value is unknown[] {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    "toJSON" in value
  )
    return false;
  try {
    const length = Object.getOwnPropertyDescriptor(value, "length");
    const arrayLength = length?.value;
    if (
      typeof arrayLength !== "number" ||
      !Number.isSafeInteger(arrayLength) ||
      arrayLength < 0 ||
      arrayLength > maximum
    )
      return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const key of Reflect.ownKeys(descriptors)) {
      if (typeof key !== "string" || (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))
        return false;
      const descriptor = descriptors[key];
      if (!descriptor || !("value" in descriptor)) return false;
    }
    for (let index = 0; index < arrayLength; index++)
      if (!(String(index) in descriptors) || !("value" in descriptors[String(index)]!))
        return false;
    return true;
  } catch {
    return false;
  }
}
function boundedAscii(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    /^[\x20-\x7e]+$/.test(value)
  );
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => key in value);
}
function validCheck(value: unknown, ids: readonly string[]): value is FixtureCheckDefinition {
  if (!plain(value)) return false;
  const allowed = [
    "check_id",
    "gate_id",
    "required",
    "weight",
    "ttl_seconds",
    "allows_not_applicable",
    "applicability_check_id",
  ];
  if (!Object.keys(value).every((key) => allowed.includes(key))) return false;
  return (
    boundedAscii(value.check_id) &&
    boundedAscii(value.gate_id) &&
    ids.includes(value.gate_id) &&
    typeof value.required === "boolean" &&
    typeof value.weight === "number" &&
    Number.isSafeInteger(value.weight) &&
    value.weight >= 0 &&
    value.ttl_seconds === 3600 &&
    (value.allows_not_applicable === undefined ||
      typeof value.allows_not_applicable === "boolean") &&
    (value.applicability_check_id === undefined || boundedAscii(value.applicability_check_id))
  );
}

/** Closed hostile-safe candidate validator; raw duplicate detection belongs to parseUniqueJson. */
export function isBoundFixtureProfile(value: unknown): value is FixtureProfile {
  try {
    if (
      !plain(value) ||
      !exactKeys(value, ["profile_id", "profile_version", "score_algorithm_id", "gates", "checks"])
    )
      return false;
    if (
      value.profile_id !== FIXTURE_PROFILE_ID ||
      value.profile_version !== FIXTURE_PROFILE_VERSION ||
      value.score_algorithm_id !== FIXTURE_SCORE_ALGORITHM_ID ||
      !dense(value.gates, 64) ||
      !dense(value.checks, 1000)
    )
      return false;
    if (
      value.gates.length !== FIXTURE_GATE_IDS.length ||
      !value.gates.every((gate, index) => gate === FIXTURE_GATE_IDS[index])
    )
      return false;
    if (!value.checks.every((check) => validCheck(check, FIXTURE_GATE_IDS))) return false;
    const ids = value.checks.map((check) => check.check_id);
    if (
      new Set(ids).size !== ids.length ||
      value.checks.some(
        (check) => check.applicability_check_id && !ids.includes(check.applicability_check_id),
      )
    )
      return false;
    const canonical = canonicalize(value);
    return (
      typeof canonical === "string" &&
      `sha256:${createHash("sha256").update("fixture_profile\u00001\u0000").update(canonical).digest("hex")}` ===
        FIXTURE_PROFILE_DIGEST
    );
  } catch {
    return false;
  }
}
