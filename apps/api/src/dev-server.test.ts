import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { handleApiDevRequest, resolveApiDevServerConfig } from "./dev-server.js";

function parseJson(response: { body: string }): Record<string, unknown> {
  return JSON.parse(response.body) as Record<string, unknown>;
}

test("API dev server resolves localhost defaults", () => {
  const config = resolveApiDevServerConfig({});

  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 4310);
});

test("API dev server rejects public hosts", () => {
  assert.throws(
    () => resolveApiDevServerConfig({ KHANECT_API_HOST: "0.0.0.0" }),
    /only supports localhost hosts/,
  );
});

test("API dev server exposes health route without external services", () => {
  const response = handleApiDevRequest({ method: "GET", url: "/health" });
  const body = parseJson(response);

  assert.equal(response.statusCode, 200);
  assert.equal(body.status, "ok");
  assert.equal(body.mockSafe, true);
  assert.equal(body.externalServicesRequired, false);
});

test("API dev server exposes descriptor route from package contracts", () => {
  const response = handleApiDevRequest({ method: "GET", url: "/api/descriptor" });
  const body = parseJson(response);

  assert.equal(response.statusCode, 200);
  assert.equal(body.name, "@khanect/api");
  assert.equal(body.mockSafe, true);
  assert.equal(body.readiness, "ready_local");
});

test("API dev server exposes mock-only demo route with safe local routes", () => {
  const response = handleApiDevRequest({ method: "GET", url: "/api/demo" });
  const body = parseJson(response);
  const serialized = response.body.toLowerCase();

  assert.equal(response.statusCode, 200);
  assert.equal((body.safety as Record<string, unknown>).localhostOnly, true);
  assert.equal((body.safety as Record<string, unknown>).mockDataOnly, true);
  assert.equal((body.safety as Record<string, unknown>).externalServicesRequired, false);
  assert.equal(serialized.includes("secret"), false);
});
