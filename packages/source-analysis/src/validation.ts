import { types } from "node:util";
import { SOURCE_SCAN_LIMITS } from "@khanect/security";
import { canonicalBytes, digestValue } from "./canonical.js";
import { fail } from "./errors.js";
import {
  SOURCE_ANALYSIS_KIND,
  SOURCE_ANALYSIS_SCHEMA_VERSION,
  SOURCE_CAPABILITIES,
  SOURCE_DETECT_KIND,
  SOURCE_FRAMEWORKS,
  SOURCE_PACKAGE_MANAGERS,
  type SourceAnalysisResult,
  type SourceDetectResult,
} from "./types.js";

const SHA = /^sha256:[a-f0-9]{64}$/;
const EVIDENCE_ID = /^evidence:sha256:[a-f0-9]{64}$/;
const CODE = /^[A-Za-z_$][A-Za-z0-9_$.-]{0,127}$/;
const PATH_REASONS = new Set([
  "dependency_tree",
  "build_output",
  "version_control",
  "credential_path",
  "lockfile_content",
  "archive_content",
  "invalid_path",
  "path_limit",
  "symlink",
  "hardlink",
  "wrong_owner",
  "unsafe_mode",
  "non_regular",
  "file_too_large",
  "invalid_utf8",
  "nul_byte",
  "unsupported_extension",
]);
const EVIDENCE_KINDS = new Set([
  "config",
  "export",
  "framework",
  "html_entry",
  "metadata",
  "package_manifest",
  "route",
  "syntax",
]);

export function verifySourceDetectResult(value: unknown): value is SourceDetectResult {
  try {
    validateDetect(value);
    return true;
  } catch {
    return false;
  }
}

export function verifySourceAnalysisResult(value: unknown): value is SourceAnalysisResult {
  try {
    validateAnalysis(value);
    return true;
  } catch {
    return false;
  }
}

export function canonicalSourceDetectResult(value: unknown): string {
  validateDetect(value);
  return canonicalBytes(value);
}

export function canonicalSourceAnalysisResult(value: unknown): string {
  validateAnalysis(value);
  return canonicalBytes(value);
}

function validateDetect(value: unknown): asserts value is SourceDetectResult {
  assertData(value, 0, { nodes: 0 });
  const record = object(value, "$");
  exact(record, [
    "schema_version",
    "kind",
    "framework",
    "package_manager",
    "capabilities",
    "unsupported_enrichments",
    "adapter_proposals",
    "fingerprint",
    "blocked",
    "result_digest",
  ]);
  if (
    record.schema_version !== SOURCE_ANALYSIS_SCHEMA_VERSION ||
    record.kind !== SOURCE_DETECT_KIND
  )
    invalid();
  member(record.framework, SOURCE_FRAMEWORKS);
  member(record.package_manager, SOURCE_PACKAGE_MANAGERS);
  stringArray(record.capabilities, new Set(SOURCE_CAPABILITIES), 32);
  stringArray(record.unsupported_enrichments, undefined, 64);
  const proposals = array(record.adapter_proposals, 32);
  for (const item of proposals) {
    const proposal = object(item, "$.adapter_proposals");
    exact(proposal, ["adapter_id", "framework", "trust", "reason_code"]);
    code(proposal.adapter_id);
    member(proposal.framework, SOURCE_FRAMEWORKS);
    if (
      proposal.trust !== "unsigned_advisory" ||
      proposal.reason_code !== "framework_detected_no_trusted_adapter"
    )
      invalid();
  }
  const fingerprint = object(record.fingerprint, "$.fingerprint");
  exact(fingerprint, [
    "observed_entries",
    "analyzed_files",
    "analyzed_bytes",
    "blocked_entries",
    "repository_digest",
  ]);
  integer(fingerprint.observed_entries, SOURCE_SCAN_LIMITS.maxObservedEntries);
  integer(fingerprint.analyzed_files, SOURCE_SCAN_LIMITS.maxAnalyzedEntries);
  integer(fingerprint.analyzed_bytes, SOURCE_SCAN_LIMITS.maxTotalBytes);
  integer(fingerprint.blocked_entries, SOURCE_SCAN_LIMITS.maxObservedEntries);
  digest(fingerprint.repository_digest);
  blocked(record.blocked);
  digest(record.result_digest);
  const { result_digest: _digest, ...withoutDigest } = record;
  if (digestValue("khanect.source-analysis.detect.v1", withoutDigest) !== record.result_digest)
    invalid();
}

function validateAnalysis(value: unknown): asserts value is SourceAnalysisResult {
  assertData(value, 0, { nodes: 0 });
  const record = object(value, "$");
  exact(record, [
    "schema_version",
    "kind",
    "detect_digest",
    "framework",
    "package_manager",
    "analyzed_files",
    "routes",
    "metadata",
    "evidence",
    "diagnostics",
    "blocked",
    "limitations",
    "result_digest",
  ]);
  if (
    record.schema_version !== SOURCE_ANALYSIS_SCHEMA_VERSION ||
    record.kind !== SOURCE_ANALYSIS_KIND
  )
    invalid();
  digest(record.detect_digest);
  member(record.framework, SOURCE_FRAMEWORKS);
  member(record.package_manager, SOURCE_PACKAGE_MANAGERS);
  const analyzedFiles = array(record.analyzed_files, SOURCE_SCAN_LIMITS.maxAnalyzedEntries);
  let previousPath = "";
  for (const item of analyzedFiles) {
    path(item);
    if (previousPath && previousPath >= item) invalid();
    previousPath = item;
  }
  for (const item of array(record.routes, SOURCE_SCAN_LIMITS.maxEvidence)) {
    const route = object(item, "$.routes");
    exact(route, ["path", "route", "kind", "confidence"]);
    path(route.path);
    boundedString(route.route, 512);
    member(route.kind, ["page", "api"] as const);
    member(route.confidence, ["high", "medium"] as const);
  }
  for (const item of array(record.metadata, SOURCE_SCAN_LIMITS.maxEvidence)) {
    const metadata = object(item, "$.metadata");
    exact(metadata, ["path", "key", "confidence"]);
    path(metadata.path);
    code(metadata.key);
    member(metadata.confidence, ["high", "medium"] as const);
  }
  for (const item of array(record.evidence, SOURCE_SCAN_LIMITS.maxEvidence)) {
    const evidence = object(item, "$.evidence");
    exact(evidence, [
      "evidence_id",
      "kind",
      "path",
      "symbol",
      "detail_code",
      "content_digest",
      "confidence",
    ]);
    if (typeof evidence.evidence_id !== "string" || !EVIDENCE_ID.test(evidence.evidence_id))
      invalid();
    if (typeof evidence.kind !== "string" || !EVIDENCE_KINDS.has(evidence.kind)) invalid();
    path(evidence.path);
    if (evidence.symbol !== null) code(evidence.symbol);
    code(evidence.detail_code);
    digest(evidence.content_digest);
    member(evidence.confidence, ["high", "medium", "low"] as const);
  }
  for (const item of array(record.diagnostics, SOURCE_SCAN_LIMITS.maxDiagnostics)) {
    const diagnostic = object(item, "$.diagnostics");
    exact(diagnostic, ["path", "code", "category", "line", "character"]);
    path(diagnostic.path);
    integer(diagnostic.code, 1_000_000);
    member(diagnostic.category, ["error", "warning"] as const);
    integer(diagnostic.line, 1_000_000, 1);
    integer(diagnostic.character, 1_000_000, 1);
  }
  blocked(record.blocked);
  stringArray(record.limitations, undefined, 64);
  digest(record.result_digest);
  const { result_digest: _digest, ...withoutDigest } = record;
  if (digestValue("khanect.source-analysis.result.v1", withoutDigest) !== record.result_digest)
    invalid();
}

function blocked(value: unknown): void {
  for (const item of array(value, SOURCE_SCAN_LIMITS.maxEvidence)) {
    const entry = object(item, "$.blocked");
    exact(entry, ["path", "reason"]);
    path(entry.path);
    if (typeof entry.reason !== "string" || !PATH_REASONS.has(entry.reason)) invalid();
  }
}

function assertData(value: unknown, depth: number, state: { nodes: number }): void {
  state.nodes += 1;
  if (state.nodes > 100_000 || depth > 64 || types.isProxy(value)) invalid();
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    if (value.length > 16_384 || /[\ud800-\udfff]/u.test(value)) invalid();
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) invalid();
    return;
  }
  if (!value || typeof value !== "object") invalid();
  const prototype = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (prototype !== Array.prototype) invalid();
    if ("toJSON" in value) invalid();
    if (
      value.length > SOURCE_SCAN_LIMITS.maxObservedEntries ||
      Reflect.ownKeys(value).length !== value.length + 1
    )
      invalid();
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) invalid();
      assertData(descriptor.value, depth + 1, state);
    }
    return;
  }
  if (prototype !== Object.prototype && prototype !== null) invalid();
  if ("toJSON" in value) invalid();
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).length > 64) invalid();
  for (const descriptor of Object.values(descriptors)) {
    if (!("value" in descriptor)) invalid();
    assertData(descriptor.value, depth + 1, state);
  }
}

function object(value: unknown, _path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}
function array(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) invalid();
  return value;
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string")) invalid();
  const actual = (ownKeys as string[]).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
    invalid();
}
function member<const T extends readonly string[]>(value: unknown, values: T): void {
  if (typeof value !== "string" || !(values as readonly string[]).includes(value)) invalid();
}
function boundedString(value: unknown, max: number): asserts value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > max) invalid();
}
function code(value: unknown): asserts value is string {
  if (typeof value !== "string" || !CODE.test(value)) invalid();
}
function digest(value: unknown): asserts value is string {
  if (typeof value !== "string" || !SHA.test(value)) invalid();
}
function integer(value: unknown, max: number, min = 0): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) invalid();
}
function path(value: unknown): asserts value is string {
  boundedString(value, SOURCE_SCAN_LIMITS.maxPathBytes);
  if (
    value.includes("\\") ||
    value.includes("\0") ||
    value.startsWith("/") ||
    /^[A-Za-z]:\//.test(value) ||
    value.split("/").some((segment) => segment === ".." || segment === "." || segment === "")
  )
    invalid();
}
function stringArray(value: unknown, allowed: Set<string> | undefined, max: number): void {
  for (const item of array(value, max)) {
    code(item);
    if (allowed && !allowed.has(item)) invalid();
  }
}
function invalid(): never {
  fail("invalid_input", "$");
}
