import type { ReadinessStatus } from "@khanect/shared";

export type HostedMcpServerStatus =
  | "draft"
  | "publishing"
  | "active"
  | "paused"
  | "failed"
  | "rolled_back"
  | "archived";

export interface HostedMcpServerRecord {
  id: string;
  project_id: string;
  website_id: string;
  workflow_id: string;
  artifact_id: string;
  active_version: string;
  endpoint_url: string | null;
  status: HostedMcpServerStatus;
  scopes: string[];
  readiness: ReadinessStatus;
  label: string;
  published_at: string | null;
  paused_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HostedMcpCreateInput {
  artifact_id: string;
  label?: string;
  scopes: string[];
}

export interface HostedMcpUsageRecord {
  project_id?: string;
  plan_id?: string;
  calls_used?: number;
  calls_limit?: number;
  usage?: {
    hosted_calls?: number;
  };
  events: Array<Record<string, unknown>>;
}

export interface HostedMcpResourceSummary {
  statusLabel: HostedMcpServerStatus;
  endpointReady: boolean;
  usageLabel: string;
  scopeLabel: string;
}

export interface ResourceMcpServersAdapterOptions {
  baseUrl: string;
  projectId: string;
  fetch?: typeof fetch;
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

function hostedCallCount(usage: HostedMcpUsageRecord): number {
  if (typeof usage.calls_used === "number") return usage.calls_used;
  if (typeof usage.usage?.hosted_calls === "number") return usage.usage.hosted_calls;
  return usage.events.length;
}

export function createHostedMcpResourceSummary(
  server: HostedMcpServerRecord,
  usage: HostedMcpUsageRecord,
): HostedMcpResourceSummary {
  const callCount = hostedCallCount(usage);

  return {
    statusLabel: server.status,
    endpointReady: Boolean(server.endpoint_url),
    usageLabel: `${callCount} hosted ${callCount === 1 ? "call" : "calls"}`,
    scopeLabel: `${server.scopes.length} ${server.scopes.length === 1 ? "scope" : "scopes"}`,
  };
}

export function createResourceMcpServersAdapter(options: ResourceMcpServersAdapterOptions) {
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
    async listServers() {
      const query = new URLSearchParams({ project_id: options.projectId });
      const envelope = await request<ResourceListEnvelope<HostedMcpServerRecord>>(
        `/mcp-servers?${query.toString()}`,
      );
      return envelope.data;
    },
    async createServer(input: HostedMcpCreateInput) {
      const envelope = await request<ResourceEnvelope<HostedMcpServerRecord>>("/mcp-servers", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return envelope.data;
    },
    async getServer(id: string) {
      const envelope = await request<ResourceEnvelope<HostedMcpServerRecord>>(`/mcp-servers/${id}`);
      return envelope.data;
    },
    async publishServer(id: string) {
      const envelope = await request<ResourceEnvelope<HostedMcpServerRecord>>(
        `/mcp-servers/${id}/publish`,
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );
      return envelope.data;
    },
    async pauseServer(id: string) {
      const envelope = await request<ResourceEnvelope<HostedMcpServerRecord>>(
        `/mcp-servers/${id}/pause`,
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );
      return envelope.data;
    },
    async getUsage(id: string) {
      const envelope = await request<ResourceEnvelope<HostedMcpUsageRecord>>(
        `/mcp-servers/${id}/usage`,
      );
      return envelope.data;
    },
  };
}
