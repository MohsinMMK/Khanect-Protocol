import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  callLocalMcpServerTool,
  createLocalMcpServer,
  describeWorkspace,
  listLocalMcpServerTools,
} from "./index.js";

const bundle = {
  kind: "khanect.mcp_bundle",
  version: "v1",
  manifest: { name: "demo", title: "Demo MCP", tool_count: 1 },
  tools: [
    {
      name: "crm_lookup_contact",
      title: "Lookup contact",
      description: "Read contact",
      version: "1.0.0",
      input_schema: {
        type: "object",
        properties: { email: { type: "string" } },
      },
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

test("@khanect/mcp-server exposes official SDK server descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/mcp-server");
  assert.equal(descriptor.readiness, "ready_local");
  assert.equal(descriptor.mockSafe, true);
});

test("creates an SDK-backed local MCP server from a runtime bundle", async () => {
  const localServer = await createLocalMcpServer({ bundle });

  assert.equal(localServer.bundle.manifest.name, "demo");
  assert.equal(typeof localServer.server.connect, "function");
  assert.deepEqual(
    localServer.tools.map((tool) => tool.name),
    ["crm_lookup_contact"],
  );
});

test("lists MCP tools and wraps runtime invocation as MCP tool result content", async () => {
  const localServer = await createLocalMcpServer({ bundle });
  const tools = listLocalMcpServerTools(localServer.bundle);
  const result = await callLocalMcpServerTool(localServer.bundle, {
    name: "crm_lookup_contact",
    arguments: { email: "a@example.com" },
    requestId: "req_mcp_server",
  });

  assert.deepEqual(
    tools.map((tool) => tool.name),
    ["crm_lookup_contact"],
  );
  assert.deepEqual(tools[0]?.inputSchema, {
    type: "object",
    properties: { email: { type: "string" } },
  });
  assert.equal(result.isError, false);
  assert.equal(result.structuredContent?.status, "success");
  const textContent = result.content[0];
  assert.equal(textContent?.type, "text");
  assert.match(textContent.text, /crm_lookup_contact/);
});
