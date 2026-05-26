import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { describeWorkspace, runCli } from './index.js';

const execFileAsync = promisify(execFile);

test('@khanect/cli exposes ready mock-safe executable descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/cli');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'ready_local');
});

test('runCli delegates command behavior and honors isolated config home', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'khanect-cli-app-'));
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, 'config') };

  const login = await runCli(['login', '--json'], env, cwd);
  assert.equal(login.exitCode, 0);
  assert.match(login.stdout, /mock.user@khanect.local/);
  assert.doesNotMatch(login.stdout, /access_token|refresh_token|Bearer|mock_[A-Za-z0-9_-]*token/i);

  const link = await runCli(['project', 'link', '--website', 'https://app.example-crm.com', '--json'], env, cwd);
  assert.equal(link.exitCode, 0);
  assert.match(link.stdout, /web_[a-f0-9]{12}/);

  const project = await readFile(join(cwd, '.khanect', 'project.json'), 'utf8');
  assert.match(project, /https:\/\/app.example-crm.com/);
  assert.doesNotMatch(project, /token|secret|password|cookie/i);
});

test('runCli exposes mcp tools from mock bundle fixture', async () => {
  const cwd = process.cwd();
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, '.tmp-test-config') };
  const result = await runCli(['mcp', 'tools', '--bundle', 'src/fixtures/mock-mcp-bundle.json', '--json'], env, cwd);

  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /crm_lookup_contact/);
  assert.match(result.stdout, /crm_send_message/);
  assert.doesNotMatch(result.stdout, /access_token|refresh_token|Bearer|secret|password|cookie/i);
});

test('runCli returns structured errors without throwing', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'khanect-cli-app-error-'));
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, 'config') };

  const result = await runCli(['project', 'link', '--website', 'web_123', '--json'], env, cwd);

  assert.equal(result.exitCode, 3);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /AUTH_REQUIRED/);
});

test('built CLI entrypoint runs when repo path contains spaces', async () => {
  const { stdout } = await execFileAsync(process.execPath, ['dist/index.js', 'version'], { cwd: process.cwd() });

  assert.match(stdout, /Khanect CLI 0.1.0-beta/);
});
