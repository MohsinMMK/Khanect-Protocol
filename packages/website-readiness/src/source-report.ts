import { createHash } from "node:crypto";
import { types } from "node:util";
import {
  canonicalSourceAnalysisResult,
  verifySourceAnalysisResult,
  type SourceAnalysisResult,
} from "@khanect/source-analysis";
import canonicalize from "canonicalize";
import { fail, WebsiteReadinessValidationError } from "./errors.js";

export const SOURCE_REPORT_SCHEMA_VERSION = 2 as const;
export const SOURCE_REPORT_RECORD_KIND = "website_readiness_source_analysis_report" as const;
export const SOURCE_REPORT_PROFILE_ID = "source-analysis-preview-v1" as const;
export const SOURCE_REPORT_PROFILE_VERSION = 1 as const;
export const SOURCE_REPORT_PROFILE_DIGEST = `sha256:${createHash("sha256")
  .update("khanect.source-analysis.profile.v1\0", "utf8")
  .update('{"id":"source-analysis-preview-v1","not_scored":true,"version":1}', "utf8")
  .digest("hex")}` as const;

export interface SourceReportFinding {
  severity: "major" | "info";
  reason_code: string;
  path: string | null;
}

export interface SourceReportAction {
  priority: number;
  action_code: string;
}

export interface SourceAnalysisReportPayload {
  module_id: "website_readiness";
  schema_version: typeof SOURCE_REPORT_SCHEMA_VERSION;
  record_kind: typeof SOURCE_REPORT_RECORD_KIND;
  assessment_id: string;
  profile_id: typeof SOURCE_REPORT_PROFILE_ID;
  profile_version: typeof SOURCE_REPORT_PROFILE_VERSION;
  profile_digest: typeof SOURCE_REPORT_PROFILE_DIGEST;
  evaluated_at: string;
  state: "completed";
  kernel_version: 1;
  source_contract_version: 1;
  eligibility: "not_evaluated";
  diagnostic_score: {
    value: null;
    reason: "source_analysis_preview_not_scored";
  };
  checks: readonly [];
  gates: readonly [];
  findings: readonly SourceReportFinding[];
  limitations: readonly string[];
  next_actions: readonly SourceReportAction[];
  lineage_digest: null;
  source_analysis: SourceAnalysisResult;
}

export interface SourceAnalysisReportEnvelope {
  report: SourceAnalysisReportPayload;
  report_digest: string;
}

export interface CreateSourceAnalysisReportInput {
  assessment_id: string;
  evaluated_at: string;
  source_analysis: SourceAnalysisResult;
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ASSESSMENT_ID = /^assessment:sha256:[a-f0-9]{64}$/;
const SHA = /^sha256:[a-f0-9]{64}$/;
const CODE = /^[a-z][a-z0-9_.-]{0,127}$/;
const MAX_FINDINGS = 1_000;
const MAX_ACTIONS = 100;
const DOMAIN = `${SOURCE_REPORT_RECORD_KIND}\0${SOURCE_REPORT_SCHEMA_VERSION}\0`;
const LIMITATIONS = [
  "local_source_only",
  "syntax_only",
  "no_runtime_verification",
  "not_scored",
  "not_product_support",
] as const;

export function createSourceAnalysisReport(
  input: CreateSourceAnalysisReportInput,
): SourceAnalysisReportEnvelope {
  const value = inputObject(input);
  const assessmentId = value.assessment_id;
  const evaluatedAt = value.evaluated_at;
  const analysis = value.source_analysis;
  if (typeof assessmentId !== "string" || !ASSESSMENT_ID.test(assessmentId))
    fail("invalid_value", "$.assessment_id");
  normalizedInstant(evaluatedAt, "$.evaluated_at");
  if (!verifySourceAnalysisResult(analysis)) fail("invalid_value", "$.source_analysis");

  const report = buildSourceReport(assessmentId, evaluatedAt, analysis);
  return deepFreeze({ report, report_digest: sourceReportDigest(report) });
}

export function validateSourceAnalysisReportPayload(value: unknown): SourceAnalysisReportPayload {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const report = object(value, "$");
    exact(report, [
      "module_id",
      "schema_version",
      "record_kind",
      "assessment_id",
      "profile_id",
      "profile_version",
      "profile_digest",
      "evaluated_at",
      "state",
      "kernel_version",
      "source_contract_version",
      "eligibility",
      "diagnostic_score",
      "checks",
      "gates",
      "findings",
      "limitations",
      "next_actions",
      "lineage_digest",
      "source_analysis",
    ]);
    if (
      report.module_id !== "website_readiness" ||
      report.schema_version !== SOURCE_REPORT_SCHEMA_VERSION ||
      report.record_kind !== SOURCE_REPORT_RECORD_KIND ||
      report.profile_id !== SOURCE_REPORT_PROFILE_ID ||
      report.profile_version !== SOURCE_REPORT_PROFILE_VERSION ||
      report.profile_digest !== SOURCE_REPORT_PROFILE_DIGEST ||
      report.state !== "completed" ||
      report.kernel_version !== 1 ||
      report.source_contract_version !== 1 ||
      report.eligibility !== "not_evaluated" ||
      report.lineage_digest !== null
    )
      fail("invalid_value", "$");
    if (typeof report.assessment_id !== "string" || !ASSESSMENT_ID.test(report.assessment_id))
      fail("invalid_value", "$.assessment_id");
    normalizedInstant(report.evaluated_at, "$.evaluated_at");
    const score = object(report.diagnostic_score, "$.diagnostic_score");
    exact(score, ["value", "reason"]);
    if (score.value !== null || score.reason !== "source_analysis_preview_not_scored")
      fail("invalid_value", "$.diagnostic_score");
    if (!Array.isArray(report.checks) || report.checks.length !== 0)
      fail("invalid_value", "$.checks");
    if (!Array.isArray(report.gates) || report.gates.length !== 0) fail("invalid_value", "$.gates");
    validateFindings(report.findings);
    validateLimitations(report.limitations);
    validateActions(report.next_actions);
    if (!verifySourceAnalysisResult(report.source_analysis))
      fail("invalid_value", "$.source_analysis");
    const sourceAnalysis = JSON.parse(
      canonicalSourceAnalysisResult(report.source_analysis),
    ) as SourceAnalysisResult;
    const expected = buildSourceReport(report.assessment_id, report.evaluated_at, sourceAnalysis);
    if (canonical(report) !== canonical(expected)) fail("invalid_value", "$");
    return deepFreeze(expected);
  });
}

export function validateSourceAnalysisReportEnvelope(value: unknown): SourceAnalysisReportEnvelope {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const envelope = object(value, "$");
    exact(envelope, ["report", "report_digest"]);
    if (typeof envelope.report_digest !== "string" || !SHA.test(envelope.report_digest))
      fail("invalid_value", "$.report_digest");
    const report = validateSourceAnalysisReportPayload(envelope.report);
    if (sourceReportDigest(report) !== envelope.report_digest)
      fail("invalid_value", "$.report_digest");
    return deepFreeze({ report, report_digest: envelope.report_digest });
  });
}

export function canonicalSourceAnalysisReport(value: unknown): string {
  return canonical(validateSourceAnalysisReportPayload(value));
}

export function sourceReportDigest(value: SourceAnalysisReportPayload): string {
  return `sha256:${createHash("sha256")
    .update(DOMAIN, "utf8")
    .update(canonicalSourceAnalysisReport(value), "utf8")
    .digest("hex")}`;
}

export function verifySourceAnalysisReportEnvelope(value: unknown): boolean {
  try {
    validateSourceAnalysisReportEnvelope(value);
    return true;
  } catch {
    return false;
  }
}

function buildSourceReport(
  assessmentId: string,
  evaluatedAt: string,
  analysis: SourceAnalysisResult,
): SourceAnalysisReportPayload {
  const findings = sourceFindings(analysis);
  const nextActions = [...new Set(findings.map((finding) => `review_${finding.reason_code}`))]
    .sort(ascii)
    .slice(0, MAX_ACTIONS)
    .map((action_code, index) => ({ priority: index + 1, action_code }));
  return {
    module_id: "website_readiness",
    schema_version: SOURCE_REPORT_SCHEMA_VERSION,
    record_kind: SOURCE_REPORT_RECORD_KIND,
    assessment_id: assessmentId,
    profile_id: SOURCE_REPORT_PROFILE_ID,
    profile_version: SOURCE_REPORT_PROFILE_VERSION,
    profile_digest: SOURCE_REPORT_PROFILE_DIGEST,
    evaluated_at: evaluatedAt,
    state: "completed",
    kernel_version: 1,
    source_contract_version: 1,
    eligibility: "not_evaluated",
    diagnostic_score: { value: null, reason: "source_analysis_preview_not_scored" },
    checks: [],
    gates: [],
    findings,
    limitations: [...LIMITATIONS],
    next_actions: nextActions,
    lineage_digest: null,
    source_analysis: analysis,
  };
}

function sourceFindings(analysis: SourceAnalysisResult): SourceReportFinding[] {
  const findings: SourceReportFinding[] = [
    ...analysis.blocked.map((entry) => ({
      severity: "major" as const,
      reason_code: `source_${entry.reason}`,
      path: entry.path,
    })),
    ...analysis.diagnostics.map((entry) => ({
      severity: "info" as const,
      reason_code: `syntax_${entry.category}_${entry.code}`,
      path: entry.path,
    })),
  ];
  return findings
    .sort(
      (left, right) =>
        (left.severity === right.severity ? 0 : left.severity === "major" ? -1 : 1) ||
        ascii(left.reason_code, right.reason_code) ||
        ascii(left.path ?? "", right.path ?? ""),
    )
    .slice(0, MAX_FINDINGS);
}

function validateFindings(value: unknown): void {
  if (!Array.isArray(value) || value.length > MAX_FINDINGS) fail("limit_exceeded", "$.findings");
  for (const item of value) {
    const finding = object(item, "$.findings");
    exact(finding, ["severity", "reason_code", "path"]);
    if (finding.severity !== "major" && finding.severity !== "info")
      fail("invalid_value", "$.findings.severity");
    if (
      typeof finding.reason_code !== "string" ||
      !/^[a-z][a-z0-9_.-]{0,127}$/.test(finding.reason_code)
    )
      fail("invalid_value", "$.findings.reason_code");
    if (finding.path !== null && (typeof finding.path !== "string" || finding.path.length > 512))
      fail("invalid_value", "$.findings.path");
  }
}

function validateLimitations(value: unknown): void {
  if (!Array.isArray(value) || value.length !== LIMITATIONS.length)
    fail("invalid_value", "$.limitations");
  if (value.some((item, index) => item !== LIMITATIONS[index]))
    fail("invalid_value", "$.limitations");
}

function validateActions(value: unknown): void {
  if (!Array.isArray(value) || value.length > MAX_ACTIONS) fail("limit_exceeded", "$.next_actions");
  for (let index = 0; index < value.length; index += 1) {
    const action = object(value[index], "$.next_actions");
    exact(action, ["priority", "action_code"]);
    if (
      action.priority !== index + 1 ||
      typeof action.action_code !== "string" ||
      !CODE.test(action.action_code)
    )
      fail("invalid_value", "$.next_actions");
  }
}

function inputObject(value: unknown): Record<string, unknown> {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const input = object(value, "$");
    exact(input, ["assessment_id", "evaluated_at", "source_analysis"]);
    return input;
  });
}

function assertData(value: unknown, depth: number, state: { nodes: number }): void {
  state.nodes += 1;
  if (state.nodes > 200_000 || depth > 80 || types.isProxy(value)) fail("limit_exceeded", "$");
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    if (value.length > 16_384 || /[\ud800-\udfff]/u.test(value)) fail("invalid_value", "$");
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("invalid_value", "$");
    return;
  }
  if (!value || typeof value !== "object") fail("invalid_type", "$");
  const prototype = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (prototype !== Array.prototype) fail("invalid_type", "$");
    if ("toJSON" in value) fail("invalid_type", "$");
    if (Reflect.ownKeys(value).length !== value.length + 1) fail("invalid_type", "$");
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) fail("invalid_type", "$");
      assertData(descriptor.value, depth + 1, state);
    }
    return;
  }
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_type", "$");
  if ("toJSON" in value) fail("invalid_type", "$");
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!("value" in descriptor)) fail("invalid_type", "$");
    assertData(descriptor.value, depth + 1, state);
  }
}

function normalizedInstant(value: unknown, path: string): asserts value is string {
  if (typeof value !== "string" || !ISO_INSTANT.test(value)) fail("invalid_value", path);
  try {
    if (new Date(value).toISOString() !== value) fail("invalid_value", path);
  } catch {
    fail("invalid_value", path);
  }
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("invalid_type", path);
  return value as Record<string, unknown>;
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== "string")) fail("unknown_field", "$");
  const actual = (own as string[]).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
    fail("unknown_field", "$");
}
function canonical(value: unknown): string {
  const result = canonicalize(value);
  if (typeof result !== "string") fail("invalid_type", "$");
  return result;
}
function guarded<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_type", "$");
  }
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
function ascii(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
