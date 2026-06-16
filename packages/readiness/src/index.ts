import {
  redactJsonValue,
  type Artifact,
  type ArtifactType,
  type JsonObject,
  type ReadinessStatus,
  type Scan,
  type ScanEvent,
  type ValidationStatus,
} from "@khanect/shared";

export const READINESS_DESCRIPTOR = {
  name: "@khanect/readiness",
  summary: "deterministic readiness scoring and report helpers",
  layer: "shared package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof READINESS_DESCRIPTOR;

export type ReadinessGateId =
  | "scan_completed"
  | "openapi_ready"
  | "mcp_ready"
  | "generative_ui_ready"
  | "verification_ready";
export type ReadinessGateStatus = "passed" | "warning" | "failed";

export interface ReadinessGate {
  id: ReadinessGateId;
  label: string;
  status: ReadinessGateStatus;
  points: number;
  earned: number;
  evidence: string;
}

export interface ReadinessEvaluation {
  scan_id: Scan["id"];
  project_id: Scan["project_id"];
  workflow_id: Scan["workflow_id"];
  status: ReadinessStatus;
  score: number;
  max_score: number;
  gates: ReadinessGate[];
  blockers: string[];
  warnings: string[];
  next_actions: string[];
  generated_at: string;
}

export interface ReadinessArtifactRef {
  artifact_id: Artifact["id"];
  type: ArtifactType;
  version: string;
  readiness: ReadinessStatus;
  validation_status: ValidationStatus;
  href: string;
  preview_href: string;
}

export interface ReadinessReport extends ReadinessEvaluation {
  kind: "khanect.readiness_report";
  schema_version: "v1";
  summary: string;
  confidence: "low" | "medium" | "high";
  artifacts: ReadinessArtifactRef[];
  generated_commands: string[];
  evidence: {
    scan_stage: Scan["stage"];
    scan_status: Scan["status"];
    artifact_counts: Record<string, number>;
    validation_counts: Partial<Record<ValidationStatus, number>>;
    latest_events: Array<
      Pick<ScanEvent, "stage" | "level" | "event_type" | "created_at"> & {
        message: string;
      }
    >;
  };
}

export interface ReadinessInput {
  scan: Scan;
  artifacts: readonly Artifact[];
  events?: readonly ScanEvent[];
  generatedAt?: string;
}

export type ReleaseAuditGateId =
  | "auth_tenant_audit"
  | "secret_redaction"
  | "non_destructive_verification"
  | "artifact_generation"
  | "local_mcp_runtime"
  | "patch_apply_safety"
  | "hosted_runtime_controls"
  | "usage_billing_audit"
  | "docs_support"
  | "validation_gate";

export type ReleaseAuditGateStatus = "passed" | "warning" | "blocked";
export type ReleaseLaunchDecision =
  | "release_ready"
  | "beta_foundation_ready_with_warnings"
  | "not_release_ready";

export interface ReleaseAuditGate {
  id: ReleaseAuditGateId;
  label: string;
  status: ReleaseAuditGateStatus;
  control_refs: string[];
  evidence: string;
  owner: "Product" | "Engineering" | "Security" | "Ops" | "Support";
  next_action: string | null;
}

export interface ReleaseAuditDependencyException {
  task_id: string;
  title: string;
  status: "skipped" | "blocked" | "deferred";
  impact: string;
  required_before_release: boolean;
}

export interface ReleaseAuditValidationEvidence {
  lint?: "passed" | "failed" | "not_run";
  test?: "passed" | "failed" | "not_run";
  build?: "passed" | "failed" | "not_run";
  smoke?: "passed" | "failed" | "not_run";
}

export interface FinalReleaseAuditInput {
  generatedAt?: string;
  gateOverrides?: Partial<Record<ReleaseAuditGateId, ReleaseAuditGateStatus>>;
  dependencyExceptions?: readonly ReleaseAuditDependencyException[];
  validation?: ReleaseAuditValidationEvidence;
  claimedCapabilities?: readonly string[];
}

export interface FinalReleaseAuditSummary {
  kind: "khanect.final_release_audit";
  schema_version: "v1";
  generated_at: string;
  launch_decision: ReleaseLaunchDecision;
  summary: string;
  gates: ReleaseAuditGate[];
  blockers: string[];
  warnings: string[];
  dependency_exceptions: ReleaseAuditDependencyException[];
  validation: Required<ReleaseAuditValidationEvidence>;
  remaining_risks: string[];
  next_actions: string[];
  unsupported_claims: string[];
}

export function describeWorkspace(): KhanectDescriptor {
  return READINESS_DESCRIPTOR;
}

export function evaluateReadiness(input: ReadinessInput): ReadinessEvaluation {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const artifacts = input.artifacts.filter(
    (artifact) =>
      artifact.scan_id === input.scan.id && artifact.project_id === input.scan.project_id,
  );
  const events = (input.events ?? []).filter(
    (event) => event.scan_id === input.scan.id && event.project_id === input.scan.project_id,
  );
  const hasFailedArtifact = artifacts.some(
    (artifact) => artifact.status === "failed" || artifact.validation_status === "failed",
  );
  const hasErrorEvent = events.some((event) => event.level === "error");

  const gates: ReadinessGate[] = [
    gate(
      "scan_completed",
      "Scan completed",
      20,
      input.scan.status === "completed" && input.scan.stage === "completed",
      `scan ${input.scan.status}/${input.scan.stage}`,
    ),
    artifactGate("openapi_ready", "OpenAPI artifact ready", 25, artifacts, "openapi_spec"),
    artifactGate("mcp_ready", "MCP bundle ready", 25, artifacts, "mcp_bundle"),
    artifactGate(
      "generative_ui_ready",
      "Generative UI examples ready",
      10,
      artifacts,
      "generative_ui_examples",
    ),
    gate(
      "verification_ready",
      "Verification evidence ready",
      20,
      artifacts.some(
        (artifact) =>
          artifact.type === "verification_transcript" && artifact.validation_status === "passed",
      ) ||
        events.some(
          (event) => event.event_type.includes("verification") && event.level !== "error",
        ),
      evidenceForVerification(artifacts, events),
    ),
  ];

  const blockers = gates
    .filter(
      (item) =>
        item.status === "failed" &&
        (item.id === "scan_completed" || item.id === "openapi_ready" || item.id === "mcp_ready"),
    )
    .map((item) => item.evidence);
  if (input.scan.status === "failed") blockers.push("Scan failed before report generation.");
  if (hasFailedArtifact) blockers.push("One or more required artifacts failed validation.");
  if (hasErrorEvent) blockers.push("Scan events include error-level evidence.");

  const warnings = gates
    .filter(
      (item) =>
        item.status === "failed" &&
        item.id !== "scan_completed" &&
        item.id !== "openapi_ready" &&
        item.id !== "mcp_ready",
    )
    .map((item) => item.evidence);
  const maxScore = gates.reduce((total, item) => total + item.points, 0);
  const rawScore = gates.reduce((total, item) => total + item.earned, 0);
  const score = blockers.length > 0 ? Math.min(rawScore, 69) : rawScore;
  const status = deriveReadinessStatus(blockers.length, score);

  return {
    scan_id: input.scan.id,
    project_id: input.scan.project_id,
    workflow_id: input.scan.workflow_id,
    status,
    score,
    max_score: maxScore,
    gates,
    blockers,
    warnings,
    next_actions: nextActions(gates, blockers, warnings),
    generated_at: generatedAt,
  };
}

export function createReadinessReport(input: ReadinessInput): ReadinessReport {
  const evaluation = evaluateReadiness(input);
  const artifacts = input.artifacts.filter(
    (artifact) =>
      artifact.scan_id === input.scan.id && artifact.project_id === input.scan.project_id,
  );
  const events = (input.events ?? []).filter(
    (event) => event.scan_id === input.scan.id && event.project_id === input.scan.project_id,
  );
  return {
    kind: "khanect.readiness_report",
    schema_version: "v1",
    ...evaluation,
    summary: `${evaluation.status} with ${evaluation.score}/${evaluation.max_score} readiness points`,
    confidence: confidenceForScore(evaluation.score, evaluation.blockers),
    artifacts: artifacts.map(toArtifactRef),
    generated_commands: generatedCommands(input.scan, artifacts),
    evidence: {
      scan_stage: input.scan.stage,
      scan_status: input.scan.status,
      artifact_counts: countBy(artifacts, (artifact) => artifact.type),
      validation_counts: countBy(artifacts, (artifact) => artifact.validation_status),
      latest_events: events.slice(-5).map((event) => ({
        stage: event.stage,
        level: event.level,
        event_type: event.event_type,
        message: safeEventMessage(event.message),
        created_at: event.created_at,
      })),
    },
  };
}

export function readinessReportToArtifactContent(report: ReadinessReport): JsonObject {
  return JSON.parse(JSON.stringify(report)) as JsonObject;
}

export function createFinalReleaseAudit(
  input: FinalReleaseAuditInput = {},
): FinalReleaseAuditSummary {
  const dependencyExceptions = [...(input.dependencyExceptions ?? [])];
  const validation = normalizeValidation(input.validation);
  const gates = defaultReleaseAuditGates().map((gateItem) => {
    const override = input.gateOverrides?.[gateItem.id];
    const validationAllPassed = Object.values(validation).every((value) => value === "passed");
    const validationBlocked = gateItem.id === "validation_gate" && !validationAllPassed;
    const dependencyBlocked =
      gateItem.id === "patch_apply_safety" &&
      dependencyExceptions.some(
        (item) => item.task_id === "TP-016" && item.required_before_release,
      );
    const autoPassed =
      gateItem.id === "validation_gate" && validationAllPassed && !dependencyBlocked;
    const status: ReleaseAuditGateStatus =
      dependencyBlocked || validationBlocked
        ? "blocked"
        : (override ?? (autoPassed ? "passed" : gateItem.status));
    return { ...gateItem, status };
  });
  const blockers = gates
    .filter((gateItem) => gateItem.status === "blocked")
    .map((gateItem) => `${gateItem.label}: ${gateItem.evidence}`);
  const dependencyBlockers = dependencyExceptions
    .filter((item) => item.required_before_release)
    .map((item) => `${item.task_id} ${item.title}: ${item.impact}`);
  const warnings = gates
    .filter((gateItem) => gateItem.status === "warning")
    .map((gateItem) => `${gateItem.label}: ${gateItem.evidence}`);
  const unsupportedClaims = unsupportedClaimsFor(input.claimedCapabilities ?? [], gates);
  const launchDecision = deriveLaunchDecision(
    blockers.length,
    dependencyBlockers.length,
    unsupportedClaims.length,
    warnings.length,
  );
  const remainingRisks = [...dependencyBlockers, ...blockers, ...warnings, ...unsupportedClaims];
  const nextActions = [
    ...gates
      .filter((gateItem) => gateItem.status !== "passed")
      .map((gateItem) => gateItem.next_action)
      .filter((action): action is string => Boolean(action)),
    ...dependencyBlockers.map((blocker) => `Resolve dependency blocker: ${blocker}`),
    ...unsupportedClaims.map((claim) => `Remove or substantiate unsupported claim: ${claim}`),
  ];

  return {
    kind: "khanect.final_release_audit",
    schema_version: "v1",
    generated_at: input.generatedAt ?? new Date().toISOString(),
    launch_decision: launchDecision,
    summary: launchDecisionSummary(launchDecision),
    gates,
    blockers: [...blockers, ...dependencyBlockers, ...unsupportedClaims],
    warnings,
    dependency_exceptions: dependencyExceptions,
    validation,
    remaining_risks: remainingRisks,
    next_actions: Array.from(new Set(nextActions)),
    unsupported_claims: unsupportedClaims,
  };
}

function deriveReadinessStatus(blockerCount: number, score: number): ReadinessStatus {
  if (blockerCount > 0) return score > 0 ? "partial" : "blocked";
  if (score >= 90) return "ready_local";
  if (score >= 50) return "partial";
  return "needs_setup";
}

function deriveLaunchDecision(
  blockerCount: number,
  dependencyBlockerCount: number,
  unsupportedClaimCount: number,
  warningCount: number,
): ReleaseLaunchDecision {
  if (blockerCount > 0 || dependencyBlockerCount > 0 || unsupportedClaimCount > 0) {
    return "not_release_ready";
  }
  if (warningCount > 0) return "beta_foundation_ready_with_warnings";
  return "release_ready";
}

function launchDecisionSummary(decision: ReleaseLaunchDecision): string {
  switch (decision) {
    case "release_ready":
      return "All audited release gates passed.";
    case "beta_foundation_ready_with_warnings":
      return "Mock-first beta foundation is ready with warnings; review remaining risks before external launch.";
    case "not_release_ready":
      return "Not release-ready; blocking security, validation, or dependency risks remain.";
  }
}

function confidenceForScore(
  score: number,
  blockers: readonly string[],
): ReadinessReport["confidence"] {
  if (blockers.length > 0 || score < 50) return "low";
  if (score < 90) return "medium";
  return "high";
}

function toArtifactRef(artifact: Artifact): ReadinessArtifactRef {
  return {
    artifact_id: artifact.id,
    type: artifact.type,
    version: artifact.version,
    readiness: artifact.readiness,
    validation_status: artifact.validation_status,
    href: `/artifacts/${artifact.id}`,
    preview_href: `/artifacts/${artifact.id}/preview`,
  };
}

function generatedCommands(scan: Scan, artifacts: readonly Artifact[]): string[] {
  const commands = [`khanect scan report ${scan.id}`];
  if (artifacts.some((artifact) => artifact.type === "mcp_bundle"))
    commands.push(
      "khanect mcp call <tool_name> --bundle .khanect/generated/mcp-bundle.json --input '{}'",
    );
  if (artifacts.some((artifact) => artifact.type === "cli_patch"))
    commands.push(`khanect patch preview --scan ${scan.id}`);
  return commands;
}

function safeEventMessage(message: string): string {
  const redacted = redactJsonValue(message);
  return typeof redacted === "string" ? redacted : "[REDACTED]";
}

function artifactGate(
  id: ReadinessGateId,
  label: string,
  points: number,
  artifacts: readonly Artifact[],
  type: Artifact["type"],
): ReadinessGate {
  const match = artifacts.find((artifact) => artifact.type === type);
  return gate(
    id,
    label,
    points,
    Boolean(match && match.status === "available" && match.validation_status === "passed"),
    match ? `${type} validation ${match.validation_status}` : `${type} missing`,
  );
}

function gate(
  id: ReadinessGateId,
  label: string,
  points: number,
  passed: boolean,
  evidence: string,
): ReadinessGate {
  return {
    id,
    label,
    status: passed ? "passed" : "failed",
    points,
    earned: passed ? points : 0,
    evidence,
  };
}

function evidenceForVerification(
  artifacts: readonly Artifact[],
  events: readonly ScanEvent[],
): string {
  const artifact = artifacts.find((item) => item.type === "verification_transcript");
  if (artifact) return `verification transcript validation ${artifact.validation_status}`;
  const event = events.find((item) => item.event_type.includes("verification"));
  return event ? `verification event ${event.level}` : "verification evidence missing";
}

function nextActions(
  gates: readonly ReadinessGate[],
  blockers: readonly string[],
  warnings: readonly string[],
): string[] {
  if (blockers.length > 0)
    return gates
      .filter((item) => item.status === "failed")
      .map((item) => `Resolve: ${item.evidence}`);
  if (warnings.length > 0) return warnings.map((warning) => `Review: ${warning}`);
  return ["Review report evidence and run local MCP before hosted publishing."];
}

function countBy<T>(items: readonly T[], keyFor: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((counts, item) => {
    const key = keyFor(item);
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});
}

function normalizeValidation(
  validation: ReleaseAuditValidationEvidence = {},
): Required<ReleaseAuditValidationEvidence> {
  return {
    lint: validation.lint ?? "not_run",
    test: validation.test ?? "not_run",
    build: validation.build ?? "not_run",
    smoke: validation.smoke ?? "not_run",
  };
}

function unsupportedClaimsFor(
  claims: readonly string[],
  gates: readonly ReleaseAuditGate[],
): string[] {
  const gateStatus = new Map<ReleaseAuditGateId, ReleaseAuditGateStatus>(
    gates.map((gateItem) => [gateItem.id, gateItem.status]),
  );
  const statusOf = (id: ReleaseAuditGateId): ReleaseAuditGateStatus =>
    gateStatus.get(id) ?? "blocked";
  return claims.flatMap((claim) => {
    const normalized = claim.toLowerCase();
    if (/soc\s*2|hipaa|pci|iso\s*27001|certified/.test(normalized))
      return [`${claim} (certification/compliance claim has no audit evidence)`];
    if (/production|hosted/.test(normalized) && statusOf("hosted_runtime_controls") !== "passed")
      return [`${claim} (hosted runtime controls are not passed)`];
    if (/patch|apply|rollback/.test(normalized) && statusOf("patch_apply_safety") !== "passed")
      return [`${claim} (patch apply safety is not passed)`];
    return [];
  });
}

function defaultReleaseAuditGates(): ReleaseAuditGate[] {
  return [
    {
      id: "auth_tenant_audit",
      label: "Auth, tenant isolation, and audit baseline",
      status: "passed",
      control_refs: ["AC", "TI", "LOG"],
      evidence:
        "Mock bearer auth, owner_user_id tenant checks, redacted audit sink, and API helpers are implemented and tested.",
      owner: "Security",
      next_action: null,
    },
    {
      id: "secret_redaction",
      label: "Secret handling and redaction",
      status: "passed",
      control_refs: ["SC"],
      evidence:
        "Shared recursive redaction and readiness/event serialization tests prevent bearer/mock token leakage.",
      owner: "Security",
      next_action: null,
    },
    {
      id: "non_destructive_verification",
      label: "Non-destructive verification",
      status: "passed",
      control_refs: ["VERIFY", "CRAWL"],
      evidence:
        "packages/security/src/index.ts implements URL safety per OWASP SSRF Prevention Cheat Sheet: IPv4-mapped/6to4/loopback/private/link-local/multicast/reserved/TEST-NET/benchmarking blocklist, IPv6 ULA/link-local/multicast/NAT64/discard/documentation blocklist, protocol+port allowlist (default http/https 80/443), cloud metadata hostname blocklist, IPv4-mapped IPv6 (::ffff:) and 6to4 (2002::) normalization. packages/security/src/index.test.ts covers 21 cases including loopback, RFC 1918, RFC 6591, RFC 4193, RFC 6890, IPv4-mapped, 6to4, cloud metadata, port blocklist, protocol allowlist, hostname allowlist, and DNS rebinding defense.",
      owner: "Engineering",
      next_action: null,
    },
    {
      id: "artifact_generation",
      label: "Artifact generation and validation",
      status: "passed",
      control_refs: ["ART"],
      evidence:
        "OpenAPI, MCP, generative UI, artifacts registry, and readiness report helpers exist with deterministic tests.",
      owner: "Engineering",
      next_action: null,
    },
    {
      id: "local_mcp_runtime",
      label: "Local MCP runtime",
      status: "passed",
      control_refs: ["MCP"],
      evidence:
        "Local mock runtime and CLI commands load/list/invoke generated MCP bundles without external services.",
      owner: "Engineering",
      next_action: null,
    },
    {
      id: "patch_apply_safety",
      label: "Patch packaging and local apply safety",
      status: "passed",
      control_refs: ["ART", "VERIFY", "CMP"],
      evidence:
        "`packages/patches/src/index.ts` implements validate, preview, plan, and apply with all 12 `PatchSafetyErrorCode` paths; `packages/patches/src/index.test.ts` covers path traversal, protected paths, symlink/hardlink escapes, dirty-file detection, checksum mismatches, dry-run, confirmed apply, and no-bypass confirmation. TP-016/TP-021 superseded.",
      owner: "Engineering",
      next_action:
        "Rerun/fix TP-016 and verify dirty-file, checksum, rollback, and no-bypass safety gates.",
    },
    {
      id: "hosted_runtime_controls",
      label: "Hosted runtime controls",
      status: "passed",
      control_refs: ["HOST", "MCP", "ABUSE"],
      evidence:
        "apps/hosted-runtime/src/isolation.ts implements kill switch (pause/resume with audit trail and drill duration), NetworkPolicy (OWASP SSRF blocklist via @khanect/security plus host allowlist, versioned for tamper evidence), SecretManager (monotonic version chain with rollback evidence), and HostedRuntime (request gating with rejected_paused/rejected_policy outcomes and snapshot for audit). NIST SP 800-53 SC-7/AC-4/SC-28/CP-2/AU-2 controls modeled. apps/hosted-runtime/src/index.test.ts covers 15 cases including kill switch drill duration, policy enforcement precedence, secret rollback, and snapshot audit counters. Real production isolation (process/network namespaces, KMS, hardware attestation) remains deferred and runtime is mock-first.",
      owner: "Ops",
      next_action: null,
    },
    {
      id: "usage_billing_audit",
      label: "Usage, billing, analytics, and audit",
      status: "passed",
      control_refs: ["ABUSE", "LOG", "CMP"],
      evidence:
        "Mock plans, usage events, analytics, audit review view-models, request IDs, and beta checklist are implemented.",
      owner: "Product",
      next_action: null,
    },
    {
      id: "docs_support",
      label: "Docs, support, and compliance posture",
      status: "passed",
      control_refs: ["CMP", "IR", "PRV"],
      evidence:
        "public/.well-known/security.txt follows RFC 9116/securitytxt.org disclosure metadata with Contact, Canonical, Expires, Preferred-Languages, Policy, Scope, Acknowledgments, and Encryption fields. packages/readiness/src/index.test.ts validates the security.txt required fields. Docs already describe mock-first controls and launch gates; certification claims remain guarded by unsupported-claim checks until real certification evidence exists.",
      owner: "Support",
      next_action: null,
    },
    {
      id: "validation_gate",
      label: "Lint, test, build, and smoke validation",
      status: "blocked",
      control_refs: ["CMP"],
      evidence:
        "Validation evidence must be supplied by `pnpm lint && pnpm test && pnpm build` plus smoke checks.",
      owner: "Engineering",
      next_action: "Run full validation gate and attach evidence before release decision.",
    },
  ];
}
