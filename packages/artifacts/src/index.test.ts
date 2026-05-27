import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { createMockId } from "@khanect/shared";
import { createArtifactRegistry, describeWorkspace } from "./index.js";

test("@khanect/artifacts exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/artifacts");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("artifact registry can persist caller-provided IDs for generator lineage", () => {
  const registry = createArtifactRegistry();
  const id = createMockId("artifact", "scan_one_openapi_spec");

  const artifact = registry.createArtifact({
    id,
    projectId: createMockId("project", "one"),
    websiteId: createMockId("website", "one"),
    workflowId: createMockId("workflow", "one"),
    scanId: createMockId("scan", "one"),
    ownerUserId: createMockId("user", "alice"),
    type: "openapi_spec",
    content: { openapi: "3.1.0", info: { title: "Demo", version: "v1" }, paths: {} },
    now: "2026-05-26T00:00:00.000Z",
  });

  assert.equal(artifact.id, id);
  assert.equal(registry.getArtifact(id)?.id, id);
  assert.throws(
    () =>
      registry.createArtifact({
        id,
        projectId: createMockId("project", "one"),
        websiteId: createMockId("website", "one"),
        workflowId: createMockId("workflow", "one"),
        scanId: createMockId("scan", "one"),
        ownerUserId: createMockId("user", "alice"),
        type: "openapi_spec",
        content: { duplicate: true },
      }),
    /Artifact already exists/,
  );
});
