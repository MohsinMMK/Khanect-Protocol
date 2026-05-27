import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { describeWorkspace } from "./index.js";

test("@khanect/api exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/api");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
  assert.equal(descriptor.auth, "mock_bearer");
  assert.equal(descriptor.tenantIsolation, "owner_user_id");
});
