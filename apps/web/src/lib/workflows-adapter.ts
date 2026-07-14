import type { ReadinessStatus, WorkflowStatus } from "@khanect/shared";

import type { WorkflowIntakeField } from "../index";

export interface WorkflowRecord {
  id: string;
  project_id: string;
  website_id: string;
  owner_user_id: string;
  name: string;
  goal: string;
  start_url: string;
  entities: string[];
  safe_inputs: Record<string, unknown>;
  forbidden_actions: unknown[];
  success_signals: unknown[];
  auth_hints: Record<string, unknown>;
  status: WorkflowStatus;
  readiness: ReadinessStatus;
  latest_scan_id?: string | null;
  metadata: Record<string, unknown>;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkflowInput {
  name: string;
  goal: string;
  start_url?: string;
  entities: string[];
  safe_inputs: Record<string, unknown>;
  forbidden_actions: unknown[];
  success_signals: unknown[];
  auth_hints: Record<string, unknown>;
  status?: WorkflowStatus;
  metadata: Record<string, unknown>;
}

export interface ResourceWorkflowsAdapterOptions {
  baseUrl: string;
  websiteId: string;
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

function splitList(value: string | undefined): string[] {
  if (!value) return [];

  return value
    .split(/[,.;]+|\band\b/i)
    .map((item) => item.trim())
    .filter(Boolean);
}

function descriptionObject(value: string | undefined): Record<string, unknown> {
  const description = value?.trim();
  return description ? { description } : {};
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

export function workflowInputFromIntakeDraft(
  draft: Readonly<Partial<Record<WorkflowIntakeField, string>>>,
): WorkflowInput {
  return {
    name: draft.name?.trim() ?? "",
    goal: draft.goal?.trim() ?? "",
    start_url: draft.start_url?.trim(),
    entities: splitList(draft.entities),
    safe_inputs: descriptionObject(draft.safe_inputs),
    forbidden_actions: splitList(draft.forbidden_actions),
    success_signals: splitList(draft.success_signals),
    auth_hints: descriptionObject(draft.auth_hints),
    status: "draft",
    metadata: {
      source: "workflow-intake",
      mock_safe: true,
    },
  };
}

export function createResourceWorkflowsAdapter(options: ResourceWorkflowsAdapterOptions) {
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

  function workflowBody(input: WorkflowInput) {
    return {
      name: input.name,
      goal: input.goal,
      start_url: input.start_url,
      entities: input.entities,
      safe_inputs: input.safe_inputs,
      forbidden_actions: input.forbidden_actions,
      success_signals: input.success_signals,
      auth_hints: input.auth_hints,
      status: input.status,
      metadata: input.metadata,
    };
  }

  return {
    async listWorkflows() {
      const envelope = await request<ResourceListEnvelope<WorkflowRecord>>(
        `/websites/${options.websiteId}/workflows`,
      );
      return envelope.data;
    },
    async createWorkflow(input: WorkflowInput) {
      const envelope = await request<ResourceEnvelope<WorkflowRecord>>(
        `/websites/${options.websiteId}/workflows`,
        {
          method: "POST",
          body: JSON.stringify(workflowBody(input)),
        },
      );
      return envelope.data;
    },
    async getWorkflow(id: string) {
      const envelope = await request<ResourceEnvelope<WorkflowRecord>>(`/workflows/${id}`);
      return envelope.data;
    },
    async updateWorkflow(id: string, input: WorkflowInput) {
      const envelope = await request<ResourceEnvelope<WorkflowRecord>>(`/workflows/${id}`, {
        method: "PATCH",
        body: JSON.stringify(workflowBody(input)),
      });
      return envelope.data;
    },
    async archiveWorkflow(id: string) {
      const envelope = await request<ResourceEnvelope<WorkflowRecord>>(`/workflows/${id}`, {
        method: "DELETE",
      });
      return envelope.data;
    },
  };
}
