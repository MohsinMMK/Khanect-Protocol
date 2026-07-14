import { createPreviewShell } from "./preview-shell";

export type WebsiteStatus = "needs_setup" | "connected" | "scan_ready" | "blocked" | "disabled";
export type WebsiteReadiness =
  | "needs_setup"
  | "blocked"
  | "partial"
  | "ready_local"
  | "ready_hosted";
export type WebsitesAdapterMode = "memory" | "local-resource" | "invalid";

export interface WebsiteRecord {
  id: string;
  project_id?: string;
  name: string;
  url: string;
  normalized_host: string;
  status: WebsiteStatus;
  auth_required: boolean;
  repo_linked: boolean;
  readiness: WebsiteReadiness;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ResourceWebsiteRecord extends WebsiteRecord {
  project_id: string;
  owner_user_id?: string;
  latest_scan_id?: string | null;
  readiness_summary?: Record<string, unknown>;
}

export interface WebsiteInput {
  name: string;
  url: string;
  status: WebsiteStatus;
  auth_required: boolean;
  repo_linked: boolean;
  readiness: WebsiteReadiness;
  metadata: Record<string, unknown>;
}

export interface WebsiteListOptions {
  include_archived?: boolean;
}

export interface ResourceWebsitesAdapterOptions {
  baseUrl: string;
  projectId: string;
  fetch?: typeof fetch;
}

export interface DefaultWebsitesAdapterConfig {
  apiResourceBaseUrl?: string;
  projectId?: string;
  fetch?: typeof fetch;
}

interface ResourceEnvelope<T> {
  data: T;
}

interface ResourceListEnvelope<T> {
  data: T[];
}

interface WebsitesAdapterStatus {
  mode: WebsitesAdapterMode;
  configurationMessage: string;
}

const LOCAL_RESOURCE_PATH = "/api/resources";
const LOCAL_RESOURCE_PORT = "4310";
const LOCAL_RESOURCE_HOSTS = new Set(["127.0.0.1", "localhost"]);

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function normalizeWebsiteUrl(value: string): string {
  const trimmed = value.trim();
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = new URL(candidate);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Website URL must use http or https.");
  }
  return url.toString();
}

function normalizedHost(value: string): string {
  return new URL(value).host.toLowerCase();
}

function seedWebsites(): WebsiteRecord[] {
  const now = "2026-05-26T00:00:00.000Z";
  return createPreviewShell().dashboard.websiteStates.map((website) => {
    const url = normalizeWebsiteUrl(website.url);
    return {
      id: website.id,
      name: website.title,
      url,
      normalized_host: normalizedHost(url),
      status: website.status,
      auth_required: website.dataNeeded.toLowerCase().includes("auth"),
      repo_linked: !website.dataNeeded.toLowerCase().includes("repo"),
      readiness: website.status === "scan_ready" ? "ready_local" : "needs_setup",
      metadata: { reason: website.reason, data_needed: website.dataNeeded },
      created_at: now,
      updated_at: now,
      deleted_at: null,
    } satisfies WebsiteRecord;
  });
}

function withStatus<T extends object>(
  adapter: T,
  status: WebsitesAdapterStatus,
): T & WebsitesAdapterStatus {
  return { ...adapter, ...status };
}

export function createMemoryWebsitesAdapter(
  initialRecords = seedWebsites(),
  status: WebsitesAdapterStatus = {
    mode: "memory",
    configurationMessage:
      "Using seeded memory preview. Configure both local bridge values and reload to use the local resource bridge.",
  },
) {
  let records = clone(initialRecords);
  let sequence = records.length;

  function visible(options: WebsiteListOptions = {}) {
    return options.include_archived ? records : records.filter((website) => !website.deleted_at);
  }

  return withStatus(
    {
      normalizeUrlPreview: normalizeWebsiteUrl,
      async listWebsites(options: WebsiteListOptions = {}) {
        return clone(visible(options));
      },
      async getWebsite(id: string, options: WebsiteListOptions = {}) {
        const website = visible(options).find((record) => record.id === id);
        if (!website) throw new Error("Website not found.");
        return clone(website);
      },
      async createWebsite(input: WebsiteInput) {
        const now = new Date().toISOString();
        const url = normalizeWebsiteUrl(input.url);
        const website: WebsiteRecord = {
          id: `site_local_${++sequence}`,
          name: input.name.trim(),
          url,
          normalized_host: normalizedHost(url),
          status: input.status,
          auth_required: input.auth_required,
          repo_linked: input.repo_linked,
          readiness: input.readiness,
          metadata: clone(input.metadata),
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        records = [website, ...records];
        return clone(website);
      },
      async updateWebsite(id: string, input: WebsiteInput) {
        const index = records.findIndex((record) => record.id === id && !record.deleted_at);
        if (index === -1) throw new Error("Website not found.");
        const url = normalizeWebsiteUrl(input.url);
        const next: WebsiteRecord = {
          ...records[index]!,
          name: input.name.trim(),
          url,
          normalized_host: normalizedHost(url),
          status: input.status,
          auth_required: input.auth_required,
          repo_linked: input.repo_linked,
          readiness: input.readiness,
          metadata: clone(input.metadata),
          updated_at: new Date().toISOString(),
        };
        records = records.map((record) => (record.id === id ? next : record));
        return clone(next);
      },
      async archiveWebsite(id: string) {
        const index = records.findIndex((record) => record.id === id && !record.deleted_at);
        if (index === -1) throw new Error("Website not found.");
        const now = new Date().toISOString();
        const next = { ...records[index]!, deleted_at: now, updated_at: now };
        records = records.map((record) => (record.id === id ? next : record));
        return clone(next);
      },
      async restoreWebsite(id: string) {
        const index = records.findIndex((record) => record.id === id && record.deleted_at);
        if (index === -1) throw new Error("Archived website not found.");
        const now = new Date().toISOString();
        const next = { ...records[index]!, deleted_at: null, updated_at: now };
        records = records.map((record) => (record.id === id ? next : record));
        return clone(next);
      },
    },
    status,
  );
}

export function normalizeLocalResourceBaseUrl(value: string): string {
  const parsed = new URL(value.trim());
  if (
    parsed.protocol !== "http:" ||
    !LOCAL_RESOURCE_HOSTS.has(parsed.hostname.toLowerCase()) ||
    parsed.port !== LOCAL_RESOURCE_PORT ||
    parsed.pathname.replace(/\/+$/, "") !== LOCAL_RESOURCE_PATH ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(
      "Local resource bridge must use http://127.0.0.1:4310/api/resources or http://localhost:4310/api/resources.",
    );
  }
  return `${parsed.origin}${LOCAL_RESOURCE_PATH}`;
}

function toWebsiteRecord(record: ResourceWebsiteRecord, projectId: string): WebsiteRecord {
  if (record.project_id !== projectId) throw new Error("Website is outside configured project.");
  return {
    id: record.id,
    project_id: record.project_id,
    name: record.name,
    url: record.url,
    normalized_host: record.normalized_host,
    status: record.status,
    auth_required: record.auth_required,
    repo_linked: record.repo_linked,
    readiness: record.readiness,
    metadata: clone(record.metadata),
    created_at: record.created_at,
    updated_at: record.updated_at,
    deleted_at: record.deleted_at,
  };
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

export function createResourceWebsitesAdapter(options: ResourceWebsitesAdapterOptions) {
  const baseUrl = normalizeLocalResourceBaseUrl(options.baseUrl);
  const projectId = options.projectId.trim();
  if (!projectId) throw new Error("Local resource bridge requires a project ID.");
  const fetchImpl = options.fetch ?? fetch;

  async function request<T>(path: string, init?: RequestInit) {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
    return readResourceJson<T>(response);
  }

  function query(listOptions: WebsiteListOptions = {}) {
    const params = new URLSearchParams({ project_id: projectId });
    if (listOptions.include_archived) params.set("include_archived", "true");
    return `?${params.toString()}`;
  }

  function websiteInputBody(input: WebsiteInput) {
    return {
      project_id: projectId,
      name: input.name,
      url: input.url,
      status: input.status,
      auth_required: input.auth_required,
      repo_linked: input.repo_linked,
      readiness: input.readiness,
      metadata: input.metadata,
    };
  }

  async function getOwnedWebsite(
    id: string,
    listOptions: WebsiteListOptions = { include_archived: true },
  ) {
    const envelope = await request<ResourceEnvelope<ResourceWebsiteRecord>>(
      `/websites/${id}${listOptions.include_archived ? "?include_archived=true" : ""}`,
    );
    return toWebsiteRecord(envelope.data, projectId);
  }

  return withStatus(
    {
      normalizeUrlPreview: normalizeWebsiteUrl,
      async listWebsites(listOptions: WebsiteListOptions = {}) {
        const envelope = await request<ResourceListEnvelope<ResourceWebsiteRecord>>(
          `/websites${query(listOptions)}`,
        );
        return envelope.data.map((record) => toWebsiteRecord(record, projectId));
      },
      async getWebsite(id: string, listOptions: WebsiteListOptions = {}) {
        return getOwnedWebsite(id, listOptions);
      },
      async createWebsite(input: WebsiteInput) {
        const envelope = await request<ResourceEnvelope<ResourceWebsiteRecord>>("/websites", {
          method: "POST",
          body: JSON.stringify(websiteInputBody(input)),
        });
        return toWebsiteRecord(envelope.data, projectId);
      },
      async updateWebsite(id: string, input: WebsiteInput) {
        await getOwnedWebsite(id);
        const { project_id: _projectId, ...body } = websiteInputBody(input);
        const envelope = await request<ResourceEnvelope<ResourceWebsiteRecord>>(`/websites/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        return toWebsiteRecord(envelope.data, projectId);
      },
      async archiveWebsite(id: string) {
        await getOwnedWebsite(id);
        const envelope = await request<ResourceEnvelope<ResourceWebsiteRecord>>(`/websites/${id}`, {
          method: "DELETE",
        });
        return toWebsiteRecord(envelope.data, projectId);
      },
      async restoreWebsite(id: string) {
        await getOwnedWebsite(id, { include_archived: true });
        const envelope = await request<ResourceEnvelope<ResourceWebsiteRecord>>(
          `/websites/${id}/restore`,
          { method: "POST" },
        );
        return toWebsiteRecord(envelope.data, projectId);
      },
    },
    {
      mode: "local-resource",
      configurationMessage: `Using local resource bridge for project ${projectId}. Reload after changing localStorage configuration.`,
    },
  );
}

export function createDefaultWebsitesAdapter(config: DefaultWebsitesAdapterConfig = {}) {
  const hasBaseUrl = Boolean(config.apiResourceBaseUrl?.trim());
  const hasProjectId = Boolean(config.projectId?.trim());
  if (hasBaseUrl || hasProjectId) {
    if (!hasBaseUrl || !hasProjectId) {
      return createMemoryWebsitesAdapter(undefined, {
        mode: "invalid",
        configurationMessage:
          "Local bridge configuration is incomplete. Set both base URL and project ID, then reload; showing memory preview.",
      });
    }
    try {
      return createResourceWebsitesAdapter({
        baseUrl: config.apiResourceBaseUrl!,
        projectId: config.projectId!,
        fetch: config.fetch,
      });
    } catch (error) {
      return createMemoryWebsitesAdapter(undefined, {
        mode: "invalid",
        configurationMessage:
          error instanceof Error
            ? `${error.message} Showing memory preview.`
            : "Local bridge configuration is invalid. Showing memory preview.",
      });
    }
  }
  return createMemoryWebsitesAdapter();
}

function readBrowserConfigValue(key: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export type WebsitesAdapter = ReturnType<
  typeof createMemoryWebsitesAdapter | typeof createResourceWebsitesAdapter
>;

export const websitesAdapter = createDefaultWebsitesAdapter({
  apiResourceBaseUrl: readBrowserConfigValue("khanect:api-resource-base-url"),
  projectId: readBrowserConfigValue("khanect:project-id"),
});
