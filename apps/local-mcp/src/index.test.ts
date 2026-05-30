import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  createLocalMcpServer,
  describeWorkspace,
  listLocalMcpTools,
  runLocalMcpTool,
} from "./index.js";

const bundle = {
  kind: "khanect.mcp_bundle",
  version: "v1",
  manifest: { name: "demo", tool_count: 1 },
  tools: [
    {
      name: "crm_lookup_contact",
      title: "Lookup contact",
      description: "Read contact",
      version: "1.0.0",
      input_schema: { type: "object" },
      output_schema: { type: "object" },
      required_scopes: ["contacts.read"],
      side_effect: "read_only",
      confirmation_required: false,
      readiness: "ready_local",
      x_khanect: {
        workflow_id: "wf_demo",
        scan_id: "scan_demo",
        mcp_artifact_id: "art_mcp_demo",
      },
    },
  ],
  policy_config: { beta_destructive_actions_blocked: true },
  x_khanect: { workflow_id: "wf_demo" },
} as const;

test("@khanect/local-mcp exposes ready mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/local-mcp");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("local MCP facade lists and invokes bundle tools", async () => {
  const tools = await listLocalMcpTools({ bundle });
  const envelope = await runLocalMcpTool(
    { bundle },
    {
      toolName: "crm_lookup_contact",
      input: { email: "a@example.com" },
      requestId: "req_local",
    },
  );

  assert.deepEqual(
    tools.map((tool) => tool.name),
    ["crm_lookup_contact"],
  );
  assert.equal(envelope.status, "success");
  assert.equal(envelope.meta.mock, true);
});

test("local MCP facade creates the SDK-backed stdio server", async () => {
  const localServer = await createLocalMcpServer({ bundle });

  assert.equal(typeof localServer.server.connect, "function");
  assert.deepEqual(
    localServer.tools.map((tool) => tool.name),
    ["crm_lookup_contact"],
  );
});
