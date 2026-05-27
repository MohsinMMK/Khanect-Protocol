import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { generateWorkflowOpenApi, validateGeneratedOpenApi } from "./openapi.js";

const input = {
  workflowId: "wf_contacts" as const,
  scanId: "scan_contacts" as const,
  artifactId: "art_openapi_contacts" as const,
  name: "Contact Intake",
  goal: "Create qualified CRM contact",
  startUrl: "https://crm.example.test/contacts/new",
  generatedAt: "2026-05-26T00:00:00.000Z",
  confidence: 0.86,
  requiredScopes: ["contacts.create"],
  urlEvidence: {
    title: "New contact",
    forms: [
      {
        selector: "form#contact",
        method: "POST",
        action: "/contacts",
        inputs: [
          { name: "email", type: "email", label: "Email" },
          { name: "api_token", type: "hidden", label: "API token", redacted: true },
        ],
      },
    ],
    evidence: [
      {
        kind: "form",
        source: "https://crm.example.test/contacts/new",
        selector: "form#contact",
        confidence: "high",
      },
    ],
  },
  repoAnalysis: {
    apiHandlers: [
      {
        path: "src/routes/contacts.ts",
        route: "/api/contacts",
        method: "POST",
        symbol: "createContact",
        confidence: "high",
      },
    ],
    evidence: [
      {
        kind: "api_handler",
        source: "src/routes/contacts.ts",
        confidence: "high",
        detail: "POST /api/contacts",
      },
    ],
  },
};

test("OpenAPI generator emits valid spec with x-khanect metadata and evidence refs", () => {
  const document = generateWorkflowOpenApi(input);
  const validation = validateGeneratedOpenApi(document);

  assert.equal(validation.valid, true, validation.issues.join(", "));
  assert.equal(document.openapi, "3.1.0");
  assert.equal((document["x-khanect"] as { workflow_id: string }).workflow_id, "wf_contacts");
  assert.equal((document["x-khanect"] as { confidence: number }).confidence, 0.86);

  const operation = (
    (document.paths as Record<string, unknown>)["/api/contacts"] as Record<string, unknown>
  ).post as Record<string, unknown>;
  assert.equal(operation.operationId, "createcontact_post_api_contacts");
  assert.deepEqual((operation["x-khanect"] as { required_scopes: string[] }).required_scopes, [
    "contacts.create",
  ]);
  assert.ok(
    (operation["x-khanect"] as { evidence_refs: string[] }).evidence_refs.some((ref) =>
      ref.includes("src/routes/contacts.ts"),
    ),
  );
});

test("OpenAPI validator catches missing metadata", () => {
  const validation = validateGeneratedOpenApi({
    openapi: "3.1.0",
    info: { title: "Bad", version: "v1" },
    paths: { "/x": { get: { operationId: "x" } } },
  });

  assert.equal(validation.valid, false);
  assert.ok(validation.issues.some((issue) => issue.includes("x-khanect")));
});
