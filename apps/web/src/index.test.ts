import assert from 'node:assert/strict';
import test from 'node:test';
import { createBillingSubscriptionMock, createMockUsageEvent, getBillingPlan } from '@khanect/billing';
import {
  createAnalyticsDashboardViewModel,
  createArtifactPreviewViewModel,
  createAuditLogReviewViewModel,
  createBetaLaunchChecklistViewModel,
  createBillingUsageDashboardViewModel,
  createDashboardViewModel,
  createDemoApiContracts,
  createHostedMcpServerViewModel,
  createOnboardingSteps,
  createReadinessReportViewModel,
  createScanProgressSummary,
  createShellRoutes,
  createWebShell,
  createWorkflowIntakeHints,
  describeWorkspace,
  mockWebsites,
} from './index.js';

test('@khanect/web exposes mock-safe workspace descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/web');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'needs_setup');
});

test('web shell includes required navigation routes and active badge', () => {
  const routes = createShellRoutes('workflows');

  assert.deepEqual(
    routes.map((route) => route.id),
    ['dashboard', 'websites', 'workflows', 'scans', 'artifacts', 'analytics', 'audit', 'settings'],
  );
  assert.equal(routes.find((route) => route.id === 'workflows')?.badge?.ariaLabel, 'Workflows navigation: Current');
});

test('dashboard model summarizes websites, workflows, cards, and next best action', () => {
  const dashboard = createDashboardViewModel();

  assert.equal(dashboard.title, 'Agent-readiness dashboard');
  assert.equal(dashboard.metrics.find((metric) => metric.label === 'Connected websites')?.value, '1');
  assert.equal(dashboard.websiteCards.length, mockWebsites.length);
  assert.equal(dashboard.websiteCards[0]?.actions[1]?.label, 'Start scan');
  assert.equal(dashboard.nextBestAction.primaryAction.href, '/workflows/new');
});

test('onboarding steps guide setup without enabling future actions too early', () => {
  const steps = createOnboardingSteps();

  assert.deepEqual(
    steps.map((step) => step.status),
    ['complete', 'current', 'upcoming', 'upcoming'],
  );
  assert.equal(steps.find((step) => step.id === 'create_workflow')?.action.disabled, true);
});

test('demo API contracts are mock-only and never expose secrets', () => {
  const contracts = createDemoApiContracts();
  const serialized = JSON.stringify(contracts).toLowerCase();

  assert.equal(contracts.every((contract) => contract.mockOnly), true);
  assert.equal(contracts[0]?.path, '/api/mock/websites');
  assert.equal(serialized.includes('secret'), false);
  assert.equal(serialized.includes('token'), false);
});

test('composed web shell uses framework-neutral contracts and security notes', () => {
  const shell = createWebShell('dashboard');

  assert.equal(shell.activeRoute, 'dashboard');
  assert.equal(shell.header.environmentLabel, 'Mock local preview');
  assert.equal(shell.onboarding.demoContracts.length, 2);
  assert.ok(shell.securityNotes.some((note) => note.includes('never call external websites')));
});

test('workflow intake hints capture safe scan requirements without secrets', () => {
  const hints = createWorkflowIntakeHints();

  assert.deepEqual(
    hints.filter((hint) => hint.required).map((hint) => hint.field),
    ['name', 'goal', 'start_url', 'safe_inputs', 'forbidden_actions'],
  );
  assert.equal(JSON.stringify(hints).toLowerCase().includes('secret'), true);
  assert.ok(hints.find((hint) => hint.field === 'auth_hints')?.helperText.includes('without raw credentials'));
});

test('scan progress summary maps API scan/events to UI actions', () => {
  const running = createScanProgressSummary(
    { id: 'scan_one', workflow_id: 'wf_one', status: 'running', stage: 'workflow_mapping', retry_count: 1, progress: { percent: 33 } },
    [{ id: 'ev_one', stage: 'workflow_mapping', level: 'info', message: 'Mapping workflow', createdAt: '2026-05-26T00:00:00.000Z' }],
  );
  const completed = createScanProgressSummary({ id: 'scan_done', workflow_id: 'wf_one', status: 'completed', stage: 'completed', retry_count: 0 });

  assert.equal(running.percent, 33);
  assert.equal(running.events[0]?.message, 'Mapping workflow');
  assert.equal(running.nextAction.href, '/scans/scan_one');
  assert.equal(completed.nextAction.href, '/scans/scan_done/report');
});

test('artifact preview view models summarize metadata only with fallback states', () => {
  const preview = createArtifactPreviewViewModel({ artifact_id: 'art_openapi', type: 'openapi_spec', version: 'v1', readiness: 'ready_local', summary: { path_count: 2, operation_count: 3, title: 'Contacts', raw_path: '/secret' } });
  const fallback = createArtifactPreviewViewModel({ artifact_id: 'art_empty', type: 'logs_bundle', version: 'v1', summary: {} });

  assert.equal(preview.title, 'OpenAPI v1');
  assert.equal(preview.summaryItems.some((item) => item.value === '/secret'), false);
  assert.equal(preview.action.href, '/artifacts/art_openapi');
  assert.equal(fallback.emptyState?.title, 'Preview unavailable');
});

test('readiness report view model renders score, blockers, actions, and artifact previews', () => {
  const report = createReadinessReportViewModel({
    scan_id: 'scan_report',
    status: 'partial',
    score: 60,
    max_score: 100,
    blockers: ['verification evidence missing'],
    warnings: ['Generative UI examples missing'],
    next_actions: ['Resolve: verification evidence missing'],
    artifact_previews: [{ artifact_id: 'art_report', type: 'readiness_report', version: 'v1', summary: { kind: 'readiness_report', score: 60, blocker_count: 1 } }],
  });

  assert.equal(report.scoreLabel, '60/100');
  assert.equal(report.badge.label, 'partial');
  assert.equal(report.blockers[0], 'verification evidence missing');
  assert.equal(report.nextActions[0]?.href, '/scans/scan_report/report/actions/0');
  assert.equal(report.artifactPreviews[0]?.title, 'Readiness report v1');
});


test('hosted MCP view model exposes publish, pause, status, and endpoint mock states', () => {
  const draft = createHostedMcpServerViewModel({ id: 'mcp_demo', label: 'CRM hosted mock', status: 'draft', readiness: 'ready_hosted', endpoint_url: null });
  const active = createHostedMcpServerViewModel({ id: 'mcp_demo', label: 'CRM hosted mock', status: 'active', readiness: 'ready_hosted', endpoint_url: 'https://mcp.khanect.mock/s/mcp_demo' });

  assert.equal(draft.badge.label, 'draft');
  assert.equal(draft.endpointLabel, 'Endpoint not provisioned in mock preview');
  assert.equal(draft.actions.find((action) => action.label === 'Publish hosted mock')?.disabled, false);
  assert.equal(draft.actions.find((action) => action.label === 'Pause hosted mock')?.disabled, true);
  assert.equal(active.actions.find((action) => action.label === 'Pause hosted mock')?.disabled, false);
});

test('billing dashboard view model renders plan limits, usage risk, invoice, servers, and recent usage', () => {
  const event = createMockUsageEvent({
    sequence: 1,
    project_id: 'proj_demo',
    website_id: 'web_demo',
    workflow_id: 'wf_demo',
    mcp_server_id: 'mcp_demo',
    tool_name: 'crm_create_contact',
  });
  const subscription = createBillingSubscriptionMock({ project_id: 'proj_demo', plan: { ...getBillingPlan('pro'), includedHostedCalls: 1 }, events: [event, { ...event, id: 'use_mock_2' }] });
  const dashboard = createBillingUsageDashboardViewModel({
    subscription,
    servers: [{ id: 'mcp_demo', label: 'CRM hosted mock', status: 'active', readiness: 'ready_hosted', endpoint_url: 'https://mcp.khanect.mock/s/mcp_demo' }],
    usage_events: [event],
  });

  assert.equal(dashboard.title, 'Hosted MCP usage and billing');
  assert.equal(dashboard.planName, 'Pro');
  assert.equal(dashboard.usageLabel, '2/1 included hosted calls used');
  assert.equal(dashboard.limitBadge.label, 'exceeded');
  assert.equal(dashboard.invoiceLabel, '$0.02 mock invoice · draft');
  assert.equal(dashboard.hostedPublishEntitled, true);
  assert.equal(dashboard.serverCards[0]?.title, 'CRM hosted mock');
  assert.equal(dashboard.recentUsage[0]?.label, 'crm_create_contact · success');
});

test('analytics dashboard view model summarizes launch metrics, readiness, funnel, and support signals', () => {
  const dashboard = createAnalyticsDashboardViewModel({
    generated_at: '2026-05-26T00:00:00.000Z',
    metrics: [
      { label: 'Connected websites', value: 1, status: 'ready_local', description: 'One website ready' },
      { label: 'Recovery events', value: 2, status: 'warning', description: 'Needs support review' },
    ],
    readiness_distribution: { needs_setup: 1, blocked: 0, partial: 1, ready_local: 2, ready_hosted: 1 },
    support_signals: { failed_scans: 1, policy_blocked_calls: 1, request_ids: ['req_one'] },
    funnel_stages: [{ id: 'hosted_publish', label: 'Hosted published', count: 1, dropoff_risk: 'medium', next_action: 'Publish only ready_hosted workflows' }],
  });

  assert.equal(dashboard.title, 'Activation analytics');
  assert.equal(dashboard.metricCards[0]?.title, 'Connected websites: 1');
  assert.equal(dashboard.readinessCards.find((card) => card.title === 'ready_hosted: 1')?.tone, 'success');
  assert.match(dashboard.supportCard.description ?? '', /req_one/);
  assert.equal(dashboard.funnelCards[0]?.tone, 'warning');
});

test('audit review and beta launch checklist avoid secrets and expose support gates', () => {
  const audit = createAuditLogReviewViewModel({
    events: [{ id: 'aud_one', action: 'support.trace_viewed', resource_type: 'support_trace', severity: 'warning', request_id: 'req_one', metadata: { api_key: '[REDACTED]', note: 'safe' }, created_at: '2026-05-26T00:00:00.000Z' }],
  });
  const emptyAudit = createAuditLogReviewViewModel({ events: [] });
  const checklist = createBetaLaunchChecklistViewModel({ localMcpReady: true, hostedGatesReady: true, docsReady: true, supportReady: false, gtmClaimsReviewed: true });

  assert.equal(audit.eventCards[0]?.requestIdLabel, 'req_one');
  assert.deepEqual(audit.eventCards[0]?.metadataKeys, ['api_key', 'note']);
  assert.equal(emptyAudit.emptyState?.title, 'No audit events match filters');
  assert.equal(checklist.launchGateBadge.label, '4/5 gates ready');
  assert.equal(checklist.sections.find((section) => section.title === 'Support traceability')?.tone, 'danger');
  assert.equal(checklist.supportReadiness.primaryAction.href, '/audit');
});
