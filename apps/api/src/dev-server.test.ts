import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "vite-plus/test";
import {
  createApiDevServer,
  handleApiDevRequest,
  resolveApiDevServerConfig,
} from "./dev-server.js";

function parseJson(response: { body: string }): Record<string, unknown> {
  return JSON.parse(response.body) as Record<string, unknown>;
}

const jsonHeaders = { "content-type": "application/json" };

async function closeServer(server: ReturnType<typeof createApiDevServer>) {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}

test("API dev server resolves localhost defaults", () => {
  assert.deepEqual(resolveApiDevServerConfig({}), { host: "127.0.0.1", port: 4310 });
});

test("API dev server rejects public hosts", () => {
  assert.throws(
    () => resolveApiDevServerConfig({ KHANECT_API_HOST: "0.0.0.0" }),
    /only supports localhost hosts/,
  );
});

test("API dev server exposes mock-safe health and descriptor routes", async () => {
  const health = await handleApiDevRequest({ method: "GET", url: "/health" });
  const descriptor = await handleApiDevRequest({ method: "GET", url: "/api/descriptor" });

  assert.equal(health.statusCode, 200);
  assert.equal(parseJson(health).mockSafe, true);
  assert.equal(descriptor.statusCode, 200);
  assert.equal(parseJson(descriptor).name, "@khanect/api");
});

test("API dev server keeps demo route mock-only", async () => {
  const response = await handleApiDevRequest({ method: "GET", url: "/api/demo" });
  const body = parseJson(response);

  assert.equal(response.statusCode, 200);
  assert.equal((body.safety as Record<string, unknown>).localhostOnly, true);
  assert.equal((body.safety as Record<string, unknown>).mockDataOnly, true);
});

test("API dev server enforces resource origin and JSON mutation body rules", async () => {
  const hostileOrigin = await handleApiDevRequest({
    method: "POST",
    url: "/api/resources/projects",
    body: { name: "Denied" },
    headers: { ...jsonHeaders, origin: "https://evil.example" },
  });
  const textPlain = await handleApiDevRequest({
    method: "POST",
    url: "/api/resources/projects",
    body: { name: "Denied" },
    headers: { "content-type": "text/plain" },
  });
  const preflight = await handleApiDevRequest({
    method: "OPTIONS",
    url: "/api/resources/websites",
    headers: { origin: "http://localhost:5173" },
  });
  const unsupported = await handleApiDevRequest({
    method: "PUT",
    url: "/api/resources/websites",
  });

  assert.equal(hostileOrigin.statusCode, 403);
  assert.equal(parseJson(hostileOrigin).error, "origin_not_allowed");
  assert.equal(textPlain.statusCode, 415);
  assert.equal(parseJson(textPlain).error, "content_type_required");
  assert.equal(preflight.statusCode, 204);
  assert.equal(preflight.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(unsupported.statusCode, 405);
  assert.equal(unsupported.headers.allow, "GET, POST, PATCH, DELETE, OPTIONS");
  assert.deepEqual(parseJson(unsupported).allowedMethods, [
    "GET",
    "POST",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ]);
});

test("API dev server handles full local resource bridge through a live socket", async () => {
  const server = createApiDevServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/resources`;
  const suffix = `${Date.now()}_${Math.random().toString(16).slice(2)}`;

  try {
    const hostileOrigin = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: { ...jsonHeaders, origin: "https://evil.example" },
      body: JSON.stringify({ name: "Denied" }),
    });
    const textPlain = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "not-json",
    });
    const oversized = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ name: "x".repeat(1024 * 1024) }),
    });
    const project = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ name: `Socket ${suffix}` }),
    });
    const projectBody = (await project.json()) as { data: { id: string } };
    const website = await fetch(`${baseUrl}/websites`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        project_id: projectBody.data.id,
        name: `Socket site ${suffix}`,
        url: `socket-${suffix}.example.test`,
      }),
    });
    const websiteBody = (await website.json()) as {
      data: { id: string; project_id: string; deleted_at: string | null };
    };
    const list = await fetch(`${baseUrl}/websites?project_id=${projectBody.data.id}`);
    const detail = await fetch(`${baseUrl}/websites/${websiteBody.data.id}`);
    const preflight = await fetch(`${baseUrl}/websites`, {
      method: "OPTIONS",
      headers: { origin: "http://localhost:5173" },
    });
    const put = await fetch(`${baseUrl}/websites/${websiteBody.data.id}`, { method: "PUT" });
    const head = await fetch(`${baseUrl}/websites/${websiteBody.data.id}`, { method: "HEAD" });
    const archived = await fetch(`${baseUrl}/websites/${websiteBody.data.id}`, {
      method: "DELETE",
    });
    const hidden = await fetch(`${baseUrl}/websites/${websiteBody.data.id}`);
    const archivedDetail = await fetch(
      `${baseUrl}/websites/${websiteBody.data.id}?include_archived=true`,
    );
    const restored = await fetch(`${baseUrl}/websites/${websiteBody.data.id}/restore`, {
      method: "POST",
    });

    assert.equal(hostileOrigin.status, 403);
    assert.equal(((await hostileOrigin.json()) as { error: string }).error, "origin_not_allowed");
    assert.equal(textPlain.status, 415);
    assert.equal(((await textPlain.json()) as { error: string }).error, "content_type_required");
    assert.equal(oversized.status, 413);
    assert.equal(((await oversized.json()) as { error: string }).error, "payload_too_large");
    assert.equal(project.status, 201);
    assert.equal(website.status, 201);
    assert.equal(websiteBody.data.project_id, projectBody.data.id);
    assert.equal(list.status, 200);
    assert.equal(
      ((await list.json()) as { data: Array<{ id: string }> }).data.some(
        (item) => item.id === websiteBody.data.id,
      ),
      true,
    );
    assert.equal(detail.status, 200);
    assert.equal(preflight.status, 204);
    assert.equal(put.status, 405);
    assert.equal(head.status, 405);
    assert.equal(put.headers.get("allow"), "GET, POST, PATCH, DELETE, OPTIONS");
    assert.deepEqual(((await put.json()) as { allowedMethods: string[] }).allowedMethods, [
      "GET",
      "POST",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ]);
    assert.equal(archived.status, 200);
    assert.equal(hidden.status, 404);
    assert.equal(archivedDetail.status, 200);
    assert.equal(restored.status, 200);
    assert.equal(
      ((await restored.json()) as { data: { deleted_at: string | null } }).data.deleted_at,
      null,
    );
  } finally {
    await closeServer(server);
  }
});
