import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buttonVariantClasses,
  createAction,
  createBadge,
  createCard,
  createEmptyState,
  describeWorkspace,
  designTokens,
  statusToneFor,
} from './index.js';

test('@khanect/ui exposes mock-safe design system descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/ui');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'ready_local');
});

test('design tokens use semantic CSS variables and font roles', () => {
  assert.equal(designTokens.color.primary, 'var(--primary)');
  assert.equal(designTokens.color.destructive, 'var(--destructive)');
  assert.equal(designTokens.radius.xl, 'var(--radius-xl)');
  assert.equal(designTokens.typography.heading, 'font-heading');
});

test('status tone mapping follows product states', () => {
  assert.equal(statusToneFor('scan_ready'), 'success');
  assert.equal(statusToneFor('needs_setup'), 'warning');
  assert.equal(statusToneFor('blocked'), 'danger');
  assert.equal(statusToneFor('unknown_future_state'), 'neutral');
});

test('component helpers include accessible labels and semantic classes', () => {
  const badge = createBadge('Scan ready', 'scan_ready', 'Website status');
  const action = createAction('Create workflow scan', 'primary', '/workflows/new');
  const card = createCard({ title: 'Acme CRM', status: 'scan_ready', actions: [action] });
  const empty = createEmptyState({
    title: 'Connect first website',
    description: 'Add safe target details before scanning.',
    primaryAction: action,
    iconLabel: 'Website setup',
  });

  assert.equal(badge.tone, 'success');
  assert.equal(badge.ariaLabel, 'Website status: Scan ready');
  assert.match(buttonVariantClasses.primary, /bg-primary/);
  assert.match(card.className, /rounded-xl/);
  assert.equal(card.actions[0]?.ariaLabel, 'Create workflow scan');
  assert.equal(empty.iconLabel, 'Website setup');
});
