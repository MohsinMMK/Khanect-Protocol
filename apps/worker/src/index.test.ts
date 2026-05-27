import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { describeWorkspace } from "./index.js";

test("@khanect/worker exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/worker");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "blocked");
});
