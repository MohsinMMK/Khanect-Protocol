import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createArtifactPreviewViewModel,
  createDashboardViewModel,
  createDemoApiContracts,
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
    ['dashboard', 'websites', 'workflows', 'scans', 'artifacts', 'settings'],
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
