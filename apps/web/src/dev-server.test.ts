import assert from 'node:assert/strict';
import test from 'node:test';
import { createWebShell } from './index.js';
import { handleWebDevRequest, renderLocalDashboardHtml, resolveWebDevServerConfig } from './dev-server.js';

function parseJson(response: { body: string }): Record<string, unknown> {
  return JSON.parse(response.body) as Record<string, unknown>;
}

test('web dev server resolves localhost defaults', () => {
  const config = resolveWebDevServerConfig({});

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 4320);
});

test('web dev server rejects public hosts', () => {
  assert.throws(
    () => resolveWebDevServerConfig({ KHANECT_WEB_HOST: '0.0.0.0' }),
    /only supports localhost hosts/,
  );
});

test('web dev server renders local dashboard HTML from shell model', () => {
  const html = renderLocalDashboardHtml(createWebShell('dashboard'));

  assert.match(html, /Khanect Local Dev Dashboard/);
  assert.match(html, /Agent-readiness dashboard/);
  assert.match(html, /Khanect Demo Workspace/);
  assert.match(html, /JSON model available/);
});

test('web dev server serves dashboard HTML routes', () => {
  const root = handleWebDevRequest({ method: 'GET', url: '/' });
  const dashboard = handleWebDevRequest({ method: 'GET', url: '/dashboard' });

  assert.equal(root.statusCode, 200);
  assert.equal(root.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(dashboard.statusCode, 200);
  assert.match(dashboard.body, /Local readiness metrics/);
});

test('web dev server exposes shell JSON and health routes', () => {
  const shellResponse = handleWebDevRequest({ method: 'GET', url: '/dev-shell.json' });
  const healthResponse = handleWebDevRequest({ method: 'GET', url: '/health' });
  const shell = parseJson(shellResponse);
  const health = parseJson(healthResponse);

  assert.equal(shellResponse.statusCode, 200);
  assert.equal((shell.descriptor as Record<string, unknown>).name, '@khanect/web');
  assert.equal(Array.isArray(shell.routes), true);
  assert.equal(health.status, 'ok');
  assert.equal(health.externalServicesRequired, false);
});
