import {
  createAnalyticsDashboardViewModel,
  createAuditLogReviewViewModel,
  type AnalyticsDashboardViewModel,
  type AuditLogReviewViewModel,
} from "../index";

export interface ResourceAdminAdapterOptions {
  baseUrl: string;
  projectId: string;
  fetch?: typeof fetch;
}

export interface AdminResourceMetric {
  label: string;
  value: number;
  status: string;
  description: string;
}

export interface AdminResourceFunnelStage {
  id: string;
  label: string;
  count: number;
  dropoff_risk: "low" | "medium" | "high";
  next_action: string;
}

export interface AdminActivationAnalyticsResource {
  project_id: string;
  generated_at: string;
  metrics: AdminResourceMetric[];
  readiness_distribution: Record<string, number>;
  hosted_usage?: Record<string, unknown>;
  support_signals: {
    failed_scans: number;
    policy_blocked_calls: number;
    request_ids: string[];
  };
}

export interface AdminFunnelResource {
  project_id: string;
  generated_at: string;
  stages: AdminResourceFunnelStage[];
}

export interface AdminAuditEventResource {
  id: string;
  action: string;
  resource_type: string;
  severity: string;
  request_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AdminUsageSummaryResource {
  billable_calls?: number;
  blocked_calls?: number;
  limit_status?: string;
}

export interface AdminBillingSubscriptionResource {
  plan?: { name?: string };
  usage?: Record<string, unknown>;
  hosted_publish_entitled?: boolean;
  latest_invoice?: Record<string, unknown>;
}

export interface AdminResourceDashboardResponses {
  analytics: AdminActivationAnalyticsResource;
  funnel: AdminFunnelResource;
  auditEvents: AdminAuditEventResource[];
  usageSummary: AdminUsageSummaryResource;
  usageEvents: Array<Record<string, unknown>>;
  billing: AdminBillingSubscriptionResource;
}

export interface AdminResourceDashboard {
  analytics: AnalyticsDashboardViewModel;
  audit: AuditLogReviewViewModel;
  billingUsageLabel: string;
  billingPlanLabel: string;
  usageEventCount: number;
}

interface ResourceEnvelope<T> {
  data: T;
}

interface ResourceListEnvelope<T> {
  data: T[];
}

function normalizeBaseUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

async function readResourceJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as unknown;

  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? JSON.stringify((body as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return body as T;
}

function projectQuery(projectId: string): string {
  return new URLSearchParams({ project_id: projectId }).toString();
}

function usageLabel(summary: AdminUsageSummaryResource): string {
  const billable = summary.billable_calls ?? 0;
  const blocked = summary.blocked_calls ?? 0;
  return `${billable} billable ${billable === 1 ? "call" : "calls"} · ${blocked} blocked`;
}

export function adminResourceDashboardFromResponses(
  responses: AdminResourceDashboardResponses,
): AdminResourceDashboard {
  return {
    analytics: createAnalyticsDashboardViewModel({
      generated_at: responses.analytics.generated_at,
      metrics: responses.analytics.metrics,
      readiness_distribution: responses.analytics.readiness_distribution,
      support_signals: responses.analytics.support_signals,
      funnel_stages: responses.funnel.stages,
    }),
    audit: createAuditLogReviewViewModel({
      events: responses.auditEvents,
      filterSummary: "Resource-backed same-tenant redacted audit events",
    }),
    billingUsageLabel: usageLabel(responses.usageSummary),
    billingPlanLabel: responses.billing.plan?.name ?? "Unknown plan",
    usageEventCount: responses.usageEvents.length,
  };
}

export function createResourceAdminAdapter(options: ResourceAdminAdapterOptions) {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const fetchImpl = options.fetch ?? fetch;

  async function request<T>(path: string, init?: RequestInit) {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...init?.headers,
      },
    });
    return readResourceJson<T>(response);
  }

  return {
    async getActivationAnalytics() {
      const envelope = await request<ResourceEnvelope<AdminActivationAnalyticsResource>>(
        `/analytics/activation?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
    async getActivationFunnel() {
      const envelope = await request<ResourceEnvelope<AdminFunnelResource>>(
        `/analytics/funnel?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
    async listAuditEvents() {
      const envelope = await request<ResourceListEnvelope<AdminAuditEventResource>>(
        `/audit/events?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
    async getUsageSummary() {
      const envelope = await request<ResourceEnvelope<AdminUsageSummaryResource>>(
        `/usage/summary?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
    async listUsageEvents() {
      const envelope = await request<ResourceListEnvelope<Record<string, unknown>>>(
        `/usage/events?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
    async getBillingSubscription() {
      const envelope = await request<ResourceEnvelope<AdminBillingSubscriptionResource>>(
        `/billing/subscription?${projectQuery(options.projectId)}`,
      );
      return envelope.data;
    },
  };
}
