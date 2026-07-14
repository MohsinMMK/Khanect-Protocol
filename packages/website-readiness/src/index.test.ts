import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { inspect } from "node:util";
import { test } from "vite-plus/test";
import {
  ASSESSMENT_STATES,
  CHECK_OUTCOMES,
  EVIDENCE_TIERS,
  GATE_VERDICTS,
  REMEDIATION_STATES,
  WebsiteReadinessValidationError,
  canonicalWebsiteReadinessReport,
  createWebsiteReadinessReportEnvelope,
  validateWebsiteReadinessReportPayload,
  verifyWebsiteReadinessReportEnvelope,
} from "./index.js";
import { parseUniqueJson, RAW_JSON_LIMITS } from "./internal/raw-json.js";

const report = {
  module_id: "website_readiness",
  schema_version: 1,
  assessment_id: "assessment-1",
  profile_id: "profile-1",
  profile_version: 1,
  evaluated_at: "2026-07-14T12:34:56.789Z",
  state: "completed",
  kernel_version: 1,
  profile_digest: `sha256:${"a".repeat(64)}`,
  policy_version: 1,
  score_algorithm_id: "fixture-weighted-percent-v1",
  eligibility: "pass",
  diagnostic_score: { value: 100, reason: null },
  checks: [],
  gates: [],
  findings: [],
  limitations: ["profile-scoped", "no ranking guarantee"],
  next_actions: [],
  lineage_digest: null,
};

function expectCode(
  fn: () => unknown,
  code: string,
  path?: string,
): WebsiteReadinessValidationError {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof WebsiteReadinessValidationError);
  assert.equal(caught.code, code);
  if (path !== undefined) assert.equal(caught.path, path);
  return caught;
}

function denseSparseArray(): string[] {
  const value: string[] = [];
  value.length = 2;
  value[0] = "ok";
  return value;
}

test("exports exact Milestone 1 enums", () => {
  assert.deepEqual(ASSESSMENT_STATES, ["pending", "running", "completed", "blocked", "failed"]);
  assert.deepEqual(CHECK_OUTCOMES, [
    "pass",
    "fail",
    "warning",
    "unknown",
    "error",
    "not_applicable",
  ]);
  assert.deepEqual(EVIDENCE_TIERS, ["none", "self_reported", "static", "runtime", "external"]);
  assert.deepEqual(GATE_VERDICTS, [
    "pass",
    "fail",
    "blocked",
    "unknown",
    "error",
    "not_applicable",
  ]);
  assert.deepEqual(REMEDIATION_STATES, [
    "not_proposed",
    "proposed",
    "applied_local",
    "verified_local",
    "rejected",
  ]);
});

test("closed report validator rejects invalid values without attacker data", () => {
  assert.deepEqual(validateWebsiteReadinessReportPayload(report), report);
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, extra_canary: "secret" }),
    "unknown_field",
    "$",
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, state: "draft" }),
    "invalid_value",
    "$.state",
  );
  expectCode(
    () =>
      validateWebsiteReadinessReportPayload({
        ...report,
        evaluated_at: "2026-02-30T12:34:56.789Z",
      }),
    "invalid_value",
    "$.evaluated_at",
  );
  expectCode(
    () =>
      validateWebsiteReadinessReportPayload({
        ...report,
        evaluated_at: "2026-07-14T24:00:00.000Z",
      }),
    "invalid_value",
    "$.evaluated_at",
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, limitations: denseSparseArray() }),
    "invalid_type",
    "$.limitations",
  );
  const extraIndex = ["ok"] as string[] & { extra?: string };
  extraIndex.extra = "canary";
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, limitations: extraIndex }),
    "invalid_type",
    "$.limitations",
  );
  class ArraySubclass extends Array<string> {}
  const subclass = new ArraySubclass();
  subclass.push("ok");
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, limitations: subclass }),
    "invalid_type",
    "$.limitations",
  );
  const customPrototype = ["ok"];
  Object.setPrototypeOf(customPrototype, { toJSON() {} });
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, limitations: customPrototype }),
    "invalid_type",
    "$.limitations",
  );
  Object.defineProperty(Array.prototype, "toJSON", { configurable: true, value() {} });
  try {
    expectCode(
      () => validateWebsiteReadinessReportPayload({ ...report, limitations: ["ok"] }),
      "invalid_type",
      "$.limitations",
    );
  } finally {
    delete (Array.prototype as { toJSON?: unknown }).toJSON;
  }
  assert.equal(
    Object.is(
      validateWebsiteReadinessReportPayload({ ...report, profile_version: -0 }).profile_version,
      0,
    ),
    true,
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, profile_version: 1n }),
    "invalid_value",
    "$.profile_version",
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, profile_version: Number.NaN }),
    "invalid_value",
    "$.profile_version",
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload(Object.assign(new (class {})(), report)),
    "invalid_type",
    "$",
  );
  expectCode(
    () =>
      validateWebsiteReadinessReportPayload({
        ...report,
        toJSON() {
          return report;
        },
      }),
    "invalid_type",
    "$",
  );
  expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, limitations: ["\ud800"] }),
    "invalid_value",
    "$.limitations[0]",
  );
  const surrogateKey = { ...report, limitations: ["ok"] } as Record<string, unknown>;
  surrogateKey["\ud800"] = true;
  expectCode(() => validateWebsiteReadinessReportPayload(surrogateKey), "invalid_type", "$");
});

test("validator rejects proxies and accessors with code/path-only errors", () => {
  const getter = { ...report } as Record<string, unknown>;
  Object.defineProperty(getter, "limitations", {
    enumerable: true,
    get: () => {
      throw new Error("getter-canary");
    },
  });
  const getterError = expectCode(
    () => validateWebsiteReadinessReportPayload(getter),
    "invalid_type",
    "$",
  );
  assert.equal(getterError.message.includes("getter-canary"), false);
  const proxy = new Proxy(report, {
    ownKeys: () => {
      throw new Error("proxy-canary");
    },
  });
  const proxyError = expectCode(
    () => validateWebsiteReadinessReportPayload(proxy),
    "invalid_type",
    "$",
  );
  assert.equal(proxyError.message.includes("proxy-canary"), false);
});

test("validation errors serialize and inspect as code/path only", () => {
  const error = expectCode(
    () => validateWebsiteReadinessReportPayload({ ...report, root_canary: "/tmp/secret" }),
    "unknown_field",
    "$",
  );
  assert.equal(error.message, "unknown_field:$");
  assert.equal(error.stack, undefined);
  assert.equal("cause" in error, false);
  assert.equal("toJSON" in error, true);
  assert.equal(Object.prototype.hasOwnProperty.call(error, "toJSON"), true);
  assert.equal(typeof (error as unknown as { toJSON: unknown }).toJSON, "undefined");
  assert.deepEqual(JSON.parse(JSON.stringify(error)), { code: "unknown_field", path: "$" });
  const rendered = inspect(error);
  assert.equal(rendered.includes("root_canary"), false);
  assert.equal(rendered.includes("/tmp/secret"), false);
  assert.equal(rendered.includes(" at "), false);
});

test("Object.prototype toJSON pollution rejects input and cannot serialize errors", () => {
  const prior = Object.getOwnPropertyDescriptor(Object.prototype, "toJSON");
  Object.defineProperty(Object.prototype, "toJSON", {
    configurable: true,
    value() {
      return "object-prototype-canary:/tmp/leak";
    },
  });
  try {
    const error = expectCode(
      () => validateWebsiteReadinessReportPayload(report),
      "invalid_type",
      "$",
    );
    const serialized = JSON.stringify(error);
    const rendered = inspect(error);
    assert.equal(serialized, '{"code":"invalid_type","path":"$"}');
    assert.equal(serialized.includes("object-prototype-canary"), false);
    assert.equal(serialized.includes("/tmp/leak"), false);
    assert.equal(rendered.includes("object-prototype-canary"), false);
    assert.equal(rendered.includes("/tmp/leak"), false);
  } finally {
    if (prior) Object.defineProperty(Object.prototype, "toJSON", prior);
    else delete (Object.prototype as { toJSON?: unknown }).toJSON;
  }
});

test("raw scanner rejects duplicate, malformed, whitespace, and surrogate forms", () => {
  for (const input of [
    '{"a":1,"a":1}',
    '{"a":1,"a":2}',
    '{"outer":{"a":1,"a":2}}',
    '{"a":1,"\\u0061":2}',
  ])
    expectCode(() => parseUniqueJson(input), "duplicate_key");
  assert.deepEqual(parseUniqueJson('{"left":{"a":1},"right":{"a":2}}'), {
    left: { a: 1 },
    right: { a: 2 },
  });
  for (const input of ["01", "1.", '{"a":"\\x"}', '{"a":"\\u12x4"}', '{"a"\v:1}'])
    expectCode(() => parseUniqueJson(input), "invalid_json");
  assert.deepEqual(parseUniqueJson('\t\r\n { "a" : 1 } \r\n'), { a: 1 });
  assert.deepEqual(parseUniqueJson('{"a":"𐐷"}'), { a: "𐐷" });
  expectCode(() => parseUniqueJson('{"a":"\\ud800"}'), "invalid_json");
  expectCode(() => parseUniqueJson(`{"a":"${String.fromCharCode(0xd800)}"}`), "invalid_json");
  expectCode(() => parseUniqueJson(new Uint8Array([0xc3, 0x28])), "invalid_json", "$");
  const nativeParse = JSON.parse;
  JSON.parse = () => {
    throw new Error("native-parse-canary");
  };
  try {
    const error = expectCode(() => parseUniqueJson("{}"), "invalid_json", "$");
    assert.equal(error.message.includes("native-parse-canary"), false);
  } finally {
    JSON.parse = nativeParse;
  }
});

test("raw scanner enforces exact byte, string, depth, and token limits", () => {
  const exactBytes = `${" ".repeat(RAW_JSON_LIMITS.bytes - 1)}0`;
  assert.equal(new TextEncoder().encode(exactBytes).byteLength, RAW_JSON_LIMITS.bytes);
  assert.equal(parseUniqueJson(exactBytes), 0);
  expectCode(() => parseUniqueJson(`${" ".repeat(RAW_JSON_LIMITS.bytes)}0`), "limit_exceeded", "$");
  assert.equal(
    parseUniqueJson(`{"x":"${"a".repeat(RAW_JSON_LIMITS.decodedStringCodeUnits)}"}`) !== null,
    true,
  );
  expectCode(
    () => parseUniqueJson(`{"x":"${"a".repeat(RAW_JSON_LIMITS.decodedStringCodeUnits + 1)}"}`),
    "limit_exceeded",
    "$.*",
  );
  expectCode(
    () =>
      parseUniqueJson(
        `${"[".repeat(RAW_JSON_LIMITS.depth + 1)}0${"]".repeat(RAW_JSON_LIMITS.depth + 1)}`,
      ),
    "limit_exceeded",
  );
  assert.equal(
    parseUniqueJson(
      `[${Array.from({ length: RAW_JSON_LIMITS.tokens - 1 }, () => "0").join(",")}]`,
    ) !== null,
    true,
  );
  expectCode(
    () =>
      parseUniqueJson(`[${Array.from({ length: RAW_JSON_LIMITS.tokens }, () => "0").join(",")}]`),
    "limit_exceeded",
  );
});

test("schema-specific JCS vectors preserve canonical report bytes", () => {
  const vectors = parseUniqueJson(
    readFileSync(
      new URL("../../../fixtures/readiness/jcs/rfc8785-vectors.json", import.meta.url),
      "utf8",
    ),
  ) as Array<{ payload: unknown; expected: string }>;
  for (const vector of vectors)
    assert.equal(canonicalWebsiteReadinessReport(vector.payload), vector.expected);
  const reordered = {
    lineage_digest: report.lineage_digest,
    next_actions: report.next_actions,
    limitations: report.limitations,
    findings: report.findings,
    gates: report.gates,
    checks: report.checks,
    diagnostic_score: report.diagnostic_score,
    eligibility: report.eligibility,
    score_algorithm_id: report.score_algorithm_id,
    policy_version: report.policy_version,
    profile_digest: report.profile_digest,
    kernel_version: report.kernel_version,
    state: report.state,
    evaluated_at: report.evaluated_at,
    profile_version: report.profile_version,
    profile_id: report.profile_id,
    assessment_id: report.assessment_id,
    schema_version: report.schema_version,
    module_id: report.module_id,
  };
  assert.equal(canonicalWebsiteReadinessReport(report), canonicalWebsiteReadinessReport(reordered));
  expectCode(
    () => canonicalWebsiteReadinessReport({ ...report, limitations: ["\udc00"] }),
    "invalid_value",
    "$.limitations[0]",
  );
});

test("report digest has exact independent framing and excludes itself", () => {
  const canonical = canonicalWebsiteReadinessReport(report);
  const independentlyFramed = `website_readiness_report\u00001\u0000${canonical}`;
  const expected = `sha256:${createHash("sha256").update(independentlyFramed, "utf8").digest("hex")}`;
  const envelope = createWebsiteReadinessReportEnvelope(report);
  const negativeZero = createWebsiteReadinessReportEnvelope({ ...report, profile_version: -0 });
  const positiveZero = createWebsiteReadinessReportEnvelope({ ...report, profile_version: 0 });
  assert.equal(
    canonicalWebsiteReadinessReport({ ...report, profile_version: -0 }),
    canonicalWebsiteReadinessReport({ ...report, profile_version: 0 }),
  );
  assert.equal(negativeZero.report_digest, positiveZero.report_digest);
  assert.equal(envelope.report_digest, expected);
  assert.equal(
    envelope.report_digest,
    "sha256:6255231766e9c1ea1d152ca49ecb6a9cf1b9802ef1998b9a6dbda71e9b1cc5cf",
  );
  assert.equal(JSON.stringify(envelope.report).includes("report_digest"), false);
  assert.equal(verifyWebsiteReadinessReportEnvelope(envelope), true);
  assert.equal(
    verifyWebsiteReadinessReportEnvelope({
      ...envelope,
      report_digest: `sha256:${"0".repeat(64)}`,
    }),
    false,
  );
});
