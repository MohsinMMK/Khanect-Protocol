import { createPublicKey, verify } from "node:crypto";
import { canonicalBytes } from "./canonical.js";
import { fail, guarded } from "./errors.js";
import type {
  AdapterRegistryDocument,
  AdapterTrustDecision,
  RegistryKey,
  SignedAdapterManifest,
  SignedAdapterRegistry,
} from "./types.js";
import {
  adapterManifestDigest,
  validateAdapterManifest,
  validateAdapterRegistry,
  validateSignedAdapterManifest,
  validateSignedAdapterRegistry,
} from "./validation.js";

const BOOTSTRAP_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA3YdYCjqYvbHy+Z7yZmWduVHxakuWPo055MGxJIkKmuM=
-----END PUBLIC KEY-----
`;

/** Deny-all bootstrap. Private signing material is intentionally not stored in this repository. */
export const EMBEDDED_ADAPTER_REGISTRY: AdapterRegistryDocument = deepFreeze({
  schema_version: 1,
  sequence: 0,
  issued_at: "2026-07-15T00:00:00.000Z",
  expires_at: "2036-07-15T00:00:00.000Z",
  keys: [
    {
      key_id: "khanect-root-7f1ad95a6a316197",
      public_key_pem: BOOTSTRAP_PUBLIC_KEY,
      not_before: "2026-07-15T00:00:00.000Z",
      not_after: "2036-07-15T00:00:00.000Z",
      revoked: false,
    },
  ],
  approvals: [],
});

export function adapterManifestSigningBytes(value: unknown): Uint8Array {
  const manifest = validateAdapterManifest(value);
  return Buffer.from(`khanect.adapter-manifest.signature.v1\0${canonicalBytes(manifest)}`, "utf8");
}

export function adapterRegistrySigningBytes(value: unknown): Uint8Array {
  const registry = validateAdapterRegistry(value);
  return Buffer.from(`khanect.adapter-registry.signature.v1\0${canonicalBytes(registry)}`, "utf8");
}

export function applySignedRegistryUpdate(options: {
  current?: AdapterRegistryDocument;
  update: SignedAdapterRegistry;
  now: string;
}): AdapterRegistryDocument {
  return guarded(() => {
    const current = validateAdapterRegistry(options.current ?? EMBEDDED_ADAPTER_REGISTRY);
    const update = validateSignedAdapterRegistry(options.update);
    normalizedNow(options.now);
    if (!activeRegistry(current, options.now)) fail("registry_invalid", "$.current");
    if (update.registry.sequence <= current.sequence)
      fail("registry_invalid", "$.registry.sequence");
    if (!activeRegistry(update.registry, options.now)) fail("registry_invalid", "$.registry");
    const signer = current.keys.find((key) => key.key_id === update.key_id);
    if (!signer || !activeKey(signer, options.now)) fail("invalid_signature", "$.key_id");
    if (!verifyBytes(signer, adapterRegistrySigningBytes(update.registry), update.signature))
      fail("invalid_signature", "$.signature");
    return update.registry;
  }, "registry_invalid");
}

export function classifyUnsignedAdapter(value: unknown): AdapterTrustDecision {
  const manifest = validateAdapterManifest(value);
  return deepFreeze({
    status: "unsigned_advisory",
    adapter_id: manifest.adapter_id,
    version: manifest.version,
    manifest_digest: adapterManifestDigest(manifest),
    reason_code: "adapter_unsigned_advisory_only",
  });
}

export function evaluateAdapterTrust(options: {
  signed_manifest: SignedAdapterManifest;
  registry: AdapterRegistryDocument;
  now: string;
}): AdapterTrustDecision {
  return guarded(() => {
    normalizedNow(options.now);
    const signed = validateSignedAdapterManifest(options.signed_manifest);
    const registry = validateAdapterRegistry(options.registry);
    const manifest = signed.manifest;
    const manifestDigest = adapterManifestDigest(manifest);
    const decision = (status: AdapterTrustDecision["status"], reason_code: string) =>
      deepFreeze({
        status,
        adapter_id: manifest.adapter_id,
        version: manifest.version,
        manifest_digest: manifestDigest,
        reason_code,
      });
    if (!activeRegistry(registry, options.now))
      return decision("registry_invalid", "adapter_registry_inactive");
    const key = registry.keys.find((item) => item.key_id === signed.key_id);
    if (!key) return decision("invalid_signature", "adapter_signing_key_unknown");
    if (key.revoked) return decision("revoked", "adapter_signing_key_revoked");
    if (!activeKey(key, options.now))
      return decision("invalid_signature", "adapter_signing_key_inactive");
    if (!verifyBytes(key, adapterManifestSigningBytes(manifest), signed.signature))
      return decision("invalid_signature", "adapter_signature_invalid");
    const approval = registry.approvals.find(
      (item) => item.adapter_id === manifest.adapter_id && item.version === manifest.version,
    );
    if (!approval) return decision("signed_unapproved", "adapter_not_in_registry");
    if (approval.status === "revoked") return decision("revoked", "adapter_approval_revoked");
    if (
      approval.manifest_digest !== manifestDigest ||
      approval.artifact_digest !== manifest.artifact_digest
    )
      return decision("signed_unapproved", "adapter_registry_binding_mismatch");
    if (
      manifest.capabilities.some(
        (capability) => !approval.allowed_capabilities.includes(capability),
      )
    )
      return decision("permission_blocked", "adapter_capability_not_approved");
    if (manifest.runtime !== "node" && manifest.runtime !== "python")
      return decision("unsupported_runtime", "adapter_runtime_not_executable");
    if (manifest.capabilities.some((capability) => capability !== "project_read"))
      return decision("permission_blocked", "adapter_capability_exceeds_m3_ceiling");
    if (
      manifest.input_schema_id !== "khanect.source-analysis.v1" ||
      manifest.output_schema_id !== "khanect.adapter-output.v1" ||
      manifest.evidence_schema_id !== "khanect.adapter-evidence.v1"
    )
      return decision("signed_unapproved", "adapter_schema_not_supported");
    return decision("approved", "adapter_approved");
  });
}

function verifyBytes(key: RegistryKey, bytes: Uint8Array, signature: string): boolean {
  try {
    const decoded = Buffer.from(signature, "base64url");
    if (decoded.byteLength !== 64) return false;
    return verify(null, bytes, createPublicKey(key.public_key_pem), decoded);
  } catch {
    return false;
  }
}

function activeRegistry(registry: AdapterRegistryDocument, now: string): boolean {
  return registry.issued_at <= now && now < registry.expires_at;
}
function activeKey(key: RegistryKey, now: string): boolean {
  return !key.revoked && key.not_before <= now && now < key.not_after;
}
function normalizedNow(value: unknown): asserts value is string {
  if (typeof value !== "string") fail("invalid_input", "$.now");
  try {
    if (new Date(value).toISOString() !== value) fail("invalid_input", "$.now");
  } catch {
    fail("invalid_input", "$.now");
  }
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
