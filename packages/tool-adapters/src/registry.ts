import { createPublicKey, verify } from "node:crypto";
import { types } from "node:util";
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
MCowBQYDK2VwAyEASwh6O6tdjj7zcJXt2pVz0q02upCGCHkbvqpU0X6f034=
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

/** Resolves serializable signed updates from immutable deny-all bootstrap only. */
export function resolveSignedRegistryChain(options: {
  updates: readonly SignedAdapterRegistry[];
  minimum_sequence: number;
  now: string;
}): AdapterRegistryDocument {
  return guarded(() => {
    const input = closedOptions(options, ["updates", "minimum_sequence", "now"]);
    if (!("updates" in input) || !("minimum_sequence" in input) || !("now" in input))
      fail("invalid_input", "$");
    normalizedNow(input.now);
    if (!Number.isSafeInteger(input.minimum_sequence) || (input.minimum_sequence as number) < 0)
      fail("invalid_input", "$.minimum_sequence");
    const updates = closedUpdateArray(input.updates);
    let current = EMBEDDED_ADAPTER_REGISTRY;
    if (!activeRegistry(current, input.now)) fail("registry_invalid", "$.bootstrap");
    for (const update of updates) current = applyUpdate(current, update, input.now);
    if (current.sequence < (input.minimum_sequence as number))
      fail("registry_invalid", "$.minimum_sequence");
    return current;
  }, "registry_invalid");
}

/** Compatibility name for resolving an explicitly supplied rooted update chain. */
export function applySignedRegistryUpdate(options: {
  updates: readonly SignedAdapterRegistry[];
  minimum_sequence: number;
  now: string;
}): AdapterRegistryDocument {
  return resolveSignedRegistryChain(options);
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
  updates: readonly SignedAdapterRegistry[];
  minimum_sequence: number;
  now: string;
}): AdapterTrustDecision {
  return guarded(() => {
    const input = closedOptions(options, ["signed_manifest", "updates", "minimum_sequence", "now"]);
    if (
      !("signed_manifest" in input) ||
      !("updates" in input) ||
      !("minimum_sequence" in input) ||
      !("now" in input)
    )
      fail("invalid_input", "$");
    normalizedNow(input.now);
    const signed = validateSignedAdapterManifest(input.signed_manifest);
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
    let registry: AdapterRegistryDocument;
    try {
      registry = resolveSignedRegistryChain({
        updates: input.updates as SignedAdapterRegistry[],
        minimum_sequence: input.minimum_sequence as number,
        now: input.now,
      });
    } catch {
      return decision("registry_invalid", "adapter_registry_chain_invalid");
    }
    const key = registry.keys.find((item) => item.key_id === signed.key_id);
    if (!key) return decision("invalid_signature", "adapter_signing_key_unknown");
    if (key.revoked) return decision("revoked", "adapter_signing_key_revoked");
    if (!activeKey(key, input.now))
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

function applyUpdate(
  current: AdapterRegistryDocument,
  signedUpdate: SignedAdapterRegistry,
  now: string,
): AdapterRegistryDocument {
  const update = validateSignedAdapterRegistry(signedUpdate);
  if (!activeRegistry(current, now)) fail("registry_invalid", "$.current");
  if (update.registry.sequence !== current.sequence + 1)
    fail("registry_invalid", "$.registry.sequence");
  if (!activeRegistry(update.registry, now)) fail("registry_invalid", "$.registry");
  const signer = current.keys.find((key) => key.key_id === update.key_id);
  if (!signer || !activeKey(signer, now)) fail("invalid_signature", "$.key_id");
  if (!verifyBytes(signer, adapterRegistrySigningBytes(update.registry), update.signature))
    fail("invalid_signature", "$.signature");
  return update.registry;
}

function closedOptions(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (types.isProxy(value) || !value || typeof value !== "object" || Array.isArray(value))
    fail("invalid_input", "$");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_input", "$");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some((key) => typeof key !== "string" || !allowed.includes(key)) ||
    Object.values(descriptors).some((descriptor) => !("value" in descriptor))
  )
    fail("invalid_input", "$");
  return Object.fromEntries(
    Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]),
  );
}

function closedUpdateArray(value: unknown): SignedAdapterRegistry[] {
  if (!Array.isArray(value) || types.isProxy(value) || value.length > 128)
    fail("invalid_input", "$.updates");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (
    Object.values(descriptors).some((descriptor) => !("value" in descriptor)) ||
    Reflect.ownKeys(descriptors).some(
      (key) => key !== "length" && (typeof key !== "string" || !/^(?:0|[1-9]\d*)$/.test(key)),
    )
  )
    fail("invalid_input", "$.updates");
  const updates: SignedAdapterRegistry[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !("value" in descriptor)) fail("invalid_input", "$.updates");
    updates.push(validateSignedAdapterRegistry(descriptor.value));
  }
  return updates;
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
