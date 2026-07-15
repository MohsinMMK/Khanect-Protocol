import { createHash } from "node:crypto";
import { types } from "node:util";
import {
  canonicalSourceAnalysisResult,
  verifySourceAnalysisResult,
  type SourceAnalysisResult,
} from "@khanect/source-analysis";
import canonicalize from "canonicalize";

export const PERSISTENCE_PROPOSAL_SCHEMA_VERSION = 1 as const;
export const PERSISTENCE_PROPOSAL_KIND = "readiness_persistence_proposal" as const;
export const PERSISTENCE_NAMESPACE = "khanect_readiness" as const;
export const PERSISTENCE_PROVIDERS = ["convex", "postgres", "supabase"] as const;
export type PersistenceProvider = (typeof PERSISTENCE_PROVIDERS)[number];

export type PersistenceErrorCode = "invalid_input" | "limit_exceeded" | "invalid_state";

export class PersistenceAdapterError extends Error {
  readonly code: PersistenceErrorCode;
  readonly path: string;

  constructor(code: PersistenceErrorCode, path: string) {
    super(`${code}:${path}`);
    Object.defineProperties(this, {
      name: { value: "PersistenceAdapterError", enumerable: false },
      stack: { value: undefined, enumerable: false },
      toJSON: { value: undefined, enumerable: false },
    });
    this.code = code;
    this.path = path;
  }
}

export interface PersistenceProviderDetection {
  schema_version: 1;
  providers: readonly PersistenceProvider[];
  source_analysis_digest: string;
  detection_digest: string;
}

export interface PersistenceProposalFile {
  path: string;
  operation: "create";
  content: string;
  content_digest: string;
}

export interface PersistenceProposalFinding {
  code: "provider_not_detected" | "target_path_collision" | "collision_check_incomplete";
  path: string | null;
}

export interface PersistenceProposal {
  schema_version: typeof PERSISTENCE_PROPOSAL_SCHEMA_VERSION;
  kind: typeof PERSISTENCE_PROPOSAL_KIND;
  provider: PersistenceProvider;
  namespace: typeof PERSISTENCE_NAMESPACE;
  source_analysis_digest: string;
  detected_providers: readonly PersistenceProvider[];
  automatic_apply: false;
  requires_human_review: true;
  files: readonly PersistenceProposalFile[];
  findings: readonly PersistenceProposalFinding[];
  rollback_guidance: readonly string[];
  proposal_digest: string;
}

export interface GeneratePersistenceProposalInput {
  provider: PersistenceProvider;
  source_analysis: SourceAnalysisResult;
}

const SHA = /^sha256:[a-f0-9]{64}$/;
const DOMAIN = "khanect.persistence-proposal.v1";

export function describePersistenceAdapters() {
  return {
    name: "@khanect/persistence-adapters",
    summary: "private static customer persistence proposal generator",
    layer: "private package",
    readiness: "not_supported",
    mockSafe: true,
  } as const;
}

export function detectPersistenceProviders(value: unknown): PersistenceProviderDetection {
  const analysis = validatedAnalysis(value);
  const paths = collectPaths(analysis);
  const providers = PERSISTENCE_PROVIDERS.filter((provider) => providerDetected(provider, paths));
  const withoutDigest = {
    schema_version: 1 as const,
    providers,
    source_analysis_digest: analysis.result_digest,
  };
  return deepFreeze({
    ...withoutDigest,
    detection_digest: digest("khanect.persistence-detection.v1", withoutDigest),
  });
}

export function generatePersistenceProposal(value: unknown): PersistenceProposal {
  const input = inputObject(value);
  const provider = input.provider;
  if (
    typeof provider !== "string" ||
    !PERSISTENCE_PROVIDERS.includes(provider as PersistenceProvider)
  )
    fail("invalid_input", "$.provider");
  const analysis = validatedAnalysis(input.source_analysis);
  const detection = detectPersistenceProviders(analysis);
  const files = templates(provider as PersistenceProvider).map((file) => ({
    ...file,
    operation: "create" as const,
    content_digest: bytesDigest("khanect.persistence-file.v1", file.content),
  }));
  const paths = collectPaths(analysis);
  const findings: PersistenceProposalFinding[] = [];
  if (!detection.providers.includes(provider as PersistenceProvider))
    findings.push({ code: "provider_not_detected", path: null });
  if (analysis.limitations.includes("blocked_entries_truncated"))
    findings.push({ code: "collision_check_incomplete", path: null });
  for (const file of files)
    if (paths.has(file.path)) findings.push({ code: "target_path_collision", path: file.path });
  findings.sort(
    (left, right) => ascii(left.code, right.code) || ascii(left.path ?? "", right.path ?? ""),
  );
  const withoutDigest = {
    schema_version: PERSISTENCE_PROPOSAL_SCHEMA_VERSION,
    kind: PERSISTENCE_PROPOSAL_KIND,
    provider: provider as PersistenceProvider,
    namespace: PERSISTENCE_NAMESPACE,
    source_analysis_digest: analysis.result_digest,
    detected_providers: detection.providers,
    automatic_apply: false as const,
    requires_human_review: true as const,
    files,
    findings,
    rollback_guidance: [
      "review_generated_patch",
      "apply_only_in_customer_change_process",
      "rollback_by_reverting_namespaced_objects",
      "no_automatic_apply_available",
    ],
  };
  return deepFreeze({
    ...withoutDigest,
    proposal_digest: digest(DOMAIN, withoutDigest),
  });
}

export function verifyPersistenceProposal(value: unknown): value is PersistenceProposal {
  try {
    assertData(value, 0, { nodes: 0 });
    const proposal = object(value, "$");
    exact(proposal, [
      "schema_version",
      "kind",
      "provider",
      "namespace",
      "source_analysis_digest",
      "detected_providers",
      "automatic_apply",
      "requires_human_review",
      "files",
      "findings",
      "rollback_guidance",
      "proposal_digest",
    ]);
    if (
      proposal.schema_version !== 1 ||
      proposal.kind !== PERSISTENCE_PROPOSAL_KIND ||
      !PERSISTENCE_PROVIDERS.includes(proposal.provider as PersistenceProvider) ||
      proposal.namespace !== PERSISTENCE_NAMESPACE ||
      proposal.automatic_apply !== false ||
      proposal.requires_human_review !== true ||
      typeof proposal.source_analysis_digest !== "string" ||
      !SHA.test(proposal.source_analysis_digest) ||
      typeof proposal.proposal_digest !== "string" ||
      !SHA.test(proposal.proposal_digest)
    )
      return false;
    sortedProviders(proposal.detected_providers);
    validateFiles(proposal.provider as PersistenceProvider, proposal.files);
    validateFindings(proposal.findings);
    const findings = proposal.findings as PersistenceProposalFinding[];
    const providerDetected = (proposal.detected_providers as unknown[]).includes(proposal.provider);
    if (
      findings.some((finding) => finding.code === "provider_not_detected") === providerDetected ||
      findings.some(
        (finding) =>
          finding.code === "target_path_collision" &&
          !templates(proposal.provider as PersistenceProvider).some(
            (file) => file.path === finding.path,
          ),
      )
    )
      return false;
    const guidance = proposal.rollback_guidance;
    if (
      !Array.isArray(guidance) ||
      canonical(guidance) !==
        canonical([
          "review_generated_patch",
          "apply_only_in_customer_change_process",
          "rollback_by_reverting_namespaced_objects",
          "no_automatic_apply_available",
        ])
    )
      return false;
    const { proposal_digest: _digest, ...withoutDigest } = proposal;
    return digest(DOMAIN, withoutDigest) === proposal.proposal_digest;
  } catch {
    return false;
  }
}

export function canonicalPersistenceProposal(value: unknown): string {
  if (!verifyPersistenceProposal(value)) fail("invalid_input", "$");
  return canonical(value);
}

function templates(provider: PersistenceProvider): Array<{ path: string; content: string }> {
  if (provider === "postgres")
    return [
      {
        path: "khanect_readiness/migrations/0001_init.sql",
        content: `CREATE SCHEMA IF NOT EXISTS khanect_readiness;\nCREATE TABLE IF NOT EXISTS khanect_readiness.evidence (\n  evidence_id text PRIMARY KEY,\n  assessment_id text NOT NULL,\n  evidence_digest text NOT NULL,\n  recorded_at timestamptz NOT NULL\n);\n`,
      },
      {
        path: "khanect_readiness/migrations/0001_rollback.sql",
        content: "DROP SCHEMA IF EXISTS khanect_readiness CASCADE;\n",
      },
    ];
  if (provider === "supabase")
    return [
      {
        path: "supabase/migrations/0001_khanect_readiness.sql",
        content: `CREATE SCHEMA IF NOT EXISTS khanect_readiness;\nCREATE TABLE IF NOT EXISTS khanect_readiness.evidence (\n  evidence_id text PRIMARY KEY,\n  assessment_id text NOT NULL,\n  evidence_digest text NOT NULL,\n  recorded_at timestamptz NOT NULL\n);\nALTER TABLE khanect_readiness.evidence ENABLE ROW LEVEL SECURITY;\n`,
      },
      {
        path: "supabase/migrations/0001_khanect_readiness_rollback.sql",
        content: "DROP SCHEMA IF EXISTS khanect_readiness CASCADE;\n",
      },
    ];
  return [
    {
      path: "convex/khanect_readiness/schema.ts",
      content: `import { defineTable } from "convex/server";\nimport { v } from "convex/values";\n\nexport const khanect_readiness = defineTable({\n  evidence_id: v.string(),\n  assessment_id: v.string(),\n  evidence_digest: v.string(),\n  recorded_at: v.string(),\n}).index("by_evidence_id", ["evidence_id"]);\n`,
    },
    {
      path: "convex/khanect_readiness/ROLLBACK.md",
      content:
        "Remove the khanect_readiness table export only after customer review and retention approval.\n",
    },
  ];
}

function collectPaths(analysis: SourceAnalysisResult): Set<string> {
  return new Set([
    ...analysis.analyzed_files,
    ...analysis.evidence.map((item) => item.path),
    ...analysis.blocked.map((item) => item.path),
    ...analysis.routes.map((item) => item.path),
    ...analysis.metadata.map((item) => item.path),
  ]);
}

function providerDetected(provider: PersistenceProvider, paths: Set<string>): boolean {
  for (const path of paths) {
    if (provider === "supabase" && /(^|\/)supabase\//i.test(path)) return true;
    if (provider === "convex" && /(^|\/)convex\//i.test(path)) return true;
    if (
      provider === "postgres" &&
      /(^|\/)(?:prisma|drizzle|migrations?|postgres)(\/|\.)/i.test(path)
    )
      return true;
  }
  return false;
}

function validateFiles(provider: PersistenceProvider, value: unknown): void {
  if (!Array.isArray(value) || value.length !== 2) fail("invalid_input", "$.files");
  const expected = templates(provider);
  for (let index = 0; index < value.length; index += 1) {
    const file = object(value[index], "$.files");
    exact(file, ["path", "operation", "content", "content_digest"]);
    if (
      file.path !== expected[index]!.path ||
      file.operation !== "create" ||
      file.content !== expected[index]!.content ||
      file.content_digest !== bytesDigest("khanect.persistence-file.v1", expected[index]!.content)
    )
      fail("invalid_input", "$.files");
  }
}

function validateFindings(value: unknown): void {
  if (!Array.isArray(value) || value.length > 4) fail("invalid_input", "$.findings");
  let last = "";
  for (const item of value) {
    const finding = object(item, "$.findings");
    exact(finding, ["code", "path"]);
    if (
      finding.code !== "provider_not_detected" &&
      finding.code !== "target_path_collision" &&
      finding.code !== "collision_check_incomplete"
    )
      fail("invalid_input", "$.findings");
    if (finding.path !== null && !safePath(finding.path)) fail("invalid_input", "$.findings");
    const identity = `${finding.code}\0${finding.path ?? ""}`;
    if (last && last >= identity) fail("invalid_input", "$.findings");
    last = identity;
  }
}

function sortedProviders(value: unknown): void {
  if (!Array.isArray(value) || value.length > PERSISTENCE_PROVIDERS.length)
    fail("invalid_input", "$.detected_providers");
  let last = "";
  for (const item of value) {
    if (
      typeof item !== "string" ||
      !PERSISTENCE_PROVIDERS.includes(item as PersistenceProvider) ||
      (last && last >= item)
    )
      fail("invalid_input", "$.detected_providers");
    last = item;
  }
}

function validatedAnalysis(value: unknown): SourceAnalysisResult {
  if (!verifySourceAnalysisResult(value)) fail("invalid_input", "$.source_analysis");
  return deepFreeze(JSON.parse(canonicalSourceAnalysisResult(value)) as SourceAnalysisResult);
}

function inputObject(value: unknown): Record<string, unknown> {
  assertData(value, 0, { nodes: 0 });
  const input = object(value, "$");
  exact(input, ["provider", "source_analysis"]);
  return input;
}

function assertData(value: unknown, depth: number, state: { nodes: number }): void {
  state.nodes += 1;
  if (state.nodes > 200_000 || depth > 80 || types.isProxy(value)) fail("limit_exceeded", "$");
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    if (value.length > 1_048_576 || /[\ud800-\udfff]/u.test(value)) fail("invalid_input", "$");
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("invalid_input", "$");
    return;
  }
  if (!value || typeof value !== "object") fail("invalid_input", "$");
  const prototype = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (prototype !== Array.prototype) fail("invalid_input", "$");
    if ("toJSON" in value) fail("invalid_input", "$");
    if (value.length > 10_000 || Reflect.ownKeys(value).length !== value.length + 1)
      fail("limit_exceeded", "$");
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) fail("invalid_input", "$");
      assertData(descriptor.value, depth + 1, state);
    }
    return;
  }
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_input", "$");
  if ("toJSON" in value) fail("invalid_input", "$");
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!("value" in descriptor)) fail("invalid_input", "$");
    assertData(descriptor.value, depth + 1, state);
  }
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("invalid_input", path);
  return value as Record<string, unknown>;
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  const own = Reflect.ownKeys(value);
  if (own.some((key) => typeof key !== "string")) fail("invalid_input", "$");
  const actual = (own as string[]).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
    fail("invalid_input", "$");
}
function safePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 512 &&
    !value.includes("\\") &&
    !value.includes("\0") &&
    !value.startsWith("/") &&
    !/^[A-Za-z]:\//.test(value) &&
    !value.split("/").some((part) => !part || part === "." || part === "..")
  );
}
function canonical(value: unknown): string {
  const bytes = canonicalize(value);
  if (typeof bytes !== "string") fail("invalid_state", "$");
  return bytes;
}
function digest(domain: string, value: unknown): string {
  return `sha256:${createHash("sha256")
    .update(`${domain}\0`, "utf8")
    .update(canonical(value), "utf8")
    .digest("hex")}`;
}
function bytesDigest(domain: string, value: string): string {
  return `sha256:${createHash("sha256")
    .update(`${domain}\0`, "utf8")
    .update(value, "utf8")
    .digest("hex")}`;
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
function ascii(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
function fail(code: PersistenceErrorCode, path: string): never {
  throw new PersistenceAdapterError(code, path);
}
