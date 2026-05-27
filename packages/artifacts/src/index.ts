import { createHash } from "node:crypto";
import {
  createMockId,
  isKhanectId,
  type Artifact,
  type ArtifactType,
  type JsonObject,
  type JsonValue,
  type KhanectId,
  type ReadinessStatus,
  type ValidationStatus,
} from "@khanect/shared";

export const ARTIFACTS_DESCRIPTOR = {
  name: "@khanect/artifacts",
  summary: "immutable mock artifact registry for generated outputs",
  layer: "shared package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof ARTIFACTS_DESCRIPTOR;
export type ArtifactContent = JsonObject | JsonValue[] | string;

export interface ArtifactCreateInput {
  id?: KhanectId<"artifact">;
  projectId: KhanectId<"project">;
  websiteId: KhanectId<"website">;
  workflowId: KhanectId<"workflow">;
  scanId: KhanectId<"scan">;
  ownerUserId: KhanectId<"user">;
  type: ArtifactType;
  content: ArtifactContent;
  contentType?: string;
  schemaVersion?: string;
  validationStatus?: ValidationStatus;
  readiness?: ReadinessStatus;
  sourceArtifactId?: KhanectId<"artifact"> | null;
  metadata?: JsonObject;
  now?: string;
  expiresAt?: string | null;
}

export interface ArtifactPreview {
  artifact_id: KhanectId<"artifact">;
  type: ArtifactType;
  version: string;
  content_type: string;
  size_bytes: number;
  checksum: string;
  summary: JsonObject;
}

export interface ArtifactDownload {
  artifact_id: KhanectId<"artifact">;
  filename: string;
  content_type: string;
  size_bytes: number;
  checksum: string;
  content: ArtifactContent;
}

interface StoredArtifact {
  metadata: Artifact;
  content: ArtifactContent;
  canonical: string;
}

export function describeWorkspace(): KhanectDescriptor {
  return ARTIFACTS_DESCRIPTOR;
}

export class ArtifactRegistry {
  readonly #records = new Map<string, StoredArtifact>();
  #sequence = 0;

  createArtifact(input: ArtifactCreateInput): Artifact {
    const canonical = canonicalize(input.content);
    const now = input.now ?? new Date().toISOString();
    const version = this.nextVersion(input.scanId, input.type);
    this.#sequence += 1;
    const id = input.id ?? createMockId("artifact", `${input.type}_${this.#sequence}`);
    if (!isKhanectId("artifact", id)) throw new Error(`Invalid artifact id: ${id}`);
    if (this.#records.has(id)) throw new Error(`Artifact already exists: ${id}`);
    const artifact: Artifact = {
      id,
      project_id: input.projectId,
      website_id: input.websiteId,
      workflow_id: input.workflowId,
      scan_id: input.scanId,
      owner_user_id: input.ownerUserId,
      type: input.type,
      version,
      status: "available",
      validation_status: input.validationStatus ?? "passed",
      readiness: input.readiness ?? "ready_local",
      storage_key: `projects/${input.projectId}/scans/${input.scanId}/artifacts/${input.type}-${version}.json`,
      checksum: `sha256:${createHash("sha256").update(canonical).digest("hex")}`,
      size_bytes: Buffer.byteLength(canonical, "utf8"),
      content_type: input.contentType ?? defaultContentType(input.type),
      schema_version: input.schemaVersion ?? "v1",
      source_artifact_id: input.sourceArtifactId ?? null,
      metadata: cloneJsonObject(input.metadata ?? {}),
      created_at: now,
      expires_at: input.expiresAt ?? null,
    };
    this.#records.set(artifact.id, {
      metadata: cloneStructured(artifact),
      content: cloneContent(input.content),
      canonical,
    });
    return this.getArtifact(artifact.id)!;
  }

  listArtifacts(
    filter: {
      scanId?: KhanectId<"scan">;
      projectId?: KhanectId<"project">;
      type?: ArtifactType;
    } = {},
  ): Artifact[] {
    return [...this.#records.values()]
      .map((record) => record.metadata)
      .filter((artifact) => (filter.scanId ? artifact.scan_id === filter.scanId : true))
      .filter((artifact) => (filter.projectId ? artifact.project_id === filter.projectId : true))
      .filter((artifact) => (filter.type ? artifact.type === filter.type : true))
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      .map((artifact) => cloneStructured(artifact));
  }

  getArtifact(id: KhanectId<"artifact">): Artifact | null {
    const record = this.#records.get(id);
    return record ? cloneStructured(record.metadata) : null;
  }

  getContent(id: KhanectId<"artifact">): ArtifactContent | null {
    const record = this.#records.get(id);
    return record ? cloneContent(record.content) : null;
  }

  previewArtifact(id: KhanectId<"artifact">): ArtifactPreview | null {
    const record = this.#records.get(id);
    if (!record) return null;
    return {
      artifact_id: record.metadata.id,
      type: record.metadata.type,
      version: record.metadata.version,
      content_type: record.metadata.content_type ?? defaultContentType(record.metadata.type),
      size_bytes: record.metadata.size_bytes ?? Buffer.byteLength(record.canonical, "utf8"),
      checksum: record.metadata.checksum,
      summary: summarizeContent(record.content),
    };
  }

  downloadArtifact(id: KhanectId<"artifact">): ArtifactDownload | null {
    const record = this.#records.get(id);
    if (!record) return null;
    return {
      artifact_id: record.metadata.id,
      filename: `${record.metadata.id}-${record.metadata.type}-${record.metadata.version}.json`,
      content_type: record.metadata.content_type ?? defaultContentType(record.metadata.type),
      size_bytes: record.metadata.size_bytes ?? Buffer.byteLength(record.canonical, "utf8"),
      checksum: record.metadata.checksum,
      content: cloneContent(record.content),
    };
  }

  private nextVersion(scanId: KhanectId<"scan">, type: ArtifactType): string {
    const count = [...this.#records.values()].filter(
      (record) => record.metadata.scan_id === scanId && record.metadata.type === type,
    ).length;
    return `v${count + 1}`;
  }
}

export function createArtifactRegistry(): ArtifactRegistry {
  return new ArtifactRegistry();
}

export function canonicalize(value: ArtifactContent): string {
  return JSON.stringify(sortJson(value));
}

function defaultContentType(type: ArtifactType): string {
  if (type === "openapi_spec") return "application/vnd.oai.openapi+json";
  if (type === "mcp_bundle") return "application/vnd.khanect.mcp-bundle+json";
  if (type === "generative_ui_examples") return "application/vnd.khanect.generative-ui+json";
  return "application/json";
}

function summarizeContent(content: ArtifactContent): JsonObject {
  if (typeof content === "string") return { kind: "text", length: content.length };
  if (Array.isArray(content)) return { kind: "array", items: content.length };
  const paths =
    content.paths && typeof content.paths === "object" && !Array.isArray(content.paths)
      ? Object.keys(content.paths as JsonObject)
      : [];
  const tools = Array.isArray(content.tools) ? content.tools : [];
  const components = Array.isArray(content.components) ? content.components : [];
  if (content.kind === "khanect.readiness_report") {
    return {
      kind: "readiness_report",
      status: typeof content.status === "string" ? content.status : "unknown",
      score: typeof content.score === "number" ? content.score : 0,
      max_score: typeof content.max_score === "number" ? content.max_score : 0,
      blocker_count: Array.isArray(content.blockers) ? content.blockers.length : 0,
      warning_count: Array.isArray(content.warnings) ? content.warnings.length : 0,
    };
  }
  return {
    kind: "json",
    top_level_keys: Object.keys(content),
    path_count: paths.length,
    operation_count: countOpenApiOperations(content),
    tool_count: tools.length,
    component_count: components.length,
    title:
      typeof content.info === "object" && content.info && !Array.isArray(content.info)
        ? String((content.info as JsonObject).title ?? "")
        : "",
  };
}

function countOpenApiOperations(content: JsonObject): number {
  if (!content.paths || typeof content.paths !== "object" || Array.isArray(content.paths)) return 0;
  return Object.values(content.paths as Record<string, JsonValue>).reduce<number>(
    (count, pathItem) => {
      if (!pathItem || typeof pathItem !== "object" || Array.isArray(pathItem)) return count;
      return (
        count +
        Object.keys(pathItem).filter((method) =>
          ["get", "post", "put", "patch", "delete"].includes(method.toLowerCase()),
        ).length
      );
    },
    0,
  );
}

function cloneContent<T extends ArtifactContent>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function cloneJsonObject<T extends JsonObject>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function cloneStructured<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sortJson(value: JsonValue | string): JsonValue | string {
  if (Array.isArray(value)) return value.map((item) => sortJson(item) as JsonValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, nested]) => [key, sortJson(nested)]),
    ) as JsonObject;
  }
  return value;
}
