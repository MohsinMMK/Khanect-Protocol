import { createMockId, type KhanectId } from "@khanect/shared";

export const BILLING_DESCRIPTOR = {
  name: "@khanect/billing",
  summary: "deterministic hosted MCP usage and billing mocks",
  layer: "control-plane package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof BILLING_DESCRIPTOR;

export type BillingPlanId = "free_developer" | "pro" | "growth_enterprise";
export type UsageOutcome = "success" | "failure" | "policy_blocked" | "rate_limited";
export type UsageLimitStatus = "ok" | "warning" | "exceeded";

export interface BillingPlan {
  id: BillingPlanId;
  name: string;
  hostedPublishAllowed: boolean;
  includedHostedCalls: number;
  alertThresholdRatio: number;
  overageUnitCents: number;
  maxHostedServers: number;
}

export interface HostedUsageEvent {
  id: KhanectId<"usageEvent">;
  project_id: KhanectId<"project">;
  website_id: KhanectId<"website">;
  workflow_id: KhanectId<"workflow">;
  mcp_server_id: KhanectId<"mcpServer">;
  tool_name: string;
  outcome: UsageOutcome;
  policy_status: "allowed" | "blocked";
  billable: boolean;
  duration_ms: number;
  request_id: string;
  occurred_at: string;
}

export interface UsageSummary {
  project_id: KhanectId<"project">;
  plan: BillingPlan;
  period_start: string;
  period_end: string;
  attempted_calls: number;
  billable_calls: number;
  successful_calls: number;
  failed_calls: number;
  blocked_calls: number;
  remaining_included_calls: number;
  overage_calls: number;
  limit_status: UsageLimitStatus;
  overage_risk: boolean;
}

export interface BillingInvoiceSummary {
  id: string;
  status: "draft" | "open" | "paid";
  currency: "usd";
  subtotal_cents: number;
  overage_cents: number;
  total_cents: number;
}

export interface BillingSubscriptionMock {
  id: KhanectId<"billingAccount">;
  project_id: KhanectId<"project">;
  plan: BillingPlan;
  status: "mock_active" | "mock_blocked";
  hosted_publish_entitled: boolean;
  period_start: string;
  period_end: string;
  usage: UsageSummary;
  latest_invoice: BillingInvoiceSummary;
}

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "free_developer",
    name: "Free Developer",
    hostedPublishAllowed: false,
    includedHostedCalls: 0,
    alertThresholdRatio: 1,
    overageUnitCents: 0,
    maxHostedServers: 0,
  },
  {
    id: "pro",
    name: "Pro",
    hostedPublishAllowed: true,
    includedHostedCalls: 1000,
    alertThresholdRatio: 0.8,
    overageUnitCents: 2,
    maxHostedServers: 5,
  },
  {
    id: "growth_enterprise",
    name: "Growth / Enterprise",
    hostedPublishAllowed: true,
    includedHostedCalls: 10000,
    alertThresholdRatio: 0.85,
    overageUnitCents: 1,
    maxHostedServers: 50,
  },
] as const;

export function describeWorkspace(): KhanectDescriptor {
  return BILLING_DESCRIPTOR;
}

export function getBillingPlan(planId: BillingPlanId = "pro"): BillingPlan {
  const plan = BILLING_PLANS.find((candidate) => candidate.id === planId);
  if (!plan) return BILLING_PLANS[1]!;
  return plan;
}

export function evaluateHostedPublishEntitlement(
  plan: BillingPlan,
  activeHostedServerCount = 0,
): { allowed: boolean; reason: string } {
  if (!plan.hostedPublishAllowed)
    return { allowed: false, reason: "Plan does not include hosted MCP publish." };
  if (activeHostedServerCount >= plan.maxHostedServers)
    return { allowed: false, reason: "Hosted MCP server limit reached." };
  return { allowed: true, reason: "Plan allows hosted MCP publish." };
}

export function createMockUsageEvent(input: {
  sequence: number;
  project_id: KhanectId<"project">;
  website_id: KhanectId<"website">;
  workflow_id: KhanectId<"workflow">;
  mcp_server_id: KhanectId<"mcpServer">;
  tool_name: string;
  outcome?: UsageOutcome;
  request_id?: string;
  occurred_at?: string;
  duration_ms?: number;
}): HostedUsageEvent {
  const outcome = input.outcome ?? "success";
  const policyBlocked = outcome === "policy_blocked" || outcome === "rate_limited";
  const serverSuffix = input.mcp_server_id.replace(/^mcp_/, "");
  return {
    id: createMockId("usageEvent", `${serverSuffix}_${input.sequence}`),
    project_id: input.project_id,
    website_id: input.website_id,
    workflow_id: input.workflow_id,
    mcp_server_id: input.mcp_server_id,
    tool_name: input.tool_name,
    outcome,
    policy_status: policyBlocked ? "blocked" : "allowed",
    billable: outcome === "success",
    duration_ms: input.duration_ms ?? 120 + input.sequence,
    request_id: input.request_id ?? `req_usage_${input.sequence}`,
    occurred_at: input.occurred_at ?? "2026-05-26T00:00:00.000Z",
  };
}

export function summarizeUsage(input: {
  project_id: KhanectId<"project">;
  plan?: BillingPlan;
  events?: readonly HostedUsageEvent[];
  period_start?: string;
  period_end?: string;
}): UsageSummary {
  const plan = input.plan ?? getBillingPlan("pro");
  const events = input.events ?? [];
  const billable = events.filter((event) => event.billable).length;
  const attempted = events.length;
  const successful = events.filter((event) => event.outcome === "success").length;
  const blocked = events.filter((event) => event.policy_status === "blocked").length;
  const failed = events.filter((event) => event.outcome === "failure").length;
  const remaining = Math.max(plan.includedHostedCalls - billable, 0);
  const overage = Math.max(billable - plan.includedHostedCalls, 0);
  const threshold = Math.floor(plan.includedHostedCalls * plan.alertThresholdRatio);
  const limitStatus: UsageLimitStatus =
    overage > 0
      ? "exceeded"
      : billable >= threshold && plan.includedHostedCalls > 0
        ? "warning"
        : "ok";
  return {
    project_id: input.project_id,
    plan,
    period_start: input.period_start ?? "2026-05-01T00:00:00.000Z",
    period_end: input.period_end ?? "2026-06-01T00:00:00.000Z",
    attempted_calls: attempted,
    billable_calls: billable,
    successful_calls: successful,
    failed_calls: failed,
    blocked_calls: blocked,
    remaining_included_calls: remaining,
    overage_calls: overage,
    limit_status: limitStatus,
    overage_risk: limitStatus !== "ok",
  };
}

export function createBillingSubscriptionMock(input: {
  project_id: KhanectId<"project">;
  plan?: BillingPlan;
  events?: readonly HostedUsageEvent[];
  period_start?: string;
  period_end?: string;
}): BillingSubscriptionMock {
  const plan = input.plan ?? getBillingPlan("pro");
  const usage = summarizeUsage({ ...input, plan });
  const overageCents = usage.overage_calls * plan.overageUnitCents;
  return {
    id: createMockId("billingAccount", `${input.project_id.replace(/^proj_/, "")}_${plan.id}`),
    project_id: input.project_id,
    plan,
    status: plan.hostedPublishAllowed ? "mock_active" : "mock_blocked",
    hosted_publish_entitled: plan.hostedPublishAllowed,
    period_start: usage.period_start,
    period_end: usage.period_end,
    usage,
    latest_invoice: {
      id: `inv_mock_${input.project_id}_${plan.id}`,
      status: "draft",
      currency: "usd",
      subtotal_cents: 0,
      overage_cents: overageCents,
      total_cents: overageCents,
    },
  };
}
