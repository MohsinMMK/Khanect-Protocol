import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  createBillingSubscriptionMock,
  createMockUsageEvent,
  getBillingPlan,
} from "@khanect/billing";
import { resolveShellRouteId } from "./App.js";
import { createPreviewShell } from "./lib/preview-shell.js";
import {
  createAdminSurfacesViewModel,
  createAnalyticsDashboardViewModel,
  createArtifactPreviewViewModel,
  createArtifactsViewModel,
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

  assert.equal(dashboard.title, "Agent-readiness dashboard");
  assert.equal(
    dashboard.metrics.find((metric) => metric.label === "Connected websites")?.value,
    "1",
  );
  assert.equal(dashboard.websiteCards.length, mockWebsites.length);
  assert.equal(dashboard.websiteCards[0]?.actions[1]?.label, "Start guided intake");
  assert.equal(dashboard.websiteCards[0]?.actions[1]?.href, "/workflows");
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

  assert.equal(empty.nextBestAction.primaryAction.href, "/websites/new");
  assert.match(empty.nextBestAction.description, /repo context and auth\/setup metadata/);
  assert.equal(emptyState.primaryAction.href, "/websites/new");
  assert.equal(states.find((state) => state.id === "site_acme_crm")?.nextAction.href, "/workflows");
  assert.equal(
    states.find((state) => state.id === "site_acme_crm")?.nextAction.label,
    "Start guided intake",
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

test("onboarding steps guide setup without enabling future actions too early", () => {
  const steps = createOnboardingSteps();

  assert.deepEqual(
    steps.map((step) => step.status),
    ["complete", "current", "upcoming", "upcoming"],
  );
  assert.equal(steps.find((step) => step.id === "create_workflow")?.action.disabled, true);
  assert.equal(
    steps.find((step) => step.id === "review_report")?.action.href,
    "/scans/scan_demo/report",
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
  assert.equal(shell.header.primaryAction.href, shell.dashboard.nextBestAction.primaryAction.href);
  assert.equal(shell.header.primaryAction.label, "Link repository");
  assert.ok(shell.scans.supportedStatuses.includes("completed"));
  assert.equal(shell.scans.scanStates[0]?.nextAction.label, "Open readiness report");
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
  assert.ok(
    preview.routes
      .find((route) => route.id === "scans")
      ?.emptyState.description.includes(READINESS_REPORT_ROUTE_PATTERN),
  );
  assert.equal(preview.header.primaryAction.href, preview.dashboard.nextBestAction.action.href);
  assert.equal(preview.header.primaryAction.label, "Link repository");
  assert.equal(preview.dashboard.nextBestAction.action.href, "/settings/setup");
  assert.equal(preview.dashboard.websiteStates.length, 2);
  assert.equal(preview.dashboard.websiteStates[0]?.action.href, "/workflows");
  assert.ok(preview.scans.supportedStatuses.includes("completed"));
  assert.equal(preview.scans.scanStates[0]?.nextAction.href, "/scans/scan_lead_handoff/report");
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
  assert.match(preview.dashboard.websitesEmptyState.description, /mock-safe SaaS target/);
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
  assert.equal(wizard.draftValues.forbidden_actions, "");
  assert.deepEqual(wizard.reviewSummary.missingRequiredFields, ["forbidden_actions"]);
  assert.equal(wizard.reviewSummary.nextAction.disabled, true);
  assert.equal(wizard.reviewSummary.nextAction.href, "/workflows");
  assert.match(wizard.reviewSummary.mockSafeNotice, /No real scan starts/);
});

test("web shell and preview shell expose mock-safe workflow intake payload", () => {
  const shell = createWebShell("workflows");
  const preview = createPreviewShell();

  assert.equal(shell.workflowIntake.steps.length, 6);
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.disabled, true);
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.label, "Prepare mock scan");
  assert.equal(shell.workflowIntake.draftValues.name, "Lead handoff to CRM");
  assert.equal(shell.workflowIntake.draftValues.forbidden_actions, "");
  assert.equal(preview.workflowIntake.steps[0]?.title, "Basics");
  assert.equal(preview.workflowIntake.draftValues.start_url, "https://app.example.test/leads/new");
  assert.equal(preview.workflowIntake.draftValues.forbidden_actions, "");
  assert.equal(preview.workflowIntake.reviewSummary.nextAction.disabled, true);
  assert.match(preview.workflowIntake.mockSafeNotice, /does not start a real scan/);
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
  assert.equal(scans.scanStates[0]?.nextAction.label, "Open readiness report");
  assert.equal(scans.scanStates[0]?.nextAction.href, "/scans/scan_lead_handoff/report");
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
    summary: { path_count: 2, operation_count: 3, title: "Contacts", raw_path: "/secret" },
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
  assert.match(artifacts.localMcp.commands[1]?.command ?? "", /--local-only/);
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
    support_signals: { failed_scans: 1, policy_blocked_calls: 1, request_ids: ["req_one"] },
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

test("rendered route source exposes all eight route pages without route creep", () => {
  const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");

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
  assert.match(appSource, /import \{ RoutePage \} from "\.\/routes\/pages"/);
  assert.match(appSource, /resolveShellRouteId\(window\.location\.pathname\)/);
  assert.doesNotMatch(`${appSource}\n${routeSource}`, /\/billing|\/mcp-servers/);
});

test("rendered shell source keeps final accessibility and responsive guardrails", () => {
  const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
  const routeSource = readFileSync("apps/web/src/routes/pages.tsx", "utf8");
  const shellSource = readFileSync("apps/web/src/components/shell-foundation.tsx", "utf8");
  const combinedSource = `${appSource}\n${routeSource}\n${shellSource}`;

  assert.match(shellSource, /Skip to main content/);
  assert.match(shellSource, /href="#main-content"/);
  assert.match(shellSource, /id="main-content"/);
  assert.match(shellSource, /aria-labelledby="page-title"/);
  assert.match(shellSource, /id="page-title"/);
  assert.match(shellSource, /aria-current=\{isActive \? "page" : undefined\}/);
  assert.match(shellSource, /motion-safe:transition-colors/);
  assert.match(routeSource, /aria-invalid=\{isMissingRequired \? "true" : undefined\}/);
  assert.match(routeSource, /<textarea/);
  assert.match(routeSource, /whitespace-pre-wrap/);
  assert.match(routeSource, /value=\{draftValue\}/);
  assert.match(routeSource, /role="status"/);
  assert.match(routeSource, /aria-live="polite"/);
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
  assert.equal(shell.workflowIntake.reviewSummary.nextAction.disabled, true);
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
