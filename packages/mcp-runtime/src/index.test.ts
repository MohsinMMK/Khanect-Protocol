import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  describeWorkspace,
  invokeRuntimeTool,
  listRuntimeTools,
  loadMcpRuntimeBundle,
  validateRuntimeBundle,
} from "./index.js";

const bundle = {
  kind: "khanect.mcp_bundle",
  version: "v1",
  manifest: { name: "demo", tool_count: 3 },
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
    {
      name: "crm_send_message",
      title: "Send message",
      description: "Send message",
      version: "1.0.0",
      input_schema: { type: "object" },
      output_schema: { type: "object" },
      required_scopes: ["messages.send"],
      side_effect: "send_message",
      confirmation_required: true,
      readiness: "ready_local",
      x_khanect: {
        workflow_id: "wf_demo",
        scan_id: "scan_demo",
        mcp_artifact_id: "art_mcp_demo",
      },
    },
    {
      name: "crm_delete_contact",
      title: "Delete contact",
      description: "Delete contact",
      version: "1.0.0",
      input_schema: { type: "object" },
      output_schema: { type: "object" },
      required_scopes: ["contacts.delete"],
      side_effect: "delete_record",
      confirmation_required: true,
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

test("@khanect/mcp-runtime exposes mock-safe ready runtime descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/mcp-runtime");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("runtime validates bundle and lists safe tool summaries", () => {
  const runtimeBundle = validateRuntimeBundle(bundle);
  const tools = listRuntimeTools(runtimeBundle);

  assert.deepEqual(
    tools.map((tool) => tool.name),
    ["crm_lookup_contact", "crm_send_message", "crm_delete_contact"],
  );
  assert.equal(tools[1]!.confirmation_required, true);
  assert.deepEqual(tools[0]!.required_scopes, ["contacts.read"]);
});

test("runtime returns mock invocation envelope for safe tool", async () => {
  const runtimeBundle = await loadMcpRuntimeBundle({ bundle });
  const envelope = await invokeRuntimeTool(runtimeBundle, {
    toolName: "crm_lookup_contact",
    input: { email: "a@example.com" },
    requestId: "req_demo",
    now: new Date("2026-05-26T00:00:00.000Z"),
  });

  assert.equal(envelope.status, "success");
  assert.equal(envelope.meta.tool, "crm_lookup_contact");
  assert.equal(envelope.meta.workflow_id, "wf_demo");
  assert.equal(envelope.data?.input_hash, "7f777fc16f227ee6");
});

test("runtime requires confirmation for risky side effects and blocks destructive beta actions", async () => {
  const runtimeBundle = await loadMcpRuntimeBundle({ bundle });
  const needsConfirmation = await invokeRuntimeTool(runtimeBundle, {
    toolName: "crm_send_message",
    input: { body: "hello" },
    requestId: "req_confirm",
  });
  const confirmed = await invokeRuntimeTool(runtimeBundle, {
    toolName: "crm_send_message",
    input: { body: "hello" },
    confirmed: true,
    requestId: "req_confirmed",
  });
  const blocked = await invokeRuntimeTool(runtimeBundle, {
    toolName: "crm_delete_contact",
    input: {},
    confirmed: true,
    requestId: "req_blocked",
  });

  assert.equal(needsConfirmation.status, "needs_confirmation");
  assert.equal(needsConfirmation.error?.code, "CONFIRMATION_REQUIRED");
  assert.equal(confirmed.status, "success");
  assert.equal(blocked.status, "error");
  assert.equal(blocked.error?.code, "POLICY_BLOCKED");
});

test("runtime rejects sensitive mock input keys", async () => {
  const runtimeBundle = await loadMcpRuntimeBundle({ bundle });

  await assert.rejects(
    () =>
      invokeRuntimeTool(runtimeBundle, {
        toolName: "crm_lookup_contact",
        input: { access_token: "mock_token_should_not_persist" },
      }),
    { code: "UNSAFE_INPUT" },
  );
});
