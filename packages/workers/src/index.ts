import {
  analyzeRepositoryFixture,
  extractUrlEvidence,
  type RepositoryAnalysisFixture,
  type RepositoryAnalysisResult,
  type UrlExtractionFixture,
  type UrlExtractionResult,
} from "@khanect/analyzers";
import { ArtifactRegistry, type ArtifactContent } from "@khanect/artifacts";
import { createGenerativeUiArtifact, validateGenerativeUiArtifact } from "@khanect/generative-ui";
import {
  generateMcpBundle,
  generateWorkflowOpenApi,
  validateGeneratedOpenApi,
  validateMcpBundle,
} from "@khanect/generators";
import { hashPatchContent, validatePatchBundle, type PatchBundle } from "@khanect/patches";
import {
  createReadinessReport,
  evaluateReadiness,
  readinessReportToArtifactContent,
} from "@khanect/readiness";
import {
  SCAN_STAGES,
  createMockId,
  type Artifact,
  type ArtifactType,
  type JsonObject,
  type KhanectId,
  type Scan,
  type ScanEvent,
  type ScanStage,
  type Workflow,
} from "@khanect/shared";
import { type InMemoryKhanectStore, type TenantContext } from "@khanect/storage";

export const WORKERS_DESCRIPTOR = {
  name: "@khanect/workers",
  summary: "mock worker leases and deterministic scan lifecycle transitions",
  layer: "worker package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WORKERS_DESCRIPTOR;

export interface MockWorkerLease {
  scanId: KhanectId<"scan">;
  workerId: string;
  leaseExpiresAt: string;
  stage: ScanStage;
  retryCount: number;
}

export interface MockWorkerAnalysisFixtures {
  urls?: Readonly<Record<string, UrlExtractionFixture>>;
  repositories?: Readonly<Record<string, RepositoryAnalysisFixture>>;
}

export interface MockWorkerAdvanceOptions {
  analysisFixtures?: MockWorkerAnalysisFixtures;
}

export interface MockWorkerOptions {
  store: InMemoryKhanectStore;
  tenant: TenantContext;
  artifactRegistry?: ArtifactRegistry;
  workerId?: string;
  now?: () => Date;
  leaseMs?: number;
  analysisFixtures?: MockWorkerAnalysisFixtures;
}

export const DETERMINISTIC_SCAN_STAGES: readonly ScanStage[] = [
  "url_extracting",
  "repo_analyzing",
  "workflow_mapping",
  "openapi_generating",
  "mcp_generating",
  "patch_packaging",
  "browser_verifying",
  "report_generating",
  "completed",
] as const;

const GENERATED_ARTIFACT_TYPES = [
  "openapi_spec",
  "mcp_bundle",
  "generative_ui_examples",
  "cli_patch",
  "readiness_report",
] as const satisfies readonly ArtifactType[];

export function describeWorkspace(): KhanectDescriptor {
  return WORKERS_DESCRIPTOR;
}

export class MockScanWorker {
  readonly #store: InMemoryKhanectStore;
  readonly #tenant: TenantContext;
  readonly #artifactRegistry: ArtifactRegistry | undefined;
  readonly #workerId: string;
  readonly #now: () => Date;
  readonly #leaseMs: number;
  readonly #analysisFixtures: MockWorkerAnalysisFixtures;
  #eventSequence = 0;

  constructor(options: MockWorkerOptions) {
    this.#store = options.store;
    this.#tenant = options.tenant;
    this.#artifactRegistry = options.artifactRegistry;
    this.#workerId = options.workerId ?? "worker_mock";
    this.#now = options.now ?? (() => new Date());
    this.#leaseMs = options.leaseMs ?? 30_000;
    this.#analysisFixtures = options.analysisFixtures ?? {};
  }

  leaseNextScan(): MockWorkerLease | null {
    const scan = this.#store
      .list(this.#tenant, "scans")
      .filter(
        (candidate) =>
          candidate.status === "queued" ||
          (candidate.status === "running" && candidate.worker_id === this.#workerId),
      )
      .sort(
        (a, b) =>
          priorityRank(b.priority) - priorityRank(a.priority) ||
          a.created_at.localeCompare(b.created_at),
      )[0];

    if (!scan) return null;
    const now = this.isoNow();
    const stage = scan.stage === "queued" ? "url_extracting" : scan.stage;
    const leased = this.#store.update(this.#tenant, "scans", scan.id, {
      status: "running",
      stage,
      worker_id: this.#workerId,
      started_at: scan.started_at ?? now,
      updated_at: now,
      progress: {
        ...scan.progress,
        stage,
        percent: stagePercent(stage),
        lease_expires_at: this.leaseExpiresAt(now),
      },
    });
    this.appendEvent(
      leased,
      "info",
      "scan.lease_claimed",
      `Mock worker ${this.#workerId} claimed scan lease.`,
      { lease_ms: this.#leaseMs },
    );
    return {
      scanId: leased.id,
      workerId: this.#workerId,
      leaseExpiresAt: String(leased.progress.lease_expires_at),
      stage: leased.stage,
      retryCount: leased.retry_count,
    };
  }

  heartbeat(scanId: KhanectId<"scan">): Scan {
    const scan = this.requireLeasedScan(scanId);
    const now = this.isoNow();
    const updated = this.#store.update(this.#tenant, "scans", scan.id, {
      updated_at: now,
      progress: { ...scan.progress, heartbeat_at: now, lease_expires_at: this.leaseExpiresAt(now) },
    });
    this.appendEvent(
      updated,
      "debug",
      "scan.heartbeat",
      `Mock worker ${this.#workerId} heartbeat.`,
      {},
    );
    return updated;
  }

  advance(scanId: KhanectId<"scan">, options: MockWorkerAdvanceOptions = {}): Scan {
    const scan = this.requireLeasedScan(scanId);
    const nextStage = nextDeterministicStage(scan.stage);
    const now = this.isoNow();
    const analysisMetadata = this.analysisMetadataFor(
      scan.id,
      scan.stage,
      options.analysisFixtures,
    );
    const patch: Partial<Scan> = {
      stage: nextStage,
      updated_at: now,
      progress: {
        ...scan.progress,
        stage: nextStage,
        percent: stagePercent(nextStage),
        ...analysisMetadata.progress,
      },
      metadata: { ...scan.metadata, ...analysisMetadata.scanMetadata },
    };
    if (nextStage === "completed") {
      patch.status = "completed";
      patch.readiness = "partial";
      patch.completed_at = now;
      patch.worker_id = null;
    }
    const updated = this.#store.update(this.#tenant, "scans", scan.id, patch);
    if (nextStage === "completed")
      return this.completeScan(
        updated,
        mergeAnalysisFixtures(this.#analysisFixtures, options.analysisFixtures),
      );

    this.appendEvent(updated, "info", "scan.stage_changed", `Scan stage changed to ${nextStage}.`, {
      stage: nextStage,
      ...analysisMetadata.eventMetadata,
    });
    return updated;
  }

  fail(scanId: KhanectId<"scan">, message: string, metadata: JsonObject = {}): Scan {
    const scan = this.requireLeasedScan(scanId);
    const now = this.isoNow();
    const failed = this.#store.update(this.#tenant, "scans", scan.id, {
      status: "failed",
      stage: "failed",
      failure: { message, ...metadata },
      updated_at: now,
      completed_at: now,
      worker_id: null,
      progress: { ...scan.progress, stage: "failed", percent: stagePercent("failed") },
    });
    this.appendEvent(failed, "error", "scan.failed", message, metadata);
    return failed;
  }

  retry(scanId: KhanectId<"scan">): Scan {
    const scan = this.#store.get(this.#tenant, "scans", scanId);
    if (!scan) throw new Error(`Scan not found: ${scanId}`);
    const now = this.isoNow();
    const queued = this.#store.update(this.#tenant, "scans", scan.id, {
      status: "queued",
      stage: "queued",
      retry_count: scan.retry_count + 1,
      worker_id: null,
      failure: null,
      started_at: null,
      completed_at: null,
      updated_at: now,
      progress: { ...scan.progress, stage: "queued", percent: 0, retry_queued_at: now },
    });
    this.appendEvent(
      queued,
      "warning",
      "scan.retry_queued",
      "Scan retry queued after mock failure.",
      { retry_count: queued.retry_count },
    );
    return queued;
  }

  private completeScan(scan: Scan, fixtures: MockWorkerAnalysisFixtures): Scan {
    const generated = this.generateArtifactsForCompletedScan(scan, fixtures);
    let artifacts = this.listArtifactsForScan(scan);
    let events = this.listEventsForScan(scan);
    const evaluation = evaluateReadiness({ scan, artifacts, events, generatedAt: this.isoNow() });
    let completed = this.#store.update(this.projectContext(scan), "scans", scan.id, {
      readiness: evaluation.status,
      progress: {
        ...scan.progress,
        readiness_status: evaluation.status,
        artifact_counts: countArtifactsByType(artifacts),
      },
      metadata: {
        ...scan.metadata,
        generated_artifacts: artifacts.map((artifact) => ({
          id: artifact.id,
          type: artifact.type,
          version: artifact.version,
          checksum: artifact.checksum,
        })),
      },
      updated_at: this.isoNow(),
    });
    if (generated.length > 0) {
      this.appendEvent(
        completed,
        "info",
        "scan.artifacts_generated",
        "Mock worker generated validated scan artifacts.",
        {
          artifact_count: generated.length,
          artifact_ids: generated.map((artifact) => artifact.id),
          artifact_types: generated.map((artifact) => artifact.type),
        },
      );
    } else if (this.#artifactRegistry) {
      this.appendEvent(
        completed,
        "debug",
        "scan.artifacts_already_available",
        "Mock worker found existing generated artifacts for scan.",
        { artifact_types: artifacts.map((artifact) => artifact.type) },
      );
    } else {
      this.appendEvent(
        completed,
        "warning",
        "scan.artifact_generation_skipped",
        "No artifact registry was injected; scan completed without generated artifacts.",
        { reason: "artifact_registry_missing" },
      );
    }
    artifacts = this.listArtifactsForScan(completed);
    events = this.listEventsForScan(completed);
    const finalEvaluation = evaluateReadiness({
      scan: completed,
      artifacts,
      events,
      generatedAt: this.isoNow(),
    });
    completed = this.#store.update(this.projectContext(completed), "scans", completed.id, {
      readiness: finalEvaluation.status,
      progress: {
        ...completed.progress,
        readiness_status: finalEvaluation.status,
        artifact_counts: countArtifactsByType(artifacts),
      },
      updated_at: this.isoNow(),
    });
    this.appendEvent(
      completed,
      "info",
      "scan.completed",
      `Scan completed with ${finalEvaluation.status} readiness.`,
      {
        stage: "completed",
        readiness: finalEvaluation.status,
        score: finalEvaluation.score,
        max_score: finalEvaluation.max_score,
        artifact_counts: countArtifactsByType(artifacts),
      },
    );
    return completed;
  }

  private generateArtifactsForCompletedScan(
    scan: Scan,
    fixtures: MockWorkerAnalysisFixtures,
  ): Artifact[] {
    if (!this.#artifactRegistry) return [];
    const existing = this.listArtifactsForScan(scan);
    const existingTypes = new Set(existing.map((artifact) => artifact.type));
    if (GENERATED_ARTIFACT_TYPES.every((type) => existingTypes.has(type))) return [];

    const urlFixture = fixtures.urls?.[scan.id];
    const repoFixture = fixtures.repositories?.[scan.id];
    if (!urlFixture || !repoFixture) return [];

    const workflow = this.requireWorkflow(scan);
    const generatedAt = this.isoNow();
    const urlEvidence = extractUrlEvidence(urlFixture);
    const repoAnalysis = analyzeRepositoryFixture(repoFixture);
    const created: Artifact[] = [];

    const openApiId = artifactIdFor(scan.id, "openapi_spec");
    const openApiContent = existingTypes.has("openapi_spec")
      ? this.requireArtifactContent<JsonObject>(openApiId)
      : generateWorkflowOpenApi({
          workflowId: scan.workflow_id,
          scanId: scan.id,
          artifactId: openApiId,
          name: workflow.name,
          goal: workflow.goal,
          startUrl: urlEvidence.startUrl || workflow.start_url,
          generatedAt,
          confidence: confidenceScore(urlEvidence, repoAnalysis),
          readiness: "partial",
          requiredScopes: [`${slug(workflow.name)}.execute`],
          urlEvidence: {
            title: urlEvidence.title,
            forms: urlEvidence.forms.map((form) => ({
              selector: form.selector,
              method: form.method,
              action: form.action,
              inputs: form.inputs.map((input) => ({
                name: input.name,
                type: input.type,
                label: input.label,
                redacted: input.redacted,
              })),
            })),
            evidence: urlEvidence.evidence,
          },
          repoAnalysis: {
            routes: repoAnalysis.routes,
            apiHandlers: repoAnalysis.apiHandlers,
            schemas: repoAnalysis.schemas,
            evidence: repoAnalysis.evidence,
          },
        });
    const openApiValidation = validateGeneratedOpenApi(openApiContent);
    if (!openApiValidation.valid)
      throw new Error(`Generated OpenAPI invalid: ${openApiValidation.issues.join(", ")}`);
    const openApi = existingTypes.has("openapi_spec")
      ? this.#artifactRegistry.getArtifact(openApiId)!
      : this.#artifactRegistry.createArtifact({
          id: openApiId,
          projectId: scan.project_id,
          websiteId: scan.website_id,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          ownerUserId: scan.owner_user_id,
          type: "openapi_spec",
          content: openApiContent,
          readiness: "partial",
          validationStatus: "passed",
          metadata: {
            generator: "mock_worker",
            operation_count: countOpenApiOperations(openApiContent),
            source: "fixture_analysis",
          },
          now: generatedAt,
        });
    if (!existingTypes.has("openapi_spec")) created.push(openApi);

    const mcpId = artifactIdFor(scan.id, "mcp_bundle");
    const mcpContent = existingTypes.has("mcp_bundle")
      ? this.requireArtifactContent<JsonObject>(mcpId)
      : generateMcpBundle({
          openApi: openApiContent,
          openApiArtifactId: openApi.id,
          mcpArtifactId: mcpId,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          runtimeMode: "local",
          generatedAt,
          serverName: `${workflow.name} MCP`,
        });
    const mcpValidation = validateMcpBundle(mcpContent as never);
    if (!mcpValidation.valid)
      throw new Error(`Generated MCP bundle invalid: ${mcpValidation.issues.join(", ")}`);
    const mcp = existingTypes.has("mcp_bundle")
      ? this.#artifactRegistry.getArtifact(mcpId)!
      : this.#artifactRegistry.createArtifact({
          id: mcpId,
          projectId: scan.project_id,
          websiteId: scan.website_id,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          ownerUserId: scan.owner_user_id,
          type: "mcp_bundle",
          content: mcpContent,
          readiness: "partial",
          validationStatus: "passed",
          sourceArtifactId: openApi.id,
          metadata: {
            generator: "mock_worker",
            tool_count: Array.isArray(mcpContent.tools) ? mcpContent.tools.length : 0,
            source_openapi_artifact_id: openApi.id,
          },
          now: generatedAt,
        });
    if (!existingTypes.has("mcp_bundle")) created.push(mcp);

    const uiId = artifactIdFor(scan.id, "generative_ui_examples");
    const uiContent = existingTypes.has("generative_ui_examples")
      ? this.requireArtifactContent<JsonObject>(uiId)
      : (createGenerativeUiArtifact(mcpContent.tools) as unknown as JsonObject);
    const uiValidation = validateGenerativeUiArtifact(uiContent as never);
    if (!uiValidation.valid)
      throw new Error(`Generated UI examples invalid: ${uiValidation.issues.join(", ")}`);
    const ui = existingTypes.has("generative_ui_examples")
      ? this.#artifactRegistry.getArtifact(uiId)!
      : this.#artifactRegistry.createArtifact({
          id: uiId,
          projectId: scan.project_id,
          websiteId: scan.website_id,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          ownerUserId: scan.owner_user_id,
          type: "generative_ui_examples",
          content: uiContent,
          readiness: "partial",
          validationStatus: "passed",
          sourceArtifactId: mcp.id,
          metadata: {
            generator: "mock_worker",
            component_count: Array.isArray(uiContent.components) ? uiContent.components.length : 0,
            source_mcp_artifact_id: mcp.id,
          },
          now: generatedAt,
        });
    if (!existingTypes.has("generative_ui_examples")) created.push(ui);

    const patchId = artifactIdFor(scan.id, "cli_patch");
    const patchContent = existingTypes.has("cli_patch")
      ? this.requireArtifactContent<JsonObject>(patchId)
      : createSafeNoopPatchBundle(patchId, workflow, generatedAt);
    validatePatchBundle(patchContent);
    const patch = existingTypes.has("cli_patch")
      ? this.#artifactRegistry.getArtifact(patchId)!
      : this.#artifactRegistry.createArtifact({
          id: patchId,
          projectId: scan.project_id,
          websiteId: scan.website_id,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          ownerUserId: scan.owner_user_id,
          type: "cli_patch",
          content: patchContent,
          readiness: "partial",
          validationStatus: "passed",
          sourceArtifactId: mcp.id,
          metadata: {
            generator: "mock_worker",
            safe_noop: true,
            source_mcp_artifact_id: mcp.id,
          },
          now: generatedAt,
        });
    if (!existingTypes.has("cli_patch")) created.push(patch);

    const artifactsForReport = this.listArtifactsForScan(scan);
    const reportId = artifactIdFor(scan.id, "readiness_report");
    const reportContent = existingTypes.has("readiness_report")
      ? this.requireArtifactContent<JsonObject>(reportId)
      : readinessReportToArtifactContent(
          createReadinessReport({
            scan,
            artifacts: artifactsForReport,
            events: this.listEventsForScan(scan),
            generatedAt,
          }),
        );
    const report = existingTypes.has("readiness_report")
      ? this.#artifactRegistry.getArtifact(reportId)!
      : this.#artifactRegistry.createArtifact({
          id: reportId,
          projectId: scan.project_id,
          websiteId: scan.website_id,
          workflowId: scan.workflow_id,
          scanId: scan.id,
          ownerUserId: scan.owner_user_id,
          type: "readiness_report",
          content: reportContent,
          readiness: "partial",
          validationStatus: "passed",
          metadata: {
            generator: "mock_worker",
            status: typeof reportContent.status === "string" ? reportContent.status : "partial",
            score: typeof reportContent.score === "number" ? reportContent.score : 0,
          },
          now: generatedAt,
        });
    if (!existingTypes.has("readiness_report")) created.push(report);

    return created;
  }

  private requireLeasedScan(scanId: KhanectId<"scan">): Scan {
    const scan = this.#store.get(this.#tenant, "scans", scanId);
    if (!scan) throw new Error(`Scan not found: ${scanId}`);
    if (scan.worker_id !== this.#workerId || scan.status !== "running")
      throw new Error(`Scan lease unavailable for ${this.#workerId}: ${scanId}`);
    return scan;
  }

  private appendEvent(
    scan: Scan,
    level: ScanEvent["level"],
    eventType: string,
    message: string,
    metadata: JsonObject,
  ): ScanEvent {
    this.#eventSequence += 1;
    const event: ScanEvent = {
      id: createMockId("scanEvent", `worker_${this.#eventSequence}`),
      scan_id: scan.id,
      project_id: scan.project_id,
      website_id: scan.website_id,
      workflow_id: scan.workflow_id,
      stage: scan.stage,
      level,
      event_type: eventType,
      message,
      metadata,
      duration_ms: null,
      retry_count: scan.retry_count,
      request_id: scan.request_id ?? null,
      created_at: this.isoNow(),
    };
    return this.#store.create(this.projectContext(scan), "scan_events", event);
  }

  private analysisMetadataFor(
    scanId: KhanectId<"scan">,
    stage: ScanStage,
    override: MockWorkerAnalysisFixtures | undefined,
  ): { progress: JsonObject; scanMetadata: JsonObject; eventMetadata: JsonObject } {
    const fixtures = mergeAnalysisFixtures(this.#analysisFixtures, override);
    if (stage === "url_extracting") {
      const fixture = fixtures.urls?.[scanId];
      if (!fixture)
        return {
          progress: {
            url_evidence: { status: "fixture_missing", evidence_count: 0, safety_blocks: 0 },
          },
          scanMetadata: {},
          eventMetadata: { analyzer_fixture: "missing" },
        };
      const result = extractUrlEvidence(fixture);
      const summary = {
        status: "fixture_analyzed",
        start_url: result.startUrl,
        evidence_count: result.evidence.length,
        safety_blocks: result.safetyBlocks.length,
        forms: result.forms.length,
        links: result.links.length,
        confidence: result.confidence,
      };
      return {
        progress: { url_evidence: summary },
        scanMetadata: { url_extraction: summary },
        eventMetadata: { url_evidence: summary },
      };
    }
    if (stage === "repo_analyzing") {
      const fixture = fixtures.repositories?.[scanId];
      if (!fixture)
        return {
          progress: {
            repo_evidence: { status: "fixture_missing", evidence_count: 0, skipped_paths: 0 },
          },
          scanMetadata: {},
          eventMetadata: { analyzer_fixture: "missing" },
        };
      const result = analyzeRepositoryFixture(fixture);
      const summary = {
        status: "fixture_analyzed",
        framework: result.framework,
        package_manager: result.packageManager,
        evidence_count: result.evidence.length,
        skipped_paths: result.skippedPaths.length,
        routes: result.routes.length,
        api_handlers: result.apiHandlers.length,
        confidence: result.confidence,
      };
      return {
        progress: { repo_evidence: summary },
        scanMetadata: { repo_analysis: summary },
        eventMetadata: { repo_evidence: summary },
      };
    }
    return { progress: {}, scanMetadata: {}, eventMetadata: {} };
  }

  private requireWorkflow(scan: Scan): Workflow {
    const workflow = this.#store.get(this.projectContext(scan), "workflows", scan.workflow_id);
    if (!workflow) throw new Error(`Workflow not found for scan: ${scan.workflow_id}`);
    return workflow;
  }

  private listArtifactsForScan(scan: Scan): Artifact[] {
    return (
      this.#artifactRegistry?.listArtifacts({ scanId: scan.id, projectId: scan.project_id }) ?? []
    );
  }

  private listEventsForScan(scan: Scan): ScanEvent[] {
    return this.#store.list(this.projectContext(scan), "scan_events", {
      filter: { scan_id: scan.id },
    });
  }

  private requireArtifactContent<T extends ArtifactContent>(id: KhanectId<"artifact">): T {
    const content = this.#artifactRegistry?.getContent(id);
    if (!content) throw new Error(`Artifact content unavailable: ${id}`);
    return content as T;
  }

  private projectContext(scan: Scan): TenantContext {
    return { ...this.#tenant, projectId: scan.project_id };
  }

  private leaseExpiresAt(nowIso: string): string {
    return new Date(Date.parse(nowIso) + this.#leaseMs).toISOString();
  }

  private isoNow(): string {
    return this.#now().toISOString();
  }
}

export function createMockScanWorker(options: MockWorkerOptions): MockScanWorker {
  return new MockScanWorker(options);
}

export function createAcmeCrmAnalysisFixtures(
  scanId: KhanectId<"scan">,
  startUrl = "https://acme-crm.example/leads/new",
): MockWorkerAnalysisFixtures {
  return {
    urls: {
      [scanId]: {
        startUrl,
        html: `<title>Acme CRM Lead Handoff</title>
<h1>New lead handoff</h1>
<form method="post" action="/api/leads">
<label>Company <input name="company" type="text" /></label>
<label>Contact email <input name="contact_email" type="email" /></label>
<label>Deal value <input name="deal_value" type="number" /></label>
<button>Create lead</button>
</form>
<a href="/leads">Leads</a>
<div role="status">Lead saved after validation.</div>`,
        forbiddenActions: ["delete", "charge", "send"],
      },
    },
    repositories: {
      [scanId]: {
        forbiddenPaths: [".env", "src/private"],
        files: {
          "package.json": '{"dependencies":{"@vitejs/plugin-react":"latest","express":"5.0.0"}}',
          "src/routes/leads.ts":
            'router.post("/api/leads", requireAuth, async function createLead(req, res) { return res.json({ ok: true }) })',
          "src/schema/lead.ts":
            "export interface Lead { id: string; company: string; contact_email: string; deal_value: number }",
          "src/app/leads/new/page.tsx":
            "export function NewLeadPage() { return <form>Create lead</form> }",
          "src/private/ignored.ts": "const secret = 'never persist this';",
        },
      },
    },
  };
}

export function nextDeterministicStage(stage: ScanStage): ScanStage {
  if (stage === "queued") return "url_extracting";
  const index = DETERMINISTIC_SCAN_STAGES.indexOf(stage);
  if (index === -1 || index === DETERMINISTIC_SCAN_STAGES.length - 1) return stage;
  return DETERMINISTIC_SCAN_STAGES[index + 1] ?? stage;
}

export function stagePercent(stage: ScanStage): number {
  if (stage === "queued") return 0;
  if (stage === "failed") return 100;
  const order = SCAN_STAGES.filter((candidate) => candidate !== "queued" && candidate !== "failed");
  const index = order.indexOf(stage);
  if (index === -1) return 0;
  return Math.round(((index + 1) / order.length) * 100);
}

function artifactIdFor(scanId: KhanectId<"scan">, type: ArtifactType): KhanectId<"artifact"> {
  return createMockId("artifact", `${scanId.slice("scan_".length)}_${type}`);
}

function createSafeNoopPatchBundle(
  artifactId: KhanectId<"artifact">,
  workflow: Workflow,
  generatedAt: string,
): JsonObject {
  const content = `# Khanect safe no-op patch\n\nWorkflow: ${workflow.name}\n\nThis mock patch is documentation-only and performs no runtime behavior change.\n`;
  const bundle: PatchBundle = {
    schema_version: "2026-05",
    artifact_id: artifactId,
    created_at: generatedAt,
    summary: `Safe no-op mock patch for ${workflow.name}.`,
    files: [
      {
        path: "khanect-noop-patch.md",
        operation: "create",
        content,
        checksum: hashPatchContent(content),
        encoding: "utf8",
      },
    ],
    commands_after_apply: [],
    rollback: ["Delete khanect-noop-patch.md if the documentation-only patch is not needed."],
  };
  validatePatchBundle(bundle);
  return JSON.parse(JSON.stringify(bundle)) as JsonObject;
}

function priorityRank(priority: Scan["priority"]): number {
  return { low: 0, normal: 1, high: 2 }[priority];
}

function mergeAnalysisFixtures(
  base: MockWorkerAnalysisFixtures,
  override: MockWorkerAnalysisFixtures | undefined,
): MockWorkerAnalysisFixtures {
  if (!override) return base;
  return {
    urls: { ...base.urls, ...override.urls },
    repositories: { ...base.repositories, ...override.repositories },
  };
}

function countArtifactsByType(artifacts: readonly Artifact[]): JsonObject {
  return artifacts.reduce<JsonObject>((counts, artifact) => {
    counts[artifact.type] = Number(counts[artifact.type] ?? 0) + 1;
    return counts;
  }, {});
}

function countOpenApiOperations(document: JsonObject): number {
  const paths = document.paths;
  if (!paths || typeof paths !== "object" || Array.isArray(paths)) return 0;
  return Object.values(paths).reduce<number>((count, pathItem) => {
    if (!pathItem || typeof pathItem !== "object" || Array.isArray(pathItem)) return count;
    return (
      count +
      Object.keys(pathItem).filter((method) =>
        ["get", "post", "put", "patch", "delete"].includes(method.toLowerCase()),
      ).length
    );
  }, 0);
}

function confidenceScore(
  urlEvidence: UrlExtractionResult,
  repoAnalysis: RepositoryAnalysisResult,
): number {
  if (urlEvidence.confidence === "high" && repoAnalysis.confidence === "high") return 0.86;
  if (urlEvidence.confidence === "low" || repoAnalysis.confidence === "low") return 0.55;
  return 0.72;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}
