import { createPreviewShell } from "./preview-shell";

export type WebsiteStatus = "needs_setup" | "connected" | "scan_ready" | "blocked" | "disabled";
export type WebsiteReadiness =
  | "needs_setup"
  | "blocked"
  | "partial"
  | "ready_local"
  | "ready_hosted";

export interface WebsiteRecord {
  id: string;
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
      metadata: {
        reason: website.reason,
        data_needed: website.dataNeeded,
      },
      created_at: now,
      updated_at: now,
      deleted_at: null,
    } satisfies WebsiteRecord;
  });
}

export function createMemoryWebsitesAdapter(initialRecords = seedWebsites()) {
  let records = clone(initialRecords);
  let sequence = records.length;

  function visible(options: WebsiteListOptions = {}) {
    return options.include_archived ? records : records.filter((website) => !website.deleted_at);
  }

  return {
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
  };
}

export type WebsitesAdapter = ReturnType<typeof createMemoryWebsitesAdapter>;

export const websitesAdapter = createMemoryWebsitesAdapter();
