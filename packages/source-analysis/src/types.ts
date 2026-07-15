export const SOURCE_ANALYSIS_SCHEMA_VERSION = 1 as const;
export const SOURCE_DETECT_KIND = "source_detect" as const;
export const SOURCE_ANALYSIS_KIND = "source_analysis" as const;

export const SOURCE_FRAMEWORKS = [
  "nextjs",
  "vite",
  "remix",
  "astro",
  "nuxt",
  "sveltekit",
  "legacy_js",
  "static_js",
  "generic_js",
] as const;
export type SourceFramework = (typeof SOURCE_FRAMEWORKS)[number];

export const SOURCE_PACKAGE_MANAGERS = ["pnpm", "npm", "yarn", "bun", "unknown"] as const;
export type SourcePackageManager = (typeof SOURCE_PACKAGE_MANAGERS)[number];

export const SOURCE_CAPABILITIES = [
  "javascript_syntax",
  "typescript_syntax",
  "route_evidence",
  "metadata_evidence",
  "config_evidence",
  "package_manifest",
  "html_entry",
] as const;
export type SourceCapability = (typeof SOURCE_CAPABILITIES)[number];

export type SourceBlockReason =
  | "dependency_tree"
  | "build_output"
  | "version_control"
  | "credential_path"
  | "lockfile_content"
  | "archive_content"
  | "invalid_path"
  | "path_limit"
  | "symlink"
  | "hardlink"
  | "wrong_owner"
  | "unsafe_mode"
  | "non_regular"
  | "file_too_large"
  | "invalid_utf8"
  | "nul_byte"
  | "unsupported_extension";

export interface SourceBlockedEntry {
  path: string;
  reason: SourceBlockReason;
}

export interface SourceFingerprint {
  observed_entries: number;
  analyzed_files: number;
  analyzed_bytes: number;
  blocked_entries: number;
  repository_digest: string;
}

export interface AdapterProposal {
  adapter_id: string;
  framework: SourceFramework;
  trust: "unsigned_advisory";
  reason_code: "framework_detected_no_trusted_adapter";
}

export interface SourceDetectResult {
  schema_version: typeof SOURCE_ANALYSIS_SCHEMA_VERSION;
  kind: typeof SOURCE_DETECT_KIND;
  framework: SourceFramework;
  package_manager: SourcePackageManager;
  capabilities: readonly SourceCapability[];
  unsupported_enrichments: readonly string[];
  adapter_proposals: readonly AdapterProposal[];
  fingerprint: SourceFingerprint;
  blocked: readonly SourceBlockedEntry[];
  result_digest: string;
}

export type SourceEvidenceKind =
  | "config"
  | "export"
  | "framework"
  | "html_entry"
  | "metadata"
  | "package_manifest"
  | "route"
  | "syntax";

export interface SourceEvidence {
  evidence_id: string;
  kind: SourceEvidenceKind;
  path: string;
  symbol: string | null;
  detail_code: string;
  content_digest: string;
  confidence: "high" | "medium" | "low";
}

export interface SourceDiagnostic {
  path: string;
  code: number;
  category: "error" | "warning";
  line: number;
  character: number;
}

export interface SourceRoute {
  path: string;
  route: string;
  kind: "page" | "api";
  confidence: "high" | "medium";
}

export interface SourceMetadataSignal {
  path: string;
  key: string;
  confidence: "high" | "medium";
}

export interface SourceAnalysisResult {
  schema_version: typeof SOURCE_ANALYSIS_SCHEMA_VERSION;
  kind: typeof SOURCE_ANALYSIS_KIND;
  detect_digest: string;
  framework: SourceFramework;
  package_manager: SourcePackageManager;
  analyzed_files: readonly string[];
  routes: readonly SourceRoute[];
  metadata: readonly SourceMetadataSignal[];
  evidence: readonly SourceEvidence[];
  diagnostics: readonly SourceDiagnostic[];
  blocked: readonly SourceBlockedEntry[];
  limitations: readonly string[];
  result_digest: string;
}

export interface SourceAnalysisInput {
  root: string;
}
