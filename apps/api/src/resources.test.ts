import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "vite-plus/test";
import { createArtifactRegistry } from "@khanect/artifacts";
import {
  generateWorkflowOpenApi,
  validateGeneratedOpenApi,
  validateMcpBundle,
} from "@khanect/generators";
import { validatePatchBundle } from "@khanect/patches";
import { apiAuditSink } from "./auth.js";
import { createKhanectResourceApi, type ApiResponse } from "./resources.js";

const auth = { authorization: "Bearer mock_alice" };
const bob = { authorization: "Bearer mock_bob" };
const now = new Date("2026-05-26T00:00:00.000Z");

async function request(
  api = createKhanectResourceApi({ now: () => now }),
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  headers = auth,
  query?: Record<string, string>,
): Promise<ApiResponse> {
  return api.handle({
    method,
    path,
    body,
    headers,
    ...(query ? { query } : {}),
    requestId: "req_test",
    now,
  });
}

function data<T>(response: ApiResponse): T {
  assert.ok("data" in (response.body as Record<string, unknown>));
  return (response.body as { data: T }).data;
}

test("resource API creates and reads projects, websites, repositories, and workflows", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const project = await request(api, "POST", "/projects", {
    name: "Demo Project",
    metadata: { tier: "dev" },
  });
  assert.equal(project.status, 201);
  assert.equal(data<{ slug: string; owner_user_id: string }>(project).slug, "demo-project");
  assert.equal(data<{ owner_user_id: string }>(project).owner_user_id, "usr_alice");

  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Docs",
    url: "https://Example.com/app",
  });
  assert.equal(website.status, 201);
  assert.equal(
    data<{ normalized_host: string; project_id: string }>(website).normalized_host,
    "example.com",
  );

  const repo = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/repositories`,
    { provider: "github", repo_url: "https://github.com/acme/demo" },
  );
  assert.equal(repo.status, 201);
  assert.equal(
    data<{ website_id: string; project_id: string }>(repo).website_id,
    data<{ id: string }>(website).id,
  );
  assert.equal(data<{ project_id: string }>(repo).project_id, data<{ id: string }>(project).id);

  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Checkout", goal: "Buy product", entities: ["cart"] },
  );
  assert.equal(workflow.status, 201);
  assert.equal(
    data<{ start_url: string; website_id: string }>(workflow).start_url,
    "https://example.com/app",
  );

  const status = await request(api, "GET", `/websites/${data<{ id: string }>(website).id}/status`);
  assert.equal(status.status, 200);
  assert.equal(data<{ readiness: string }>(status).readiness, "needs_setup");
});

test("resource API archives websites, normalizes bare domains, and persists dev JSON", async () => {
  const dir = mkdtempSync(join(tmpdir(), "khanect-websites-"));
  const websiteStoragePath = join(dir, "apps-api", "websites.json");

  try {
    const api = createKhanectResourceApi({
      now: () => now,
      websiteStoragePath,
    });
    const project = await request(api, "POST", "/projects", {
      name: "Dev Data",
    });
    const website = await request(api, "POST", "/websites", {
      project_id: data<{ id: string }>(project).id,
      name: "Bare Domain",
      url: "Example.com/app",
      status: "connected",
      auth_required: true,
      repo_linked: true,
      readiness: "partial",
      metadata: { tier: "dev" },
    });

    assert.equal(website.status, 201);
    assert.equal(data<{ url: string }>(website).url, "https://example.com/app");
    assert.equal(data<{ normalized_host: string }>(website).normalized_host, "example.com");

    const patched = await request(api, "PATCH", `/websites/${data<{ id: string }>(website).id}`, {
      url: "docs.example.com",
      readiness: "ready_local",
      metadata: { owner: "docs" },
    });
    assert.equal(data<{ url: string }>(patched).url, "https://docs.example.com/");
    assert.equal(data<{ readiness: string }>(patched).readiness, "ready_local");

    const deleted = await request(api, "DELETE", `/websites/${data<{ id: string }>(website).id}`);
    assert.equal(deleted.status, 200);
    assert.equal(data<{ deleted_at: string }>(deleted).deleted_at, now.toISOString());

    const hiddenList = await request(api, "GET", "/websites");
    assert.equal((hiddenList.body as { data: unknown[] }).data.length, 0);

    const hiddenGet = await request(api, "GET", `/websites/${data<{ id: string }>(website).id}`);
    assert.equal(hiddenGet.status, 404);

    const archivedList = await request(api, "GET", "/websites", undefined, auth, {
      include_archived: "true",
    });
    assert.equal((archivedList.body as { data: unknown[] }).data.length, 1);

    const archivedGet = await request(
      api,
      "GET",
      `/websites/${data<{ id: string }>(website).id}`,
      undefined,
      auth,
      { include_archived: "true" },
    );
    assert.equal(archivedGet.status, 200);

    const restored = await request(
      api,
      "POST",
      `/websites/${data<{ id: string }>(website).id}/restore`,
    );
    assert.equal(restored.status, 200);
    assert.equal(data<{ deleted_at: string | null }>(restored).deleted_at, null);

    await request(api, "DELETE", `/websites/${data<{ id: string }>(website).id}`);

    const reloadedApi = createKhanectResourceApi({
      now: () => now,
      websiteStoragePath,
    });
    const reloaded = await request(reloadedApi, "GET", "/websites", undefined, auth, {
      include_archived: "true",
    });
    assert.equal((reloaded.body as { data: unknown[] }).data.length, 1);
    const reloadedDetail = await request(
      reloadedApi,
      "GET",
      `/websites/${data<{ id: string }>(website).id}`,
      undefined,
      auth,
      { include_archived: "true" },
    );
    assert.equal(reloadedDetail.status, 200);

    const bobProject = await request(reloadedApi, "POST", "/projects", { name: "Bob" }, bob);
    const bobWebsite = await request(
      reloadedApi,
      "POST",
      "/websites",
      {
        project_id: data<{ id: string }>(bobProject).id,
        name: "Bob Site",
        url: "bob.example.com",
      },
      bob,
    );
    assert.equal(bobWebsite.status, 201);

    const preservedApi = createKhanectResourceApi({
      now: () => now,
      websiteStoragePath,
    });
    const aliceStillThere = await request(preservedApi, "GET", "/websites", undefined, auth, {
      include_archived: "true",
    });
    assert.equal((aliceStillThere.body as { data: unknown[] }).data.length, 1);
    const bobStillThere = await request(preservedApi, "GET", "/websites", undefined, bob);
    assert.equal((bobStillThere.body as { data: unknown[] }).data.length, 1);

    const invalidPatch = await request(
      preservedApi,
      "PATCH",
      `/websites/${data<{ id: string }>(bobWebsite).id}`,
      { url: true },
      bob,
    );
    assert.equal(invalidPatch.status, 422);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("resource API validates request bodies and returns redacted error envelopes", async () => {
  const response = await request(undefined, "POST", "/projects", {
    name: "",
    metadata: { apiToken: "secret_value" },
  });

  assert.equal(response.status, 422);
  assert.equal(
    (response.body as { error: { code: string; retryable: boolean } }).error.code,
    "VALIDATION_FAILED",
  );
  assert.equal((response.body as { error: { retryable: boolean } }).error.retryable, false);
  assert.equal((response.body as { request_id: string }).request_id, "req_test");
});

test("resource API enforces tenant isolation and parent-child authorization", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const project = await request(api, "POST", "/projects", { name: "Alice" });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://alice.test",
  });

  const bobRead = await request(
    api,
    "GET",
    `/projects/${data<{ id: string }>(project).id}`,
    undefined,
    bob,
  );
  assert.equal(bobRead.status, 404);
  assert.equal((bobRead.body as { error: { code: string } }).error.code, "NOT_FOUND");

  const bobChildCreate = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/repositories`,
    { provider: "manual" },
    bob,
  );
  assert.equal(bobChildCreate.status, 404);

  const bobRestore = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/restore`,
    undefined,
    bob,
  );
  const missingRestore = await request(api, "POST", "/websites/web_missing/restore");
  assert.equal(bobRestore.status, 404);
  assert.equal(missingRestore.status, 404);
  assert.equal((bobRestore.body as { error: { code: string } }).error.code, "NOT_FOUND");
  assert.equal((missingRestore.body as { error: { code: string } }).error.code, "NOT_FOUND");
  assert.deepEqual(bobRestore.body, missingRestore.body);

  const activeRestore = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/restore`,
  );
  assert.equal(activeRestore.status, 200);
  assert.equal(data<{ deleted_at: string | null }>(activeRestore).deleted_at, null);

  const immutablePatch = await request(
    api,
    "PATCH",
    `/websites/${data<{ id: string }>(website).id}`,
    { project_id: "proj_evil" },
  );
  assert.equal(immutablePatch.status, 422);
  assert.equal(
    (immutablePatch.body as { error: { code: string } }).error.code,
    "VALIDATION_FAILED",
  );

  const otherProject = await request(api, "POST", "/projects", {
    name: "Other",
  });
  const defaultWebsiteMismatch = await request(
    api,
    "PATCH",
    `/projects/${data<{ id: string }>(otherProject).id}`,
    { default_website_id: data<{ id: string }>(website).id },
  );
  assert.equal(defaultWebsiteMismatch.status, 422);
  assert.equal(
    (defaultWebsiteMismatch.body as { error: { code: string } }).error.code,
    "VALIDATION_FAILED",
  );
});

test("resource API paginates lists with cursor", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  await request(api, "POST", "/projects", { name: "One" });
  await request(api, "POST", "/projects", { name: "Two" });
  await request(api, "POST", "/projects", { name: "Three" });

  const first = await request(api, "GET", "/projects", undefined, auth, {
    limit: "2",
  });
  assert.equal(first.status, 200);
  assert.equal((first.body as { data: unknown[] }).data.length, 2);
  assert.equal(
    (first.body as { pagination: { next_cursor: string | null } }).pagination.next_cursor,
    "proj_mock_2",
  );

  const second = await request(api, "GET", "/projects", undefined, auth, {
    limit: "2",
    cursor: (first.body as { pagination: { next_cursor: string } }).pagination.next_cursor,
  });
  assert.equal((second.body as { data: unknown[] }).data.length, 1);
  assert.equal(
    (second.body as { pagination: { next_cursor: string | null } }).pagination.next_cursor,
    null,
  );
});

test("resource API replays matching idempotency keys and rejects body conflicts", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const headers = { ...auth, "idempotency-key": "idem_1" };
  const first = await request(api, "POST", "/projects", { name: "Idem" }, headers);
  const replay = await request(api, "POST", "/projects", { name: "Idem" }, headers);
  const conflict = await request(api, "POST", "/projects", { name: "Different" }, headers);

  assert.equal(first.status, 201);
  assert.deepEqual(replay, first);
  assert.equal(conflict.status, 409);
  assert.equal((conflict.body as { error: { code: string } }).error.code, "IDEMPOTENCY_CONFLICT");
});

test("resource API fingerprints repositories and archives workflows", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const project = await request(api, "POST", "/projects", { name: "Demo" });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://site.test",
  });
  const repo = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/repositories`,
    { provider: "manual" },
  );
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Flow", goal: "Do thing" },
  );

  const fingerprint = await request(
    api,
    "POST",
    `/repositories/${data<{ id: string }>(repo).id}/fingerprint`,
    { repo_fingerprint: "sha256:abc", last_seen_commit: "abc" },
  );
  assert.equal(data<{ repo_fingerprint: string }>(fingerprint).repo_fingerprint, "sha256:abc");

  const deleted = await request(api, "DELETE", `/workflows/${data<{ id: string }>(workflow).id}`);
  assert.equal(deleted.status, 200);
  assert.equal(data<{ status: string; archived_at: string }>(deleted).status, "archived");
  assert.equal(data<{ archived_at: string }>(deleted).archived_at, now.toISOString());
});

test("resource API creates scans, exposes status, events, and reruns", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const project = await request(api, "POST", "/projects", {
    name: "Scan Demo",
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://scan.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    {
      name: "Lead intake",
      goal: "Capture a qualified lead",
      safe_inputs: { email: "lead@example.test" },
      forbidden_actions: ["charge_card"],
      success_signals: ["lead appears in CRM"],
    },
  );

  const scan = await request(api, "POST", `/workflows/${data<{ id: string }>(workflow).id}/scans`, {
    mode: "quick",
    priority: "high",
    metadata: { source: "test" },
  });
  assert.equal(scan.status, 201);
  assert.equal(data<{ status: string; stage: string; priority: string }>(scan).status, "queued");
  assert.equal(data<{ stage: string }>(scan).stage, "queued");
  assert.equal(data<{ priority: string }>(scan).priority, "high");

  const read = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}`);
  assert.equal(read.status, 200);
  assert.equal(data<{ workflow_id: string }>(read).workflow_id, data<{ id: string }>(workflow).id);

  const events = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}/events`);
  assert.equal(events.status, 200);
  assert.equal(
    (events.body as { data: Array<{ event_type: string }> }).data[0]?.event_type,
    "scan.queued",
  );

  const rerun = await request(api, "POST", `/scans/${data<{ id: string }>(scan).id}/rerun`, {
    priority: "low",
  });
  assert.equal(rerun.status, 201);
  assert.equal(
    data<{ mode: string; source_scan_id: string; retry_count: number }>(rerun).mode,
    "rerun",
  );
  assert.equal(
    data<{ source_scan_id: string }>(rerun).source_scan_id,
    data<{ id: string }>(scan).id,
  );
  assert.equal(data<{ retry_count: number }>(rerun).retry_count, 1);
});

test("scan lifecycle endpoints preserve tenant boundaries and validation", async () => {
  const api = createKhanectResourceApi({ now: () => now });
  const project = await request(api, "POST", "/projects", {
    name: "Tenant Scan",
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://tenant-scan.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Flow", goal: "Do safe thing" },
  );

  const invalid = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    { mode: "unsafe" },
  );
  assert.equal(invalid.status, 422);
  assert.equal((invalid.body as { error: { code: string } }).error.code, "VALIDATION_FAILED");

  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );
  const bobRead = await request(
    api,
    "GET",
    `/scans/${data<{ id: string }>(scan).id}`,
    undefined,
    bob,
  );
  assert.equal(bobRead.status, 404);
});

test("artifact endpoints list, preview, download, export OpenAPI, and enforce tenant boundaries", async () => {
  const registry = createArtifactRegistry();
  const api = createKhanectResourceApi({
    now: () => now,
    artifactRegistry: registry,
  });
  const project = await request(api, "POST", "/projects", {
    name: "Artifact Demo",
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://artifact.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Contact Intake", goal: "Create contact" },
  );
  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );

  const artifactId = "art_openapi_seed" as const;
  const spec = generateWorkflowOpenApi({
    workflowId: data<{ id: typeof artifactId }>(workflow).id as never,
    scanId: data<{ id: typeof artifactId }>(scan).id as never,
    artifactId,
    name: "Contact Intake",
    goal: "Create contact",
    startUrl: "https://artifact.test/contact",
    generatedAt: now.toISOString(),
    repoAnalysis: {
      apiHandlers: [
        {
          path: "src/routes/contact.ts",
          route: "/api/contact",
          method: "POST",
        },
      ],
    },
  });
  const artifact = registry.createArtifact({
    projectId: data<{ id: string }>(project).id as never,
    websiteId: data<{ id: string }>(website).id as never,
    workflowId: data<{ id: string }>(workflow).id as never,
    scanId: data<{ id: string }>(scan).id as never,
    ownerUserId: "usr_alice",
    type: "openapi_spec",
    content: spec,
    metadata: { operation_count: 1 },
    now: now.toISOString(),
  });

  const list = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}/artifacts`);
  assert.equal(list.status, 200);
  assert.equal((list.body as { data: Array<{ id: string }> }).data[0]?.id, artifact.id);

  const detail = await request(api, "GET", `/artifacts/${artifact.id}`);
  assert.equal(detail.status, 200);
  assert.equal(data<{ checksum: string }>(detail).checksum.startsWith("sha256:"), true);

  const preview = await request(api, "GET", `/artifacts/${artifact.id}/preview`);
  assert.equal(data<{ summary: { path_count: number } }>(preview).summary.path_count, 1);

  const download = await request(api, "GET", `/artifacts/${artifact.id}/download`);
  assert.equal(
    data<{ checksum: string }>(download).checksum,
    data<{ checksum: string }>(detail).checksum,
  );

  const openapi = await request(api, "GET", `/artifacts/${artifact.id}/openapi`);
  assert.equal(data<{ openapi: string }>(openapi).openapi, "3.1.0");

  const bobDetail = await request(api, "GET", `/artifacts/${artifact.id}`, undefined, bob);
  assert.equal(bobDetail.status, 404);
});

test("local-only mock worker dev endpoint generates scan artifacts and report evidence", async () => {
  const disabledApi = createKhanectResourceApi({ now: () => now });
  const api = createKhanectResourceApi({
    now: () => now,
    enableLocalMockWorkerEndpoint: true,
  });
  const localHeaders = { ...auth, host: "127.0.0.1:5173" };
  const project = await request(api, "POST", "/projects", { name: "Acme CRM" });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Acme CRM",
    url: "https://acme-crm.example/leads/new",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    {
      name: "Acme CRM Lead Handoff",
      goal: "Create a qualified lead handoff for sales.",
      entities: ["lead"],
    },
  );
  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );

  const disabled = await request(
    disabledApi,
    "POST",
    `/dev/mock-worker/scans/${data<{ id: string }>(scan).id}/run`,
    {},
    localHeaders,
  );
  assert.equal(disabled.status, 403);

  const nonLocal = await request(
    api,
    "POST",
    `/dev/mock-worker/scans/${data<{ id: string }>(scan).id}/run`,
    {},
  );
  assert.equal(nonLocal.status, 403);

  const forwardedOnly = await request(
    api,
    "POST",
    `/dev/mock-worker/scans/${data<{ id: string }>(scan).id}/run`,
    {},
    { ...auth, "x-forwarded-host": "127.0.0.1:5173" },
  );
  assert.equal(forwardedOnly.status, 403);

  const run = await request(
    api,
    "POST",
    `/dev/mock-worker/scans/${data<{ id: string }>(scan).id}/run`,
    {},
    localHeaders,
  );
  assert.equal(run.status, 200);
  assert.equal(data<{ mode: string; artifact_count: number }>(run).mode, "local_mock_only");
  assert.equal(data<{ artifact_count: number }>(run).artifact_count, 5);

  const artifacts = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}/artifacts`);
  assert.equal(artifacts.status, 200);
  assert.deepEqual(
    (artifacts.body as { data: Array<{ type: string }> }).data
      .map((artifact) => artifact.type)
      .sort(),
    ["cli_patch", "generative_ui_examples", "mcp_bundle", "openapi_spec", "readiness_report"],
  );

  const openapiArtifact = (
    artifacts.body as { data: Array<{ id: string; type: string }> }
  ).data.find((artifact) => artifact.type === "openapi_spec")!;
  const openapi = await request(api, "GET", `/artifacts/${openapiArtifact.id}/openapi`);
  assert.equal(validateGeneratedOpenApi(data(openapi)).valid, true);
  assert.equal(
    data<{ "x-khanect": { artifact_id: string } }>(openapi)["x-khanect"].artifact_id,
    openapiArtifact.id,
  );

  const mcpArtifact = (artifacts.body as { data: Array<{ id: string; type: string }> }).data.find(
    (artifact) => artifact.type === "mcp_bundle",
  )!;
  const mcp = await request(api, "GET", `/artifacts/${mcpArtifact.id}/download`);
  assert.equal(validateMcpBundle(data<{ content: never }>(mcp).content).valid, true);

  const patchArtifact = (artifacts.body as { data: Array<{ id: string; type: string }> }).data.find(
    (artifact) => artifact.type === "cli_patch",
  )!;
  const patch = await request(api, "GET", `/artifacts/${patchArtifact.id}/download`);
  assert.doesNotThrow(() => validatePatchBundle(data<{ content: unknown }>(patch).content));
  assert.match(JSON.stringify(data<{ content: unknown }>(patch).content), /safe no-op/i);

  const readiness = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}/readiness`);
  assert.equal(data<{ status: string; score: number }>(readiness).status, "partial");
  assert.equal(data<{ score: number }>(readiness).score, 80);

  const report = await request(api, "GET", `/scans/${data<{ id: string }>(scan).id}/report`);
  assert.equal(
    data<{ evidence: { artifact_counts: { cli_patch: number } } }>(report).evidence.artifact_counts
      .cli_patch,
    1,
  );
  assert.equal(JSON.stringify(report.body).includes("never persist this"), false);
});

test("scan readiness and report endpoints score same-tenant artifact evidence only", async () => {
  const registry = createArtifactRegistry();
  const api = createKhanectResourceApi({
    now: () => now,
    artifactRegistry: registry,
  });
  const project = await request(api, "POST", "/projects", {
    name: "Report Demo",
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://report.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Contact Intake", goal: "Create contact" },
  );
  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );
  const ids = {
    projectId: data<{ id: string }>(project).id as never,
    websiteId: data<{ id: string }>(website).id as never,
    workflowId: data<{ id: string }>(workflow).id as never,
    scanId: data<{ id: string }>(scan).id as never,
    ownerUserId: "usr_alice" as const,
    now: now.toISOString(),
  };

  registry.createArtifact({
    ...ids,
    type: "openapi_spec",
    content: { openapi: "3.1.0", paths: { "/contacts": {} } },
  });
  registry.createArtifact({
    ...ids,
    type: "mcp_bundle",
    content: { tools: [{ name: "crm_create_contact" }] },
  });
  registry.createArtifact({
    ...ids,
    type: "generative_ui_examples",
    content: { components: [{ component: "status_panel" }] },
  });

  const readiness = await request(api, "GET", `/scans/${ids.scanId}/readiness`);
  assert.equal(readiness.status, 200);
  assert.equal(data<{ score: number; status: string; gates: unknown[] }>(readiness).score, 60);
  assert.equal(data<{ status: string }>(readiness).status, "partial");

  const report = await request(api, "GET", `/scans/${ids.scanId}/report`);
  assert.equal(report.status, 200);
  assert.equal(
    data<{
      kind: string;
      evidence: { artifact_counts: { openapi_spec: number } };
    }>(report).kind,
    "khanect.readiness_report",
  );
  assert.equal(data<{ confidence: string }>(report).confidence, "low");
  assert.equal(
    data<{ artifacts: Array<{ preview_href: string }> }>(report).artifacts[0]?.preview_href,
    `/artifacts/${data<{ artifacts: Array<{ artifact_id: string }> }>(report).artifacts[0]?.artifact_id}/preview`,
  );
  assert.ok(
    data<{ generated_commands: string[] }>(report).generated_commands.some((command) =>
      command.includes("khanect mcp call"),
    ),
  );
  assert.equal(
    data<{ evidence: { artifact_counts: { openapi_spec: number } } }>(report).evidence
      .artifact_counts.openapi_spec,
    1,
  );

  const bobReport = await request(api, "GET", `/scans/${ids.scanId}/report`, undefined, bob);
  assert.equal(bobReport.status, 404);
});

test("hosted MCP mock endpoints publish, pause, usage, and billing with deterministic gates", async () => {
  const registry = createArtifactRegistry();
  const api = createKhanectResourceApi({
    now: () => now,
    artifactRegistry: registry,
  });
  const project = await request(api, "POST", "/projects", {
    name: "Hosted Demo",
    metadata: { billing_plan: "pro" },
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://hosted.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Contact Intake", goal: "Create contact" },
  );
  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );
  const artifact = registry.createArtifact({
    projectId: data<{ id: string }>(project).id as never,
    websiteId: data<{ id: string }>(website).id as never,
    workflowId: data<{ id: string }>(workflow).id as never,
    scanId: data<{ id: string }>(scan).id as never,
    ownerUserId: "usr_alice",
    type: "mcp_bundle",
    content: { tools: [{ name: "crm_create_contact" }] },
    readiness: "ready_hosted",
    now: now.toISOString(),
  });

  const created = await request(api, "POST", "/mcp-servers", {
    artifact_id: artifact.id,
    scopes: ["contacts.create"],
    label: "CRM hosted mock",
  });
  assert.equal(created.status, 201);
  assert.equal(data<{ status: string; endpoint_url: string | null }>(created).status, "draft");
  assert.equal(data<{ endpoint_url: string | null }>(created).endpoint_url, null);

  const published = await request(
    api,
    "POST",
    `/mcp-servers/${data<{ id: string }>(created).id}/publish`,
    {},
  );
  assert.equal(published.status, 200);
  assert.equal(data<{ status: string; endpoint_url: string }>(published).status, "active");
  assert.equal(
    data<{ endpoint_url: string }>(published).endpoint_url,
    `https://mcp.khanect.mock/s/${data<{ id: string }>(created).id}`,
  );

  const usage = await request(api, "GET", `/mcp-servers/${data<{ id: string }>(created).id}/usage`);
  assert.equal(usage.status, 200);
  assert.equal(
    data<{ billable_calls: number; blocked_calls: number; events: unknown[] }>(usage)
      .billable_calls,
    1,
  );
  assert.equal(data<{ blocked_calls: number }>(usage).blocked_calls, 1);
  assert.equal(data<{ events: unknown[] }>(usage).events.length, 3);

  const summary = await request(api, "GET", "/usage/summary", undefined, auth, {
    project_id: data<{ id: string }>(project).id,
  });
  assert.equal(data<{ plan: { id: string }; billable_calls: number }>(summary).plan.id, "pro");
  assert.equal(data<{ billable_calls: number }>(summary).billable_calls, 1);

  const events = await request(api, "GET", "/usage/events", undefined, auth, {
    project_id: data<{ id: string }>(project).id,
  });
  assert.equal(events.status, 200);
  assert.equal(
    (events.body as { data: Array<{ mcp_server_id: string }> }).data[0]?.mcp_server_id,
    data<{ id: string }>(created).id,
  );

  const secondArtifact = registry.createArtifact({
    projectId: data<{ id: string }>(project).id as never,
    websiteId: data<{ id: string }>(website).id as never,
    workflowId: data<{ id: string }>(workflow).id as never,
    scanId: data<{ id: string }>(scan).id as never,
    ownerUserId: "usr_alice",
    type: "mcp_bundle",
    content: { tools: [{ name: "crm_update_contact" }] },
    readiness: "ready_hosted",
    now: now.toISOString(),
  });
  const secondCreated = await request(api, "POST", "/mcp-servers", {
    artifact_id: secondArtifact.id,
    scopes: ["contacts.update"],
    label: "CRM update hosted mock",
  });
  assert.equal(secondCreated.status, 201);
  const secondPublished = await request(
    api,
    "POST",
    `/mcp-servers/${data<{ id: string }>(secondCreated).id}/publish`,
    {},
  );
  assert.equal(secondPublished.status, 200);

  const pagedEvents: Array<{ id: string; mcp_server_id: string }> = [];
  let cursor: string | null = null;
  do {
    const page = await request(api, "GET", "/usage/events", undefined, auth, {
      project_id: data<{ id: string }>(project).id,
      limit: "1",
      ...(cursor ? { cursor } : {}),
    });
    assert.equal(page.status, 200);
    pagedEvents.push(...(page.body as { data: Array<{ id: string; mcp_server_id: string }> }).data);
    cursor = (page.body as { pagination: { next_cursor: string | null } }).pagination.next_cursor;
  } while (cursor);
  assert.equal(pagedEvents.length, 6);
  assert.equal(new Set(pagedEvents.map((event) => event.id)).size, 6);
  assert.deepEqual(
    new Set(pagedEvents.map((event) => event.mcp_server_id)),
    new Set([data<{ id: string }>(created).id, data<{ id: string }>(secondCreated).id]),
  );

  const billing = await request(api, "GET", "/billing/subscription", undefined, auth, {
    project_id: data<{ id: string }>(project).id,
  });
  assert.equal(
    data<{
      hosted_publish_entitled: boolean;
      latest_invoice: { status: string };
    }>(billing).hosted_publish_entitled,
    true,
  );
  assert.equal(
    data<{ latest_invoice: { status: string } }>(billing).latest_invoice.status,
    "draft",
  );

  const paused = await request(
    api,
    "POST",
    `/mcp-servers/${data<{ id: string }>(created).id}/pause`,
    {},
  );
  assert.equal(data<{ status: string; paused_at: string }>(paused).status, "paused");
  assert.equal(data<{ paused_at: string }>(paused).paused_at, now.toISOString());
});

test("hosted MCP mocks block unready publish and enforce tenant isolation", async () => {
  const registry = createArtifactRegistry();
  const api = createKhanectResourceApi({
    now: () => now,
    artifactRegistry: registry,
  });
  const project = await request(api, "POST", "/projects", {
    name: "Blocked Hosted",
    metadata: { billing_plan: "free_developer" },
  });
  const website = await request(api, "POST", "/websites", {
    project_id: data<{ id: string }>(project).id,
    name: "Site",
    url: "https://blocked-hosted.test",
  });
  const workflow = await request(
    api,
    "POST",
    `/websites/${data<{ id: string }>(website).id}/workflows`,
    { name: "Flow", goal: "Do thing" },
  );
  const scan = await request(
    api,
    "POST",
    `/workflows/${data<{ id: string }>(workflow).id}/scans`,
    {},
  );
  const artifact = registry.createArtifact({
    projectId: data<{ id: string }>(project).id as never,
    websiteId: data<{ id: string }>(website).id as never,
    workflowId: data<{ id: string }>(workflow).id as never,
    scanId: data<{ id: string }>(scan).id as never,
    ownerUserId: "usr_alice",
    type: "mcp_bundle",
    content: { tools: [{ name: "crm_create_contact" }] },
    readiness: "ready_local",
    now: now.toISOString(),
  });

  const created = await request(api, "POST", "/mcp-servers", {
    artifact_id: artifact.id,
    scopes: ["contacts.create"],
  });
  const blocked = await request(
    api,
    "POST",
    `/mcp-servers/${data<{ id: string }>(created).id}/publish`,
    {},
  );
  assert.equal(blocked.status, 403);
  assert.equal((blocked.body as { error: { code: string } }).error.code, "HOSTED_MCP_NOT_ALLOWED");

  const bobRead = await request(
    api,
    "GET",
    `/mcp-servers/${data<{ id: string }>(created).id}`,
    undefined,
    bob,
  );
  assert.equal(bobRead.status, 404);
  const bobUsage = await request(api, "GET", "/usage/events", undefined, bob, {
    project_id: data<{ id: string }>(project).id,
  });
  assert.equal(bobUsage.status, 404);
});

test("analytics and audit endpoints aggregate activation signals and preserve tenant-safe redaction", async () => {
  apiAuditSink.clear();
  const registry = createArtifactRegistry();
  const api = createKhanectResourceApi({
    now: () => now,
    artifactRegistry: registry,
  });
  const project = await request(api, "POST", "/projects", {
    name: "Analytics Demo",
    metadata: { billing_plan: "pro" },
  });
  const projectId = data<{ id: string }>(project).id;
  const website = await request(api, "POST", "/websites", {
    project_id: projectId,
    name: "Analytics Site",
    url: "https://analytics.test",
  });
  const websiteId = data<{ id: string }>(website).id;
  const repo = await request(api, "POST", `/websites/${websiteId}/repositories`, {
    provider: "github",
    repo_url: "https://github.com/acme/analytics",
  });
  assert.equal(repo.status, 201);
  const workflow = await request(api, "POST", `/websites/${websiteId}/workflows`, {
    name: "Lead intake",
    goal: "Create contact",
  });
  const workflowId = data<{ id: string }>(workflow).id;
  const scan = await request(api, "POST", `/workflows/${workflowId}/scans`, {});
  const scanId = data<{ id: string }>(scan).id;
  await request(api, "PATCH", `/workflows/${workflowId}`, {
    readiness: "ready_local",
  });
  const artifact = registry.createArtifact({
    projectId: projectId as never,
    websiteId: websiteId as never,
    workflowId: workflowId as never,
    scanId: scanId as never,
    ownerUserId: "usr_alice",
    type: "mcp_bundle",
    content: { tools: [{ name: "crm_create_contact" }] },
    readiness: "ready_hosted",
    now: now.toISOString(),
  });
  const created = await request(api, "POST", "/mcp-servers", {
    artifact_id: artifact.id,
    scopes: ["contacts.create"],
    label: "Analytics hosted mock",
  });
  await request(api, "POST", `/mcp-servers/${data<{ id: string }>(created).id}/publish`, {});
  apiAuditSink.write({
    actorUserId: "usr_alice",
    projectId: projectId as never,
    websiteId: websiteId as never,
    resourceType: "support_trace",
    resourceId: "req_secret",
    action: "support.trace_viewed",
    severity: "warning",
    requestId: "req_secret",
    metadata: { api_key: "sk_live_should_redact", note: "safe" },
    now,
  });

  const analytics = await request(api, "GET", "/analytics/activation", undefined, auth, {
    project_id: projectId,
  });
  assert.equal(analytics.status, 200);
  const metrics = data<{
    metrics: Array<{ label: string; value: number }>;
    hosted_usage: { billable_calls: number };
    support_signals: { policy_blocked_calls: number; request_ids: string[] };
  }>(analytics);
  assert.equal(metrics.metrics.find((metric) => metric.label === "Connected websites")?.value, 1);
  assert.equal(metrics.metrics.find((metric) => metric.label === "Linked repositories")?.value, 1);
  assert.equal(metrics.hosted_usage.billable_calls, 1);
  assert.equal(metrics.support_signals.policy_blocked_calls, 1);
  assert.ok(metrics.support_signals.request_ids.includes("req_test"));

  const funnel = await request(api, "GET", "/analytics/funnel", undefined, auth, {
    project_id: projectId,
  });
  assert.equal(
    data<{ stages: Array<{ id: string; count: number }> }>(funnel).stages.find(
      (stage) => stage.id === "hosted_publish",
    )?.count,
    1,
  );

  const audit = await request(api, "GET", "/audit/events", undefined, auth, {
    project_id: projectId,
    action: "support.trace_viewed",
  });
  assert.equal(audit.status, 200);
  const event = (
    audit.body as {
      data: Array<{
        action: string;
        metadata: Record<string, unknown>;
        request_id: string;
      }>;
    }
  ).data[0];
  assert.equal(event?.action, "support.trace_viewed");
  assert.equal(event?.metadata.api_key, "[REDACTED]");
  assert.equal(event?.metadata.note, "safe");

  const bobAudit = await request(api, "GET", "/audit/events", undefined, bob, {
    project_id: projectId,
  });
  assert.equal(bobAudit.status, 404);
});
