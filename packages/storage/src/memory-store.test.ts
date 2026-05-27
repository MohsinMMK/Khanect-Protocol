import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { createMockId, type Project, type Website } from "@khanect/shared";
import { TenantAccessError, createInMemoryKhanectStore, type TenantContext } from "./index.js";

const now = "2026-05-26T00:00:00.000Z";
const tenantA: TenantContext = {
  ownerUserId: createMockId("user", "owner-a"),
  projectId: createMockId("project", "proj-a"),
};
const tenantB: TenantContext = {
  ownerUserId: createMockId("user", "owner-b"),
  projectId: createMockId("project", "proj-b"),
};

function project(id: Project["id"], ownerUserId: Project["owner_user_id"]): Project {
  return {
    id,
    owner_user_id: ownerUserId,
    workspace_id: null,
    name: `Project ${id}`,
    slug: id,
    status: "active",
    default_website_id: null,
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function website(id: Website["id"], context: TenantContext): Website {
  return {
    id,
    project_id: context.projectId!,
    owner_user_id: context.ownerUserId,
    name: `Website ${id}`,
    url: `https://${id}.example.com`,
    normalized_host: `${id}.example.com`,
    status: "needs_setup",
    auth_required: true,
    repo_linked: false,
    latest_scan_id: null,
    readiness: "needs_setup",
    readiness_summary: { needs_setup: 1, blocked: 0, partial: 0, ready_local: 0, ready_hosted: 0 },
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

test("@khanect/storage exposes mock-safe workspace descriptor", async () => {
  const { describeWorkspace } = await import("./index.js");
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/storage");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("creates, gets, updates, lists, and deletes records inside tenant boundary", () => {
  const store = createInMemoryKhanectStore();
  const record = website(createMockId("website", "web-a"), tenantA);

  store.create(tenantA, "websites", record);
  assert.equal(store.get(tenantA, "websites", record.id)?.name, record.name);

  const updated = store.update(tenantA, "websites", record.id, { status: "connected" });
  assert.equal(updated.status, "connected");
  assert.deepEqual(
    store.list(tenantA, "websites", { filter: { status: "connected" } }).map((item) => item.id),
    [record.id],
  );
  assert.equal(store.delete(tenantA, "websites", record.id), true);
  assert.equal(store.get(tenantA, "websites", record.id), undefined);
});

test("list and get isolate records by owner/project context", () => {
  const store = createInMemoryKhanectStore();
  const a = website(createMockId("website", "web-a"), tenantA);
  const b = website(createMockId("website", "web-b"), tenantB);

  store.create(tenantA, "websites", a);
  store.create(tenantB, "websites", b);

  assert.deepEqual(
    store.list(tenantA, "websites").map((item) => item.id),
    [a.id],
  );
  assert.equal(store.get(tenantA, "websites", b.id), undefined);
});

test("cross-tenant create and update attempts are denied", () => {
  const store = createInMemoryKhanectStore();
  const aProject = project(tenantA.projectId!, tenantA.ownerUserId);

  assert.throws(() => store.create(tenantB, "projects", aProject), TenantAccessError);
  store.create(tenantA, "projects", aProject);
  assert.throws(
    () => store.update(tenantB, "projects", aProject.id, { name: "stolen" }),
    TenantAccessError,
  );
});
