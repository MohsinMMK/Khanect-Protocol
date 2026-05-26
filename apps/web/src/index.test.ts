import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDashboardViewModel,
  createDemoApiContracts,
  createOnboardingSteps,
  createShellRoutes,
  createWebShell,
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
