import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createMemoryHistory } from "@tanstack/react-router";
import { test } from "vite-plus/test";
import {
  createBillingSubscriptionMock,
  createMockUsageEvent,
  getBillingPlan,
} from "@khanect/billing";
import { createAppRouter, resolveShellRouteId } from "./App.js";
import {
  fetchAuditEvents,
  fetchControlFixtures,
  fetchControlShell,
  fetchScans,
  fetchWebsites,
} from "./lib/control-api.js";
import { controlFixtures } from "./lib/fixtures.js";
import {
  ONBOARDING_PROGRESS_STORAGE_KEY,
  deriveDashboardContinue,
  deriveOnboardingChecklist,
  markOnboardingProgress,
  readOnboardingProgress,
  resetOnboardingProgress,
  writeOnboardingProgress,
  type OnboardingProgressStorage,
} from "./lib/onboarding-progress.js";
import { createPreviewShell } from "./lib/preview-shell.js";
import {
  createMemoryWebsitesAdapter,
  createDefaultWebsitesAdapter,
  createResourceWebsitesAdapter,
  normalizeWebsiteUrl,
} from "./lib/websites-adapter.js";
import {
  createResourceWorkflowsAdapter,
  workflowInputFromIntakeDraft,
} from "./lib/workflows-adapter.js";
import {
  createResourceScansAdapter,
  createScanRunPayload,
  summarizeMockWorkerRun,
} from "./lib/scans-adapter.js";
import {
  artifactPreviewCardsFromResources,
  createResourceArtifactsAdapter,
} from "./lib/artifacts-adapter.js";
import {
  createHostedMcpResourceSummary,
  createResourceMcpServersAdapter,
} from "./lib/mcp-servers-adapter.js";
import {
  adminResourceDashboardFromResponses,
  createResourceAdminAdapter,
} from "./lib/admin-adapter.js";
import { appRouteCatalog, topLevelRouteCatalog } from "./routes/catalog.js";
import {
  createAdminSurfacesViewModel,
  createAnalyticsDashboardViewModel,
  createArtifactPreviewViewModel,
  createArtifactMetadataRouteViewModel,
  createArtifactsViewModel,
  createBackendReplacementSequence,
  createAuditLogReviewViewModel,
  createBetaLaunchChecklistViewModel,
  createBillingUsageDashboardViewModel,
  createDashboardViewModel,
  createDemoApiContracts,
  createHostedMcpServerViewModel,
  createOnboardingSteps,
  createReadinessReportViewModel,
  createScanProgressSummary,
  createScansViewModel,
  createDemoReadinessReportViewModel,
  createShellRoutes,
  createWebShell,
  createWebsitesEmptyState,
  createWebsiteVisibleStates,
  createWorkflowIntakeHints,
  createWorkflowIntakeWizard,
  describeWorkspace,
  mockWebsites,
  mockWorkflows,
  READINESS_REPORT_ROUTE_PATTERN,
  TOP_LEVEL_ROUTE_HREFS,
} from "./index.js";

function createTestStorage(initial?: Record<string, string>): OnboardingProgressStorage & {
  values: Map<string, string>;
} {
  const values = new Map(Object.entries(initial ?? {}));

  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("@khanect/web exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/web");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "needs_setup");
});

test("web shell includes required navigation routes, hrefs, responsibilities, and active badge", () => {
  const routes = createShellRoutes("workflows");

  assert.deepEqual(
    routes.map((route) => route.id),
    ["dashboard", "websites", "workflows", "scans", "artifacts", "analytics", "audit", "settings"],
  );
  assert.deepEqual(
    routes.map((route) => route.href),
    [...TOP_LEVEL_ROUTE_HREFS],
  );
  assert.equal(
    routes.some((route) => route.href.includes("mcp-servers") || route.href.includes("billing")),
    false,
  );
  assert.equal(
    routes.every((route) => route.responsibility.length > 0 && route.emptyState.title.length > 0),
    true,
  );
  assert.equal(
    routes.find((route) => route.id === "workflows")?.badge?.ariaLabel,
    "Workflows navigation: Current",
  );
});

test("dashboard model summarizes websites, workflows, cards, and next best action", () => {
  const dashboard = createDashboardViewModel();

  assert.equal(dashboard.title, "Turn website workflows into safe MCP-ready automation");
  assert.equal(
    dashboard.metrics.find((metric) => metric.label === "Connected websites")?.value,
    "1",
  );
  assert.equal(dashboard.websiteCards.length, mockWebsites.length);
  assert.equal(dashboard.websiteCards[0]?.actions[1]?.label, "Describe workflow");
  assert.equal(dashboard.websiteCards[0]?.actions[1]?.href, "/workflows/new");
  assert.equal(dashboard.readinessSummary.nextAction.href, "/settings/setup");
  assert.equal(dashboard.readinessSummary.blockerLabel, "1 setup item needs input");
  assert.equal(dashboard.websiteStates.length, mockWebsites.length);
  assert.equal(dashboard.websiteStates[0]?.dataNeeded, "safe workflow definition");
  assert.equal(
    dashboard.websiteStates[1]?.dataNeeded,
    "repository context and auth/setup metadata",
  );
  assert.equal(
    dashboard.workflowCards[0]?.actions[0]?.href,
    `/scans/${mockWorkflows[0]?.latestScanId}/report`,
  );
  assert.equal(dashboard.workflowCards[1]?.actions[0]?.href, "/scans");
  assert.equal(dashboard.nextBestAction.primaryAction.href, "/settings/setup");
  assert.match(dashboard.nextBestAction.description, /Needed data: repository context/);
});

test("website visible states cover empty, setup, and scan-ready decisions honestly", () => {
  const empty = createDashboardViewModel([], []);
  const states = createWebsiteVisibleStates();
  const emptyState = createWebsitesEmptyState();

  assert.equal(empty.nextBestAction.primaryAction.href, "/websites");
  assert.match(empty.nextBestAction.description, /task happens; checks and outputs come later/);
  assert.equal(emptyState.primaryAction.href, "/websites");
  assert.equal(
    states.find((state) => state.id === "site_acme_crm")?.nextAction.href,
    "/workflows/new",
  );
  assert.equal(
    states.find((state) => state.id === "site_acme_crm")?.nextAction.label,
    "Describe workflow",
  );
  assert.equal(
    states.find((state) => state.id === "site_billing_demo")?.nextAction.href,
    "/settings/setup",
  );
  assert.match(
    states.find((state) => state.id === "site_billing_demo")?.reason ?? "",
    /missing repository context and auth\/setup metadata/,
  );
});

test("onboarding steps guide sample workflow activation path", () => {
  const steps = createOnboardingSteps();

  assert.deepEqual(
    steps.map((step) => step.status),
    ["complete", "current", "upcoming", "upcoming"],
  );
  assert.equal(
    steps.find((step) => step.id === "describe_workflow")?.action.href,
    "/workflows/new",
  );
  assert.equal(steps.find((step) => step.id === "generate_outputs")?.action.disabled, false);
  assert.equal(steps.find((step) => step.id === "generate_outputs")?.action.href, "/artifacts");
  assert.equal(
    steps.find((step) => step.id === "review_evidence")?.action.href,
    "/scans/scan_lead_handoff/report",
  );
});

test("local onboarding progress persists, resets, and ignores malformed storage", () => {
  const storage = createTestStorage();

  assert.deepEqual(readOnboardingProgress(storage), {
    version: 1,
    visitedSampleWorkflow: false,
    ranChecks: false,
    viewedOutputs: false,
  });

  writeOnboardingProgress(
    {
      version: 1,
      visitedSampleWorkflow: true,
      ranChecks: false,
      viewedOutputs: false,
    },
    storage,
  );
  assert.equal(storage.values.has(ONBOARDING_PROGRESS_STORAGE_KEY), true);
  assert.equal(readOnboardingProgress(storage).visitedSampleWorkflow, true);

  const checked = markOnboardingProgress("ranChecks", readOnboardingProgress(storage), storage);
  assert.equal(checked.visitedSampleWorkflow, true);
  assert.equal(checked.ranChecks, true);
  assert.equal(checked.viewedOutputs, false);

  const complete = markOnboardingProgress(
    "viewedOutputs",
    readOnboardingProgress(storage),
    storage,
  );
  assert.deepEqual(complete, {
    version: 1,
    visitedSampleWorkflow: true,
    ranChecks: true,
    viewedOutputs: true,
  });

  assert.deepEqual(resetOnboardingProgress(storage), {
    version: 1,
    visitedSampleWorkflow: false,
    ranChecks: false,
    viewedOutputs: false,
  });
  assert.equal(storage.values.has(ONBOARDING_PROGRESS_STORAGE_KEY), false);

  const malformed = createTestStorage({
    [ONBOARDING_PROGRESS_STORAGE_KEY]: "not json",
  });
  assert.equal(readOnboardingProgress(malformed).viewedOutputs, false);

  const blockedStorage: OnboardingProgressStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };

  assert.equal(readOnboardingProgress(blockedStorage).visitedSampleWorkflow, false);
  assert.equal(writeOnboardingProgress(complete, blockedStorage).viewedOutputs, true);
  assert.equal(resetOnboardingProgress(blockedStorage).viewedOutputs, false);
});

test("local onboarding progress derives checklist and dashboard continue state", () => {
  const storage = createTestStorage();
  const initial = readOnboardingProgress(storage);

  assert.deepEqual(
    deriveOnboardingChecklist(initial).map((step) => [step.id, step.status]),
    [
      ["connect_website", "complete"],
      ["describe_workflow", "current"],
      ["generate_outputs", "upcoming"],
      ["review_evidence", "upcoming"],
    ],
  );
  assert.equal(deriveDashboardContinue(initial).action.label, "Try sample workflow");
  assert.equal(deriveDashboardContinue(initial).action.href, "/workflows/new");

  const workflowVisited = markOnboardingProgress("visitedSampleWorkflow", initial, storage);
  assert.equal(deriveDashboardContinue(workflowVisited).action.label, "Run checks");
  assert.equal(deriveDashboardContinue(workflowVisited).action.href, "/scans");

  const checksRun = markOnboardingProgress("ranChecks", workflowVisited, storage);
  assert.equal(deriveDashboardContinue(checksRun).action.label, "View outputs");
  assert.equal(deriveDashboardContinue(checksRun).action.href, "/artifacts");

  const outputsViewed = markOnboardingProgress("viewedOutputs", checksRun, storage);
  assert.equal(deriveDashboardContinue(outputsViewed).title, "Sample complete");
  assert.equal(deriveDashboardContinue(outputsViewed).completed, true);
  assert.deepEqual(
    deriveOnboardingChecklist(outputsViewed).map((step) => step.status),
    ["complete", "complete", "complete", "complete"],
  );
});

test("demo API contracts are mock-only and never expose secrets", () => {
  const contracts = createDemoApiContracts();
  const serialized = JSON.stringify(contracts).toLowerCase();

  assert.equal(
    contracts.every((contract) => contract.mockOnly),
    true,
  );
  assert.equal(contracts[0]?.path, "/api/mock/websites");
  assert.equal(serialized.includes("secret"), false);
  assert.equal(serialized.includes("token"), false);
});

test("composed web shell uses framework-neutral contracts and security notes", () => {
  const shell = createWebShell("dashboard");

  assert.equal(shell.activeRoute, "dashboard");
  assert.equal(shell.header.environmentLabel, "Mock local preview");
  assert.equal(shell.header.primaryAction.href, "/workflows/new");
  assert.equal(shell.header.primaryAction.label, "Try sample workflow");
  assert.ok(shell.scans.supportedStatuses.includes("completed"));
  assert.equal(shell.scans.scanStates[0]?.nextAction.label, "View outputs");
  assert.equal(
    shell.readinessReport.blockerCards[0]?.nextAction.href,
    "/scans/scan_lead_handoff/report/blockers/0",
  );
  assert.equal(shell.artifacts.localMcp.title, "Run local MCP first");
  assert.equal(shell.artifacts.hostedMcp.publishAction.action.disabled, true);
  assert.equal(shell.artifacts.hostedMcp.gates.length, 6);
  assert.equal(shell.admin.analytics.metricCards.length, 3);
  assert.equal(shell.admin.audit.eventCards[0]?.requestIdLabel, "req_redacted_demo_001");
  assert.equal(shell.admin.settings.billingLimits[0]?.value, "Placeholder only");
  assert.equal(shell.admin.settings.checklist.sections.length, 5);
  assert.equal(shell.onboarding.demoContracts.length, 2);
  assert.ok(shell.securityNotes.some((note) => note.includes("never call external websites")));
});

test("Vite preview shell derives IA from web shell without top-level MCP or billing routes", () => {
  const preview = createPreviewShell();

  assert.equal(preview.descriptor.mockSafe, true);
  assert.deepEqual(
    preview.routes.map((route) => route.href),
    [...TOP_LEVEL_ROUTE_HREFS],
  );
  assert.equal(
    JSON.stringify(preview.routes).includes("mcp-servers") ||
      JSON.stringify(preview.routes).includes("/billing"),
    false,
  );
  assert.equal(preview.routes.find((route) => route.id === "scans")?.label, "Checks");
  assert.equal(preview.routes.find((route) => route.id === "artifacts")?.label, "Outputs");
  assert.match(
    preview.routes.find((route) => route.id === "scans")?.emptyState.description ?? "",
    /evidence before outputs/,
  );
  assert.equal(preview.header.primaryAction.href, preview.dashboard.nextBestAction.action.href);
  assert.equal(preview.header.primaryAction.label, "Try sample workflow");
  assert.equal(preview.dashboard.nextBestAction.action.href, "/workflows/new");
  assert.equal(preview.dashboard.websiteStates.length, 2);
  assert.equal(preview.dashboard.websiteStates[0]?.action.href, "/workflows/new");
  assert.ok(preview.scans.supportedStatuses.includes("completed"));
  assert.equal(preview.scans.scanStates[0]?.nextAction.href, "/artifacts");
  assert.equal(preview.scans.scanStates[2]?.secondaryAction.disabled, true);
  assert.equal(
    preview.readinessReport.blockerCards[0]?.title,
    "Browser verification needs a safe success signal",
  );
  assert.equal(
    preview.readinessReport.evidenceRefs.every((evidence) => evidence.redacted),
    true,
  );
  assert.equal(preview.artifacts.localMcp.title, "Run local MCP first");
  assert.equal(preview.artifacts.hostedMcp.publishAction.action.disabled, true);
  assert.equal(preview.artifacts.hostedMcp.gates.length, 6);
  assert.equal(preview.admin.analytics.metricCards[2]?.title, "Hosted usage events: 0");
  assert.equal(preview.admin.audit.eventCards[1]?.requestIdLabel, "req_redacted_demo_002");
  assert.equal(preview.admin.settings.launchLimits.length, 4);
  assert.match(preview.dashboard.websitesEmptyState.description, /checks and outputs come later/);
  assert.ok(preview.securityNotes.some((note) => note.includes("never call external websites")));
});

test("workflow intake hints capture safe scan requirements without secrets", () => {
  const hints = createWorkflowIntakeHints();

  assert.deepEqual(
    hints.filter((hint) => hint.required).map((hint) => hint.field),
    ["name", "goal", "start_url", "safe_inputs", "forbidden_actions"],
  );
  assert.equal(JSON.stringify(hints).toLowerCase().includes("secret"), true);
  assert.ok(
    hints
      .find((hint) => hint.field === "auth_hints")
      ?.helperText.includes("without raw credentials"),
  );
});

test("workflow intake wizard orders steps and blocks mock scan until required safety fields", () => {
  const wizard = createWorkflowIntakeWizard();

  assert.deepEqual(
    wizard.steps.map((step) => step.title),
    [
      "Basics",
      "Start/auth context",
      "Safe inputs/entities",
      "Forbidden actions",
      "Success signals",
      "Review",
    ],
  );
  assert.deepEqual(wizard.requiredFields, [
    "name",
    "goal",
    "start_url",
    "safe_inputs",
    "forbidden_actions",
  ]);
  assert.deepEqual(wizard.steps[0]?.requiredFields, ["name", "goal"]);
  assert.deepEqual(wizard.steps[1]?.requiredFields, ["start_url"]);
  assert.deepEqual(wizard.steps[2]?.requiredFields, ["safe_inputs"]);
  assert.deepEqual(wizard.steps[3]?.requiredFields, ["forbidden_actions"]);
  assert.match(wizard.steps[1]?.helperText ?? "", /never paste raw credentials/);
  assert.match(wizard.steps[2]?.helperText ?? "", /fake customer data/);
  assert.match(wizard.steps[3]?.helperText ?? "", /deleting records/);
  assert.equal(wizard.draftValues.name, "Lead handoff to CRM");
  assert.match(wizard.draftValues.goal ?? "", /qualified lead/);
  assert.equal(wizard.draftValues.start_url, "https://app.example.test/leads/new");
  assert.match(wizard.draftValues.safe_inputs ?? "", /Synthetic lead/);
  assert.match(wizard.draftValues.forbidden_actions ?? "", /Do not send real messages/);
  assert.deepEqual(wizard.reviewSummary.missingRequiredFields, []);
  assert.equal(wizard.reviewSummary.nextAction.disabled, false);
  assert.equal(wizard.reviewSummary.nextAction.label, "Run checks");
  assert.equal(wizard.reviewSummary.nextAction.href, "/scans");
  assert.match(wizard.reviewSummary.mockSafeNotice, /local preview data/);
});

test("web shell and preview shell expose mock-safe workflow intake payload", () => {
  const shell = createWebShell("workflows");
  const preview = createPreviewShell();

  assert.equal(shell.workflowIntake.steps.length, 6);
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.disabled, false);
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.label, "Run checks");
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.href, "/scans");
  assert.equal(shell.workflowIntake.draftValues.name, "Lead handoff to CRM");
  assert.match(shell.workflowIntake.draftValues.forbidden_actions, /Do not send real messages/);
  assert.equal(preview.workflowIntake.steps[0]?.title, "Basics");
  assert.equal(preview.workflowIntake.draftValues.start_url, "https://app.example.test/leads/new");
  assert.match(preview.workflowIntake.draftValues.forbidden_actions, /Do not send real messages/);
  assert.equal(preview.workflowIntake.reviewSummary.nextAction.disabled, false);
  assert.equal(preview.workflowIntake.reviewSummary.nextAction.href, "/scans");
  assert.match(preview.workflowIntake.mockSafeNotice, /does not call external services/);
});

test("workflow intake draft converts to resource API payload without raw text blobs", () => {
  const draft = createWorkflowIntakeWizard().draftValues;
  const input = workflowInputFromIntakeDraft(draft);

  assert.equal(input.name, "Lead handoff to CRM");
  assert.match(input.goal, /safe CRM handoff/);
  assert.equal(input.start_url, "https://app.example.test/leads/new");
  assert.deepEqual(input.entities, ["Lead", "account", "owner", "handoff note"]);
  assert.equal(input.safe_inputs.description?.includes("Synthetic lead"), true);
  assert.deepEqual(input.forbidden_actions, [
    "Do not send real messages",
    "charge cards",
    "delete records",
    "or change production customer data",
  ]);
  assert.equal(input.auth_hints.description?.includes("no raw credentials"), true);
});

test("resource workflows adapter maps intake CRUD to API resource bridge", async () => {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  const now = "2026-05-26T00:00:00.000Z";
  const apiWorkflow = {
    id: "wf_bridge",
    project_id: "proj_bridge",
    website_id: "web_bridge",
    owner_user_id: "usr_alice",
    name: "Lead handoff to CRM",
    goal: "Create a safe handoff",
    start_url: "https://bridge.example.test/leads/new",
    entities: ["Lead"],
    safe_inputs: { description: "Synthetic lead only." },
    forbidden_actions: ["send_message"],
    success_signals: ["mock request ID"],
    auth_hints: { description: "demo session" },
    status: "draft",
    readiness: "needs_setup",
    latest_scan_id: null,
    metadata: { source: "test" },
    archived_at: null,
    created_at: now,
    updated_at: now,
  };
  const adapter = createResourceWorkflowsAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    websiteId: "web_bridge",
    fetch: async (url, init = {}) => {
      calls.push({
        method: init.method ?? "GET",
        url,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });

      if (init.method === "POST") {
        return new Response(JSON.stringify({ data: apiWorkflow }), { status: 201 });
      }
      if (init.method === "PATCH") {
        return new Response(JSON.stringify({ data: { ...apiWorkflow, status: "active" } }));
      }
      if (init.method === "DELETE") {
        return new Response(JSON.stringify({ data: { ...apiWorkflow, status: "archived" } }));
      }
      return new Response(JSON.stringify({ data: [apiWorkflow] }));
    },
  });

  const list = await adapter.listWorkflows();
  const created = await adapter.createWorkflow(
    workflowInputFromIntakeDraft(createWorkflowIntakeWizard().draftValues),
  );
  const updated = await adapter.updateWorkflow("wf_bridge", { ...created, status: "active" });
  const archived = await adapter.archiveWorkflow("wf_bridge");

  assert.equal(list[0]?.id, "wf_bridge");
  assert.equal(created.website_id, "web_bridge");
  assert.equal(updated.status, "active");
  assert.equal(archived.status, "archived");
  assert.equal(calls[0]?.url, "http://127.0.0.1:4310/api/resources/websites/web_bridge/workflows");
  assert.equal(calls[1]?.method, "POST");
  assert.ok(calls[1]);
  assert.equal(
    (calls[1].body as { safe_inputs: { description: string } }).safe_inputs.description.includes(
      "Synthetic lead",
    ),
    true,
  );
  assert.equal(calls[2]?.url, "http://127.0.0.1:4310/api/resources/workflows/wf_bridge");
  assert.equal(calls[3]?.method, "DELETE");
});

test("scan progress summary maps API scan/events to UI actions", () => {
  const running = createScanProgressSummary(
    {
      id: "scan_one",
      workflow_id: "wf_one",
      status: "running",
      stage: "workflow_mapping",
      retry_count: 1,
      progress: { percent: 33 },
    },
    [
      {
        id: "ev_one",
        stage: "workflow_mapping",
        level: "info",
        message: "Mapping workflow",
        createdAt: "2026-05-26T00:00:00.000Z",
      },
    ],
  );
  const completed = createScanProgressSummary({
    id: "scan_done",
    workflow_id: "wf_one",
    status: "completed",
    stage: "completed",
    retry_count: 0,
  });

  assert.equal(running.percent, 33);
  assert.equal(running.events[0]?.message, "Mapping workflow");
  assert.equal(running.nextAction.href, "/scans/scan_one");
  assert.equal(completed.nextAction.href, "/scans/scan_done/report");
});

test("scan adapter creates scans and runs local mock worker through resource bridge", async () => {
  const calls: Array<{ method: string; url: string; body?: unknown; headers?: unknown }> = [];
  const now = "2026-05-26T00:00:00.000Z";
  const scan = {
    id: "scan_bridge",
    project_id: "proj_bridge",
    website_id: "web_bridge",
    workflow_id: "wf_bridge",
    owner_user_id: "usr_alice",
    repository_id: null,
    status: "queued",
    stage: "queued",
    readiness: "needs_setup",
    mode: "quick",
    priority: "high",
    progress: { percent: 0, stage: "queued" },
    failure: null,
    retry_count: 0,
    source_scan_id: null,
    worker_id: null,
    request_id: "req_test",
    metadata: { source: "checks-page" },
    started_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };
  const adapter = createResourceScansAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    workflowId: "wf_bridge",
    fetch: async (url, init = {}) => {
      calls.push({
        method: init.method ?? "GET",
        url,
        headers: init.headers,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });

      if (url.endsWith("/run")) {
        return new Response(
          JSON.stringify({
            data: {
              mode: "local_mock_only",
              scan: {
                ...scan,
                status: "completed",
                stage: "completed",
                progress: { percent: 100 },
              },
              readiness: { status: "partial", score: 68 },
              artifact_count: 5,
              artifact_types: [
                "cli_patch",
                "generative_ui_examples",
                "mcp_bundle",
                "openapi_spec",
                "readiness_report",
              ],
              artifact_ids: ["art_openapi"],
            },
          }),
        );
      }

      if (init.method === "POST") {
        return new Response(JSON.stringify({ data: scan }), { status: 201 });
      }

      return new Response(JSON.stringify({ data: [scan] }));
    },
  });

  const payload = createScanRunPayload("checks-page", "high");
  const created = await adapter.createScan(payload);
  const run = await adapter.runLocalMockWorker(created.id);
  const summary = summarizeMockWorkerRun(run);

  assert.equal(created.id, "scan_bridge");
  const createCall = calls[0];
  assert.ok(createCall);
  assert.equal(createCall.url, "http://127.0.0.1:4310/api/resources/workflows/wf_bridge/scans");
  assert.equal((createCall.body as { priority: string }).priority, "high");
  assert.equal(
    calls[1]?.url,
    "http://127.0.0.1:4310/api/resources/dev/mock-worker/scans/scan_bridge/run",
  );
  assert.match(JSON.stringify(calls[1]?.headers), /127\.0\.0\.1:5173/);
  assert.equal(summary.artifactCountLabel, "5 artifacts");
  assert.equal(summary.readinessLabel, "partial");
  assert.equal(summary.openApiReady, true);
});

test("checks route source labels scan payload as a typed synthetic contract preview", () => {
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

  assert.match(routeSource, /createScanRunPayload/);
  assert.match(routeSource, /Synthetic check payload/);
  assert.match(routeSource, /no\s+runtime fetch, persistence, worker run, or mutation/);
});

test("artifact adapter reads persisted outputs and content endpoints through resource bridge", async () => {
  const calls: Array<{ method: string; url: string }> = [];
  const now = "2026-05-26T00:00:00.000Z";
  const artifact = {
    id: "art_openapi_scan_bridge",
    project_id: "proj_bridge",
    website_id: "web_bridge",
    workflow_id: "wf_bridge",
    scan_id: "scan_bridge",
    owner_user_id: "usr_alice",
    type: "openapi_spec",
    version: "v1",
    status: "available",
    validation_status: "passed",
    readiness: "ready_local",
    storage_key: "artifacts/scan_bridge/openapi.json",
    checksum: "sha256:test",
    size_bytes: 2400,
    content_type: "application/json",
    schema_version: "2026-05-26",
    source_artifact_id: null,
    metadata: { source: "mock-worker" },
    created_at: now,
    deleted_at: null,
    expires_at: null,
  };
  const preview = {
    artifact_id: artifact.id,
    type: artifact.type,
    version: artifact.version,
    content_type: "application/json",
    size_bytes: 2400,
    checksum: "sha256:test",
    summary: { path_count: 3, operation_count: 5, title: "Lead handoff API" },
  };
  const download = {
    artifact_id: artifact.id,
    filename: "openapi.json",
    content_type: "application/json",
    size_bytes: 2400,
    checksum: "sha256:test",
    content: { openapi: "3.1.0", paths: {} },
  };
  const adapter = createResourceArtifactsAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    scanId: "scan_bridge",
    fetch: async (url, init = {}) => {
      calls.push({ method: init.method ?? "GET", url });

      if (url.endsWith("/preview")) {
        return new Response(JSON.stringify({ data: preview }));
      }
      if (url.endsWith("/download")) {
        return new Response(JSON.stringify({ data: download }));
      }
      if (url.endsWith("/openapi")) {
        return new Response(JSON.stringify({ data: download.content }));
      }
      if (url.includes("/artifacts/")) {
        return new Response(JSON.stringify({ data: artifact }));
      }
      return new Response(JSON.stringify({ data: [artifact] }));
    },
  });

  const list = await adapter.listScanArtifacts();
  const detail = await adapter.getArtifact(artifact.id);
  const renderedPreviews = artifactPreviewCardsFromResources([
    { artifact: detail, preview: await adapter.previewArtifact(artifact.id) },
  ]);
  const downloaded = await adapter.downloadArtifact(artifact.id);
  const openApi = await adapter.getOpenApiArtifact(artifact.id);

  assert.equal(list[0]?.id, artifact.id);
  assert.equal(renderedPreviews[0]?.title, "OpenAPI v1");
  assert.deepEqual(
    renderedPreviews[0]?.summaryItems.map((item) => item.label),
    ["path count", "operation count", "title"],
  );
  assert.equal(downloaded.filename, "openapi.json");
  assert.equal((openApi as { openapi: string }).openapi, "3.1.0");
  assert.deepEqual(
    calls.map((call) => call.url),
    [
      "http://127.0.0.1:4310/api/resources/scans/scan_bridge/artifacts",
      "http://127.0.0.1:4310/api/resources/artifacts/art_openapi_scan_bridge",
      "http://127.0.0.1:4310/api/resources/artifacts/art_openapi_scan_bridge/preview",
      "http://127.0.0.1:4310/api/resources/artifacts/art_openapi_scan_bridge/download",
      "http://127.0.0.1:4310/api/resources/artifacts/art_openapi_scan_bridge/openapi",
    ],
  );
});

test("outputs route source exposes typed artifact contract preview", () => {
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

  assert.match(routeSource, /artifactPreviewCardsFromResources/);
  assert.match(routeSource, /Typed contract preview — synthetic artifacts/);
  assert.match(routeSource, /no runtime fetch, persistence/);
});

test("scans view model exposes history, timeline, redacted events, and safe recovery actions", () => {
  const scans = createScansViewModel();
  const serialized = JSON.stringify(scans).toLowerCase();

  assert.deepEqual(scans.supportedStatuses, [
    "needs_setup",
    "blocked",
    "partial",
    "ready_local",
    "ready_hosted",
    "queued",
    "running",
    "completed",
    "failed",
  ]);
  assert.equal(scans.scanStates.length, 3);
  assert.equal(scans.scanStates[0]?.nextAction.label, "View outputs");
  assert.equal(scans.scanStates[0]?.nextAction.href, "/artifacts");
  assert.equal(scans.scanStates[1]?.secondaryAction?.disabled, true);
  assert.equal(scans.scanStates[2]?.nextAction.href, "/settings/setup");
  assert.equal(scans.scanStates[2]?.secondaryAction?.disabled, true);
  assert.ok(scans.scanStates[0]?.timeline.some((item) => item.state === "complete"));
  assert.ok(scans.scanStates[1]?.timeline.some((item) => item.state === "current"));
  assert.ok(
    scans.scanStates[2]?.timeline.some(
      (item) => item.stage === "failed" && item.label === "failed" && item.state === "failed",
    ),
  );
  assert.match(
    scans.scanStates[2]?.events[0]?.message ?? "",
    /credential values were not requested/,
  );
  assert.equal(serialized.includes("secret"), true);
  assert.equal(serialized.includes("token"), false);
  assert.equal(serialized.includes("password"), false);
});

test("demo readiness report is blocker-first with redacted evidence and gated artifacts", () => {
  const report = createDemoReadinessReportViewModel();
  const serialized = JSON.stringify(report).toLowerCase();

  assert.equal(report.title, "Blocker-first readiness report");
  assert.equal(report.status, "partial");
  assert.equal(report.blockerCards[0]?.title, "Browser verification needs a safe success signal");
  assert.equal(report.nextActions[0]?.label, "Resolve verification blocker");
  assert.equal(
    report.evidenceRefs.every((evidence) => evidence.redacted),
    true,
  );
  assert.ok(report.evidenceRefs.some((evidence) => evidence.source.includes("#redacted")));
  assert.ok(
    report.limitations.some((limitation) => limitation.includes("does not prove production")),
  );
  assert.ok(report.artifactPreviews.some((artifact) => artifact.title === "Readiness report v1"));
  assert.equal(serialized.includes("password"), false);
  assert.equal(serialized.includes("api_key"), false);
  assert.equal(serialized.includes("bearer"), false);
});

test("artifact preview view models summarize metadata only with fallback states", () => {
  const preview = createArtifactPreviewViewModel({
    artifact_id: "art_openapi",
    type: "openapi_spec",
    version: "v1",
    readiness: "ready_local",
    summary: {
      path_count: 2,
      operation_count: 3,
      title: "Contacts",
      raw_path: "/secret",
    },
  });
  const fallback = createArtifactPreviewViewModel({
    artifact_id: "art_empty",
    type: "logs_bundle",
    version: "v1",
    summary: {},
  });

  assert.equal(preview.title, "OpenAPI v1");
  assert.equal(
    preview.summaryItems.some((item) => item.value === "/secret"),
    false,
  );
  assert.equal(preview.action.href, "/artifacts/art_openapi");
  assert.equal(preview.metadataOnly, true);
  assert.match(preview.safetyNote, /metadata only/);
  assert.equal(fallback.emptyState?.title, "Preview unavailable");
});

test("artifacts view model keeps local MCP before hosted gates with metadata-only previews", () => {
  const artifacts = createArtifactsViewModel();
  const serialized = JSON.stringify(artifacts).toLowerCase();

  assert.equal(artifacts.artifactPreviews.length, 5);
  assert.equal(
    artifacts.artifactPreviews.every((artifact) => artifact.metadataOnly),
    true,
  );
  assert.ok(artifacts.artifactPreviews.some((artifact) => artifact.type === "mcp_bundle"));
  assert.ok(artifacts.artifactPreviews.some((artifact) => artifact.type === "cli_patch"));
  assert.ok(
    artifacts.artifactPreviews.some((artifact) => artifact.type === "generative_ui_examples"),
  );
  assert.equal(artifacts.localMcp.title, "Run local MCP first");
  assert.match(artifacts.localMcp.commands[1]?.command ?? "", /khanect mcp call .*--bundle/);
  assert.equal(
    artifacts.localMcp.commands.some((command) => /mcp start/.test(command.command)),
    false,
  );
  assert.equal(
    artifacts.localMcp.commands.some((command) => /mcp tools --workflow/.test(command.command)),
    false,
  );
  assert.equal(artifacts.localMcp.nextAction.disabled, true);
  assert.deepEqual(
    artifacts.hostedMcp.gates.map((gate) => gate.id),
    ["readiness", "scopes", "auth", "audit", "usage_billing", "confirmation"],
  );
  assert.equal(artifacts.hostedMcp.publishAction.action.disabled, true);
  assert.equal(artifacts.hostedMcp.publishAction.requiresExactConfirmation, true);
  assert.ok(
    artifacts.hostedMcp.riskyActions.some((action) => action.action.label.includes("Apply patch")),
  );
  assert.equal(serialized.includes("password"), false);
  assert.equal(serialized.includes("api_key"), false);
  assert.equal(serialized.includes("bearer"), false);
});

test("artifact metadata route view model resolves known outputs and safe fallback copy", () => {
  const openApi = createArtifactMetadataRouteViewModel("art_openapi_scan_lead_handoff");
  const missing = createArtifactMetadataRouteViewModel("art_missing");

  assert.equal(openApi.artifact?.title, "OpenAPI v1");
  assert.equal(openApi.artifact?.type, "openapi_spec");
  assert.equal(openApi.backAction.href, "/artifacts");
  assert.match(openApi.contextSummary, /Lead handoff to CRM/);
  assert.match(openApi.safetyCopy, /metadata only/);
  assert.equal(openApi.emptyState, undefined);

  assert.equal(missing.artifact, undefined);
  assert.equal(missing.emptyState?.title, "Artifact metadata unavailable");
  assert.equal(missing.emptyState?.primaryAction.href, "/artifacts");
});

test("backend replacement sequence orders real integrations after mock-safe loop", () => {
  const sequence = createBackendReplacementSequence();

  assert.deepEqual(
    sequence.map((step) => step.id),
    [
      "persist_intake",
      "repo_analysis",
      "browser_verification",
      "artifact_generation",
      "cli_local_mcp",
      "hosted_runtime_gates",
    ],
  );
  assert.equal(
    sequence.every((step) => step.replacesMockSurface.length > 0),
    true,
  );
  assert.match(sequence[0]?.successSignal ?? "", /draft survives reload/);
  assert.match(sequence.at(-1)?.guardrail ?? "", /disabled until/);
});

test("readiness report view model renders score, blockers, actions, and artifact previews", () => {
  const report = createReadinessReportViewModel({
    scan_id: "scan_report",
    status: "partial",
    score: 60,
    max_score: 100,
    blockers: ["verification evidence missing"],
    warnings: ["Generative UI examples missing"],
    next_actions: ["Resolve: verification evidence missing"],
    artifact_previews: [
      {
        artifact_id: "art_report",
        type: "readiness_report",
        version: "v1",
        summary: { kind: "readiness_report", score: 60, blocker_count: 1 },
      },
    ],
  });

  assert.equal(report.scoreLabel, "60/100");
  assert.equal(report.badge.label, "partial");
  assert.equal(report.blockers[0], "verification evidence missing");
  assert.equal(READINESS_REPORT_ROUTE_PATTERN, "/scans/:scanId/report");
  assert.equal(report.nextActions[0]?.href, "/scans/scan_report/report/actions/0");
  assert.equal(report.artifactPreviews[0]?.title, "Readiness report v1");
});

test("hosted MCP view model exposes publish, pause, status, and endpoint mock states", () => {
  const draft = createHostedMcpServerViewModel({
    id: "mcp_demo",
    label: "CRM hosted mock",
    status: "draft",
    readiness: "ready_hosted",
    endpoint_url: null,
  });
  const active = createHostedMcpServerViewModel({
    id: "mcp_demo",
    label: "CRM hosted mock",
    status: "active",
    readiness: "ready_hosted",
    endpoint_url: "https://mcp.khanect.mock/s/mcp_demo",
  });

  assert.equal(draft.badge.label, "draft");
  assert.equal(draft.endpointLabel, "Endpoint not provisioned in mock preview");
  assert.equal(
    draft.actions.find((action) => action.label === "Publish hosted mock")?.disabled,
    true,
  );
  assert.equal(
    draft.actions.find((action) => action.label === "Pause hosted mock")?.disabled,
    true,
  );
  assert.equal(
    active.actions.find((action) => action.label === "Pause hosted mock")?.disabled,
    true,
  );
  assert.equal(
    draft.actions.some((action) => action.href.includes("/mcp-servers")),
    false,
  );
  assert.equal(
    draft.actions.find((action) => action.label === "Publish hosted mock")?.href,
    "/settings/hosted-mcp/mcp_demo/publish",
  );
});

test("MCP server adapter maps hosted runtime lifecycle to resource bridge", async () => {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  const now = "2026-05-26T00:00:00.000Z";
  const draftServer = {
    id: "mcp_bridge",
    project_id: "proj_bridge",
    website_id: "web_bridge",
    workflow_id: "wf_bridge",
    artifact_id: "art_mcp_bundle",
    active_version: "v1",
    endpoint_url: null,
    status: "draft",
    scopes: ["crm:read"],
    readiness: "ready_hosted",
    label: "CRM hosted bridge",
    published_at: null,
    paused_at: null,
    created_at: now,
    updated_at: now,
  };
  const adapter = createResourceMcpServersAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    projectId: "proj_bridge",
    fetch: async (url, init = {}) => {
      calls.push({
        method: init.method ?? "GET",
        url,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });

      if (url.endsWith("/publish")) {
        return new Response(
          JSON.stringify({
            data: {
              ...draftServer,
              status: "active",
              endpoint_url: "https://mcp.khanect.mock/s/mcp_bridge",
              published_at: now,
            },
          }),
        );
      }
      if (url.endsWith("/pause")) {
        return new Response(JSON.stringify({ data: { ...draftServer, status: "paused" } }));
      }
      if (url.endsWith("/usage")) {
        return new Response(
          JSON.stringify({
            data: {
              project_id: "proj_bridge",
              plan_id: "pro",
              calls_used: 2,
              calls_limit: 100,
              events: [{ id: "use_1", tool_name: "crm_lookup_contact" }],
            },
          }),
        );
      }
      if (init.method === "POST") {
        return new Response(JSON.stringify({ data: draftServer }), { status: 201 });
      }
      if (url.includes("/mcp-servers/")) {
        return new Response(JSON.stringify({ data: draftServer }));
      }
      return new Response(JSON.stringify({ data: [draftServer] }));
    },
  });

  const list = await adapter.listServers();
  const created = await adapter.createServer({
    artifact_id: "art_mcp_bundle",
    label: "CRM hosted bridge",
    scopes: ["crm:read"],
  });
  const published = await adapter.publishServer(created.id);
  const paused = await adapter.pauseServer(created.id);
  const usage = await adapter.getUsage(created.id);
  const summary = createHostedMcpResourceSummary(published, usage);

  assert.equal(list[0]?.id, "mcp_bridge");
  assert.equal(created.artifact_id, "art_mcp_bundle");
  assert.equal(published.status, "active");
  assert.equal(paused.status, "paused");
  assert.equal(summary.endpointReady, true);
  assert.equal(summary.usageLabel, "2 hosted calls");
  assert.deepEqual(
    calls.map((call) => call.url),
    [
      "http://127.0.0.1:4310/api/resources/mcp-servers?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/mcp-servers",
      "http://127.0.0.1:4310/api/resources/mcp-servers/mcp_bridge/publish",
      "http://127.0.0.1:4310/api/resources/mcp-servers/mcp_bridge/pause",
      "http://127.0.0.1:4310/api/resources/mcp-servers/mcp_bridge/usage",
    ],
  );
  assert.deepEqual(calls[1]?.body, {
    artifact_id: "art_mcp_bundle",
    label: "CRM hosted bridge",
    scopes: ["crm:read"],
  });
});

test("outputs route source exposes hosted MCP resource bridge contract", () => {
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

  assert.match(routeSource, /createHostedMcpResourceSummary/);
  assert.match(routeSource, /Typed contract preview — hosted MCP/);
});

test("billing dashboard view model renders placeholder-only billing, servers, and recent usage", () => {
  const event = createMockUsageEvent({
    sequence: 1,
    project_id: "proj_demo",
    website_id: "web_demo",
    workflow_id: "wf_demo",
    mcp_server_id: "mcp_demo",
    tool_name: "crm_create_contact",
  });
  const subscription = createBillingSubscriptionMock({
    project_id: "proj_demo",
    plan: { ...getBillingPlan("pro"), includedHostedCalls: 1 },
    events: [event, { ...event, id: "use_mock_2" }],
  });
  const dashboard = createBillingUsageDashboardViewModel({
    subscription,
    servers: [
      {
        id: "mcp_demo",
        label: "CRM hosted mock",
        status: "active",
        readiness: "ready_hosted",
        endpoint_url: "https://mcp.khanect.mock/s/mcp_demo",
      },
    ],
    usage_events: [event],
  });

  assert.equal(dashboard.title, "Hosted MCP usage and billing");
  assert.equal(dashboard.planName, "Pro");
  assert.equal(dashboard.usageLabel, "Hosted usage placeholder · no billable amount calculated");
  assert.equal(dashboard.limitBadge.label, "exceeded");
  assert.equal(
    dashboard.billingPlaceholderLabel,
    "Billing placeholder only · no invoice, charge, or entitlement created",
  );
  assert.equal(dashboard.hostedPublishPreviewAllowed, true);
  assert.equal(dashboard.serverCards[0]?.title, "CRM hosted mock");
  assert.equal(dashboard.recentUsage[0]?.label, "crm_create_contact · success");
  assert.equal(dashboard.recentUsage[0]?.badge.label, "Usage placeholder");
  assert.doesNotMatch(dashboard.billingPlaceholderLabel, /\$\d|draft|paid|open/i);
});

test("analytics dashboard view model summarizes launch metrics, readiness, funnel, and support signals", () => {
  const dashboard = createAnalyticsDashboardViewModel({
    generated_at: "2026-05-26T00:00:00.000Z",
    metrics: [
      {
        label: "Connected websites",
        value: 1,
        status: "ready_local",
        description: "One website ready",
      },
      {
        label: "Recovery events",
        value: 2,
        status: "warning",
        description: "Needs support review",
      },
    ],
    readiness_distribution: {
      needs_setup: 1,
      blocked: 0,
      partial: 1,
      ready_local: 2,
      ready_hosted: 1,
    },
    support_signals: {
      failed_scans: 1,
      policy_blocked_calls: 1,
      request_ids: ["req_one"],
    },
    funnel_stages: [
      {
        id: "hosted_publish",
        label: "Hosted published",
        count: 1,
        dropoff_risk: "medium",
        next_action: "Publish only ready_hosted workflows",
      },
    ],
  });

  assert.equal(dashboard.title, "Activation analytics");
  assert.equal(dashboard.metricCards[0]?.title, "Connected websites: 1");
  assert.equal(
    dashboard.readinessCards.find((card) => card.title === "ready_hosted: 1")?.tone,
    "success",
  );
  assert.match(dashboard.supportCard.description ?? "", /req_one/);
  assert.equal(dashboard.funnelCards[0]?.tone, "warning");
});

test("admin adapter reads analytics, audit, usage, and billing resource endpoints", async () => {
  const calls: Array<{ method: string; url: string }> = [];
  const analytics = {
    project_id: "proj_bridge",
    generated_at: "2026-05-26T00:00:00.000Z",
    metrics: [
      {
        label: "Connected websites",
        value: 2,
        status: "ready_local",
        description: "Websites ready for workflow scan setup.",
      },
    ],
    readiness_distribution: { ready_local: 1, partial: 1 },
    hosted_usage: { billable_calls: 3 },
    support_signals: {
      failed_scans: 0,
      policy_blocked_calls: 1,
      request_ids: ["req_bridge"],
    },
  };
  const funnel = {
    project_id: "proj_bridge",
    generated_at: "2026-05-26T00:00:00.000Z",
    stages: [
      {
        id: "website_connect",
        label: "Website connected",
        count: 2,
        dropoff_risk: "low",
        next_action: "Run safe workflow scan",
      },
    ],
  };
  const auditEvents = [
    {
      id: "audit_bridge",
      action: "mcp_server.published",
      resource_type: "mcp_server",
      severity: "info",
      request_id: "req_bridge",
      metadata: { redacted: true },
      created_at: "2026-05-26T00:00:00.000Z",
    },
  ];
  const usageSummary = {
    billable_calls: 3,
    blocked_calls: 1,
    limit_status: "healthy",
  };
  const billing = {
    plan: { name: "Pro" },
    usage: { limit_status: "healthy" },
    hosted_publish_entitled: true,
    latest_invoice: { status: "placeholder" },
  };
  const adapter = createResourceAdminAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    projectId: "proj_bridge",
    fetch: async (url, init = {}) => {
      calls.push({ method: init.method ?? "GET", url });

      if (url.includes("/analytics/funnel")) return new Response(JSON.stringify({ data: funnel }));
      if (url.includes("/analytics/activation")) {
        return new Response(JSON.stringify({ data: analytics }));
      }
      if (url.includes("/audit/events")) {
        return new Response(JSON.stringify({ data: auditEvents }));
      }
      if (url.includes("/usage/events")) {
        return new Response(JSON.stringify({ data: [{ id: "use_bridge" }] }));
      }
      if (url.includes("/usage/summary")) {
        return new Response(JSON.stringify({ data: usageSummary }));
      }
      return new Response(JSON.stringify({ data: billing }));
    },
  });

  const responses = {
    analytics: await adapter.getActivationAnalytics(),
    funnel: await adapter.getActivationFunnel(),
    auditEvents: await adapter.listAuditEvents(),
    usageSummary: await adapter.getUsageSummary(),
    usageEvents: await adapter.listUsageEvents(),
    billing: await adapter.getBillingSubscription(),
  };
  const dashboard = adminResourceDashboardFromResponses(responses);

  assert.equal(dashboard.analytics.metricCards[0]?.title, "Connected websites: 2");
  assert.equal(dashboard.analytics.funnelCards[0]?.title, "Website connected: 2");
  assert.equal(dashboard.audit.eventCards[0]?.requestIdLabel, "req_bridge");
  assert.equal(dashboard.billingUsageLabel, "3 billable calls · 1 blocked");
  assert.equal(dashboard.billingPlanLabel, "Pro");
  assert.deepEqual(
    calls.map((call) => call.url),
    [
      "http://127.0.0.1:4310/api/resources/analytics/activation?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/analytics/funnel?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/audit/events?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/usage/summary?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/usage/events?project_id=proj_bridge",
      "http://127.0.0.1:4310/api/resources/billing/subscription?project_id=proj_bridge",
    ],
  );
});

test("admin routes source exposes resource bridge contracts", () => {
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

  assert.match(routeSource, /adminResourceDashboardFromResponses/);
  assert.match(routeSource, /Typed contract preview — analytics/);
  assert.match(routeSource, /Typed contract preview — billing/);
});

test("admin surfaces expose honest analytics, redacted audit, settings limits, and no route creep", () => {
  const admin = createAdminSurfacesViewModel();
  const serialized = JSON.stringify(admin).toLowerCase();

  assert.equal(admin.analytics.metricCards.length, 3);
  assert.ok(admin.analytics.metricCards.some((card) => card.title === "Hosted usage events: 0"));
  assert.match(admin.analytics.metricCards[2]?.description ?? "", /after gated hosted MCP events/);
  assert.equal(admin.audit.eventCards.length, 3);
  assert.equal(
    admin.audit.eventCards.every((event) => event.requestIdLabel.startsWith("req_redacted_")),
    true,
  );
  assert.ok(admin.audit.eventCards[0]?.metadataKeys.includes("redacted"));
  assert.equal(admin.settings.billingLimits[0]?.value, "Placeholder only");
  assert.match(admin.settings.billingLimits[0]?.description ?? "", /No invoice/);
  assert.equal(admin.settings.checklist.sections.length, 5);
  assert.equal(
    admin.settings.launchLimits.some((limit) => limit.includes("No SOC 2")),
    true,
  );
  assert.equal(serialized.includes("api_key"), false);
  assert.equal(serialized.includes("bearer"), false);
  assert.equal(serialized.includes("sk_live"), false);
  assert.equal(serialized.includes("/billing"), false);
  assert.equal(serialized.includes("/mcp-servers"), false);
});

test("audit review and beta launch checklist avoid secrets and expose support gates", () => {
  const audit = createAuditLogReviewViewModel({
    events: [
      {
        id: "aud_one",
        action: "support.trace_viewed",
        resource_type: "support_trace",
        severity: "warning",
        request_id: "req_one",
        metadata: { redacted_auth_metadata: true, note: "safe" },
        created_at: "2026-05-26T00:00:00.000Z",
      },
    ],
  });
  const emptyAudit = createAuditLogReviewViewModel({ events: [] });
  const checklist = createBetaLaunchChecklistViewModel({
    localMcpReady: true,
    hostedGatesReady: true,
    docsReady: true,
    supportReady: false,
    gtmClaimsReviewed: true,
  });

  assert.equal(audit.eventCards[0]?.requestIdLabel, "req_one");
  assert.deepEqual(audit.eventCards[0]?.metadataKeys, ["note", "redacted_auth_metadata"]);
  assert.equal(emptyAudit.emptyState?.title, "No audit events match filters");
  assert.equal(checklist.launchGateBadge.label, "4/5 gates ready");
  assert.equal(
    checklist.sections.find((section) => section.title === "Hosted gates")?.actions[0]?.href,
    "/settings/hosted-mcp",
  );
  assert.equal(
    checklist.sections.find((section) => section.title === "Support traceability")?.tone,
    "danger",
  );
  assert.equal(checklist.supportReadiness.primaryAction.href, "/audit");
});

test("route page resolver covers approved top-level routes, nested parents, and unknown fallback", () => {
  assert.equal(resolveShellRouteId("/"), "dashboard");
  assert.equal(resolveShellRouteId("/websites"), "websites");
  assert.equal(resolveShellRouteId("/workflows"), "workflows");
  assert.equal(resolveShellRouteId("/scans"), "scans");
  assert.equal(resolveShellRouteId("/artifacts"), "artifacts");
  assert.equal(resolveShellRouteId("/analytics"), "analytics");
  assert.equal(resolveShellRouteId("/audit"), "audit");
  assert.equal(resolveShellRouteId("/settings"), "settings");
  assert.equal(resolveShellRouteId("/scans/scan_lead_handoff/report"), "scans");
  assert.equal(resolveShellRouteId("/settings/setup"), "settings");
  assert.equal(resolveShellRouteId("/unknown"), "dashboard");
});

test("TanStack route catalog covers top-level and placeholder actualization paths", () => {
  assert.deepEqual(
    topLevelRouteCatalog.map((route) => route.path),
    [...TOP_LEVEL_ROUTE_HREFS],
  );

  for (const path of [
    "/login",
    "/websites/new",
    "/websites/$websiteId",
    "/websites/$websiteId/edit",
    "/workflows/new",
    "/workflows/$workflowId",
    "/workflows/$workflowId/edit",
    "/scans/new",
    "/scans/$scanId",
    "/scans/$scanId/report",
    "/scans/$scanId/report/blockers/$blockerIndex",
    "/artifacts/$artifactId",
    "/artifacts/$artifactId/download",
    "/analytics/events",
    "/audit/$eventId",
    "/settings/setup",
    "/settings/hosted-mcp",
  ]) {
    assert.ok(
      appRouteCatalog.some((route) => route.path === path),
      path,
    );
  }
});

function sampleRoutePath(path: string) {
  return path
    .replace("$websiteId", "site_acme_crm")
    .replace("$workflowId", "workflow_lead_handoff")
    .replace("$scanId", "scan_lead_handoff")
    .replace("$blockerIndex", "0")
    .replace("$artifactId", "artifact_openapi_demo")
    .replace("$eventId", "evt_redacted_demo_001");
}

test("TanStack router matches every catalog path and keeps unknown fallback", () => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: ["/"] }));

  for (const route of appRouteCatalog) {
    const matched = router.getMatchedRoutes(sampleRoutePath(route.path));

    assert.equal(matched.foundRoute?.fullPath, route.path, route.path);
  }

  assert.equal(router.getMatchedRoutes("/unknown").foundRoute?.fullPath, "/$");
});

test("typed fixture fetch wrappers clone existing preview shell data without network", async () => {
  const [fixtures, shell, websites, scans, auditEvents] = await Promise.all([
    fetchControlFixtures(),
    fetchControlShell(),
    fetchWebsites(),
    fetchScans(),
    fetchAuditEvents(),
  ]);

  assert.deepEqual(
    shell.routes.map((route) => route.href),
    [...TOP_LEVEL_ROUTE_HREFS],
  );
  assert.equal(websites.length, controlFixtures.shell.dashboard.websiteStates.length);
  assert.equal(scans.length, controlFixtures.shell.scans.scanStates.length);
  assert.equal(auditEvents.length, controlFixtures.shell.admin.audit.eventCards.length);
  assert.notEqual(fixtures, controlFixtures);
  assert.notEqual(shell, controlFixtures.shell);
});

test("browser-safe websites adapter supports CRUD archive and bare-domain normalization", async () => {
  const adapter = createMemoryWebsitesAdapter([]);
  const created = await adapter.createWebsite({
    name: "Docs",
    url: "docs.example.com",
    status: "connected",
    auth_required: true,
    repo_linked: false,
    readiness: "partial",
    metadata: { owner: "growth" },
  });

  assert.equal(created.url, "https://docs.example.com/");
  assert.equal(created.normalized_host, "docs.example.com");
  assert.equal(normalizeWebsiteUrl("example.com/app"), "https://example.com/app");

  const updated = await adapter.updateWebsite(created.id, {
    name: "Docs App",
    url: "https://docs.example.com/app",
    status: "scan_ready",
    auth_required: false,
    repo_linked: true,
    readiness: "ready_local",
    metadata: { owner: "platform" },
  });
  assert.equal(updated.name, "Docs App");
  assert.equal(updated.metadata.owner, "platform");

  await adapter.archiveWebsite(created.id);
  assert.deepEqual(await adapter.listWebsites(), []);
  assert.equal((await adapter.listWebsites({ include_archived: true })).length, 1);

  const restored = await adapter.restoreWebsite(created.id);
  assert.equal(restored.deleted_at, null);
  assert.equal((await adapter.listWebsites()).length, 1);
});

test("resource websites adapter scopes CRUD to configured local project", async () => {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  const archivedAt = "2026-05-26T00:00:00.000Z";
  const apiWebsite = {
    id: "web_bridge",
    project_id: "proj_bridge",
    owner_user_id: "usr_alice",
    name: "Bridge CRM",
    url: "https://bridge.example.test/",
    normalized_host: "bridge.example.test",
    status: "connected",
    auth_required: false,
    repo_linked: false,
    latest_scan_id: null,
    readiness: "needs_setup",
    readiness_summary: {},
    metadata: { source: "test" },
    deleted_at: null,
    created_at: archivedAt,
    updated_at: archivedAt,
  };
  const adapter = createResourceWebsitesAdapter({
    baseUrl: "http://127.0.0.1:4310/api/resources",
    projectId: "proj_bridge",
    fetch: async (url, init = {}) => {
      calls.push({
        method: init.method ?? "GET",
        url,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });
      if (init.method === "POST" && url.endsWith("/websites"))
        return new Response(JSON.stringify({ data: apiWebsite }), { status: 201 });
      if (init.method === "PATCH") return new Response(JSON.stringify({ data: apiWebsite }));
      if (init.method === "DELETE")
        return new Response(JSON.stringify({ data: { ...apiWebsite, deleted_at: archivedAt } }));
      if (init.method === "POST" && url.endsWith("/restore"))
        return new Response(JSON.stringify({ data: apiWebsite }));
      if (url.includes("/websites?") && url.includes("include_archived=true"))
        return new Response(JSON.stringify({ data: [{ ...apiWebsite, deleted_at: archivedAt }] }));
      if (url.includes("/websites/web_bridge"))
        return new Response(JSON.stringify({ data: apiWebsite }));
      return new Response(JSON.stringify({ data: [apiWebsite] }));
    },
  });

  const list = await adapter.listWebsites({ include_archived: true });
  const created = await adapter.createWebsite({
    name: "Bridge CRM",
    url: "bridge.example.test",
    status: "connected",
    auth_required: false,
    repo_linked: false,
    readiness: "needs_setup",
    metadata: { source: "test" },
  });
  await adapter.getWebsite("web_bridge");
  await adapter.updateWebsite("web_bridge", {
    name: "Bridge CRM",
    url: "bridge.example.test",
    status: "connected",
    auth_required: false,
    repo_linked: false,
    readiness: "needs_setup",
    metadata: { source: "test" },
  });
  const archived = await adapter.archiveWebsite("web_bridge");
  const restored = await adapter.restoreWebsite("web_bridge");

  assert.equal(adapter.mode, "local-resource");
  assert.equal(list[0]?.project_id, "proj_bridge");
  assert.equal(list[0]?.deleted_at, archivedAt);
  assert.equal(created.id, "web_bridge");
  assert.equal(archived.deleted_at, archivedAt);
  assert.equal(restored.deleted_at, null);
  assert.equal(
    calls[0]?.url,
    "http://127.0.0.1:4310/api/resources/websites?project_id=proj_bridge&include_archived=true",
  );
  assert.equal((calls[1].body as { project_id: string }).project_id, "proj_bridge");
  assert.equal(
    calls.some((call) => call.url.endsWith("/websites/web_bridge")),
    true,
  );
  assert.equal(
    calls.some((call) => call.method === "PATCH"),
    true,
  );
});

test("resource websites adapter rejects cross-project records and invalid local bridge configuration", async () => {
  const adapter = createResourceWebsitesAdapter({
    baseUrl: "http://localhost:4310/api/resources",
    projectId: "proj_one",
    fetch: async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              id: "web_other",
              project_id: "proj_two",
              name: "Other",
              url: "https://other.test/",
              normalized_host: "other.test",
              status: "connected",
              auth_required: false,
              repo_linked: false,
              readiness: "needs_setup",
              metadata: {},
              created_at: "2026-05-26T00:00:00.000Z",
              updated_at: "2026-05-26T00:00:00.000Z",
              deleted_at: null,
            },
          ],
        }),
      ),
  });
  await assert.rejects(() => adapter.listWebsites(), /outside configured project/);
  assert.throws(
    () =>
      createResourceWebsitesAdapter({
        baseUrl: "https://example.test/api/resources",
        projectId: "proj_one",
      }),
    /Local resource bridge/,
  );
  assert.throws(
    () =>
      createResourceWebsitesAdapter({
        baseUrl: "http://localhost:4310/api/resources?bad=1",
        projectId: "proj_one",
      }),
    /Local resource bridge/,
  );
});

test("default websites adapter exposes memory, local-resource, and invalid configuration modes", async () => {
  const memory = createDefaultWebsitesAdapter({});
  const resource = createDefaultWebsitesAdapter({
    apiResourceBaseUrl: "http://127.0.0.1:4310/api/resources",
    projectId: "proj_configured",
    fetch: async () => new Response(JSON.stringify({ data: [] })),
  });
  const invalid = createDefaultWebsitesAdapter({
    apiResourceBaseUrl: "https://example.test/api/resources",
  });

  assert.equal(memory.mode, "memory");
  assert.equal((await memory.listWebsites()).length > 0, true);
  assert.equal(resource.mode, "local-resource");
  assert.deepEqual(await resource.listWebsites(), []);
  assert.equal(invalid.mode, "invalid");
  assert.match(invalid.configurationMessage, /incomplete|Local resource bridge/i);
});

test("web websites source avoids direct apps/api and Node fs imports", () => {
  const adapterSource = readFileSync("apps/web/src/lib/websites-adapter.ts", "utf8");
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

  assert.doesNotMatch(`${adapterSource}\n${routeSource}`, /apps\/api|node:fs|from "fs"/);
  assert.match(routeSource, /useQuery/);
  assert.match(routeSource, /useMutation/);
  assert.match(routeSource, /invalidateQueries/);
  assert.match(routeSource, /Show archived/);
  assert.match(routeSource, /Confirm archive/);
  assert.match(routeSource, /Confirm restore/);
  assert.match(routeSource, /Reset to template/);
  assert.match(routeSource, /Metadata JSON/);
  assert.match(routeSource, /Metadata JSON must be an object/);
  assert.match(routeSource, /validateSafeMetadata/);
  assert.match(routeSource, /aria-live="polite"/);
  assert.match(routeSource, /aria-describedby="website-url-preview website-url-error"/);
  assert.match(routeSource, /aria-invalid=\{urlError \? "true" : undefined\}/);
  assert.match(routeSource, /<WebsiteCard/);
  assert.match(routeSource, /<WebsiteTableRow/);
  assert.match(routeSource, /<Button/);
  assert.match(routeSource, /<Input/);
  assert.match(routeSource, /<DropdownMenu/);
  assert.match(routeSource, /<DropdownMenuItem/);
  assert.match(routeSource, /Basics/);
  assert.match(routeSource, /Advanced/);
});

test("OpenAPI control contract documents all skeleton resource groups", () => {
  const openApi = readFileSync("docs/openapi/khanect-control-api.yaml", "utf8");

  for (const expected of [
    "openapi: 3.1.0",
    "title: Khanect Control API",
    "/v1/auth/session:",
    "/v1/workspaces/{workspaceId}/websites:",
    "archiveWebsite",
    "include_archived",
    "deleted_at",
    "/v1/workspaces/{workspaceId}/workflows:",
    "/v1/workspaces/{workspaceId}/scans:",
    "/v1/workspaces/{workspaceId}/scans/{scanId}/report:",
    "/v1/workspaces/{workspaceId}/artifacts:",
    "/v1/workspaces/{workspaceId}/analytics/summary:",
    "/v1/workspaces/{workspaceId}/audit-events:",
    "/v1/workspaces/{workspaceId}/settings:",
    "WebsiteCreateRequest:",
    "WorkflowCreateRequest:",
    "ReadinessReport:",
    "AuditEvent:",
  ]) {
    assert.match(openApi, new RegExp(expected.replace(/[{}]/g, "\\$&")));
  }
});

test("rendered route source exposes all eight route pages without route creep", () => {
  const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");
  const shellSource = readFileSync("apps/web/src/components/shell-foundation.tsx", "utf8");

  for (const pageName of [
    "DashboardPage",
    "WebsitesPage",
    "WorkflowsPage",
    "ScansPage",
    "ArtifactsPage",
    "AnalyticsPage",
    "AuditPage",
    "SettingsPage",
  ]) {
    assert.match(routeSource, new RegExp(`function ${pageName}\\(`));
  }

  assert.match(routeSource, /export function RoutePage/);
  assert.match(routeSource, /switch \(routeId\)/);
  assert.match(appSource, /const RoutePage = lazy\(\(\) =>/);
  assert.match(appSource, /import\("\.\/routes\/pages"\)/);
  assert.match(appSource, /const GuidedWorkflowSamplePage = lazy\(\(\) =>/);
  assert.match(appSource, /const WebsiteDetailRoutePage = lazy\(\(\) =>/);
  assert.match(appSource, /component: WebsiteDetailRoute/);
  assert.match(routeSource, /export function WebsiteDetailRoutePage/);
  assert.match(routeSource, /websiteMetadataSummaryKeys/);
  assert.match(routeSource, /websitesAdapter\.getWebsite/);
  assert.match(appSource, /<Suspense fallback=\{<LazyRouteFallback \/>\}>/);
  assert.match(appSource, /path: "workflows\/new"/);
  assert.match(appSource, /<GuidedWorkflowSamplePage \/>/);
  assert.match(appSource, /useLocation\(\)/);
  assert.match(shellSource, /render=\{<Link to=\{route\.href\} \/>\}/);
  assert.match(shellSource, /label: "Start"/);
  assert.match(shellSource, /label: "Build"/);
  assert.match(shellSource, /label: "Admin"/);
  for (const component of [
    "accordion",
    "alert",
    "card",
    "checkbox",
    "collapsible",
    "dropdown-menu",
    "empty",
    "progress",
    "select",
    "table",
    "tabs",
    "textarea",
  ]) {
    assert.match(routeSource, new RegExp(`@khanect/ui/components/${component}`));
  }

  for (const renderedComponent of [
    "Accordion",
    "Alert",
    "Badge",
    "Card",
    "Collapsible",
    "DropdownMenu",
    "Empty",
    "Progress",
    "Tabs",
  ]) {
    assert.match(routeSource, new RegExp(`<${renderedComponent}`));
  }

  assert.match(routeSource, /Four steps to first output/);
  assert.match(routeSource, /Sample workflow ready/);
  assert.match(routeSource, /workflowInputFromIntakeDraft/);
  assert.match(routeSource, /Typed contract preview — fixture data only/);
  assert.match(routeSource, /data-websites-adapter-mode/);
  assert.match(routeSource, /View details:/);
  assert.match(routeSource, /Activation checklist/);
  assert.match(routeSource, /Next best action/);
  assert.match(routeSource, /Reset demo/);
  assert.match(routeSource, /useOnboardingProgress\("visitedSampleWorkflow"\)/);
  assert.match(routeSource, /useOnboardingProgress\("ranChecks"\)/);
  assert.match(routeSource, /useOnboardingProgress\("viewedOutputs"\)/);
  assert.match(routeSource, /Outputs ready/);
  assert.match(routeSource, /Build trusted outputs from website workflows/);
  assert.match(routeSource, /Typed contract preview — hosted MCP/);
  assert.match(routeSource, /Typed contract preview — billing/);
  assert.doesNotMatch(appSource, /\/billing|\/mcp-servers/);
});

test("rendered shell source keeps final accessibility and responsive guardrails", () => {
  const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");
  const shellSource = readFileSync("apps/web/src/components/shell-foundation.tsx", "utf8");
  const pageFrameSource = readFileSync("apps/web/src/components/page-frame.tsx", "utf8");
  const combinedSource = `${appSource}\n${routeSource}\n${shellSource}\n${pageFrameSource}`;

  assert.match(shellSource, /Skip to main content/);
  assert.match(shellSource, /href="#main-content"/);
  assert.match(shellSource, /id="main-content"/);
  assert.match(shellSource, /aria-labelledby="page-title"/);
  assert.match(shellSource, /id="page-title"/);
  assert.match(shellSource, /aria-current=\{isActive \? "page" : undefined\}/);
  assert.match(shellSource, /motion-safe:transition-colors/);
  assert.match(shellSource, /PAGE_MAX_WIDTH_CLASS/);
  assert.match(appSource, /<PageFrame>/);
  assert.match(pageFrameSource, /PAGE_MAX_WIDTH_CLASS = "max-w-\[90rem\]"/);
  assert.match(pageFrameSource, /grid w-full/);
  assert.match(pageFrameSource, /function PageGrid/);
  assert.match(pageFrameSource, /function PageToolbar/);
  assert.match(pageFrameSource, /function PageTabsNav/);
  assert.match(routeSource, /<PageIntro/);
  assert.doesNotMatch(routeSource, /<PageTabsNav/);
  assert.match(routeSource, /<PageBody/);
  assert.match(routeSource, /readSettingsTabFromUrl/);
  assert.match(routeSource, /url\.searchParams\.set\("tab", value\)/);
  assert.match(routeSource, /aria-invalid=\{isMissingRequired \? "true" : undefined\}/);
  assert.match(routeSource, /<Textarea/);
  assert.match(routeSource, /whitespace-pre-wrap/);
  assert.match(routeSource, /value=\{draftValue\}/);
  assert.match(routeSource, /role="status"/);
  assert.match(routeSource, /aria-live="polite"/);
  assert.match(routeSource, /<Table/);
  assert.match(routeSource, /overflow-x-auto/);
  assert.match(routeSource, /break-all/);
  assert.match(routeSource, /break-words/);
  assert.doesNotMatch(combinedSource, /#[0-9a-f]{3,8}\b|bg-white|text-black|text-zinc|bg-zinc/iu);
});

test("final shell and preview payload avoid overclaims, secrets, and route creep", () => {
  const shell = createWebShell("dashboard");
  const preview = createPreviewShell();
  const serialized = JSON.stringify({ shell, preview }).toLowerCase();

  assert.deepEqual(
    preview.routes.map((route) => route.href),
    [...TOP_LEVEL_ROUTE_HREFS],
  );
  assert.equal(preview.descriptor.mockSafe, true);
  assert.equal(shell.artifacts.hostedMcp.publishAction.action.disabled, true);
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.disabled, false);
  assert.equal(
    shell.readinessReport.evidenceRefs.every((evidence) => evidence.redacted),
    true,
  );
  assert.equal(shell.artifacts.localMcp.title, "Run local MCP first");
  assert.equal(shell.admin.settings.billingLimits[0]?.value, "Placeholder only");

  for (const forbidden of [
    "billing entitlement",
    "entitlement must",
    "hostedpublishentitled",
    "mock invoice",
    "$0.02",
    " · billable",
    "not billable",
    "sk_live",
    "api_key",
    "bearer",
    "/mcp-servers",
  ]) {
    assert.equal(serialized.includes(forbidden), false, forbidden);
  }
});
