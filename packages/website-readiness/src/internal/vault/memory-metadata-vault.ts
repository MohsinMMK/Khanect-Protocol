import { createHash } from "node:crypto";
import { types } from "node:util";
import canonicalize from "canonicalize";
import { createWebsiteReadinessReportEnvelope } from "../../index.js";
import { WebsiteReadinessValidationError, fail } from "../../errors.js";
import { validateWebsiteReadinessReportPayload } from "../../validation.js";

const VERSION = 1 as const;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const EVIDENCE = /^evidence:sha256:[a-f0-9]{64}$/;
const ASSESSMENT = /^assessment:sha256:[a-f0-9]{64}$/;
const FIXTURE_PROFILE_ID = "fixture-audit-v1";
const REASONS = Object.freeze(
  new Set([
    "fixture_only",
    "evidence_valid",
    "evidence_unavailable",
    "gate_pass",
    "gate_fail",
    "gate_unknown",
    "gate_error",
    "gate_blocked",
    "gate_not_applicable",
    "prohibited_content",
  ]),
);
const REJECTION_CODES = Object.freeze(
  new Set([
    "invalid_json",
    "duplicate_key",
    "limit_exceeded",
    "invalid_type",
    "unknown_field",
    "missing_field",
    "invalid_value",
    "unsupported_version",
    "lineage_missing",
    "lineage_mismatch",
    "prohibited_content",
  ]),
);
const PATH_SEGMENTS = Object.freeze(
  new Set([
    "assessment_id",
    "profile_id",
    "profile_version",
    "evidence_id",
    "metadata_digest",
    "recorded_at",
    "reason_codes",
    "parents",
    "code",
    "path",
    "count",
    "lineage_digest",
    "tenant_context",
    "filter",
  ]),
);
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MAX_PARENTS = 256,
  MAX_REASONS = 2048;
export type TrustedTenantContext = Uint8Array;
export interface VaultParent {
  evidence_id: string;
  record_digest: string;
}
export interface VaultRecordPayload {
  schema_version: 1;
  tenant_digest: string;
  evidence_id: string;
  assessment_id: string;
  profile_id: string;
  profile_version: number;
  metadata_digest: string;
  recorded_at: string;
  reason_codes: string[];
  parents: VaultParent[];
}
export interface VaultRecordEnvelope {
  record: VaultRecordPayload;
  record_digest: string;
}
export interface VaultAppendInput {
  evidence_id: string;
  assessment_id: string;
  profile_id: string;
  profile_version: number;
  metadata_digest: string;
  recorded_at: string;
  reason_codes: string[];
  parents: VaultParent[];
}
export interface VaultRejectionInput {
  code: string;
  path: string;
  count: number;
  recorded_at: string;
}
export interface VaultRejectionRecord {
  code: string;
  path: string;
  count: number;
  recorded_at: string;
}
export interface VaultListFilter {
  assessment_id?: string;
  profile_id?: string;
}

function safe<T>(path: string, fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}
function assessmentId(v: unknown, path: string): string {
  if (typeof v !== "string" || !ASSESSMENT.test(v)) fail("invalid_value", path);
  return v;
}
function profileId(v: unknown, path: string): string {
  if (v !== FIXTURE_PROFILE_ID) fail("invalid_value", path);
  return FIXTURE_PROFILE_ID;
}
function evidenceId(v: unknown, path: string): string {
  if (typeof v !== "string" || !EVIDENCE.test(v)) fail("invalid_value", path);
  return v;
}
function reason(v: unknown, path: string): string {
  if (typeof v !== "string" || !REASONS.has(v)) fail("invalid_value", path);
  return v;
}
function rejectionCode(v: unknown, path: string): string {
  if (typeof v !== "string" || !REJECTION_CODES.has(v)) fail("invalid_value", path);
  return v;
}
function rejectionPath(v: unknown, path: string): string {
  if (typeof v !== "string" || v.length > 1024 || !v.startsWith("$")) fail("invalid_value", path);
  let at = 1;
  while (at < v.length) {
    if (v.startsWith(".*", at)) {
      at += 2;
      continue;
    }
    const dot = /^\.([a-z][a-z0-9_]*)/.exec(v.slice(at));
    if (dot) {
      if (!PATH_SEGMENTS.has(dot[1]!)) fail("invalid_value", path);
      at += dot[0].length;
      continue;
    }
    const index = /^\[(0|[1-9]\d*)\]/.exec(v.slice(at));
    if (index) {
      at += index[0].length;
      continue;
    }
    fail("invalid_value", path);
  }
  return v;
}
function digest(v: unknown, path: string): string {
  if (typeof v !== "string" || !DIGEST.test(v)) fail("invalid_value", path);
  return v;
}
function time(v: unknown, path: string): string {
  if (
    typeof v !== "string" ||
    !TIME.test(v) ||
    Number.isNaN(new Date(v).getTime()) ||
    new Date(v).toISOString() !== v
  )
    fail("invalid_value", path);
  return v;
}
function object(v: unknown, path: string): Record<string, unknown> {
  if (
    typeof v !== "object" ||
    v === null ||
    Array.isArray(v) ||
    safe(path, () => types.isProxy(v)) ||
    safe(path, () => Object.getPrototypeOf(v)) !== Object.prototype ||
    safe(path, () => "toJSON" in v)
  )
    fail("invalid_type", path);
  const d = safe(path, () => Object.getOwnPropertyDescriptors(v));
  for (const k of Reflect.ownKeys(d))
    if (typeof k !== "string" || !d[k] || !("value" in d[k]!)) fail("invalid_type", path);
  return v as Record<string, unknown>;
}
function closed(
  v: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  path: string,
) {
  const allowed = new Set([...required, ...optional]);
  if (!Object.keys(v).every((k) => allowed.has(k))) fail("unknown_field", path);
  for (const k of required) if (!(k in v)) fail("missing_field", `${path}.${k}`);
}
function array(v: unknown, path: string, max: number): unknown[] {
  if (
    !Array.isArray(v) ||
    safe(path, () => types.isProxy(v)) ||
    safe(path, () => Object.getPrototypeOf(v)) !== Array.prototype ||
    safe(path, () => "toJSON" in v)
  )
    fail("invalid_type", path);
  const length = safe(path, () => Object.getOwnPropertyDescriptor(v, "length"))?.value;
  if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0 || length > max)
    fail("limit_exceeded", path);
  const d = safe(path, () => Object.getOwnPropertyDescriptors(v));
  for (const k of Reflect.ownKeys(d))
    if (
      typeof k !== "string" ||
      (k !== "length" && !/^(0|[1-9]\d*)$/.test(k)) ||
      !d[k] ||
      !("value" in d[k]!)
    )
      fail("invalid_type", path);
  for (let i = 0; i < length; i++)
    if (!d[String(i)] || !("value" in d[String(i)]!)) fail("invalid_type", path);
  return v;
}
export function deriveTenantDigest(context: unknown): string {
  const path = "$.tenant_context";
  if (safe(path, () => types.isProxy(context))) fail("invalid_value", path);
  const bytes = safe(path, () => {
    if (
      !(context instanceof Uint8Array) ||
      Object.getPrototypeOf(context) !== Uint8Array.prototype ||
      context.byteLength !== 32
    )
      fail("invalid_value", path);
    return new Uint8Array(context);
  });
  return `sha256:${createHash("sha256").update("tenant_scope\u0000").update(String(VERSION)).update("\u0000").update(bytes).digest("hex")}`;
}
function parents(v: unknown, path: string): VaultParent[] {
  const result = array(v, path, MAX_PARENTS).map((x, i) => {
    const p = object(x, `${path}[${i}]`);
    closed(p, ["evidence_id", "record_digest"], [], `${path}[${i}]`);
    return {
      evidence_id: evidenceId(p.evidence_id, `${path}[${i}].evidence_id`),
      record_digest: digest(p.record_digest, `${path}[${i}].record_digest`),
    };
  });
  if (new Set(result.map((p) => p.evidence_id)).size !== result.length) fail("invalid_value", path);
  return result.sort((a, b) =>
    a.evidence_id < b.evidence_id
      ? -1
      : a.evidence_id > b.evidence_id
        ? 1
        : a.record_digest < b.record_digest
          ? -1
          : a.record_digest > b.record_digest
            ? 1
            : 0,
  );
}
function reasons(v: unknown, path: string): string[] {
  const result = array(v, path, MAX_REASONS).map((x, i) => reason(x, `${path}[${i}]`));
  if (new Set(result).size !== result.length) fail("invalid_value", path);
  return result.sort();
}
function canonical(record: VaultRecordPayload): string {
  try {
    if (
      "toJSON" in record ||
      "toJSON" in record.reason_codes ||
      "toJSON" in record.parents ||
      record.parents.some((parent) => "toJSON" in parent)
    )
      fail("invalid_type", "$");
    const result = canonicalize(record);
    if (typeof result !== "string") fail("invalid_type", "$");
    return result;
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", "$");
  }
}
function recordDigest(record: VaultRecordPayload): string {
  return `sha256:${createHash("sha256").update(`website_readiness_vault_record\u0000${VERSION}\u0000`).update(canonical(record)).digest("hex")}`;
}
function clone<T>(v: T): T {
  return structuredClone(v);
}
function freeze<T>(v: T): T {
  if (v && typeof v === "object") {
    Object.freeze(v);
    for (const x of Object.values(v as Record<string, unknown>)) freeze(x);
  }
  return v;
}

/** Package-private, in-memory metadata namespace. Trusted context enters every operation. */
export class MemoryMetadataVault {
  readonly #records = new Map<string, VaultRecordEnvelope>();
  readonly #rejections = new Map<string, VaultRejectionRecord[]>();
  append(context: unknown, input: unknown): VaultRecordEnvelope {
    const tenantDigest = deriveTenantDigest(context),
      v = object(input, "$");
    closed(
      v,
      [
        "evidence_id",
        "assessment_id",
        "profile_id",
        "profile_version",
        "metadata_digest",
        "recorded_at",
        "reason_codes",
        "parents",
      ],
      [],
      "$",
    );
    const record: VaultRecordPayload = {
      schema_version: VERSION,
      tenant_digest: tenantDigest,
      evidence_id: evidenceId(v.evidence_id, "$.evidence_id"),
      assessment_id: assessmentId(v.assessment_id, "$.assessment_id"),
      profile_id: profileId(v.profile_id, "$.profile_id"),
      profile_version: v.profile_version === 1 ? 1 : fail("invalid_value", "$.profile_version"),
      metadata_digest: digest(v.metadata_digest, "$.metadata_digest"),
      recorded_at: time(v.recorded_at, "$.recorded_at"),
      reason_codes: reasons(v.reason_codes, "$.reason_codes"),
      parents: parents(v.parents, "$.parents"),
    };
    const key = `${tenantDigest}\u0000${record.evidence_id}`;
    if (this.#records.has(key)) fail("invalid_value", "$.evidence_id");
    for (const p of record.parents) {
      if (p.evidence_id === record.evidence_id) fail("invalid_value", "$.parents");
      const parent = this.#records.get(`${tenantDigest}\u0000${p.evidence_id}`);
      if (
        !parent ||
        parent.record_digest !== p.record_digest ||
        recordDigest(parent.record) !== parent.record_digest
      )
        fail("invalid_value", "$.parents");
    }
    const envelope = freeze({ record: freeze(clone(record)), record_digest: recordDigest(record) });
    this.#records.set(key, envelope);
    return clone(envelope);
  }
  appendRejection(context: unknown, input: unknown): VaultRejectionRecord {
    const td = deriveTenantDigest(context),
      v = object(input, "$");
    closed(v, ["code", "path", "count", "recorded_at"], [], "$");
    const record = freeze({
      code: rejectionCode(v.code, "$.code"),
      path: rejectionPath(v.path, "$.path"),
      count:
        typeof v.count === "number" && Number.isSafeInteger(v.count) && v.count >= 0
          ? v.count
          : fail("invalid_value", "$.count"),
      recorded_at: time(v.recorded_at, "$.recorded_at"),
    });
    const list = this.#rejections.get(td) ?? [];
    list.push(record);
    this.#rejections.set(td, list);
    return clone(record);
  }
  get(context: unknown, requestedEvidenceId: unknown): VaultRecordEnvelope | undefined {
    const td = deriveTenantDigest(context),
      id = evidenceId(requestedEvidenceId, "$.evidence_id"),
      record = this.#records.get(`${td}\u0000${id}`);
    if (record && recordDigest(record.record) !== record.record_digest)
      fail("invalid_value", "$.record_digest");
    return record ? clone(record) : undefined;
  }
  list(context: unknown, filter: unknown = {}): VaultRecordEnvelope[] {
    const td = deriveTenantDigest(context),
      v = object(filter, "$.filter");
    closed(v, [], ["assessment_id", "profile_id"], "$.filter");
    const assessment =
        v.assessment_id === undefined
          ? undefined
          : assessmentId(v.assessment_id, "$.filter.assessment_id"),
      profile =
        v.profile_id === undefined ? undefined : profileId(v.profile_id, "$.filter.profile_id");
    return [...this.#records.values()]
      .filter(
        (r) =>
          r.record.tenant_digest === td &&
          (!assessment || r.record.assessment_id === assessment) &&
          (!profile || r.record.profile_id === profile),
      )
      .sort((a, b) =>
        a.record.recorded_at < b.record.recorded_at
          ? -1
          : a.record.recorded_at > b.record.recorded_at
            ? 1
            : a.record.evidence_id < b.record.evidence_id
              ? -1
              : a.record.evidence_id > b.record.evidence_id
                ? 1
                : 0,
      )
      .map(clone);
  }
  projectReport(context: unknown, evidenceId: unknown, report: unknown) {
    const record = this.get(context, evidenceId);
    if (!record) fail("invalid_value", "$.evidence_id");
    const payload = validateWebsiteReadinessReportPayload(report);
    if (payload.lineage_digest !== null) fail("invalid_value", "$.lineage_digest");
    if (payload.assessment_id !== record.record.assessment_id)
      fail("invalid_value", "$.assessment_id");
    if (payload.profile_id !== record.record.profile_id) fail("invalid_value", "$.profile_id");
    if (payload.profile_version !== record.record.profile_version)
      fail("invalid_value", "$.profile_version");
    return createWebsiteReadinessReportEnvelope({
      ...payload,
      lineage_digest: record.record_digest,
    });
  }
}
