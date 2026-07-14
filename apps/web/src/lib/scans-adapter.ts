import type { ReadinessStatus, ScanStage, ScanStatus } from "@khanect/shared";

export interface ScanRecord {
  id: string;
  project_id: string;
  website_id: string;
  workflow_id: string;
  owner_user_id: string;
  repository_id?: string | null;
  status: ScanStatus;
  stage: ScanStage;
  readiness: ReadinessStatus;
  mode: "full" | "quick" | "rerun" | "verification_only";
  priority: "low" | "normal" | "high";
  progress: Record<string, unknown>;
  failure?: Record<string, unknown> | null;
  retry_count: number;
  source_scan_id?: string | null;
  worker_id?: string | null;
  request_id?: string | null;
  metadata: Record<string, unknown>;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScanEventRecord {
  id: string;
  scan_id: string;
  project_id: string;
  website_id: string;
  workflow_id: string;
  stage: ScanStage;
  level: "debug" | "info" | "warning" | "error";
  event_type: string;
  message: string;
  metadata: Record<string, unknown>;
  retry_count: number;
  request_id?: string | null;
  created_at: string;
}

export interface ScanRunPayload {
  mode: "full" | "quick" | "rerun" | "verification_only";
  priority: "low" | "normal" | "high";
  metadata: Record<string, unknown>;
}

export interface MockWorkerRunRecord {
  mode: "local_mock_only";
  scan: ScanRecord;
  readiness: {
    status: ReadinessStatus;
    score?: number;
  };
  artifact_count: number;
  artifact_types: string[];
  artifact_ids: string[];
}

export interface MockWorkerRunSummary {
  artifactCountLabel: string;
  readinessLabel: ReadinessStatus;
  openApiReady: boolean;
  mcpReady: boolean;
  patchReady: boolean;
}

export interface ResourceScansAdapterOptions {
  baseUrl: string;
  workflowId: string;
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

export function createScanRunPayload(
  source: string,
  priority: ScanRunPayload["priority"] = "normal",
): ScanRunPayload {
  return {
    mode: "quick",
    priority,
    metadata: {
      source,
      mock_safe: true,
    },
  };
}

export function summarizeMockWorkerRun(run: MockWorkerRunRecord): MockWorkerRunSummary {
  const artifactTypes = new Set(run.artifact_types);

  return {
    artifactCountLabel: `${run.artifact_count} artifacts`,
    readinessLabel: run.readiness.status,
    openApiReady: artifactTypes.has("openapi_spec"),
    mcpReady: artifactTypes.has("mcp_bundle"),
    patchReady: artifactTypes.has("cli_patch"),
  };
}

export function createResourceScansAdapter(options: ResourceScansAdapterOptions) {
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
    async listScans() {
      const envelope = await request<ResourceListEnvelope<ScanRecord>>(
        `/workflows/${options.workflowId}/scans`,
      );
      return envelope.data;
    },
    async createScan(input: ScanRunPayload) {
      const envelope = await request<ResourceEnvelope<ScanRecord>>(
        `/workflows/${options.workflowId}/scans`,
        {
          method: "POST",
          body: JSON.stringify(input),
        },
      );
      return envelope.data;
    },
    async getScan(id: string) {
      const envelope = await request<ResourceEnvelope<ScanRecord>>(`/scans/${id}`);
      return envelope.data;
    },
    async listEvents(id: string) {
      const envelope = await request<ResourceListEnvelope<ScanEventRecord>>(`/scans/${id}/events`);
      return envelope.data;
    },
    async rerunScan(id: string, priority: ScanRunPayload["priority"] = "normal") {
      const envelope = await request<ResourceEnvelope<ScanRecord>>(`/scans/${id}/rerun`, {
        method: "POST",
        body: JSON.stringify({ priority }),
      });
      return envelope.data;
    },
    async runLocalMockWorker(id: string) {
      const envelope = await request<ResourceEnvelope<MockWorkerRunRecord>>(
        `/dev/mock-worker/scans/${id}/run`,
        {
          method: "POST",
          body: JSON.stringify({}),
          headers: {
            host: "127.0.0.1:5173",
          },
        },
      );
      return envelope.data;
    },
  };
}
