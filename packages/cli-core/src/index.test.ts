import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "vite-plus/test";
import { describeWorkspace, runKhanectCli } from "./index.js";
import { sha256, writeMockMcpBundle, writeMockPatchBundle } from "./test-fixtures.js";

async function tempWorkspace(): Promise<{
  cwd: string;
  configHome: string;
  env: NodeJS.ProcessEnv;
}> {
  const root = await mkdtemp(join(tmpdir(), "khanect-cli-core-"));
  return {
    cwd: root,
    configHome: join(root, "config"),
    env: { ...process.env, KHANECT_CONFIG_HOME: join(root, "config") },
  };
}

test("@khanect/cli-core exposes ready mock-safe descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/cli-core");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("standalone readiness detect and analyze previews need no login or network", async () => {
  const { cwd, env } = await tempWorkspace();
  await mkdir(join(cwd, "src"));
  await mkdir(join(cwd, "supabase"));
  await mkdir(join(cwd, ".docker"));
  await mkdir(join(cwd, ".ssh"));
  await writeFile(join(cwd, "src", "index.ts"), "export const title = 'Fixture';\n");
  await writeFile(join(cwd, "supabase", "config.toml"), "project_id = 'fixture'\n");
  await writeFile(join(cwd, ".env.production"), "API_TOKEN=raw-secret-canary\n");
  await writeFile(join(cwd, "credentials.json"), '{"token":"raw-secret-canary"}\n');
  await writeFile(join(cwd, "raw-secret-canary.ts"), "export const token='raw-secret-canary';\n");
  await writeFile(join(cwd, ".docker", "config.json"), '{"auth":"raw-secret-canary"}\n');
  await writeFile(join(cwd, ".ssh", "id_ed25519"), "raw-secret-canary\n");
  await writeFile(join(cwd, ".netrc"), "machine example login raw-secret-canary\n");

  const detected = await runKhanectCli({ argv: ["readiness", "detect", "--json"], cwd, env });
  assert.equal(detected.exitCode, 0);
  assert.equal(detected.stderr, "");
  assert.match(detected.stdout, /source_detect/);
  const detectedJson = JSON.parse(detected.stdout) as {
    data: { support_status: string; detection: { kind: string } };
  };
  assert.equal(detectedJson.data.support_status, "not_supported");
  assert.equal(detectedJson.data.detection.kind, "source_detect");
  assert.doesNotMatch(
    detected.stdout,
    /raw-secret-canary|\.env\.production|credentials\.json|\.docker|\.ssh|\.netrc/,
  );
  assert.equal(detected.stdout.includes(cwd), false);

  const analyzed = await runKhanectCli({
    argv: ["readiness", "analyze", "--provider", "supabase", "--json"],
    cwd,
    env,
  });
  assert.equal(analyzed.exitCode, 0);
  assert.match(analyzed.stdout, /readiness_persistence_proposal/);
  assert.match(analyzed.stdout, /"automatic_apply": false/);
  assert.match(analyzed.stdout, /"support_status": "not_supported"/);
  assert.doesNotMatch(analyzed.stdout, /raw-secret-canary|access_token|Bearer/);
  assert.equal(analyzed.stdout.includes(cwd), false);

  const human = await runKhanectCli({ argv: ["readiness", "analyze"], cwd, env });
  assert.equal(human.exitCode, 0);
  assert.match(human.stdout, /private, not_supported/);
});

test("readiness preview rejects invalid roots, providers, extra args, and unknown flags safely", async () => {
  const { cwd, env } = await tempWorkspace();
  const invalidRoot = await runKhanectCli({
    argv: ["readiness", "detect", "--root", join(cwd, "missing-secret-canary"), "--json"],
    cwd,
    env,
  });
  assert.equal(invalidRoot.exitCode, 2);
  assert.match(invalidRoot.stderr, /READINESS_INVALID_ROOT/);
  assert.doesNotMatch(invalidRoot.stderr, /missing-secret-canary/);

  const invalidProvider = await runKhanectCli({
    argv: ["readiness", "analyze", "--provider", "mysql", "--json"],
    cwd,
    env,
  });
  assert.equal(invalidProvider.exitCode, 2);
  assert.match(invalidProvider.stderr, /INVALID_PROVIDER/);

  const extra = await runKhanectCli({
    argv: ["readiness", "detect", "extra", "--json"],
    cwd,
    env,
  });
  assert.equal(extra.exitCode, 2);
  assert.match(extra.stderr, /INVALID_ARGS/);

  const unknown = await runKhanectCli({
    argv: ["readiness", "detect", "--raw-secret-canary", "--json"],
    cwd,
    env,
  });
  assert.equal(unknown.exitCode, 2);
  assert.doesNotMatch(unknown.stderr, /raw-secret-canary/);
});

test("version supports stable JSON output", async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ["version", "--json"], cwd, env });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as {
    ok: boolean;
    data: { cli_version: string; api_compatibility: string };
  };
  assert.equal(body.ok, true);
  assert.equal(body.data.cli_version, "0.1.0-beta");
  assert.equal(body.data.api_compatibility, "2026-05");
});

test("mock login persists redacted session with private file mode where supported", async () => {
  const { cwd, configHome, env } = await tempWorkspace();
  const result = await runKhanectCli({
    argv: ["login", "--json"],
    cwd,
    env,
    now: new Date("2026-05-26T00:00:00.000Z"),
  });

  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.stdout, /access_token|refresh_token|Bearer|mock_[A-Za-z0-9_-]*token/i);
  assert.match(result.stdout, /\[redacted\]/);

  const sessionText = await readFile(join(configHome, "session.json"), "utf8");
  assert.doesNotMatch(sessionText, /access_token|refresh_token|Bearer/i);
  assert.match(sessionText, /mock-token-redacted/);

  const mode = (await stat(join(configHome, "session.json"))).mode & 0o777;
  if (process.platform !== "win32") assert.equal(mode, 0o600);
});

test("whoami requires auth then reports mock user without raw token", async () => {
  const { cwd, env } = await tempWorkspace();
  const missing = await runKhanectCli({ argv: ["whoami", "--json"], cwd, env });
  assert.equal(missing.exitCode, 3);
  assert.match(missing.stderr, /AUTH_REQUIRED/);
  assert.match(missing.stderr, /Run khanect login/);

  await runKhanectCli({ argv: ["login"], cwd, env });
  const result = await runKhanectCli({ argv: ["whoami", "--json"], cwd, env });
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /mock.user@khanect.local/);
  assert.doesNotMatch(result.stdout, /mock-token-redacted/);
  assert.match(result.stdout, /\[redacted\]/);
});

test("project link and unlink persist only safe repository metadata", async () => {
  const { cwd, env } = await tempWorkspace();
  await runKhanectCli({
    argv: ["login"],
    cwd,
    env,
    now: new Date("2026-05-26T00:00:00.000Z"),
  });

  const link = await runKhanectCli({
    argv: [
      "project",
      "link",
      "--website",
      "web_123",
      "--project",
      "proj_123",
      "--framework",
      "vite-react",
      "--json",
    ],
    cwd,
    env,
    now: new Date("2026-05-26T00:00:00.000Z"),
  });
  assert.equal(link.exitCode, 0);
  assert.match(link.stdout, /proj_123/);
  assert.match(link.stdout, /web_123/);

  const projectText = await readFile(join(cwd, ".khanect", "project.json"), "utf8");
  const project = JSON.parse(projectText) as {
    project_id: string;
    website_id: string;
    framework: string;
    repo_fingerprint: string;
  };
  assert.equal(project.project_id, "proj_123");
  assert.equal(project.website_id, "web_123");
  assert.equal(project.framework, "vite-react");
  assert.match(project.repo_fingerprint, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(projectText, /token|secret|password|cookie/i);

  const unlink = await runKhanectCli({
    argv: ["project", "unlink", "--json"],
    cwd,
    env,
  });
  assert.equal(unlink.exitCode, 0);
  const doctor = await runKhanectCli({ argv: ["doctor", "--json"], cwd, env });
  assert.match(doctor.stdout, /"project_link": "missing"/);
});

test("project link honors global --cwd for metadata and project file path", async () => {
  const { cwd, env } = await tempWorkspace();
  const projectCwd = join(cwd, "vite-customer-app");
  await mkdir(projectCwd, { recursive: true });
  await runKhanectCli({ argv: ["login"], cwd, env });

  const result = await runKhanectCli({
    argv: ["project", "link", "--website", "web_123", "--cwd", projectCwd, "--json"],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  const projectText = await readFile(join(projectCwd, ".khanect", "project.json"), "utf8");
  const project = JSON.parse(projectText) as {
    framework: string;
    repo_fingerprint: string;
  };
  assert.equal(project.framework, "vite-react");
  assert.equal(project.repo_fingerprint.length, 64);
});

test("redacts sensitive URL query parameters in JSON output and persisted config", async () => {
  const { cwd, configHome, env } = await tempWorkspace();
  await runKhanectCli({
    argv: ["login", "--api-url", "https://api.example.test?token=abc123&safe=ok"],
    cwd,
    env,
  });
  const sessionText = await readFile(join(configHome, "session.json"), "utf8");
  assert.doesNotMatch(sessionText, /token=abc123/);
  assert.match(sessionText, /token=(\[redacted\]|%5Bredacted%5D)/);

  const result = await runKhanectCli({
    argv: [
      "project",
      "link",
      "--website=https://app.example.test/path?token=abc123&safe=ok",
      "--api-url=https://api.example.test?token=abc123&safe=ok",
      "--json",
    ],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  assert.doesNotMatch(result.stdout, /token=abc123/);
  assert.match(result.stdout, /token=\[redacted\]/);

  const projectText = await readFile(join(cwd, ".khanect", "project.json"), "utf8");
  assert.doesNotMatch(projectText, /token=abc123/);
  assert.match(projectText, /token=(\[redacted\]|%5Bredacted%5D)/);
  assert.match(projectText, /api.example.test/);
  assert.match(projectText, /safe=ok/);
});

test("patch preview loads linked local fixture with stable JSON output", async () => {
  const { cwd, env } = await tempWorkspace();
  await linkProject(cwd, env);
  await writeFile(join(cwd, "existing.txt"), "before\n", "utf8");
  await writeMockPatchBundle(cwd, "art_patch_safe");

  const result = await runKhanectCli({
    argv: ["patch", "preview", "art_patch_safe", "--json"],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as {
    ok: boolean;
    data: {
      artifact_id: string;
      totals: { create: number; modify: number };
      files: Array<{ path: string }>;
    };
  };
  assert.equal(body.ok, true);
  assert.equal(body.data.artifact_id, "art_patch_safe");
  assert.deepEqual(body.data.totals, { create: 1, modify: 1, bytes: 14 });
  assert.deepEqual(
    body.data.files.map((file) => file.path),
    ["generated.txt", "existing.txt"],
  );
});

test("patch apply blocks without confirmation and dry-run writes nothing", async () => {
  const { cwd, env } = await tempWorkspace();
  await linkProject(cwd, env);
  await writeFile(join(cwd, "existing.txt"), "before\n", "utf8");
  await writeMockPatchBundle(cwd, "art_patch_safe");

  const blocked = await runKhanectCli({
    argv: ["patch", "apply", "art_patch_safe", "--json"],
    cwd,
    env,
  });
  const dryRun = await runKhanectCli({
    argv: ["patch", "apply", "art_patch_safe", "--dry-run", "--json"],
    cwd,
    env,
  });

  assert.equal(blocked.exitCode, 2);
  assert.match(blocked.stderr, /CONFIRMATION_REQUIRED/);
  assert.equal(dryRun.exitCode, 0);
  assert.match(dryRun.stdout, /"dry_run": true/);
  assert.equal(await readFile(join(cwd, "existing.txt"), "utf8"), "before\n");
  await assert.rejects(stat(join(cwd, "generated.txt")));
});

test("patch apply with confirmation writes safe local fixture", async () => {
  const { cwd, env } = await tempWorkspace();
  await linkProject(cwd, env);
  await writeFile(join(cwd, "existing.txt"), "before\n", "utf8");
  await writeMockPatchBundle(cwd, "art_patch_safe");

  const result = await runKhanectCli({
    argv: ["patch", "apply", "art_patch_safe", "--yes", "--json"],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /"wrote": \[/);
  assert.equal(await readFile(join(cwd, "existing.txt"), "utf8"), "after\n");
  assert.equal(await readFile(join(cwd, "generated.txt"), "utf8"), "created\n");
});

test("patch commands reject missing link, missing fixture, unsafe bundle, path-like IDs, and mismatched IDs", async () => {
  const { cwd, env } = await tempWorkspace();
  const noProject = await runKhanectCli({
    argv: ["patch", "preview", "art_patch_safe", "--json"],
    cwd,
    env,
  });
  assert.equal(noProject.exitCode, 3);
  assert.match(noProject.stderr, /PROJECT_REQUIRED/);

  await linkProject(cwd, env);
  const pathId = await runKhanectCli({
    argv: ["patch", "preview", "../evil", "--json"],
    cwd,
    env,
  });
  assert.equal(pathId.exitCode, 2);
  assert.match(pathId.stderr, /INVALID_ARTIFACT_ID/);

  const missing = await runKhanectCli({
    argv: ["patch", "preview", "art_missing", "--json"],
    cwd,
    env,
  });
  assert.equal(missing.exitCode, 4);
  assert.match(missing.stderr, /ARTIFACT_NOT_FOUND/);

  await writeMockPatchBundle(cwd, "art_safe_name", {
    artifact_id: "art_other",
  });
  const mismatch = await runKhanectCli({
    argv: ["patch", "preview", "art_safe_name", "--json"],
    cwd,
    env,
  });
  assert.equal(mismatch.exitCode, 2);
  assert.match(mismatch.stderr, /ARTIFACT_ID_MISMATCH/);

  await writeMockPatchBundle(cwd, "art_unsafe", {
    files: [
      {
        path: "../evil.txt",
        operation: "create",
        content: "x",
        checksum: sha256("x"),
      },
    ],
  });
  const unsafe = await runKhanectCli({
    argv: ["patch", "preview", "art_unsafe", "--json"],
    cwd,
    env,
  });
  assert.equal(unsafe.exitCode, 4);
  assert.match(unsafe.stderr, /UNSAFE_PATH/);
});

test("help lists patch preview and apply commands", async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ["--help"], cwd, env });

  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /opencli/);
  assert.match(result.stdout, /patch preview/);
  assert.match(result.stdout, /patch apply/);
  assert.match(result.stdout, /mcp call/);
});

test("opencli emits a machine-readable CLI contract without JSON wrapper", async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({ argv: ["opencli"], cwd, env });

  assert.equal(result.exitCode, 0);
  assert.equal(result.stderr, "");
  const body = JSON.parse(result.stdout) as {
    opencli: string;
    info: { title: string; version: string };
    command: {
      name: string;
      options: Array<{ name: string; recursive?: boolean }>;
      commands: Array<{
        name: string;
        commands?: Array<{ name: string }>;
        exitCodes?: Array<{ code: number }>;
      }>;
    };
  };
  assert.equal(body.opencli, "1.1.0");
  assert.equal(body.info.title, "Khanect CLI");
  assert.equal(body.command.name, "khanect");
  assert.equal(
    body.command.options.some((option) => option.name === "json" && option.recursive),
    true,
  );
  assert.equal(
    body.command.commands.some((command) => command.name === "mcp"),
    true,
  );
  const mcp = body.command.commands.find((command) => command.name === "mcp")!;
  assert.deepEqual(
    mcp.commands?.map((command) => command.name),
    ["tools", "call", "run"],
  );
  assert.equal(
    mcp.exitCodes?.some((exitCode) => exitCode.code === 4),
    true,
  );
  assert.doesNotMatch(result.stdout, /"ok"/);
});

test("mcp tools lists mock bundle tools with stable JSON output", async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const result = await runKhanectCli({
    argv: ["mcp", "tools", "--bundle", bundlePath, "--json"],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as {
    ok: boolean;
    data: {
      tools: Array<{
        name: string;
        side_effect: string;
        confirmation_required: boolean;
      }>;
    };
  };
  assert.equal(body.ok, true);
  assert.deepEqual(
    body.data.tools.map((tool) => tool.name),
    ["crm_lookup_contact", "crm_send_message"],
  );
  assert.equal(body.data.tools[1]!.confirmation_required, true);
});

test("mcp call returns policy confirmation and confirmed mock envelopes", async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const needsConfirmation = await runKhanectCli({
    argv: [
      "mcp",
      "call",
      "crm_send_message",
      "--bundle",
      bundlePath,
      "--input",
      '{"body":"hello"}',
      "--json",
    ],
    cwd,
    env,
  });
  const confirmed = await runKhanectCli({
    argv: [
      "mcp",
      "call",
      "crm_send_message",
      "--bundle",
      bundlePath,
      "--input",
      '{"body":"hello"}',
      "--confirm",
      "--json",
    ],
    cwd,
    env,
  });

  assert.equal(needsConfirmation.exitCode, 0);
  assert.match(needsConfirmation.stdout, /CONFIRMATION_REQUIRED/);
  assert.match(needsConfirmation.stdout, /needs_confirmation/);
  assert.equal(confirmed.exitCode, 0);
  assert.match(confirmed.stdout, /"status": "success"/);
  assert.doesNotMatch(confirmed.stdout, /token|secret|password|cookie/i);
});

test("mcp run remains a backward-compatible alias for mcp call", async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const result = await runKhanectCli({
    argv: [
      "mcp",
      "run",
      "crm_lookup_contact",
      "--bundle",
      bundlePath,
      "--input",
      '{"email":"a@example.com"}',
      "--json",
    ],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /"status": "success"/);
});

test("mcp run without a tool starts the local MCP stdio server", async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const started: string[] = [];
  const result = await runKhanectCli({
    argv: ["mcp", "run", "--bundle", bundlePath, "--json"],
    cwd,
    env,
    mcpServerRunner: async ({ bundlePath: startedBundlePath }) => {
      started.push(startedBundlePath);
    },
  });

  assert.equal(result.exitCode, 0);
  assert.deepEqual(started, [bundlePath]);
  assert.match(result.stdout, /stdio_server/);
  assert.match(result.stdout, /Local MCP server exited/);
});

test("mcp call maps runtime invocation failures to deterministic CLI errors", async () => {
  const { cwd, env } = await tempWorkspace();
  const bundlePath = await writeMockMcpBundle(cwd);
  const missingTool = await runKhanectCli({
    argv: ["mcp", "call", "missing_tool", "--bundle", bundlePath, "--json"],
    cwd,
    env,
  });
  const unsafeInput = await runKhanectCli({
    argv: [
      "mcp",
      "call",
      "crm_lookup_contact",
      "--bundle",
      bundlePath,
      "--input",
      '{"access_token":"mock_token_should_not_persist"}',
      "--json",
    ],
    cwd,
    env,
  });

  assert.equal(missingTool.exitCode, 4);
  assert.equal(missingTool.stdout, "");
  assert.match(missingTool.stderr, /TOOL_NOT_FOUND/);
  assert.equal(unsafeInput.exitCode, 2);
  assert.equal(unsafeInput.stdout, "");
  assert.match(unsafeInput.stderr, /UNSAFE_INPUT/);
  assert.doesNotMatch(unsafeInput.stderr, /mock_token_should_not_persist/);
});

test("unsupported commands produce deterministic error code", async () => {
  const { cwd, env } = await tempWorkspace();
  const result = await runKhanectCli({
    argv: ["scan", "create", "--json"],
    cwd,
    env,
  });

  assert.equal(result.exitCode, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /UNKNOWN_COMMAND/);
  assert.match(result.stderr, /khanect --help/);
});

test("audit run executes the validation suite and emits a launch decision envelope", async () => {
  const { cwd, env } = await tempWorkspace();
  // Run the validation suite against the real project root, not the temp state dir.
  // We skip the recursive self-test by running only lint+build (test would re-include this file).
  const projectRoot = join(import.meta.dirname, "..", "..", "..");
  const result = await runKhanectCli({
    argv: ["audit", "run", "--json"],
    cwd,
    env: { ...env, KHANECT_AUDIT_CWD: projectRoot, KHANECT_AUDIT_SKIP: "test" },
  });

  assert.equal(result.exitCode, 0);
  const body = JSON.parse(result.stdout) as {
    ok: boolean;
    data: {
      audit: {
        launch_decision: string;
        gates: Array<{ id: string; status: string }>;
        validation: { lint: string; test: string; build: string; smoke: string };
      };
      validation: { lint: string; test: string; build: string; smoke: string };
    };
  };
  assert.equal(body.ok, true);
  assert.equal(body.data.audit.validation.lint, "passed");
  assert.equal(body.data.audit.validation.build, "passed");
  // Skipped checks should be reported as not_run
  assert.equal(body.data.audit.validation.test, "not_run");
  // launch_decision should be one of the 3 known values
  assert.match(
    body.data.audit.launch_decision,
    /not_release_ready|release_ready|beta_foundation_ready_with_warnings/,
  );
  // audit shape
  assert.equal(typeof body.data.audit.gates, "object");
  assert.ok(Array.isArray(body.data.audit.gates));
});

async function linkProject(cwd: string, env: NodeJS.ProcessEnv): Promise<void> {
  await runKhanectCli({
    argv: ["login"],
    cwd,
    env,
    now: new Date("2026-05-26T00:00:00.000Z"),
  });
  const link = await runKhanectCli({
    argv: ["project", "link", "--website", "web_123"],
    cwd,
    env,
    now: new Date("2026-05-26T00:00:00.000Z"),
  });
  assert.equal(link.exitCode, 0);
}
