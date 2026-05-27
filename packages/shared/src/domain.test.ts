import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  SchemaValidationError,
  createMockId,
  deserializeEntity,
  parseKhanectId,
  serializeEntity,
  validateEntity,
  validateSafeMetadata,
  type Project,
} from "./index.js";

const now = "2026-05-26T00:00:00.000Z";

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: createMockId("project", "alpha"),
    owner_user_id: createMockId("user", "owner"),
    workspace_id: null,
    name: "Example CRM",
    slug: "example-crm",
    status: "active",
    default_website_id: null,
    metadata: { plan: "beta" },
    created_at: now,
    updated_at: now,
    deleted_at: null,
    ...overrides,
  };
}

test("@khanect/shared exposes mock-safe workspace descriptor", async () => {
  const { describeWorkspace } = await import("./index.js");
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/shared");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("validates required ID prefixes", () => {
  assert.equal(parseKhanectId("user", "usr_123"), "usr_123");
  assert.throws(() => parseKhanectId("project", "usr_123"), /expected prefix proj_/);
});

test("validates required fields and status unions", () => {
  assert.equal(validateEntity("projects", project()).status, "active");
  assert.throws(
    () => validateEntity("projects", project({ status: "pending" as Project["status"] })),
    (error) =>
      error instanceof SchemaValidationError &&
      error.issues.some((issue) => issue.includes("status must be one of")),
  );
});

test("rejects secret-like metadata keys and values", () => {
  assert.doesNotThrow(() => validateSafeMetadata({ framework: "nextjs", hints: ["safe"] }));
  assert.throws(
    () => validateSafeMetadata({ api_token: "redacted" }),
    (error) =>
      error instanceof SchemaValidationError &&
      error.issues.some((issue) => issue.includes("secret-like key")),
  );
  assert.throws(
    () => validateSafeMetadata({ header: "Bearer abc.def.ghi" }),
    (error) =>
      error instanceof SchemaValidationError &&
      error.issues.some((issue) => issue.includes("raw secret")),
  );
});

test("round-trips entity serialization through validation", () => {
  const original = project();
  const serialized = serializeEntity("projects", original);
  const parsed = deserializeEntity("projects", serialized);

  assert.deepEqual(parsed, original);
});
