import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  createGenerativeUiArtifact,
  createGenerativeUiExample,
  describeWorkspace,
  validateGenerativeUiArtifact,
} from "./index.js";

const readTool = {
  name: "crm_find_contact",
  title: "Find contact",
  description: "Finds a contact.",
  side_effect: "read_only",
  confirmation_required: false,
  required_scopes: ["contacts.read"],
  readiness: "ready_hosted" as const,
  x_khanect: { workflow_id: "wf_demo", scan_id: "scan_demo" },
};

const sendTool = {
  name: "crm_send_message",
  title: "Send message",
  description: "Sends a customer message.",
  side_effect: "send_message",
  confirmation_required: true,
  required_scopes: ["messages.send"],
  readiness: "ready_hosted" as const,
};

test("@khanect/generative-ui exposes mock-safe ready descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/generative-ui");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("generative UI examples include schemas, safe props, and policy metadata", () => {
  const preview = createGenerativeUiExample(readTool);
  const confirm = createGenerativeUiExample(sendTool);

  assert.equal(preview.component, "record_card");
  assert.equal(preview.schema.type, "object");
  assert.deepEqual(preview.policy.required_scopes, ["contacts.read"]);
  assert.equal(preview.policy.confirmation_required, false);
  assert.equal(preview.x_khanect.workflow_id, "wf_demo");
  assert.equal(typeof preview.fallback_text, "string");
  assert.equal(typeof preview.accessibility.hint, "string");

  assert.equal(confirm.component, "confirmation");
  assert.equal(confirm.policy.side_effect, "send_message");
  assert.equal(confirm.policy.confirmation_required, true);
  assert.equal(typeof confirm.example_props.fallback_text, "string");
  assert.equal(Array.isArray(confirm.example_props.actions), true);
});

test("generative UI artifact validates schema requirements and risky policy metadata", () => {
  const artifact = createGenerativeUiArtifact([readTool, sendTool]);

  assert.equal(artifact.kind, "khanect.generative_ui_examples");
  assert.equal(artifact.components.length, 2);
  assert.equal(
    artifact.components.find((component) => component.policy.tool_name === "crm_send_message")
      ?.policy.confirmation_required,
    true,
  );
  assert.deepEqual(validateGenerativeUiArtifact(artifact), { valid: true, issues: [] });

  const invalid = createGenerativeUiArtifact([{ ...sendTool, confirmation_required: false }]);
  assert.deepEqual(validateGenerativeUiArtifact(invalid), {
    valid: false,
    issues: ["crm_send_message risky side effect requires confirmation metadata"],
  });
});
