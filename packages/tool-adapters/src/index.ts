export { ADAPTER_JSON_LIMITS, parseUniqueJson } from "./raw-json.js";
export {
  adapterManifestDigest,
  adapterRegistryDigest,
  canonicalAdapterManifest,
  canonicalAdapterRegistry,
  validateAdapterManifest,
  validateAdapterRegistry,
  validateSignedAdapterManifest,
  validateSignedAdapterRegistry,
} from "./validation.js";
export {
  EMBEDDED_ADAPTER_REGISTRY,
  adapterManifestSigningBytes,
  adapterRegistrySigningBytes,
  applySignedRegistryUpdate,
  resolveSignedRegistryChain,
  classifyUnsignedAdapter,
  evaluateAdapterTrust,
} from "./registry.js";
export {
  executeTrustedAdapter,
  verifyAdapterExecutionContext,
  verifyAdapterExecutionResult,
} from "./runtime.js";
export {
  ADAPTER_CONFORMANCE_CHECK_IDS,
  runAdapterConformance,
  type AdapterConformanceCheck,
  type AdapterConformanceResult,
} from "./conformance.js";
export { AdapterError, type AdapterErrorCode } from "./errors.js";
export {
  ADAPTER_CAPABILITIES,
  ADAPTER_MANIFEST_SCHEMA_VERSION,
  ADAPTER_REGISTRY_SCHEMA_VERSION,
  ADAPTER_RUNTIMES,
  type AdapterCapability,
  type AdapterExecutionResult,
  type AdapterManifest,
  type AdapterOutputEnvelope,
  type AdapterOutputEvidence,
  type AdapterOutputFinding,
  type AdapterRegistryDocument,
  type AdapterResourceBudgets,
  type AdapterRuntime,
  type AdapterToolMetadata,
  type AdapterTrustDecision,
  type AdapterTrustStatus,
  type ExecuteAdapterInput,
  type RegistryApproval,
  type RegistryKey,
  type SandboxRunner,
  type SandboxRunRequest,
  type SandboxRunResult,
  type SignedAdapterManifest,
  type SignedAdapterRegistry,
} from "./types.js";

export const TOOL_ADAPTERS_DESCRIPTOR = {
  name: "@khanect/tool-adapters",
  summary: "private signed adapter trust and injected sandbox contracts",
  layer: "private package",
  readiness: "not_supported",
  mockSafe: true,
} as const;

export function describeToolAdapters(): typeof TOOL_ADAPTERS_DESCRIPTOR {
  return TOOL_ADAPTERS_DESCRIPTOR;
}
