import { createHash } from "node:crypto";
import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute, normalize, resolve } from "node:path";
import { platform } from "node:os";
import { types } from "node:util";
import { classifySourceRelativePath } from "@khanect/security";
import {
  analyzeSourceRepository,
  canonicalSourceAnalysisResult,
  verifySourceAnalysisResult,
} from "@khanect/source-analysis";
import { assertData, canonicalBytes, digestValue } from "./canonical.js";
import { AdapterError, fail, guarded } from "./errors.js";
import { parseUniqueJson } from "./raw-json.js";
import { evaluateAdapterTrust } from "./registry.js";
const EXECUTION_RECEIPTS = new WeakSet<object>();
const EXECUTION_CONTEXT = new WeakMap<
  object,
  { source_analysis_digest: string; project_root_digest: string }
>();
const ADAPTER_EVIDENCE_KINDS = new Set(["framework_signal", "route_signal", "metadata_signal"]);
const ADAPTER_FINDING_CODES = new Set([
  "framework_detected",
  "route_detected",
  "metadata_detected",
]);
const ADAPTER_LIMITATIONS = new Set(["fixture_only", "syntax_only", "no_runtime_verification"]);

import type {
  AdapterExecutionResult,
  AdapterOutputEnvelope,
  ExecuteAdapterInput,
  SandboxRunResult,
} from "./types.js";

export async function executeTrustedAdapter(
  value: ExecuteAdapterInput,
): Promise<AdapterExecutionResult> {
  const request = validateExecuteInput(value);
  const trust = evaluateAdapterTrust({
    signed_manifest: request.signed_manifest,
    updates: request.updates,
    minimum_sequence: request.minimum_sequence,
    now: request.now,
  });
  if (trust.status !== "approved")
    return result("blocked", trust.reason_code, trust, null, null, null);
  if (!request.runner)
    return result("blocked", "adapter_sandbox_runner_required", trust, null, null, null);
  const projectRoot = validateProjectRoot(request.project_root);
  if (!verifySourceAnalysisResult(request.input)) fail("invalid_input", "$.input");
  if (analyzeSourceRepository({ root: projectRoot }).result_digest !== request.input.result_digest)
    fail("execution_blocked", "$.input");
  const inputJson = guarded(() => canonicalSourceAnalysisResult(request.input));
  if (Buffer.byteLength(inputJson, "utf8") > 1_048_576) fail("limit_exceeded", "$.input");
  const manifest = request.signed_manifest.manifest;
  const sourceAnalysisDigest = request.input.result_digest;
  const projectRootDigest = digestValue("khanect.adapter-project-root.v1", projectRoot);
  const requestDigest = digestValue("khanect.adapter-request.v1", {
    manifest_digest: trust.manifest_digest,
    artifact_digest: manifest.artifact_digest,
    sbom_digest: manifest.sbom_digest,
    source_analysis_digest: sourceAnalysisDigest,
    project_root_digest: projectRootDigest,
    budgets: manifest.budgets,
  });
  let raw: SandboxRunResult;
  try {
    raw = await request.runner.run({
      adapter_id: manifest.adapter_id,
      version: manifest.version,
      artifact_digest: manifest.artifact_digest,
      sbom_digest: manifest.sbom_digest,
      runtime: manifest.runtime as "node" | "python",
      entrypoint: manifest.entrypoint,
      project_root: projectRoot,
      input_json: inputJson,
      request_digest: requestDigest,
      timeout_ms: manifest.budgets.timeout_ms,
      max_stdout_bytes: manifest.budgets.max_stdout_bytes,
      max_stderr_bytes: manifest.budgets.max_stderr_bytes,
      environment: Object.freeze({
        KHANECT_ADAPTER_ID: manifest.adapter_id,
        KHANECT_ADAPTER_VERSION: manifest.version,
        KHANECT_NETWORK: "denied",
        KHANECT_WRITES: "denied",
        KHANECT_CHILD_PROCESS: "denied",
      }),
      network: false,
      writable_paths: [],
      allow_child_process: false,
    });
  } catch {
    return result("failed", "adapter_runner_failed", trust, null, null, null);
  }
  let run: SandboxRunResult;
  try {
    run = validateRunResult(
      raw,
      manifest.artifact_digest,
      manifest.budgets.max_stdout_bytes,
      manifest.budgets.max_stderr_bytes,
      requestDigest,
    );
  } catch {
    return result("failed", "adapter_runner_contract_invalid", trust, null, null, null);
  }
  const stderrDigest = bytesDigest("khanect.adapter-stderr.v1", run.stderr);
  if (run.timed_out) return result("failed", "adapter_timeout", trust, null, null, stderrDigest);
  if (run.exit_code !== 0)
    return result("failed", "adapter_nonzero_exit", trust, null, null, stderrDigest);
  let parsed: unknown;
  try {
    parsed = parseUniqueJson(run.stdout);
    assertData(parsed, 0, { nodes: 0 });
  } catch (error) {
    if (error instanceof AdapterError)
      return result("failed", `adapter_output_${error.code}`, trust, null, null, stderrDigest);
    return result("failed", "adapter_output_invalid_json", trust, null, null, stderrDigest);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return result("failed", "adapter_output_invalid_schema", trust, null, null, stderrDigest);
  const output = parsed as Record<string, unknown>;
  const keys = Reflect.ownKeys(output);
  if (
    keys.length !== 3 ||
    !keys.every((key) => typeof key === "string") ||
    !["evidence_schema_id", "result", "schema_id"].every((key) => keys.includes(key)) ||
    output.schema_id !== manifest.output_schema_id ||
    output.evidence_schema_id !== manifest.evidence_schema_id
  )
    return result("failed", "adapter_output_invalid_schema", trust, null, null, stderrDigest);
  const validatedOutput = validateAdapterOutput(output);
  if (!validatedOutput)
    return result("failed", "adapter_output_invalid_schema", trust, null, null, stderrDigest);
  const outputBytes = canonicalBytes(validatedOutput);
  if (Buffer.byteLength(outputBytes, "utf8") > manifest.budgets.max_output_bytes)
    return result("failed", "adapter_output_limit_exceeded", trust, null, null, stderrDigest);
  const cloned = JSON.parse(outputBytes) as AdapterOutputEnvelope;
  const execution = result(
    "completed",
    "adapter_completed",
    trust,
    cloned,
    digestValue("khanect.adapter-output.v1", cloned),
    stderrDigest,
    sourceAnalysisDigest,
    requestDigest,
  );
  EXECUTION_CONTEXT.set(execution, {
    source_analysis_digest: sourceAnalysisDigest,
    project_root_digest: projectRootDigest,
  });
  return execution;
}

/** Verifies private in-memory receipt context without exposing its canonical root. */
export function verifyAdapterExecutionContext(
  value: unknown,
  sourceAnalysisDigest: string,
  projectRoot: string,
): boolean {
  try {
    if (!verifyAdapterExecutionResult(value) || typeof sourceAnalysisDigest !== "string")
      return false;
    const context = EXECUTION_CONTEXT.get(value);
    return (
      context?.source_analysis_digest === sourceAnalysisDigest &&
      context.project_root_digest ===
        digestValue("khanect.adapter-project-root.v1", validateProjectRoot(projectRoot))
    );
  } catch {
    return false;
  }
}

export function verifyAdapterExecutionResult(value: unknown): value is AdapterExecutionResult {
  try {
    assertData(value, 0, { nodes: 0 });
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const record = value as Record<string, unknown>;
    if (
      !exactKeys(record, [
        "status",
        "reason_code",
        "trust",
        "output",
        "output_digest",
        "stderr_digest",
        "source_analysis_digest",
        "request_digest",
      ]) ||
      !["completed", "blocked", "failed"].includes(record.status as string) ||
      typeof record.reason_code !== "string" ||
      !/^[a-z][a-z0-9_.-]{0,127}$/.test(record.reason_code) ||
      !record.trust ||
      typeof record.trust !== "object" ||
      Array.isArray(record.trust)
    )
      return false;
    const trust = record.trust as Record<string, unknown>;
    if (
      !exactKeys(trust, ["status", "adapter_id", "version", "manifest_digest", "reason_code"]) ||
      ![
        "approved",
        "unsigned_advisory",
        "invalid_signature",
        "signed_unapproved",
        "revoked",
        "unsupported_runtime",
        "permission_blocked",
        "registry_invalid",
      ].includes(trust.status as string) ||
      typeof trust.adapter_id !== "string" ||
      !/^[a-z][a-z0-9.-]{0,127}$/.test(trust.adapter_id) ||
      typeof trust.version !== "string" ||
      !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/.test(trust.version) ||
      typeof trust.manifest_digest !== "string" ||
      !/^sha256:[a-f0-9]{64}$/.test(trust.manifest_digest) ||
      typeof trust.reason_code !== "string" ||
      !/^[a-z][a-z0-9_.-]{0,127}$/.test(trust.reason_code)
    )
      return false;
    if (
      record.source_analysis_digest !== null &&
      (typeof record.source_analysis_digest !== "string" ||
        !/^sha256:[a-f0-9]{64}$/.test(record.source_analysis_digest))
    )
      return false;
    if (
      record.request_digest !== null &&
      (typeof record.request_digest !== "string" ||
        !/^sha256:[a-f0-9]{64}$/.test(record.request_digest))
    )
      return false;
    if (
      record.stderr_digest !== null &&
      (typeof record.stderr_digest !== "string" ||
        !/^sha256:[a-f0-9]{64}$/.test(record.stderr_digest))
    )
      return false;
    if (record.status === "completed") {
      if (
        !EXECUTION_RECEIPTS.has(value as object) ||
        record.reason_code !== "adapter_completed" ||
        trust.status !== "approved" ||
        trust.reason_code !== "adapter_approved" ||
        typeof record.source_analysis_digest !== "string" ||
        typeof record.request_digest !== "string" ||
        !record.output ||
        typeof record.output !== "object"
      )
        return false;
      const output = validateAdapterOutput(record.output as Record<string, unknown>);
      return (
        output !== null &&
        typeof record.output_digest === "string" &&
        digestValue("khanect.adapter-output.v1", output) === record.output_digest
      );
    }
    return record.output === null && record.output_digest === null;
  } catch {
    return false;
  }
}

function validateAdapterOutput(value: Record<string, unknown>): AdapterOutputEnvelope | null {
  try {
    if (
      value.schema_id !== "khanect.adapter-output.v1" ||
      value.evidence_schema_id !== "khanect.adapter-evidence.v1" ||
      !value.result ||
      typeof value.result !== "object" ||
      Array.isArray(value.result)
    )
      return null;
    const payload = value.result as Record<string, unknown>;
    if (!exactKeys(payload, ["evidence", "findings", "limitations"])) return null;
    if (!Array.isArray(payload.evidence) || payload.evidence.length > 1_000) return null;
    let lastEvidence = "";
    const evidenceIds = new Set<string>();
    for (const item of payload.evidence) {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      if (
        !exactKeys(record, ["evidence_id", "kind", "path", "evidence_digest", "confidence"]) ||
        typeof record.evidence_id !== "string" ||
        !/^adapter-evidence:sha256:[a-f0-9]{64}$/.test(record.evidence_id) ||
        (lastEvidence && lastEvidence >= record.evidence_id) ||
        evidenceIds.has(record.evidence_id) ||
        typeof record.kind !== "string" ||
        !ADAPTER_EVIDENCE_KINDS.has(record.kind) ||
        (record.path !== null && !safeRelativeEvidencePath(record.path)) ||
        typeof record.evidence_digest !== "string" ||
        !/^sha256:[a-f0-9]{64}$/.test(record.evidence_digest) ||
        !["high", "medium", "low"].includes(record.confidence as string)
      )
        return null;
      evidenceIds.add(record.evidence_id);
      lastEvidence = record.evidence_id;
    }
    if (!Array.isArray(payload.findings) || payload.findings.length > 1_000) return null;
    let lastFinding = "";
    for (const item of payload.findings) {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      if (
        !exactKeys(record, ["code", "severity", "evidence_id"]) ||
        typeof record.code !== "string" ||
        !ADAPTER_FINDING_CODES.has(record.code) ||
        !["major", "minor", "info"].includes(record.severity as string) ||
        (record.evidence_id !== null &&
          (typeof record.evidence_id !== "string" || !evidenceIds.has(record.evidence_id)))
      )
        return null;
      const identity = `${record.code}\0${record.evidence_id ?? ""}`;
      if (lastFinding && lastFinding >= identity) return null;
      lastFinding = identity;
    }
    if (!Array.isArray(payload.limitations) || payload.limitations.length > 100) return null;
    let lastLimitation = "";
    for (const item of payload.limitations) {
      if (
        typeof item !== "string" ||
        !ADAPTER_LIMITATIONS.has(item) ||
        (lastLimitation && lastLimitation >= item)
      )
        return null;
      lastLimitation = item;
    }
    return value as unknown as AdapterOutputEnvelope;
  } catch {
    return null;
  }
}

function safeRelativeEvidencePath(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return false;
  return classifySourceRelativePath(value).allowed;
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string") || keys.length !== expected.length) return false;
  return expected.every((key) => keys.includes(key));
}

function validateExecuteInput(value: unknown): ExecuteAdapterInput {
  return guarded(() => {
    if (types.isProxy(value) || !value || typeof value !== "object" || Array.isArray(value))
      fail("invalid_input", "$");
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(descriptors);
    const required = [
      "signed_manifest",
      "updates",
      "minimum_sequence",
      "project_root",
      "input",
      "now",
    ];
    if (
      keys.some((key) => typeof key !== "string") ||
      required.some((key) => !keys.includes(key)) ||
      keys.some((key) => ![...required, "runner"].includes(key as string)) ||
      Object.values(descriptors).some((descriptor) => !("value" in descriptor))
    )
      fail("invalid_input", "$");
    const record = value as ExecuteAdapterInput;
    if (
      record.runner !== undefined &&
      (types.isProxy(record.runner) ||
        !record.runner ||
        typeof record.runner !== "object" ||
        typeof record.runner.run !== "function")
    )
      fail("invalid_input", "$.runner");
    return record;
  });
}

function validateProjectRoot(value: unknown): string {
  if (
    typeof value !== "string" ||
    !isAbsolute(value) ||
    normalize(value) !== value ||
    resolve(value) !== value ||
    value.includes("\0")
  )
    fail("invalid_input", "$.project_root");
  return guarded(() => {
    const stat = lstatSync(value);
    if (!stat.isDirectory() || stat.isSymbolicLink() || realpathSync(value) !== value)
      fail("execution_blocked", "$.project_root");
    if (typeof process.getuid === "function" && stat.uid !== process.getuid())
      fail("execution_blocked", "$.project_root");
    if (platform() !== "win32" && (stat.mode & 0o022) !== 0)
      fail("execution_blocked", "$.project_root");
    return value;
  }, "execution_blocked");
}

function validateRunResult(
  value: unknown,
  expectedArtifactDigest: string,
  maxStdout: number,
  maxStderr: number,
  expectedRequestDigest: string,
): SandboxRunResult {
  return guarded(() => {
    if (types.isProxy(value) || !value || typeof value !== "object" || Array.isArray(value))
      fail("execution_failed", "$.runner");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail("execution_failed", "$.runner");
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(descriptors);
    if (
      keys.length !== 6 ||
      !["artifact_digest", "request_digest", "exit_code", "timed_out", "stdout", "stderr"].every(
        (key) => keys.includes(key),
      ) ||
      Object.values(descriptors).some((descriptor) => !("value" in descriptor))
    )
      fail("execution_failed", "$.runner");
    const record = value as Record<string, unknown>;
    if (record.artifact_digest !== expectedArtifactDigest)
      fail("execution_failed", "$.runner.artifact_digest");
    if (record.request_digest !== expectedRequestDigest)
      fail("execution_failed", "$.runner.request_digest");
    if (
      record.exit_code !== null &&
      (!Number.isSafeInteger(record.exit_code) ||
        (record.exit_code as number) < 0 ||
        (record.exit_code as number) > 255)
    )
      fail("execution_failed", "$.runner.exit_code");
    if (typeof record.timed_out !== "boolean") fail("execution_failed", "$.runner.timed_out");
    if (!(record.stdout instanceof Uint8Array) || !(record.stderr instanceof Uint8Array))
      fail("execution_failed", "$.runner");
    if (record.stdout.byteLength > maxStdout || record.stderr.byteLength > maxStderr)
      fail("limit_exceeded", "$.runner");
    return {
      artifact_digest: record.artifact_digest as string,
      request_digest: record.request_digest as string,
      exit_code: record.exit_code as number | null,
      timed_out: record.timed_out,
      stdout: Uint8Array.from(record.stdout),
      stderr: Uint8Array.from(record.stderr),
    };
  }, "execution_failed");
}

function bytesDigest(domain: string, bytes: Uint8Array): string | null {
  if (bytes.byteLength === 0) return null;
  return `sha256:${createHash("sha256").update(`${domain}\0`, "utf8").update(bytes).digest("hex")}`;
}

function result(
  status: AdapterExecutionResult["status"],
  reason_code: string,
  trust: AdapterExecutionResult["trust"],
  output: AdapterOutputEnvelope | null,
  output_digest: string | null,
  stderr_digest: string | null,
  source_analysis_digest: string | null = null,
  request_digest: string | null = null,
): AdapterExecutionResult {
  const receipt = deepFreeze({
    status,
    reason_code,
    trust,
    source_analysis_digest,
    request_digest,
    output,
    output_digest,
    stderr_digest,
  });
  EXECUTION_RECEIPTS.add(receipt);
  return receipt;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
