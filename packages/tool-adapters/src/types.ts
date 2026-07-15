export const ADAPTER_MANIFEST_SCHEMA_VERSION = 1 as const;
export const ADAPTER_REGISTRY_SCHEMA_VERSION = 1 as const;
export const ADAPTER_RUNTIMES = ["node", "python", "native", "oci"] as const;
export type AdapterRuntime = (typeof ADAPTER_RUNTIMES)[number];

export const ADAPTER_CAPABILITIES = [
  "project_read",
  "filesystem_write",
  "network",
  "environment_secrets",
  "child_process",
  "arbitrary_host_path",
] as const;
export type AdapterCapability = (typeof ADAPTER_CAPABILITIES)[number];

export interface AdapterResourceBudgets {
  timeout_ms: number;
  max_stdout_bytes: number;
  max_stderr_bytes: number;
  max_output_bytes: number;
}

export interface AdapterToolMetadata {
  name: string;
  version: string;
  license: string;
  source_url: string;
  source_revision: string;
}

export interface AdapterManifest {
  schema_version: typeof ADAPTER_MANIFEST_SCHEMA_VERSION;
  adapter_id: string;
  version: string;
  runtime: AdapterRuntime;
  entrypoint: string;
  artifact_digest: string;
  sbom_digest: string;
  capabilities: readonly AdapterCapability[];
  input_schema_id: string;
  output_schema_id: string;
  evidence_schema_id: string;
  budgets: AdapterResourceBudgets;
  sandbox_mode: "injected";
  update_policy: "pinned_only";
  tool: AdapterToolMetadata;
}

export interface SignedAdapterManifest {
  manifest: AdapterManifest;
  key_id: string;
  signature: string;
}

export interface RegistryKey {
  key_id: string;
  public_key_pem: string;
  not_before: string;
  not_after: string;
  revoked: boolean;
}

export interface RegistryApproval {
  adapter_id: string;
  version: string;
  manifest_digest: string;
  artifact_digest: string;
  allowed_capabilities: readonly AdapterCapability[];
  status: "approved" | "revoked";
}

export interface AdapterRegistryDocument {
  schema_version: typeof ADAPTER_REGISTRY_SCHEMA_VERSION;
  sequence: number;
  issued_at: string;
  expires_at: string;
  keys: readonly RegistryKey[];
  approvals: readonly RegistryApproval[];
}

export interface SignedAdapterRegistry {
  registry: AdapterRegistryDocument;
  key_id: string;
  signature: string;
}

export type AdapterTrustStatus =
  | "approved"
  | "unsigned_advisory"
  | "invalid_signature"
  | "signed_unapproved"
  | "revoked"
  | "unsupported_runtime"
  | "permission_blocked"
  | "registry_invalid";

export interface AdapterTrustDecision {
  status: AdapterTrustStatus;
  adapter_id: string;
  version: string;
  manifest_digest: string;
  reason_code: string;
}

export interface SandboxRunRequest {
  adapter_id: string;
  version: string;
  artifact_digest: string;
  sbom_digest: string;
  runtime: "node" | "python";
  entrypoint: string;
  project_root: string;
  input_json: string;
  request_digest: string;
  timeout_ms: number;
  max_stdout_bytes: number;
  max_stderr_bytes: number;
  environment: Readonly<Record<string, string>>;
  network: false;
  writable_paths: readonly [];
  allow_child_process: false;
}

export interface SandboxRunResult {
  artifact_digest: string;
  request_digest: string;
  exit_code: number | null;
  timed_out: boolean;
  stdout: Uint8Array;
  stderr: Uint8Array;
}

export interface SandboxRunner {
  run(request: SandboxRunRequest): Promise<SandboxRunResult>;
}

export interface ExecuteAdapterInput {
  signed_manifest: SignedAdapterManifest;
  updates: readonly SignedAdapterRegistry[];
  minimum_sequence: number;
  runner?: SandboxRunner;
  project_root: string;
  input: unknown;
  now: string;
}

export interface AdapterOutputEvidence {
  evidence_id: string;
  kind: string;
  path: string | null;
  evidence_digest: string;
  confidence: "high" | "medium" | "low";
}

export interface AdapterOutputFinding {
  code: string;
  severity: "major" | "minor" | "info";
  evidence_id: string | null;
}

export interface AdapterOutputEnvelope {
  schema_id: "khanect.adapter-output.v1";
  evidence_schema_id: "khanect.adapter-evidence.v1";
  result: {
    evidence: readonly AdapterOutputEvidence[];
    findings: readonly AdapterOutputFinding[];
    limitations: readonly string[];
  };
}

export interface AdapterExecutionResult {
  status: "completed" | "blocked" | "failed";
  reason_code: string;
  trust: AdapterTrustDecision;
  source_analysis_digest: string | null;
  request_digest: string | null;
  output: AdapterOutputEnvelope | null;
  output_digest: string | null;
  stderr_digest: string | null;
}
