import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { generateMcpBundle, validateMcpBundle, type OpenApiDocument } from "./index.js";

const openApi: OpenApiDocument = {
  openapi: "3.1.0",
  info: { title: "CRM Agent API", version: "scan_demo-v1" },
  paths: {
    "/contacts": {
      post: {
        operationId: "CRM Create Contact!",
        summary: "Create contact",
        description: "Creates a CRM contact.",
        security: [{ targetAuth: ["contacts.create"] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: {
                    type: "string",
                    format: "email",
                    description: "Contact email.",
                  },
                },
              },
            },
          },
        },
        "x-khanect": {
          workflow_id: "wf_demo",
          scan_id: "scan_demo",
          readiness: "ready_hosted",
          confidence: 0.9,
          evidence_refs: ["repo:contacts.ts"],
        },
      },
    },
    "/messages/send": {
      post: {
        operationId: "crm_send_message",
        summary: "Send message",
        description: "Send customer email message.",
        security: [{ targetAuth: ["messages.send"] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  body: { type: "string", description: "Message body." },
                },
                required: ["body"],
              },
            },
          },
        },
        "x-khanect": {
          workflow_id: "wf_demo",
          scan_id: "scan_demo",
          readiness: "ready_hosted",
        },
      },
    },
    "/contacts/{id}": {
      delete: {
        operationId: "crm_delete_contact",
        summary: "Delete contact",
        description: "Deletes a contact.",
        security: [{ targetAuth: ["contacts.delete"] }],
        "x-khanect": {
          workflow_id: "wf_demo",
          scan_id: "scan_demo",
          readiness: "ready_local",
        },
      },
    },
  },
  "x-khanect": {
    workflow_id: "wf_demo",
    scan_id: "scan_demo",
    readiness: "ready_hosted",
  },
};

test("MCP generator emits valid bundle with stable snake_case tool names and lineage", () => {
  const bundle = generateMcpBundle({
    openApi,
    openApiArtifactId: "art_openapi_demo",
    mcpArtifactId: "art_mcp_demo",
    generatedAt: "2026-05-26T00:00:00.000Z",
  });
  const names = bundle.tools.map((tool) => tool.name);

  assert.deepEqual(names, ["crm_create_contact", "crm_send_message", "crm_delete_contact"]);
  assert.equal(bundle.manifest.tool_count, 3);
  assert.equal(
    bundle.local_manifest.command,
    "khanect mcp call <tool_name> --bundle <mcp-bundle.json> --input '{}'",
  );
  assert.equal(bundle.x_khanect.openapi_artifact_id, "art_openapi_demo");
  assert.equal(bundle.x_khanect.mcp_artifact_id, "art_mcp_demo");
  assert.equal(bundle.hosted_manifest.requires_artifact_pin, true);
  assert.deepEqual(bundle.tool_map.crm_create_contact, {
    source_operation_id: "CRM Create Contact!",
    workflow_id: "wf_demo",
    artifact_id: "art_openapi_demo",
  });
  assert.deepEqual(validateMcpBundle(bundle), { valid: true, issues: [] });
});

test("MCP generator assigns side-effect envelopes, confirmations, scopes, and output schema", () => {
  const bundle = generateMcpBundle({
    openApi,
    openApiArtifactId: "art_openapi_demo",
    mcpArtifactId: "art_mcp_demo",
  });
  const create = bundle.tools.find((tool) => tool.name === "crm_create_contact")!;
  const send = bundle.tools.find((tool) => tool.name === "crm_send_message")!;
  const del = bundle.tools.find((tool) => tool.name === "crm_delete_contact")!;

  assert.equal(create.side_effect, "create_record");
  assert.equal(create.confirmation_required, false);
  assert.deepEqual(create.required_scopes, ["contacts.create"]);
  assert.deepEqual(create.output_schema.required, ["status", "meta"]);
  assert.deepEqual(
    (create.output_schema.properties as { status: { enum: string[] } }).status.enum,
    ["success", "error", "needs_confirmation", "partial"],
  );
  assert.deepEqual(
    (create.output_schema.definitions as { ToolMeta: { required: string[] } }).ToolMeta.required,
    ["tool", "request_id"],
  );

  assert.equal(send.side_effect, "send_message");
  assert.equal(send.confirmation_required, true);
  assert.deepEqual(send.required_scopes, ["messages.send"]);

  assert.equal(del.side_effect, "delete_record");
  assert.equal(del.confirmation_required, true);
  assert.deepEqual(del.required_scopes, ["contacts.delete"]);
  assert.equal(bundle.policy_config.beta_destructive_actions_blocked, true);
});

test("MCP generator keeps colliding long tool names unique and <=64 chars", () => {
  const longId =
    "Very Long Operation Name That Should Normalize And Truncate To Sixty Four Characters";
  const doc: OpenApiDocument = {
    ...openApi,
    paths: {
      "/a": {
        get: {
          operationId: longId,
          security: [{ targetAuth: ["a.read"] }],
          "x-khanect": { workflow_id: "wf_demo", scan_id: "scan_demo" },
        },
      },
      "/b": {
        get: {
          operationId: longId,
          security: [{ targetAuth: ["b.read"] }],
          "x-khanect": { workflow_id: "wf_demo", scan_id: "scan_demo" },
        },
      },
    },
  };
  const bundle = generateMcpBundle({
    openApi: doc,
    openApiArtifactId: "art_openapi_demo",
    mcpArtifactId: "art_mcp_demo",
  });

  assert.equal(bundle.tools.length, 2);
  assert.notEqual(bundle.tools[0]!.name, bundle.tools[1]!.name);
  assert.equal(
    bundle.tools.every(
      (tool) => tool.name.length <= 64 && /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(tool.name),
    ),
    true,
  );
});
