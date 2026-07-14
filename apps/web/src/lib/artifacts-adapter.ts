import type {
  ArtifactStatus,
  ArtifactType,
  ReadinessStatus,
  ValidationStatus,
} from "@khanect/shared";

import { createArtifactPreviewViewModel, type ArtifactPreviewViewModel } from "../index";

export interface ArtifactRecord {
  id: string;
  project_id: string;
  website_id: string;
  workflow_id: string;
  scan_id: string;
  owner_user_id: string;
  type: ArtifactType;
  version: string;
  status: ArtifactStatus;
  validation_status: ValidationStatus;
  readiness: ReadinessStatus;
  storage_key: string;
  checksum: string;
  size_bytes?: number | null;
  content_type?: string | null;
  schema_version?: string | null;
  source_artifact_id?: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  deleted_at?: string | null;
  expires_at?: string | null;
}

export interface ArtifactPreviewRecord {
  artifact_id: string;
  type: ArtifactType;
  version: string;
  content_type: string;
  size_bytes: number;
  checksum: string;
  summary: Record<string, unknown>;
}

export interface ArtifactDownloadRecord {
  artifact_id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  checksum: string;
  content: unknown;
}

export interface ArtifactResourcePreview {
  artifact: ArtifactRecord;
  preview: ArtifactPreviewRecord;
}

export interface ResourceArtifactsAdapterOptions {
  baseUrl: string;
  scanId: string;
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

export function artifactPreviewCardsFromResources(
  resources: readonly ArtifactResourcePreview[],
): ArtifactPreviewViewModel[] {
  return resources.map(({ artifact, preview }) =>
    createArtifactPreviewViewModel({
      artifact_id: artifact.id,
      type: preview.type,
      version: preview.version,
      readiness: artifact.readiness,
      summary: preview.summary,
    }),
  );
}

export function createResourceArtifactsAdapter(options: ResourceArtifactsAdapterOptions) {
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
    async listScanArtifacts() {
      const envelope = await request<ResourceListEnvelope<ArtifactRecord>>(
        `/scans/${options.scanId}/artifacts`,
      );
      return envelope.data;
    },
    async getArtifact(id: string) {
      const envelope = await request<ResourceEnvelope<ArtifactRecord>>(`/artifacts/${id}`);
      return envelope.data;
    },
    async previewArtifact(id: string) {
      const envelope = await request<ResourceEnvelope<ArtifactPreviewRecord>>(
        `/artifacts/${id}/preview`,
      );
      return envelope.data;
    },
    async downloadArtifact(id: string) {
      const envelope = await request<ResourceEnvelope<ArtifactDownloadRecord>>(
        `/artifacts/${id}/download`,
      );
      return envelope.data;
    },
    async getOpenApiArtifact(id: string) {
      const envelope = await request<ResourceEnvelope<unknown>>(`/artifacts/${id}/openapi`);
      return envelope.data;
    },
  };
}
