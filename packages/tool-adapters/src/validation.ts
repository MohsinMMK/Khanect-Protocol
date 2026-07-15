import { createPublicKey } from "node:crypto";
import { ADAPTER_CAPABILITIES, ADAPTER_RUNTIMES } from "./types.js";
import type {
  AdapterCapability,
  AdapterManifest,
  AdapterRegistryDocument,
  SignedAdapterManifest,
  SignedAdapterRegistry,
} from "./types.js";
import { assertData, canonicalBytes, digestValue } from "./canonical.js";
import { fail, guarded } from "./errors.js";

const ID = /^[a-z][a-z0-9.-]{0,127}$/;
const SCHEMA_ID = /^[a-z][a-z0-9._-]{0,127}$/;
const SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/;
const SHA = /^sha256:[a-f0-9]{64}$/;
const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
const KEY_ID = /^[a-z][a-z0-9-]{0,127}$/;
const SPDX = /^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CAPABILITIES = new Set<string>(ADAPTER_CAPABILITIES);

export function validateAdapterManifest(value: unknown): AdapterManifest {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const manifest = object(value, "$");
    exact(manifest, [
      "schema_version",
      "adapter_id",
      "version",
      "runtime",
      "entrypoint",
      "artifact_digest",
      "sbom_digest",
      "capabilities",
      "input_schema_id",
      "output_schema_id",
      "evidence_schema_id",
      "budgets",
      "sandbox_mode",
      "update_policy",
      "tool",
    ]);
    if (manifest.schema_version !== 1) invalid("$.schema_version");
    match(manifest.adapter_id, ID, "$.adapter_id");
    match(manifest.version, SEMVER, "$.version");
    member(manifest.runtime, ADAPTER_RUNTIMES, "$.runtime");
    relativeEntrypoint(manifest.entrypoint, manifest.runtime);
    match(manifest.artifact_digest, SHA, "$.artifact_digest");
    match(manifest.sbom_digest, SHA, "$.sbom_digest");
    capabilities(manifest.capabilities, "$.capabilities");
    match(manifest.input_schema_id, SCHEMA_ID, "$.input_schema_id");
    match(manifest.output_schema_id, SCHEMA_ID, "$.output_schema_id");
    match(manifest.evidence_schema_id, SCHEMA_ID, "$.evidence_schema_id");
    const budgets = object(manifest.budgets, "$.budgets");
    exact(budgets, ["timeout_ms", "max_stdout_bytes", "max_stderr_bytes", "max_output_bytes"]);
    integer(budgets.timeout_ms, 100, 30_000, "$.budgets.timeout_ms");
    integer(budgets.max_stdout_bytes, 1, 1_048_576, "$.budgets.max_stdout_bytes");
    integer(budgets.max_stderr_bytes, 0, 262_144, "$.budgets.max_stderr_bytes");
    integer(budgets.max_output_bytes, 1, 1_048_576, "$.budgets.max_output_bytes");
    if (manifest.sandbox_mode !== "injected") invalid("$.sandbox_mode");
    if (manifest.update_policy !== "pinned_only") invalid("$.update_policy");
    const tool = object(manifest.tool, "$.tool");
    exact(tool, ["name", "version", "license", "source_url", "source_revision"]);
    bounded(tool.name, 1, 128, "$.tool.name");
    match(tool.version, SEMVER, "$.tool.version");
    match(tool.license, SPDX, "$.tool.license");
    httpsUrl(tool.source_url, "$.tool.source_url");
    if (
      typeof tool.source_revision !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/.test(tool.source_revision)
    )
      invalid("$.tool.source_revision");
    return freeze(clone(value) as AdapterManifest);
  });
}

export function validateSignedAdapterManifest(value: unknown): SignedAdapterManifest {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const envelope = object(value, "$");
    exact(envelope, ["manifest", "key_id", "signature"]);
    const manifest = validateAdapterManifest(envelope.manifest);
    match(envelope.key_id, KEY_ID, "$.key_id");
    match(envelope.signature, SIGNATURE, "$.signature");
    return freeze({ manifest, key_id: envelope.key_id, signature: envelope.signature });
  });
}

export function validateAdapterRegistry(value: unknown): AdapterRegistryDocument {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const registry = object(value, "$");
    exact(registry, ["schema_version", "sequence", "issued_at", "expires_at", "keys", "approvals"]);
    if (registry.schema_version !== 1) invalid("$.schema_version");
    integer(registry.sequence, 0, Number.MAX_SAFE_INTEGER, "$.sequence");
    instant(registry.issued_at, "$.issued_at");
    instant(registry.expires_at, "$.expires_at");
    if ((registry.issued_at as string) >= (registry.expires_at as string)) invalid("$.expires_at");
    const keys = array(registry.keys, 128, "$.keys");
    const seenKeys = new Set<string>();
    let lastKey = "";
    for (const item of keys) {
      const key = object(item, "$.keys");
      exact(key, ["key_id", "public_key_pem", "not_before", "not_after", "revoked"]);
      match(key.key_id, KEY_ID, "$.keys.key_id");
      if (seenKeys.has(key.key_id as string) || (lastKey && lastKey >= (key.key_id as string)))
        invalid("$.keys");
      seenKeys.add(key.key_id as string);
      lastKey = key.key_id as string;
      bounded(key.public_key_pem, 80, 1_024, "$.keys.public_key_pem");
      if (
        !(key.public_key_pem as string).startsWith("-----BEGIN PUBLIC KEY-----\n") ||
        !(key.public_key_pem as string).endsWith("-----END PUBLIC KEY-----\n")
      )
        invalid("$.keys.public_key_pem");
      try {
        if (createPublicKey(key.public_key_pem as string).asymmetricKeyType !== "ed25519")
          invalid("$.keys.public_key_pem");
      } catch {
        invalid("$.keys.public_key_pem");
      }
      instant(key.not_before, "$.keys.not_before");
      instant(key.not_after, "$.keys.not_after");
      if ((key.not_before as string) >= (key.not_after as string)) invalid("$.keys.not_after");
      if (typeof key.revoked !== "boolean") invalid("$.keys.revoked");
    }
    const approvals = array(registry.approvals, 10_000, "$.approvals");
    const seenApprovals = new Set<string>();
    let lastApproval = "";
    for (const item of approvals) {
      const approval = object(item, "$.approvals");
      exact(approval, [
        "adapter_id",
        "version",
        "manifest_digest",
        "artifact_digest",
        "allowed_capabilities",
        "status",
      ]);
      match(approval.adapter_id, ID, "$.approvals.adapter_id");
      match(approval.version, SEMVER, "$.approvals.version");
      match(approval.manifest_digest, SHA, "$.approvals.manifest_digest");
      match(approval.artifact_digest, SHA, "$.approvals.artifact_digest");
      capabilities(approval.allowed_capabilities, "$.approvals.allowed_capabilities");
      if (approval.status !== "approved" && approval.status !== "revoked")
        invalid("$.approvals.status");
      const identity = `${approval.adapter_id}\0${approval.version}`;
      if (seenApprovals.has(identity) || (lastApproval && lastApproval >= identity))
        invalid("$.approvals");
      seenApprovals.add(identity);
      lastApproval = identity;
    }
    return freeze(clone(value) as AdapterRegistryDocument);
  });
}

export function validateSignedAdapterRegistry(value: unknown): SignedAdapterRegistry {
  return guarded(() => {
    assertData(value, 0, { nodes: 0 });
    const envelope = object(value, "$");
    exact(envelope, ["registry", "key_id", "signature"]);
    const registry = validateAdapterRegistry(envelope.registry);
    match(envelope.key_id, KEY_ID, "$.key_id");
    match(envelope.signature, SIGNATURE, "$.signature");
    return freeze({ registry, key_id: envelope.key_id, signature: envelope.signature });
  });
}

export function canonicalAdapterManifest(value: unknown): string {
  return canonicalBytes(validateAdapterManifest(value));
}
export function adapterManifestDigest(value: unknown): string {
  return digestValue("khanect.adapter-manifest.v1", validateAdapterManifest(value));
}
export function canonicalAdapterRegistry(value: unknown): string {
  return canonicalBytes(validateAdapterRegistry(value));
}
export function adapterRegistryDigest(value: unknown): string {
  return digestValue("khanect.adapter-registry.v1", validateAdapterRegistry(value));
}

function capabilities(value: unknown, path: string): asserts value is AdapterCapability[] {
  const values = array(value, ADAPTER_CAPABILITIES.length, path);
  let last = "";
  for (const item of values) {
    if (typeof item !== "string" || !CAPABILITIES.has(item) || (last && last >= item))
      invalid(path);
    last = item;
  }
}
function relativeEntrypoint(value: unknown, runtime: unknown): void {
  bounded(value, 1, 256, "$.entrypoint");
  const path = value as string;
  if (
    path.includes("\\") ||
    path.includes("\0") ||
    path.startsWith("/") ||
    /^[A-Za-z]:\//.test(path) ||
    path.split("/").some((segment) => !segment || segment === "." || segment === "..")
  )
    invalid("$.entrypoint");
  if (runtime === "node" && !/\.(?:cjs|js|mjs)$/.test(path)) invalid("$.entrypoint");
  if (runtime === "python" && !path.endsWith(".py")) invalid("$.entrypoint");
}
function httpsUrl(value: unknown, path: string): void {
  bounded(value, 1, 2_048, path);
  try {
    const url = new URL(value as string);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      invalid(path);
  } catch {
    invalid(path);
  }
}
function instant(value: unknown, path: string): asserts value is string {
  if (typeof value !== "string" || !ISO.test(value)) invalid(path);
  try {
    if (new Date(value).toISOString() !== value) invalid(path);
  } catch {
    invalid(path);
  }
}
function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid(path);
  return value as Record<string, unknown>;
}
function array(value: unknown, max: number, path: string): unknown[] {
  if (!Array.isArray(value) || value.length > max) invalid(path);
  return value;
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== "string")) invalid("$");
  const actual = (own as string[]).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
    invalid("$");
}
function bounded(value: unknown, min: number, max: number, path: string): asserts value is string {
  if (typeof value !== "string" || value.length < min || value.length > max) invalid(path);
}
function match(value: unknown, regex: RegExp, path: string): asserts value is string {
  if (typeof value !== "string" || !regex.test(value)) invalid(path);
}
function member<const T extends readonly string[]>(value: unknown, values: T, path: string): void {
  if (typeof value !== "string" || !(values as readonly string[]).includes(value)) invalid(path);
}
function integer(value: unknown, min: number, max: number, path: string): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max)
    invalid(path);
}
function clone<T>(value: T): T {
  return JSON.parse(canonicalBytes(value)) as T;
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
function invalid(path: string): never {
  fail("invalid_input", path);
}
