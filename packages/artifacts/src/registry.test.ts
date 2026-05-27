import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { createArtifactRegistry } from "./index.js";

const base = {
  projectId: "proj_demo" as const,
  websiteId: "web_demo" as const,
  workflowId: "wf_demo" as const,
  scanId: "scan_demo" as const,
  ownerUserId: "usr_demo" as const,
  type: "openapi_spec" as const,
  now: "2026-05-26T00:00:00.000Z",
};

test("artifact registry creates immutable versioned metadata with preview and download content", () => {
  const registry = createArtifactRegistry();
  const content = {
    openapi: "3.1.0",
    info: { title: "Demo", version: "v1" },
    paths: { "/contacts": {} },
  };
  const artifact = registry.createArtifact({
    ...base,
    content,
    metadata: { workflow: "contacts" },
  });

  assert.equal(artifact.id.startsWith("art_openapi_spec_"), true);
  assert.equal(artifact.version, "v1");
  assert.equal(artifact.content_type, "application/vnd.oai.openapi+json");
  assert.equal(artifact.checksum.startsWith("sha256:"), true);

  content.info.title = "mutated";
  artifact.metadata.workflow = "mutated";

  const stored = registry.getArtifact(artifact.id)!;
  const preview = registry.previewArtifact(artifact.id)!;
  const download = registry.downloadArtifact(artifact.id)!;

  assert.equal((stored.metadata as { workflow: string }).workflow, "contacts");
  assert.equal(preview.summary.path_count, 1);
  assert.equal(preview.summary.operation_count, 0);
  assert.equal(JSON.stringify(preview).includes("/contacts"), false);
  assert.equal((download.content as { info: { title: string } }).info.title, "Demo");
});

test("artifact registry increments versions per scan and type", () => {
  const registry = createArtifactRegistry();
  const first = registry.createArtifact({ ...base, content: { one: true } });
  const second = registry.createArtifact({ ...base, content: { two: true } });

  assert.equal(first.version, "v1");
  assert.equal(second.version, "v2");
  assert.deepEqual(
    registry.listArtifacts({ scanId: base.scanId }).map((artifact) => artifact.id),
    [first.id, second.id],
  );
});

test("artifact registry uses MCP and generative UI content types and summaries", () => {
  const registry = createArtifactRegistry();
  const mcp = registry.createArtifact({
    ...base,
    type: "mcp_bundle",
    content: {
      kind: "khanect.mcp_bundle",
      tools: [{ name: "crm_create_contact" }],
      policy_config: {},
    },
  });
  const ui = registry.createArtifact({
    ...base,
    type: "generative_ui_examples",
    content: {
      kind: "khanect.generative_ui_examples",
      components: [{ component: "action_result" }],
    },
  });

  assert.equal(mcp.content_type, "application/vnd.khanect.mcp-bundle+json");
  assert.equal(ui.content_type, "application/vnd.khanect.generative-ui+json");
  assert.equal(registry.previewArtifact(mcp.id)!.summary.tool_count, 1);
  assert.equal(registry.previewArtifact(ui.id)!.summary.component_count, 1);
});

test("artifact registry summarizes readiness reports without raw evidence content", () => {
  const registry = createArtifactRegistry();
  const report = registry.createArtifact({
    ...base,
    type: "readiness_report",
    content: {
      kind: "khanect.readiness_report",
      status: "partial",
      score: 60,
      max_score: 100,
      blockers: ["mcp_bundle missing"],
      warnings: ["verification evidence missing"],
      evidence: { latest_events: [{ message: "raw event should not appear in preview" }] },
    },
  });

  const preview = registry.previewArtifact(report.id)!;
  assert.equal(preview.summary.kind, "readiness_report");
  assert.equal(preview.summary.score, 60);
  assert.equal(preview.summary.blocker_count, 1);
  assert.equal(JSON.stringify(preview).includes("raw event should not appear"), false);
});
