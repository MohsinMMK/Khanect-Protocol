import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  createBillingSubscriptionMock,
  createMockUsageEvent,
  describeWorkspace,
  evaluateHostedPublishEntitlement,
  getBillingPlan,
  summarizeUsage,
} from "./index.js";

test("@khanect/billing exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/billing");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("billing plans encode hosted publish entitlement and server limits", () => {
  assert.deepEqual(evaluateHostedPublishEntitlement(getBillingPlan("free_developer")), {
    allowed: false,
    reason: "Plan does not include hosted MCP publish.",
  });
  assert.deepEqual(evaluateHostedPublishEntitlement(getBillingPlan("pro"), 5), {
    allowed: false,
    reason: "Hosted MCP server limit reached.",
  });
  assert.equal(evaluateHostedPublishEntitlement(getBillingPlan("pro"), 1).allowed, true);
});

test("usage summary separates billable success from blocked and failed events", () => {
  const base = {
    project_id: "proj_demo" as const,
    website_id: "web_demo" as const,
    workflow_id: "wf_demo" as const,
    mcp_server_id: "mcp_demo" as const,
    tool_name: "crm_create_contact",
  };
  const events = [
    createMockUsageEvent({ sequence: 1, ...base, outcome: "success" }),
    createMockUsageEvent({ sequence: 2, ...base, outcome: "failure" }),
    createMockUsageEvent({ sequence: 3, ...base, outcome: "policy_blocked" }),
  ];

  const summary = summarizeUsage({ project_id: "proj_demo", plan: getBillingPlan("pro"), events });

  assert.equal(summary.attempted_calls, 3);
  assert.equal(summary.billable_calls, 1);
  assert.equal(summary.successful_calls, 1);
  assert.equal(summary.failed_calls, 1);
  assert.equal(summary.blocked_calls, 1);
  assert.equal(summary.remaining_included_calls, 999);
  assert.equal(summary.limit_status, "ok");
});

test("subscription mock includes deterministic invoice and usage limit state", () => {
  const plan = { ...getBillingPlan("pro"), includedHostedCalls: 1 };
  const event = createMockUsageEvent({
    sequence: 1,
    project_id: "proj_demo",
    website_id: "web_demo",
    workflow_id: "wf_demo",
    mcp_server_id: "mcp_demo",
    tool_name: "crm_create_contact",
  });

  const subscription = createBillingSubscriptionMock({
    project_id: "proj_demo",
    plan,
    events: [event, { ...event, id: "use_mock_2" }],
  });

  assert.equal(subscription.id, "bill_demo_pro");
  assert.equal(subscription.hosted_publish_entitled, true);
  assert.equal(subscription.usage.overage_calls, 1);
  assert.equal(subscription.usage.limit_status, "exceeded");
  assert.equal(subscription.latest_invoice.overage_cents, 2);
});
