export { analyzeSourceRepository, detectSourceRepository } from "./scanner.js";
export {
  SOURCE_ANALYSIS_KIND,
  SOURCE_ANALYSIS_SCHEMA_VERSION,
  SOURCE_CAPABILITIES,
  SOURCE_DETECT_KIND,
  SOURCE_FRAMEWORKS,
  SOURCE_PACKAGE_MANAGERS,
  type AdapterProposal,
  type SourceAnalysisInput,
  type SourceAnalysisResult,
  type SourceBlockedEntry,
  type SourceBlockReason,
  type SourceCapability,
  type SourceDetectResult,
  type SourceDiagnostic,
  type SourceEvidence,
  type SourceEvidenceKind,
  type SourceFingerprint,
  type SourceFramework,
  type SourceMetadataSignal,
  type SourcePackageManager,
  type SourceRoute,
} from "./types.js";
export { SourceAnalysisError, type SourceAnalysisErrorCode } from "./errors.js";
export {
  canonicalSourceAnalysisResult,
  canonicalSourceDetectResult,
  verifySourceAnalysisResult,
  verifySourceDetectResult,
} from "./validation.js";

export const SOURCE_ANALYSIS_DESCRIPTOR = {
  name: "@khanect/source-analysis",
  summary: "private deterministic local JS/TS source-analysis preview",
  layer: "private package",
  readiness: "not_supported",
  mockSafe: true,
} as const;

export function describeSourceAnalysis(): typeof SOURCE_ANALYSIS_DESCRIPTOR {
  return SOURCE_ANALYSIS_DESCRIPTOR;
}
