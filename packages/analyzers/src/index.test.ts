import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import {
  analyzeLocalSourceRepository,
  analyzeRepositoryFixture,
  LocalSourceAnalysisError,
  describeWorkspace,
  extractUrlEvidence,
} from "./index.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

test("@khanect/analyzers exposes ready-local mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/analyzers");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("extractUrlEvidence parses fixture HTML without network or destructive actions", () => {
  const result = extractUrlEvidence({
    startUrl: "https://app.example.com/dashboard?access_token=secret-canary",
    html: `
      <title>CRM Dashboard</title>
      <h1>Deals</h1>
      <a href="/deals/123?api_key=secret-canary">Deal detail</a>
      <a href="/search?q=token=secret-canary">Search token</a>
      <a href="https://evil.example.net/export">External export</a>
      <a href="http://[fe80::1]/metadata">Private IPv6 metadata</a>
      <form method="post" action="/deals/delete">
        <input name="email" value="buyer@example.com" />
        <input name="company" value="secret-canary" />
        <input name="password" value="secret-canary" />
        <button>Delete deal</button>
      </form>
      <div role="status">Saved draft</div>
    `,
  });

  assert.equal(result.startUrl, "https://app.example.com/dashboard?access_token=%5BREDACTED%5D");
  assert.equal(result.title, "CRM Dashboard");
  assert.deepEqual(result.headings, ["Deals"]);
  assert.equal(result.forms.length, 1);
  assert.equal(
    result.forms[0]?.inputs.find((input) => input.name === "password")?.valuePreview,
    "[REDACTED]",
  );
  assert.equal(
    result.forms[0]?.inputs.find((input) => input.name === "company")?.valuePreview,
    "[REDACTED]",
  );
  assert.ok(result.safetyBlocks.some((block) => block.code === "destructive_action_blocked"));
  assert.ok(result.safetyBlocks.some((block) => block.code === "form_submission_not_performed"));
  assert.ok(
    result.links.some(
      (link) =>
        link.href === "https://app.example.com/deals/123?api_key=%5BREDACTED%5D" && !link.blocked,
    ),
  );
  assert.ok(
    result.links.some(
      (link) => link.href === "https://app.example.com/search?q=%5BREDACTED%5D" && !link.blocked,
    ),
  );
  assert.ok(
    result.links.some((link) => link.href === "https://evil.example.net/export" && link.blocked),
  );
  assert.ok(result.links.some((link) => link.href === "http://[fe80::1]/metadata" && link.blocked));
  assert.deepEqual(result.safeCrawlLog, [
    "fixture_html_parsed",
    "no_network_fetch",
    "no_form_submit",
    "no_click_actions",
  ]);
});

test("extractUrlEvidence blocks private and invalid start URLs for SSRF safety", () => {
  const publicFcDomain = extractUrlEvidence({
    startUrl: "https://fc.example.com/app",
    html: "<h1>public</h1>",
  });
  const metadata = extractUrlEvidence({
    startUrl: "http://169.254.169.254/latest/meta-data",
    html: "<h1>nope</h1>",
  });
  const ipv6Ula = extractUrlEvidence({ startUrl: "http://[fc00::1]/admin", html: "<h1>nope</h1>" });
  const ipv6LinkLocal = extractUrlEvidence({
    startUrl: "http://[fe80::1]/admin",
    html: "<h1>nope</h1>",
  });
  const ipv4Mapped = extractUrlEvidence({
    startUrl: "http://[::ffff:192.168.1.1]/admin",
    html: "<h1>nope</h1>",
  });
  const invalid = extractUrlEvidence({ startUrl: "file:///etc/passwd", html: "<h1>nope</h1>" });

  assert.equal(publicFcDomain.safetyBlocks.length, 0);
  assert.equal(publicFcDomain.confidence, "high");
  assert.equal(metadata.confidence, "low");
  assert.equal(metadata.safetyBlocks[0]?.code, "start_url_private_host");
  assert.equal(ipv6Ula.safetyBlocks[0]?.code, "start_url_private_host");
  assert.equal(ipv6LinkLocal.safetyBlocks[0]?.code, "start_url_private_host");
  assert.equal(ipv4Mapped.safetyBlocks[0]?.code, "start_url_private_host");
  assert.equal(invalid.safetyBlocks[0]?.code, "start_url_invalid_scheme");
  assert.equal(metadata.evidence.length, 0);
});

test("local source bridge preserves compatibility shape without changing fixture analyzer", () => {
  const root = realpathSync(join(REPO_ROOT, "fixtures", "readiness", "sites", "nextjs"));
  const result = analyzeLocalSourceRepository({ root });
  assert.equal(result.detect.framework, "nextjs");
  assert.equal(result.analysis.framework, "nextjs");
  assert.equal(result.compatibility.framework, "nextjs");
  assert.ok(result.compatibility.routes.some((route) => route.route === "/"));
  assert.ok(result.compatibility.evidence.some((item) => item.kind === "source.syntax"));
  assert.equal(
    result.compatibility.warnings.some((item) => item.code === "no_source_execution"),
    true,
  );
  assert.equal(JSON.stringify(result).includes(root), false);
  assert.equal(Object.isFrozen(result), true);
  assert.throws(
    () => analyzeLocalSourceRepository({ root, adapter_result: { status: "completed" } as never }),
    LocalSourceAnalysisError,
  );
  assert.throws(
    () => analyzeLocalSourceRepository(new Proxy({ root }, {}) as never),
    LocalSourceAnalysisError,
  );
});

test("analyzeRepositoryFixture emits deterministic evidence and skips ignored/forbidden paths", () => {
  const result = analyzeRepositoryFixture({
    forbiddenPaths: ["src/private"],
    files: {
      "package.json": '{"dependencies":{"next":"15.0.0"}}',
      "pnpm-lock.yaml": "lockfile secret token must not matter",
      ".env": "API_TOKEN=secret-canary",
      "config/.env.local": "Authorization=Bearer secret-canary",
      "node_modules/pkg/index.js": 'router.post("/unsafe")',
      "src/app/api/deals/route.ts": "export async function POST() { return requireAuth() }",
      "src/app/deals/page.tsx":
        'export default function DealsPage(){ return <form><input name="company" /></form> }',
      "src/schema/deal.ts": "export interface Deal { id: string }",
      "src/openapi.yaml": "openapi: 3.1.0",
      "src/private/token.ts": 'export const token = "secret-canary"',
    },
  });

  assert.equal(result.packageManager, "pnpm");
  assert.equal(result.framework, "nextjs_or_react");
  assert.equal(result.fingerprint.fileCount, 10);
  assert.equal(result.fingerprint.skippedFileCount, 5);
  assert.ok(
    result.skippedPaths.some(
      (path) => path.path === ".env" && path.reason === "default_ignored_path",
    ),
  );
  assert.ok(
    result.skippedPaths.some(
      (path) => path.path === "config/.env.local" && path.reason === "default_ignored_path",
    ),
  );
  assert.ok(!result.evidence.some((evidence) => evidence.source === "config/.env.local"));
  assert.ok(
    result.skippedPaths.some(
      (path) => path.path === "src/private/[REDACTED]" && path.reason === "caller_forbidden_path",
    ),
  );
  assert.ok(
    result.apiHandlers.some(
      (handler) => handler.method === "POST" && handler.path === "src/app/api/deals/route.ts",
    ),
  );
  assert.ok(result.routes.some((route) => route.path === "src/app/deals/page.tsx"));
  assert.ok(result.schemas.some((schema) => schema.path === "src/schema/deal.ts"));
  assert.ok(result.authGuards.some((guard) => guard.path === "src/app/api/deals/route.ts"));
  assert.ok(result.forms.some((form) => form.path === "src/app/deals/page.tsx"));
  assert.ok(result.openApiClues.some((clue) => clue.path === "src/openapi.yaml"));
  assert.deepEqual(
    result.evidence.map((evidence) => evidence.source),
    result.evidence.map((evidence) => evidence.source).sort(),
  );
});
