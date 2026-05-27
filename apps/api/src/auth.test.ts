import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { AuthError } from "@khanect/auth";
import {
  apiAuditSink,
  apiAuthErrorResponse,
  requireApiAuth,
  requireOwnedResource,
} from "./auth.js";

test("@khanect/api validates API auth and writes redacted audit session event", () => {
  apiAuditSink.clear();
  const result = requireApiAuth({
    headers: { authorization: "Bearer mock_alice" },
    requestId: "req_api_1",
    now: new Date("2026-05-26T00:00:00.000Z"),
  });

  assert.equal(result.context.ownerUserId, "usr_alice");
  assert.equal(result.audit.action, "auth.session.validated");
  assert.equal(result.audit.metadata.token, "[REDACTED]");
  assert.equal(apiAuditSink.list().length, 1);
});

test("@khanect/api allows same-tenant resources and audits denied cross-tenant access", () => {
  apiAuditSink.clear();
  const request = {
    headers: { authorization: "Bearer mock_alice" },
    requestId: "req_api_2",
    now: new Date("2026-05-26T00:00:00.000Z"),
  };
  const allowed = requireOwnedResource(
    request,
    { owner_user_id: "usr_alice", project_id: "proj_1" },
    "project.read",
  );
  assert.equal(allowed.resource.project_id, "proj_1");

  assert.throws(
    () =>
      requireOwnedResource(
        request,
        { owner_user_id: "usr_bob", project_id: "proj_2" },
        "project.read",
      ),
    (error) => error instanceof AuthError && error.code === "FORBIDDEN",
  );

  const events = apiAuditSink.list();
  assert.equal(
    events.some((event) => event.metadata.outcome === "denied"),
    true,
  );
});

test("@khanect/api maps auth errors to documented API error responses", () => {
  const response = apiAuthErrorResponse(
    new AuthError("AUTH_REQUIRED", "Authentication required.", 401, { token: "mock_alice" }),
  );

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "AUTH_REQUIRED");
  assert.equal(response.body.error.metadata.token, "[REDACTED]");
});
