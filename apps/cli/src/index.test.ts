import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import { describeWorkspace, runCli } from "./index.js";
import { writeMockPatchBundle } from "@khanect/cli-core/test";

const execFileAsync = promisify(execFile);
const CLI_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const REPO_ROOT = dirname(dirname(CLI_ROOT));

test("@khanect/cli exposes ready mock-safe executable descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/cli");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("runCli delegates command behavior and honors isolated config home", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "khanect-cli-app-"));
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, "config") };

  const login = await runCli(["login", "--json"], env, cwd);
  assert.equal(login.exitCode, 0);
  assert.match(login.stdout, /mock.user@khanect.local/);
  assert.doesNotMatch(login.stdout, /access_token|refresh_token|Bearer|mock_[A-Za-z0-9_-]*token/i);

  const link = await runCli(
    ["project", "link", "--website", "https://app.example-crm.com", "--json"],
    env,
    cwd,
  );
  assert.equal(link.exitCode, 0);
  assert.match(link.stdout, /web_[a-f0-9]{12}/);

  const project = await readFile(join(cwd, ".khanect", "project.json"), "utf8");
  assert.match(project, /https:\/\/app.example-crm.com/);
  assert.doesNotMatch(project, /token|secret|password|cookie/i);
});

test("runCli previews and dry-runs local patch bundle fixtures safely", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "khanect-cli-patch-app-"));
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, "config") };
  await runCli(["login"], env, cwd);
  await runCli(["project", "link", "--website", "web_123"], env, cwd);
  await writeFile(join(cwd, "existing.txt"), "before\n", "utf8");
  await writeCliPatchBundle(cwd, "art_patch_app");

  const preview = await runCli(["patch", "preview", "art_patch_app", "--json"], env, cwd);
  const dryRun = await runCli(["patch", "apply", "art_patch_app", "--dry-run", "--json"], env, cwd);

  assert.equal(preview.exitCode, 0);
  assert.match(preview.stdout, /art_patch_app/);
  assert.equal(dryRun.exitCode, 0);
  assert.match(dryRun.stdout, /"dry_run": true/);
  assert.equal(await readFile(join(cwd, "existing.txt"), "utf8"), "before\n");
});

test("runCli exposes mcp tools from mock bundle fixture", async () => {
  const cwd = CLI_ROOT;
  const env = {
    ...process.env,
    KHANECT_CONFIG_HOME: join(cwd, ".tmp-test-config"),
  };
  const tools = await runCli(
    ["mcp", "tools", "--bundle", "src/fixtures/mock-mcp-bundle.json", "--json"],
    env,
    cwd,
  );
  const call = await runCli(
    [
      "mcp",
      "call",
      "crm_lookup_contact",
      "--bundle",
      "src/fixtures/mock-mcp-bundle.json",
      "--input",
      '{"email":"a@example.com"}',
      "--json",
    ],
    env,
    cwd,
  );

  assert.equal(tools.exitCode, 0);
  assert.match(tools.stdout, /crm_lookup_contact/);
  assert.match(tools.stdout, /crm_send_message/);
  assert.equal(call.exitCode, 0);
  assert.match(call.stdout, /"status": "success"/);
  assert.doesNotMatch(
    `${tools.stdout}\n${call.stdout}`,
    /access_token|refresh_token|Bearer|secret|password|cookie/i,
  );
});

test("runCli returns structured errors without throwing", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "khanect-cli-app-error-"));
  const env = { ...process.env, KHANECT_CONFIG_HOME: join(cwd, "config") };

  const result = await runCli(["project", "link", "--website", "web_123", "--json"], env, cwd);

  assert.equal(result.exitCode, 3);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /AUTH_REQUIRED/);
});

async function writeCliPatchBundle(cwd: string, artifactId: string): Promise<void> {
  await writeMockPatchBundle(cwd, artifactId);
}

test("built CLI entrypoint runs when repo path contains spaces", async () => {
  await Promise.all([
    rm(join(CLI_ROOT, "dist"), { recursive: true, force: true }),
    rm(join(REPO_ROOT, "packages", "cli-core", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "mcp-runtime", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "mcp-server", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "patches", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "redaction", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "security", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "source-analysis", "dist"), {
      recursive: true,
      force: true,
    }),
    rm(join(REPO_ROOT, "packages", "persistence-adapters", "dist"), {
      recursive: true,
      force: true,
    }),
  ]);
  await execFileAsync("pnpm", ["--filter", "@khanect/cli-core", "build"], {
    cwd: REPO_ROOT,
  });
  await execFileAsync("pnpm", ["--dir", CLI_ROOT, "build"], {
    cwd: REPO_ROOT,
  });
  const { stdout } = await execFileAsync(process.execPath, ["dist/index.js", "version"], {
    cwd: CLI_ROOT,
  });
  const fixtureRoot = join(REPO_ROOT, "fixtures", "readiness", "sites", "vite");
  const detected = await execFileAsync(
    process.execPath,
    ["dist/index.js", "readiness", "detect", "--root", fixtureRoot, "--json"],
    { cwd: CLI_ROOT },
  );

  assert.match(stdout, /Khanect CLI 0.1.0-beta/);
  assert.match(detected.stdout, /source_detect/);
  const detectedJson = JSON.parse(detected.stdout) as {
    data: { support_status: string; detection: { kind: string } };
  };
  assert.equal(detectedJson.data.support_status, "not_supported");
  assert.equal(detectedJson.data.detection.kind, "source_detect");
  assert.doesNotMatch(detected.stdout, /fixtures\/readiness\/sites\/vite/);
}, 20_000);
