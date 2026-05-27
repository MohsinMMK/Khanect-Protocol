import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  AuthError,
  assertTenantAccess,
  auditAuthEvent,
  authenticateRequest,
  canAccessTenantResource,
  parseMockBearerSession,
  toAuthErrorResponse,
} from "./index.js";

const now = new Date("2026-05-26T00:00:00.000Z");

test("@khanect/auth accepts mock bearer sessions and derives tenant from session", () => {
  const context = authenticateRequest({
    headers: { authorization: "Bearer mock_alice" },
    requestId: "req_1",
    now,
  });

  assert.equal(context.ownerUserId, "usr_alice");
  assert.equal(context.session.email, "alice@mock.khanect.local");
  assert.equal(context.requestId, "req_1");
});

test("@khanect/auth rejects missing, expired, and disabled sessions with documented codes", () => {
  assert.throws(
    () => parseMockBearerSession(undefined, { now }),
    (error) => error instanceof AuthError && error.code === "AUTH_REQUIRED" && error.status === 401,
  );
  assert.throws(
    () => parseMockBearerSession("Bearer mock_alice.exp_1", { now }),
    (error) =>
      error instanceof AuthError &&
      error.code === "AUTH_REQUIRED" &&
      error.auditMetadata.reason === "expired_session",
  );
  assert.throws(
    () =>
      parseMockBearerSession("Bearer mock_bob", {
        now,
        users: { bob: { id: "usr_bob", email: "bob@example.com", status: "disabled" } },
      }),
    (error) => error instanceof AuthError && error.code === "FORBIDDEN" && error.status === 403,
  );
});

test("@khanect/auth blocks cross-tenant resources and redacts error responses", () => {
  const context = authenticateRequest({
    headers: { Authorization: "Bearer mock_alice" },
    requestId: "req_2",
    now,
  });

  assert.equal(
    canAccessTenantResource(context, { owner_user_id: "usr_alice", project_id: "proj_1" }),
    true,
  );
  assert.throws(
    () =>
      assertTenantAccess(
        context,
        { owner_user_id: "usr_bob", project_id: "proj_2" },
        "project.read",
      ),
    (error) =>
      error instanceof AuthError &&
      error.code === "FORBIDDEN" &&
      error.auditMetadata.reason === "cross_tenant_denied",
  );

  const response = toAuthErrorResponse(
    new AuthError("FORBIDDEN", "Access denied.", 403, { authorization: "Bearer mock_alice" }),
  );
  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
  assert.equal(response.body.error.metadata.authorization, "[REDACTED]");

  const unknown = toAuthErrorResponse(new Error("boom"));
  assert.equal(unknown.status, 500);
  assert.equal(unknown.body.error.code, "INTERNAL_ERROR");
});

test("@khanect/auth creates redacted audit events", () => {
  const context = authenticateRequest({
    headers: { authorization: "Bearer mock_alice" },
    requestId: "req_3",
    now,
  });
  const audit = auditAuthEvent(context, {
    resourceType: "project",
    resourceId: "proj_1",
    action: "project.read",
    metadata: { sessionToken: "mock_alice", visible: "ok" },
    now,
    idSuffix: "auth_test",
  });

  assert.equal(audit.actor_user_id, "usr_alice");
  assert.equal(audit.request_id, "req_3");
  assert.equal(audit.metadata.sessionToken, "[REDACTED]");
  assert.equal(audit.metadata.visible, "ok");
});
