import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { describeWorkspace, runKhanectCli } from './index.js';

async function tempWorkspace(): Promise<{ cwd: string; configHome: string; env: NodeJS.ProcessEnv }> {
  const root = await mkdtemp(join(tmpdir(), 'khanect-cli-core-'));
  return {
    cwd: root,
    configHome: join(root, 'config'),
    env: { ...process.env, KHANECT_CONFIG_HOME: join(root, 'config') },
  };
}

test('@khanect/cli-core exposes ready mock-safe descriptor', () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, '@khanect/cli-core');
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, 'ready_local');
});

test('version supports stable JSON output', async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ['version', '--json'], cwd, env });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as { ok: boolean; data: { cli_version: string; api_compatibility: string } };
  assert.equal(body.ok, true);
  assert.equal(body.data.cli_version, '0.1.0-beta');
  assert.equal(body.data.api_compatibility, '2026-05');
});

test('mock login persists redacted session with private file mode where supported', async () => {
  const { cwd, configHome, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ['login', '--json'], cwd, env, now: new Date('2026-05-26T00:00:00.000Z') });

  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.stdout, /access_token|refresh_token|Bearer|mock_[A-Za-z0-9_-]*token/i);
  assert.match(result.stdout, /\[redacted\]/);

  const sessionText = await readFile(join(configHome, 'session.json'), 'utf8');
  assert.doesNotMatch(sessionText, /access_token|refresh_token|Bearer/i);
  assert.match(sessionText, /mock-token-redacted/);

  const mode = (await stat(join(configHome, 'session.json'))).mode & 0o777;
  if (process.platform !== 'win32') assert.equal(mode, 0o600);
});

test('whoami requires auth then reports mock user without raw token', async () => {
  const { cwd, env } = await tempWorkspace();
  const missing = await runKhanectCli({ argv: ['whoami', '--json'], cwd, env });
  assert.equal(missing.exitCode, 3);
  assert.match(missing.stderr, /AUTH_REQUIRED/);
  assert.match(missing.stderr, /Run khanect login/);

  await runKhanectCli({ argv: ['login'], cwd, env });
  const result = await runKhanectCli({ argv: ['whoami', '--json'], cwd, env });
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /mock.user@khanect.local/);
  assert.doesNotMatch(result.stdout, /mock-token-redacted/);
  assert.match(result.stdout, /\[redacted\]/);
});

test('project link and unlink persist only safe repository metadata', async () => {
  const { cwd, env } = await tempWorkspace();
  await runKhanectCli({ argv: ['login'], cwd, env, now: new Date('2026-05-26T00:00:00.000Z') });

  const link = await runKhanectCli({
    argv: ['project', 'link', '--website', 'web_123', '--project', 'proj_123', '--framework', 'vite-react', '--json'],
    cwd,
    env,
    now: new Date('2026-05-26T00:00:00.000Z'),
  });
  assert.equal(link.exitCode, 0);
  assert.match(link.stdout, /proj_123/);
  assert.match(link.stdout, /web_123/);

  const projectText = await readFile(join(cwd, '.khanect', 'project.json'), 'utf8');
  const project = JSON.parse(projectText) as { project_id: string; website_id: string; framework: string; repo_fingerprint: string };
  assert.equal(project.project_id, 'proj_123');
  assert.equal(project.website_id, 'web_123');
  assert.equal(project.framework, 'vite-react');
  assert.match(project.repo_fingerprint, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(projectText, /token|secret|password|cookie/i);

  const unlink = await runKhanectCli({ argv: ['project', 'unlink', '--json'], cwd, env });
  assert.equal(unlink.exitCode, 0);
  const doctor = await runKhanectCli({ argv: ['doctor', '--json'], cwd, env });
  assert.match(doctor.stdout, /"project_link": "missing"/);
});

test('project link honors global --cwd for metadata and project file path', async () => {
  const { cwd, env } = await tempWorkspace();
  const projectCwd = join(cwd, 'vite-customer-app');
  await mkdir(projectCwd, { recursive: true });
  await runKhanectCli({ argv: ['login'], cwd, env });

  const result = await runKhanectCli({ argv: ['project', 'link', '--website', 'web_123', '--cwd', projectCwd, '--json'], cwd, env });

  assert.equal(result.exitCode, 0);
  const projectText = await readFile(join(projectCwd, '.khanect', 'project.json'), 'utf8');
  const project = JSON.parse(projectText) as { framework: string; repo_fingerprint: string };
  assert.equal(project.framework, 'vite-react');
  assert.equal(project.repo_fingerprint.length, 64);
});

test('redacts sensitive URL query parameters in JSON output and persisted config', async () => {
  const { cwd, configHome, env } = await tempWorkspace();
  await runKhanectCli({ argv: ['login', '--api-url', 'https://api.example.test?token=abc123&safe=ok'], cwd, env });
  const sessionText = await readFile(join(configHome, 'session.json'), 'utf8');
  assert.doesNotMatch(sessionText, /token=abc123/);
  assert.match(sessionText, /token=(\[redacted\]|%5Bredacted%5D)/);

  const result = await runKhanectCli({ argv: ['project', 'link', '--website=https://app.example.test/path?token=abc123&safe=ok', '--api-url=https://api.example.test?token=abc123&safe=ok', '--json'], cwd, env });

  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.stdout, /token=abc123/);
  assert.match(result.stdout, /token=\[redacted\]/);

  const projectText = await readFile(join(cwd, '.khanect', 'project.json'), 'utf8');
  assert.doesNotMatch(projectText, /token=abc123/);
  assert.match(projectText, /token=(\[redacted\]|%5Bredacted%5D)/);
  assert.match(projectText, /api.example.test/);
  assert.match(projectText, /safe=ok/);
});

test('mcp tools lists mock bundle tools with stable JSON output', async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const result = await runKhanectCli({ argv: ['mcp', 'tools', '--bundle', bundlePath, '--json'], cwd, env });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as { ok: boolean; data: { tools: Array<{ name: string; side_effect: string; confirmation_required: boolean }> } };
  assert.equal(body.ok, true);
  assert.deepEqual(body.data.tools.map((tool) => tool.name), ['crm_lookup_contact', 'crm_send_message']);
  assert.equal(body.data.tools[1]!.confirmation_required, true);
});

test('mcp run returns policy confirmation and confirmed mock envelopes', async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const needsConfirmation = await runKhanectCli({ argv: ['mcp', 'run', 'crm_send_message', '--bundle', bundlePath, '--input', '{"body":"hello"}', '--json'], cwd, env });
  const confirmed = await runKhanectCli({ argv: ['mcp', 'run', 'crm_send_message', '--bundle', bundlePath, '--input', '{"body":"hello"}', '--confirm', '--json'], cwd, env });

  assert.equal(needsConfirmation.exitCode, 0);
  assert.match(needsConfirmation.stdout, /CONFIRMATION_REQUIRED/);
  assert.match(needsConfirmation.stdout, /needs_confirmation/);
  assert.equal(confirmed.exitCode, 0);
  assert.match(confirmed.stdout, /"status": "success"/);
  assert.doesNotMatch(confirmed.stdout, /token|secret|password|cookie/i);
});

test('mcp run maps runtime invocation failures to deterministic CLI errors', async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const missingTool = await runKhanectCli({ argv: ['mcp', 'run', 'missing_tool', '--bundle', bundlePath, '--json'], cwd, env });
  const unsafeInput = await runKhanectCli({ argv: ['mcp', 'run', 'crm_lookup_contact', '--bundle', bundlePath, '--input', '{"access_token":"mock_token_should_not_persist"}', '--json'], cwd, env });

  assert.equal(missingTool.exitCode, 4);
  assert.equal(missingTool.stdout, '');
  assert.match(missingTool.stderr, /TOOL_NOT_FOUND/);
  assert.equal(unsafeInput.exitCode, 2);
  assert.equal(unsafeInput.stdout, '');
  assert.match(unsafeInput.stderr, /UNSAFE_INPUT/);
  assert.doesNotMatch(unsafeInput.stderr, /mock_token_should_not_persist/);
});

test('unsupported commands produce deterministic error code', async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ['scan', 'create', '--json'], cwd, env });

  assert.equal(result.exitCode, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /UNKNOWN_COMMAND/);
  assert.match(result.stderr, /khanect --help/);
});

async function writeMockMcpBundle(cwd: string): Promise<string> {
  const bundlePath = join(cwd, 'mock-mcp-bundle.json');
  await writeFile(bundlePath, `${JSON.stringify({
    kind: 'khanect.mcp_bundle',
    version: 'v1',
    manifest: { name: 'demo', tool_count: 2 },
    tools: [
      {
        name: 'crm_lookup_contact',
        title: 'Lookup contact',
        description: 'Read contact',
        version: '1.0.0',
        input_schema: { type: 'object' },
        output_schema: { type: 'object' },
        required_scopes: ['contacts.read'],
        side_effect: 'read_only',
        confirmation_required: false,
        readiness: 'ready_local',
        x_khanect: { workflow_id: 'wf_demo', scan_id: 'scan_demo', mcp_artifact_id: 'art_mcp_demo' },
      },
      {
        name: 'crm_send_message',
        title: 'Send message',
        description: 'Send message',
        version: '1.0.0',
        input_schema: { type: 'object' },
        output_schema: { type: 'object' },
        required_scopes: ['messages.send'],
        side_effect: 'send_message',
        confirmation_required: true,
        readiness: 'ready_local',
        x_khanect: { workflow_id: 'wf_demo', scan_id: 'scan_demo', mcp_artifact_id: 'art_mcp_demo' },
      },
    ],
    policy_config: { beta_destructive_actions_blocked: true },
    x_khanect: { workflow_id: 'wf_demo' },
  }, null, 2)}\n`);
  return bundlePath;
}
