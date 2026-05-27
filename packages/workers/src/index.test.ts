import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import type { RepositoryAnalysisFixture, UrlExtractionFixture } from "@khanect/analyzers";
import { createArtifactRegistry } from "@khanect/artifacts";
import { validateGenerativeUiArtifact } from "@khanect/generative-ui";
import { validateGeneratedOpenApi, validateMcpBundle } from "@khanect/generators";
import { validatePatchBundle } from "@khanect/patches";
import { createReadinessReport } from "@khanect/readiness";
import { createMockId, type Scan, type Workflow } from "@khanect/shared";
import { createInMemoryKhanectStore, type TenantContext } from "@khanect/storage";
import {
  createAcmeCrmAnalysisFixtures,
  createMockScanWorker,
  describeWorkspace,
  nextDeterministicStage,
  stagePercent,
} from "./index.js";

const now = new Date("2026-05-26T00:00:00.000Z");
const tenant: TenantContext = { ownerUserId: createMockId("user", "alice") };

function seedScan(status: Scan["status"] = "queued"): {
  store: ReturnType<typeof createInMemoryKhanectStore>;
  scan: Scan;
  workflow: Workflow;
} {
  const workflow: Workflow = {
    id: createMockId("workflow", "one"),
    project_id: createMockId("project", "one"),
    website_id: createMockId("website", "one"),
    owner_user_id: tenant.ownerUserId,
    name: "Acme CRM Lead Handoff",
    goal: "Create a qualified lead handoff for sales.",
    start_url: "https://acme-crm.example/leads/new",
    entities: ["lead"],
    safe_inputs: { company: "Acme", contact_email: "buyer@example.com" },
    forbidden_actions: ["delete", "charge"],
    success_signals: ["lead_saved"],
    auth_hints: {},
    status: "scanning",
    readiness: "needs_setup",
    latest_scan_id: createMockId("scan", "one"),
    metadata: {},
    archived_at: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
  const scan: Scan = {
    id: createMockId("scan", "one"),
    project_id: createMockId("project", "one"),
    website_id: createMockId("website", "one"),
    workflow_id: workflow.id,
    owner_user_id: tenant.ownerUserId,
    repository_id: null,
    status,
    stage: status === "queued" ? "queued" : "url_extracting",
    readiness: "needs_setup",
    mode: "full",
    priority: "normal",
    progress: { percent: 0 },
    failure: null,
    retry_count: 0,
    source_scan_id: null,
    worker_id: null,
    request_id: "req_test",
    metadata: {},
    started_at: null,
    completed_at: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
  return {
    store: createInMemoryKhanectStore({ workflows: [workflow], scans: [scan] }),
    scan,
    workflow,
  };
}

test("@khanect/workers exposes ready-local mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/workers");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("mock worker leases queued scan and writes lease event", () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: "worker_a", now: () => now });

  const lease = worker.leaseNextScan();

  assert.equal(lease?.scanId, scan.id);
  assert.equal(lease?.stage, "url_extracting");
  assert.equal(store.get(tenant, "scans", scan.id)?.worker_id, "worker_a");
  assert.equal(
    store.list({ ...tenant, projectId: scan.project_id }, "scan_events", {
      filter: { scan_id: scan.id },
    })[0]?.event_type,
    "scan.lease_claimed",
  );
});

test("mock worker advances deterministic stages through completion", () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: "worker_a", now: () => now });

  worker.leaseNextScan();
  let current = store.get(tenant, "scans", scan.id)!;
  while (current.stage !== "completed") current = worker.advance(scan.id);

  assert.equal(current.status, "completed");
  assert.equal(current.readiness, "partial");
  assert.equal(current.worker_id, null);
  assert.ok(
    store
      .list({ ...tenant, projectId: scan.project_id }, "scan_events", {
        filter: { scan_id: scan.id },
      })
      .some((event) => event.event_type === "scan.completed"),
  );
});

test("mock worker failure can be retried with incremented retry count", () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: "worker_a", now: () => now });

  worker.leaseNextScan();
  const failed = worker.fail(scan.id, "Mock extraction failed", { classification: "retryable" });
  const retry = worker.retry(scan.id);

  assert.equal(failed.status, "failed");
  assert.equal(retry.status, "queued");
  assert.equal(retry.retry_count, 1);
  assert.equal(retry.failure, null);
});

test("mock worker attaches URL and repo analyzer fixture metadata deterministically", () => {
  const { store, scan } = seedScan();
  const urlFixture: UrlExtractionFixture = {
    startUrl: "https://app.example.com/deals",
    html: '<title>Deals</title><h1>Deals</h1><form method="post"><input name="token" value="secret" /><button>Save</button></form>',
  };
  const repoFixture: RepositoryAnalysisFixture = {
    forbiddenPaths: ["src/private"],
    files: {
      "package.json": '{"dependencies":{"express":"5.0.0"}}',
      "src/routes/deals.ts": 'router.post("/deals", requireAuth)',
      "src/schema/deal.ts": "export interface Deal { id: string }",
      "src/private/token.ts": "secret",
    },
  };
  const worker = createMockScanWorker({
    store,
    tenant,
    workerId: "worker_a",
    now: () => now,
    analysisFixtures: { urls: { [scan.id]: urlFixture }, repositories: { [scan.id]: repoFixture } },
  });

  worker.leaseNextScan();
  const repoStage = worker.advance(scan.id);
  const mappingStage = worker.advance(scan.id);
  const events = store.list({ ...tenant, projectId: scan.project_id }, "scan_events", {
    filter: { scan_id: scan.id },
  });

  assert.equal(repoStage.stage, "repo_analyzing");
  assert.deepEqual(repoStage.metadata.url_extraction, {
    status: "fixture_analyzed",
    start_url: "https://app.example.com/deals",
    evidence_count: 3,
    safety_blocks: 1,
    forms: 1,
    links: 0,
    confidence: "high",
  });
  assert.deepEqual(repoStage.progress.url_evidence, repoStage.metadata.url_extraction);
  assert.equal(mappingStage.stage, "workflow_mapping");
  assert.deepEqual(mappingStage.metadata.repo_analysis, {
    status: "fixture_analyzed",
    framework: "node_express",
    package_manager: "npm_or_pnpm",
    evidence_count: 4,
    skipped_paths: 1,
    routes: 1,
    api_handlers: 1,
    confidence: "high",
  });
  assert.deepEqual(mappingStage.progress.repo_evidence, mappingStage.metadata.repo_analysis);
  assert.ok(events.some((event) => event.metadata.url_evidence));
  assert.ok(events.some((event) => event.metadata.repo_evidence));
});

test("mock worker uses safe empty analyzer metadata when fixtures are absent", () => {
  const { store, scan } = seedScan();
  const worker = createMockScanWorker({ store, tenant, workerId: "worker_a", now: () => now });

  worker.leaseNextScan();
  const repoStage = worker.advance(scan.id);

  assert.deepEqual(repoStage.progress.url_evidence, {
    status: "fixture_missing",
    evidence_count: 0,
    safety_blocks: 0,
  });
});

test("mock worker generates validated Acme CRM artifacts on final completed transition", () => {
  const { store, scan } = seedScan();
  const registry = createArtifactRegistry();
  const worker = createMockScanWorker({
    store,
    tenant,
    artifactRegistry: registry,
    workerId: "worker_a",
    now: () => now,
    analysisFixtures: createAcmeCrmAnalysisFixtures(scan.id),
  });

  worker.leaseNextScan();
  let current = store.get(tenant, "scans", scan.id)!;
  while (current.stage !== "completed") current = worker.advance(scan.id);

  const artifacts = registry.listArtifacts({ scanId: scan.id, projectId: scan.project_id });
  const types = artifacts.map((artifact) => artifact.type).sort();
  assert.deepEqual(types, [
    "cli_patch",
    "generative_ui_examples",
    "mcp_bundle",
    "openapi_spec",
    "readiness_report",
  ]);
  assert.equal(current.readiness, "partial");

  const openapi = artifacts.find((artifact) => artifact.type === "openapi_spec")!;
  const openapiContent = registry.getContent(openapi.id) as {
    "x-khanect": { artifact_id: string };
  };
  assert.equal(openapiContent["x-khanect"].artifact_id, openapi.id);
  assert.equal(validateGeneratedOpenApi(openapiContent).valid, true);

  const mcp = artifacts.find((artifact) => artifact.type === "mcp_bundle")!;
  const mcpContent = registry.getContent(mcp.id) as { x_khanect: { mcp_artifact_id: string } };
  assert.equal(mcpContent.x_khanect.mcp_artifact_id, mcp.id);
  assert.equal(validateMcpBundle(mcpContent as never).valid, true);

  const ui = artifacts.find((artifact) => artifact.type === "generative_ui_examples")!;
  assert.equal(validateGenerativeUiArtifact(registry.getContent(ui.id) as never).valid, true);

  const patch = artifacts.find((artifact) => artifact.type === "cli_patch")!;
  const patchContent = registry.getContent(patch.id)!;
  assert.doesNotThrow(() => validatePatchBundle(patchContent));
  assert.match(JSON.stringify(patchContent), /safe no-op/i);

  const report = createReadinessReport({
    scan: current,
    artifacts,
    events: store.list({ ...tenant, projectId: scan.project_id }, "scan_events", {
      filter: { scan_id: scan.id },
    }),
    generatedAt: now.toISOString(),
  });
  assert.equal(report.status, "partial");
  assert.equal(report.evidence.artifact_counts.openapi_spec, 1);
  assert.equal(report.evidence.artifact_counts.cli_patch, 1);
  assert.ok(report.warnings.some((warning) => warning.includes("verification")));

  const events = store.list({ ...tenant, projectId: scan.project_id }, "scan_events", {
    filter: { scan_id: scan.id },
  });
  const eventJson = JSON.stringify(events);
  assert.equal(eventJson.includes("never persist this"), false);
  assert.equal(eventJson.includes("secret"), false);
});

test("deterministic helpers expose stable stage ordering and progress", () => {
  assert.equal(nextDeterministicStage("queued"), "url_extracting");
  assert.equal(nextDeterministicStage("report_generating"), "completed");
  assert.equal(nextDeterministicStage("completed"), "completed");
  assert.equal(stagePercent("queued"), 0);
  assert.equal(stagePercent("completed"), 100);
});
