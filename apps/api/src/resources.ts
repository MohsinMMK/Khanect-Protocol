import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  createMockId,
  redactJsonValue,
  validateSafeMetadata,
  type Artifact,
  type AuditLog,
  type JsonObject,
  type JsonValue,
  type KhanectId,
  type Project,
  type ReadinessStatus,
  type Repository,
  type Scan,
  type ScanEvent,
  type Website,
  type Workflow,
} from "@khanect/shared";
import {
  ArtifactRegistry,
  createArtifactRegistry,
  type ArtifactContent,
  type ArtifactDownload,
  type ArtifactPreview,
} from "@khanect/artifacts";
import {
  createReadinessReport,
  evaluateReadiness,
  readinessReportToArtifactContent,
} from "@khanect/readiness";
import { createAcmeCrmAnalysisFixtures, createMockScanWorker } from "@khanect/workers";
import {
  createBillingSubscriptionMock,
  createMockUsageEvent,
  evaluateHostedPublishEntitlement,
  getBillingPlan,
  summarizeUsage,
  type BillingPlanId,
  type HostedUsageEvent,
} from "@khanect/billing";
import {
  createInMemoryKhanectStore,
  TenantAccessError,
  type InMemoryKhanectStore,
} from "@khanect/storage";
import { AuthError, type AuthenticatedRequestLike, type TenantContext } from "@khanect/auth";
import { apiAuditSink, requireApiAuth } from "./auth.js";

export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE";
export type ApiErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_FAILED"
  | "IDEMPOTENCY_CONFLICT"
  | "CONFLICT"
  | "HOSTED_MCP_NOT_ALLOWED"
  | "INTERNAL_ERROR";

export interface ApiRequest extends AuthenticatedRequestLike {
  method: ApiMethod;
  path: string;
  body?: unknown;
  query?: Record<string, string | undefined>;
}

export interface ApiErrorEnvelope {
  error: { code: ApiErrorCode; message: string; details?: JsonObject; retryable: boolean };
  request_id: string;
}

export interface ApiResponse<T = unknown> {
  status: number;
  body: T | ApiErrorEnvelope;
  headers?: Record<string, string>;
}

export interface ListEnvelope<T> {
  data: T[];
  pagination: { limit: number; next_cursor: string | null };
  request_id: string;
}

export interface ResourceEnvelope<T> {
  data: T;
  request_id: string;
}

export interface KhanectResourceApiOptions {
  store?: InMemoryKhanectStore;
  artifactRegistry?: ArtifactRegistry;
  now?: () => Date;
  enableLocalMockWorkerEndpoint?: boolean;
  websiteStoragePath?: string;
}

export const DEFAULT_WEBSITE_DEV_STORAGE_PATH = fileURLToPath(
  new URL("../dev-data/websites.json", import.meta.url),
);

export interface AnalyticsMetric {
  label: string;
  value: number;
  status: ReadinessStatus | "healthy" | "warning";
  description: string;
}

export interface ActivationAnalyticsSummary {
  project_id: KhanectId<"project"> | "all";
  generated_at: string;
  metrics: AnalyticsMetric[];
  readiness_distribution: Record<ReadinessStatus, number>;
  hosted_usage: ReturnType<typeof summarizeUsage>;
  support_signals: {
    failed_scans: number;
    policy_blocked_calls: number;
    request_ids: string[];
  };
}

export interface FunnelStageSummary {
  id:
    | "website_connect"
    | "project_link"
    | "workflow_scan"
    | "artifact_review"
    | "local_mcp"
    | "hosted_publish"
    | "usage_analytics";
  label: string;
  count: number;
  dropoff_risk: "low" | "medium" | "high";
  next_action: string;
}

export interface ActivationFunnelSummary {
  project_id: KhanectId<"project"> | "all";
  generated_at: string;
  stages: FunnelStageSummary[];
}

interface WebsiteDevStorageSnapshot {
  projects: Project[];
  websites: Website[];
}

export interface AuditEventSummary {
  id: string;
  actor_user_id?: string | null;
  project_id?: string | null;
  website_id?: string | null;
  resource_type: string;
  resource_id?: string | null;
  action: string;
  severity: AuditLog["severity"];
  request_id?: string | null;
  metadata: JsonObject;
  created_at: string;
}

interface IdempotencyEntry {
  fingerprint: string;
  response: ApiResponse;
}

export type HostedMcpServerStatus =
  | "draft"
  | "publishing"
  | "active"
  | "paused"
  | "failed"
  | "rolled_back"
  | "archived";

export interface HostedMcpServerMock {
  id: KhanectId<"mcpServer">;
  project_id: KhanectId<"project">;
  website_id: KhanectId<"website">;
  workflow_id: KhanectId<"workflow">;
  artifact_id: KhanectId<"artifact">;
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

interface ParsedPath {
  parts: string[];
  normalizedPath: string;
}

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const IMMUTABLE_KEYS = new Set([
  "id",
  "owner_user_id",
  "project_id",
  "website_id",
  "created_at",
  "linked_at",
]);

export class KhanectResourceApi {
  readonly store: InMemoryKhanectStore;
  readonly artifactRegistry: ArtifactRegistry;
  readonly #now: () => Date;
  readonly #enableLocalMockWorkerEndpoint: boolean;
  readonly #websiteStoragePath?: string;
  readonly #idempotency = new Map<string, IdempotencyEntry>();
  readonly #mcpServers = new Map<string, HostedMcpServerMock>();
  #sequence = 0;

  constructor(options: KhanectResourceApiOptions = {}) {
    this.store = options.store ?? createInMemoryKhanectStore();
    this.artifactRegistry = options.artifactRegistry ?? createArtifactRegistry();
    this.#now = options.now ?? (() => new Date());
    this.#enableLocalMockWorkerEndpoint = options.enableLocalMockWorkerEndpoint === true;
    this.#websiteStoragePath = options.websiteStoragePath;
    this.loadWebsitesFromDevStorage();
  }

  private loadWebsitesFromDevStorage(): void {
    if (!this.#websiteStoragePath || !existsSync(this.#websiteStoragePath)) return;
    const snapshot = readWebsiteDevStorageSnapshot(this.#websiteStoragePath);
    for (const project of snapshot.projects) {
      this.store.create({ ownerUserId: project.owner_user_id }, "projects", project);
      this.reserveSequenceFromId(project.id);
    }
    for (const website of snapshot.websites) {
      this.store.create({ ownerUserId: website.owner_user_id }, "websites", website);
      this.reserveSequenceFromId(website.id);
    }
  }

  private persistWebsitesToDevStorage(context: TenantContext): void {
    if (!this.#websiteStoragePath) return;
    mkdirSync(dirname(this.#websiteStoragePath), { recursive: true });
    const existing = readWebsiteDevStorageSnapshot(this.#websiteStoragePath);
    const currentOwner = context.ownerUserId;
    const currentProjects = this.store.list(storeContext(context), "projects");
    const currentWebsites = this.store.list(storeContext(context), "websites", {
      filter: undefined,
    });
    const snapshot: WebsiteDevStorageSnapshot = {
      projects: [
        ...existing.projects.filter((project) => project.owner_user_id !== currentOwner),
        ...currentProjects,
      ],
      websites: [
        ...existing.websites.filter((website) => website.owner_user_id !== currentOwner),
        ...currentWebsites,
      ],
    };
    const tempPath = `${this.#websiteStoragePath}.tmp`;
    writeFileSync(tempPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    renameSync(tempPath, this.#websiteStoragePath);
  }

  async handle(request: ApiRequest): Promise<ApiResponse> {
    const requestId = request.requestId ?? "req_mock";
    try {
      const auth = requireApiAuth(request);
      const idempotency = this.prepareIdempotency(auth.context, request);
      if (idempotency?.conflict)
        return errorResponse(
          requestId,
          409,
          "IDEMPOTENCY_CONFLICT",
          "Idempotency key reused with different request body.",
          { key: idempotency.key },
        );
      if (idempotency?.cached) return idempotency.cached;

      const response = this.route(auth.context, parsePath(request.path), request);
      if (idempotency)
        this.#idempotency.set(idempotency.cacheKey, {
          fingerprint: idempotency.fingerprint,
          response,
        });
      return response;
    } catch (error) {
      return this.toErrorResponse(error, requestId);
    }
  }

  route(context: TenantContext, parsed: ParsedPath, request: ApiRequest): ApiResponse {
    const [root, id, child, childId, grandchild] = parsed.parts;

    if (root === "projects" && !id) {
      if (request.method === "GET") return this.listProjects(context, request);
      if (request.method === "POST") return this.createProject(context, request);
    }
    if (root === "projects" && id && !child) {
      if (request.method === "GET")
        return this.getProject(context, id as KhanectId<"project">, request);
      if (request.method === "PATCH")
        return this.patchProject(context, id as KhanectId<"project">, request);
    }
    if (root === "websites" && !id) {
      if (request.method === "GET") return this.listWebsites(context, request);
      if (request.method === "POST") return this.createWebsite(context, request);
    }
    if (root === "websites" && id && !child) {
      if (request.method === "GET")
        return this.getWebsite(context, id as KhanectId<"website">, request);
      if (request.method === "PATCH")
        return this.patchWebsite(context, id as KhanectId<"website">, request);
      if (request.method === "DELETE")
        return this.deleteWebsite(context, id as KhanectId<"website">, request);
    }
    if (root === "websites" && id && child === "restore" && !childId && request.method === "POST")
      return this.restoreWebsite(context, id as KhanectId<"website">);
    if (root === "websites" && id && child === "status" && !childId && request.method === "GET")
      return this.getWebsiteStatus(context, id as KhanectId<"website">, request);
    if (root === "websites" && id && child === "repositories" && !childId) {
      if (request.method === "GET")
        return this.listRepositories(context, request, id as KhanectId<"website">);
      if (request.method === "POST")
        return this.createRepository(context, request, id as KhanectId<"website">);
    }
    if (root === "websites" && id && child === "workflows" && !childId) {
      if (request.method === "GET")
        return this.listWorkflows(context, request, id as KhanectId<"website">);
      if (request.method === "POST")
        return this.createWorkflow(context, request, id as KhanectId<"website">);
    }
    if (root === "repositories" && id && !child) {
      if (request.method === "GET")
        return this.getRepository(context, id as KhanectId<"repository">, request);
      if (request.method === "PATCH")
        return this.patchRepository(context, id as KhanectId<"repository">, request);
    }
    if (
      root === "repositories" &&
      id &&
      child === "fingerprint" &&
      !childId &&
      request.method === "POST"
    )
      return this.fingerprintRepository(context, id as KhanectId<"repository">, request);
    if (root === "workflows" && id && !child) {
      if (request.method === "GET")
        return this.getWorkflow(context, id as KhanectId<"workflow">, request);
      if (request.method === "PATCH")
        return this.patchWorkflow(context, id as KhanectId<"workflow">, request);
      if (request.method === "DELETE")
        return this.deleteWorkflow(context, id as KhanectId<"workflow">, request);
    }
    if (root === "workflows" && id && child === "scans" && !childId) {
      if (request.method === "GET")
        return this.listScans(context, request, id as KhanectId<"workflow">);
      if (request.method === "POST")
        return this.createScan(context, request, id as KhanectId<"workflow">);
    }
    if (root === "scans" && id && !child) {
      if (request.method === "GET") return this.getScan(context, id as KhanectId<"scan">, request);
    }
    if (root === "scans" && id && child === "events" && !childId && request.method === "GET")
      return this.listScanEvents(context, request, id as KhanectId<"scan">);
    if (root === "scans" && id && child === "artifacts" && !childId && request.method === "GET")
      return this.listScanArtifacts(context, request, id as KhanectId<"scan">);
    if (root === "scans" && id && child === "readiness" && !childId && request.method === "GET")
      return this.getScanReadiness(context, id as KhanectId<"scan">);
    if (root === "scans" && id && child === "report" && !childId && request.method === "GET")
      return this.getScanReport(context, id as KhanectId<"scan">);
    if (root === "scans" && id && child === "rerun" && !childId && request.method === "POST")
      return this.rerunScan(context, request, id as KhanectId<"scan">);
    if (
      root === "dev" &&
      id === "mock-worker" &&
      child === "scans" &&
      childId &&
      grandchild === "run" &&
      request.method === "POST"
    )
      return this.runLocalMockWorker(context, request, childId as KhanectId<"scan">);
    if (root === "artifacts" && id && !child && request.method === "GET")
      return this.getArtifact(context, id as KhanectId<"artifact">);
    if (root === "artifacts" && id && child === "preview" && !childId && request.method === "GET")
      return this.previewArtifact(context, id as KhanectId<"artifact">);
    if (root === "artifacts" && id && child === "download" && !childId && request.method === "GET")
      return this.downloadArtifact(context, id as KhanectId<"artifact">);
    if (root === "artifacts" && id && child === "openapi" && !childId && request.method === "GET")
      return this.getOpenApiArtifact(context, id as KhanectId<"artifact">);
    if (root === "mcp-servers" && !id) {
      if (request.method === "GET") return this.listMcpServers(context, request);
      if (request.method === "POST") return this.createMcpServer(context, request);
    }
    if (root === "mcp-servers" && id && !child && request.method === "GET")
      return this.getMcpServer(context, id as KhanectId<"mcpServer">);
    if (
      root === "mcp-servers" &&
      id &&
      child === "publish" &&
      !childId &&
      request.method === "POST"
    )
      return this.publishMcpServer(context, id as KhanectId<"mcpServer">);
    if (root === "mcp-servers" && id && child === "pause" && !childId && request.method === "POST")
      return this.pauseMcpServer(context, id as KhanectId<"mcpServer">);
    if (root === "mcp-servers" && id && child === "usage" && !childId && request.method === "GET")
      return this.getMcpServerUsage(context, id as KhanectId<"mcpServer">);
    if (root === "usage" && id === "summary" && !child && request.method === "GET")
      return this.getUsageSummary(context, request);
    if (root === "usage" && id === "events" && !child && request.method === "GET")
      return this.listUsageEvents(context, request);
    if (root === "analytics" && id === "activation" && !child && request.method === "GET")
      return this.getActivationAnalytics(context, request);
    if (root === "analytics" && id === "funnel" && !child && request.method === "GET")
      return this.getActivationFunnel(context, request);
    if (root === "audit" && id === "events" && !child && request.method === "GET")
      return this.listAuditEvents(context, request);
    if (root === "billing" && id === "subscription" && !child && request.method === "GET")
      return this.getBillingSubscription(context, request);

    throw new ApiRouteError("NOT_FOUND", "Route not found.", 404);
  }

  private listProjects(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ListEnvelope<Project>> {
    return listResponse(
      this.paginate(this.store.list(storeContext(context), "projects"), request),
      context.requestId,
    );
  }

  private createProject(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Project>> {
    const body = expectObject(request.body);
    const now = this.isoNow();
    const project: Project = {
      id: this.nextId("project"),
      owner_user_id: context.ownerUserId,
      workspace_id: stringOrNull(body.workspace_id),
      name: requiredString(body, "name"),
      slug: optionalString(body.slug) ?? slugify(requiredString(body, "name")),
      status: optionalProjectStatus(body.status) ?? "active",
      default_website_id: null,
      metadata: safeObject(body.metadata),
      created_at: now,
      updated_at: now,
    };
    return created(
      this.store.create(storeContext(context), "projects", project),
      context.requestId,
    );
  }

  private getProject(
    context: TenantContext,
    id: KhanectId<"project">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Project>> {
    return ok(this.requireProject(context, id), context.requestId);
  }

  private patchProject(
    context: TenantContext,
    id: KhanectId<"project">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Project>> {
    const project = this.requireProject(context, id);
    const patch = mutablePatch(expectObject(request.body), [
      "name",
      "slug",
      "status",
      "default_website_id",
      "metadata",
    ]);
    if (patch.default_website_id !== undefined && patch.default_website_id !== null) {
      const website = this.requireWebsite(
        context,
        String(patch.default_website_id) as KhanectId<"website">,
      );
      if (website.project_id !== project.id)
        throw new ApiRouteError(
          "VALIDATION_FAILED",
          "default_website_id must belong to project.",
          422,
          { field: "default_website_id" },
        );
    }
    if (patch.metadata) patch.metadata = safeObject(patch.metadata);
    patch.updated_at = this.isoNow();
    return ok(this.store.update(storeContext(context), "projects", id, patch), context.requestId);
  }

  private listWebsites(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ListEnvelope<Website>> {
    const projectId = request.query?.project_id as KhanectId<"project"> | undefined;
    if (projectId) this.requireProject(context, projectId);
    const records = this.store
      .list(
        storeContext(context),
        "websites",
        projectId ? { filter: { project_id: projectId } } : {},
      )
      .filter((website) => includeArchived(request) || !isArchived(website));
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private createWebsite(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Website>> {
    const body = expectObject(request.body);
    const project = this.requireProject(
      context,
      requiredId(body, "project_id", "proj_") as KhanectId<"project">,
    );
    const now = this.isoNow();
    const url = normalizeWebsiteUrl(requiredString(body, "url"));
    const website: Website = {
      id: this.nextId("website"),
      project_id: project.id,
      owner_user_id: context.ownerUserId,
      name: requiredString(body, "name"),
      url,
      normalized_host: normalizeHost(url),
      status: optionalWebsiteStatus(body.status) ?? "needs_setup",
      auth_required: optionalBoolean(body.auth_required) ?? false,
      repo_linked: optionalBoolean(body.repo_linked) ?? false,
      latest_scan_id: null,
      readiness: optionalReadinessStatus(body.readiness) ?? "needs_setup",
      readiness_summary: safeObject(body.readiness_summary),
      metadata: safeObject(body.metadata),
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
    const saved = this.store.create(storeContext(context), "websites", website);
    this.persistWebsitesToDevStorage(context);
    return created(saved, context.requestId);
  }

  private getWebsite(
    context: TenantContext,
    id: KhanectId<"website">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Website>> {
    return ok(
      this.requireWebsite(context, id, { includeArchived: includeArchived(request) }),
      context.requestId,
    );
  }

  private patchWebsite(
    context: TenantContext,
    id: KhanectId<"website">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Website>> {
    this.requireWebsite(context, id, { includeArchived: includeArchived(request) });
    const patch = mutablePatch(expectObject(request.body), [
      "name",
      "url",
      "status",
      "auth_required",
      "repo_linked",
      "readiness",
      "readiness_summary",
      "metadata",
    ]);
    if (patch.url !== undefined) {
      if (typeof patch.url !== "string") {
        throw new ApiRouteError("VALIDATION_FAILED", "url must be a string.", 422, {
          field: "url",
        });
      }
      patch.url = normalizeWebsiteUrl(patch.url);
      patch.normalized_host = normalizeHost(patch.url);
    }
    if (patch.status !== undefined) patch.status = optionalWebsiteStatus(patch.status);
    if (patch.auth_required !== undefined)
      patch.auth_required = optionalBoolean(patch.auth_required);
    if (patch.repo_linked !== undefined) patch.repo_linked = optionalBoolean(patch.repo_linked);
    if (patch.readiness !== undefined) patch.readiness = optionalReadinessStatus(patch.readiness);
    if (patch.readiness_summary) patch.readiness_summary = safeObject(patch.readiness_summary);
    if (patch.metadata) patch.metadata = safeObject(patch.metadata);
    patch.updated_at = this.isoNow();
    const saved = this.store.update(storeContext(context), "websites", id, patch);
    this.persistWebsitesToDevStorage(context);
    return ok(saved, context.requestId);
  }

  private deleteWebsite(
    context: TenantContext,
    id: KhanectId<"website">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Website>> {
    this.requireWebsite(context, id);
    const saved = this.store.update(storeContext(context), "websites", id, {
      deleted_at: this.isoNow(),
      updated_at: this.isoNow(),
    });
    this.persistWebsitesToDevStorage(context);
    return ok(saved, context.requestId);
  }

  private restoreWebsite(
    context: TenantContext,
    id: KhanectId<"website">,
  ): ApiResponse<ResourceEnvelope<Website>> {
    this.requireWebsite(context, id, { includeArchived: true });
    const saved = this.store.update(storeContext(context), "websites", id, {
      deleted_at: null,
      updated_at: this.isoNow(),
    });
    this.persistWebsitesToDevStorage(context);
    return ok(saved, context.requestId);
  }

  private getWebsiteStatus(
    context: TenantContext,
    id: KhanectId<"website">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<JsonObject>> {
    const website = this.requireWebsite(context, id);
    return ok(
      {
        id: website.id,
        status: website.status,
        readiness: website.readiness,
        readiness_summary: website.readiness_summary,
      },
      context.requestId,
    );
  }

  private listRepositories(
    context: TenantContext,
    request: ApiRequest,
    websiteId?: KhanectId<"website">,
  ): ApiResponse<ListEnvelope<Repository>> {
    if (websiteId) this.requireWebsite(context, websiteId);
    const records = this.store.list(
      storeContext(context),
      "repositories",
      websiteId ? { filter: { website_id: websiteId } } : {},
    );
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private createRepository(
    context: TenantContext,
    request: ApiRequest,
    websiteId: KhanectId<"website">,
  ): ApiResponse<ResourceEnvelope<Repository>> {
    const body = expectObject(request.body);
    const website = this.requireWebsite(context, websiteId);
    const now = this.isoNow();
    const repository: Repository = {
      id: this.nextId("repository"),
      project_id: website.project_id,
      website_id: website.id,
      owner_user_id: context.ownerUserId,
      provider: optionalProvider(body.provider) ?? "manual",
      repo_url: stringOrNull(body.repo_url),
      repo_root_name: stringOrNull(body.repo_root_name),
      framework: stringOrNull(body.framework),
      package_manager: stringOrNull(body.package_manager),
      default_branch: stringOrNull(body.default_branch),
      repo_fingerprint: stringOrNull(body.repo_fingerprint),
      last_seen_commit: stringOrNull(body.last_seen_commit),
      metadata: safeObject(body.metadata),
      linked_at: now,
      last_synced_at: null,
      created_at: now,
      updated_at: now,
    };
    const createdRepo = this.store.create(storeContext(context), "repositories", repository);
    this.store.update(storeContext(context), "websites", website.id, {
      repo_linked: true,
      updated_at: now,
    });
    return created(createdRepo, context.requestId);
  }

  private getRepository(
    context: TenantContext,
    id: KhanectId<"repository">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Repository>> {
    return ok(this.requireRepository(context, id), context.requestId);
  }

  private patchRepository(
    context: TenantContext,
    id: KhanectId<"repository">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Repository>> {
    this.requireRepository(context, id);
    const patch = mutablePatch(expectObject(request.body), [
      "provider",
      "repo_url",
      "repo_root_name",
      "framework",
      "package_manager",
      "default_branch",
      "last_seen_commit",
      "metadata",
    ]);
    if (patch.metadata) patch.metadata = safeObject(patch.metadata);
    patch.updated_at = this.isoNow();
    return ok(
      this.store.update(storeContext(context), "repositories", id, patch),
      context.requestId,
    );
  }

  private fingerprintRepository(
    context: TenantContext,
    id: KhanectId<"repository">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Repository>> {
    this.requireRepository(context, id);
    const body = expectObject(request.body);
    const patch = mutablePatch(body, ["repo_fingerprint", "last_seen_commit", "metadata"]);
    patch.repo_fingerprint = requiredString(body, "repo_fingerprint");
    if (patch.metadata) patch.metadata = safeObject(patch.metadata);
    patch.last_synced_at = this.isoNow();
    patch.updated_at = patch.last_synced_at;
    return ok(
      this.store.update(storeContext(context), "repositories", id, patch),
      context.requestId,
    );
  }

  private listWorkflows(
    context: TenantContext,
    request: ApiRequest,
    websiteId?: KhanectId<"website">,
  ): ApiResponse<ListEnvelope<Workflow>> {
    if (websiteId) this.requireWebsite(context, websiteId);
    const records = this.store.list(
      storeContext(context),
      "workflows",
      websiteId ? { filter: { website_id: websiteId } } : {},
    );
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private createWorkflow(
    context: TenantContext,
    request: ApiRequest,
    websiteId: KhanectId<"website">,
  ): ApiResponse<ResourceEnvelope<Workflow>> {
    const body = expectObject(request.body);
    const website = this.requireWebsite(context, websiteId);
    const now = this.isoNow();
    const workflow: Workflow = {
      id: this.nextId("workflow"),
      project_id: website.project_id,
      website_id: website.id,
      owner_user_id: context.ownerUserId,
      name: requiredString(body, "name"),
      goal: requiredString(body, "goal"),
      start_url: optionalString(body.start_url) ?? website.url,
      entities: stringArray(body.entities),
      safe_inputs: safeObject(body.safe_inputs),
      forbidden_actions: jsonArray(body.forbidden_actions),
      success_signals: jsonArray(body.success_signals),
      auth_hints: safeObject(body.auth_hints),
      status: optionalWorkflowStatus(body.status) ?? "draft",
      readiness: "needs_setup",
      latest_scan_id: null,
      metadata: safeObject(body.metadata),
      archived_at: null,
      created_at: now,
      updated_at: now,
    };
    return created(
      this.store.create(storeContext(context), "workflows", workflow),
      context.requestId,
    );
  }

  private getWorkflow(
    context: TenantContext,
    id: KhanectId<"workflow">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Workflow>> {
    return ok(this.requireWorkflow(context, id), context.requestId);
  }

  private patchWorkflow(
    context: TenantContext,
    id: KhanectId<"workflow">,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Workflow>> {
    this.requireWorkflow(context, id);
    const patch = mutablePatch(expectObject(request.body), [
      "name",
      "goal",
      "start_url",
      "entities",
      "safe_inputs",
      "forbidden_actions",
      "success_signals",
      "auth_hints",
      "status",
      "readiness",
      "metadata",
    ]);
    if (patch.safe_inputs) patch.safe_inputs = safeObject(patch.safe_inputs);
    if (patch.auth_hints) patch.auth_hints = safeObject(patch.auth_hints);
    if (patch.metadata) patch.metadata = safeObject(patch.metadata);
    patch.updated_at = this.isoNow();
    return ok(this.store.update(storeContext(context), "workflows", id, patch), context.requestId);
  }

  private deleteWorkflow(
    context: TenantContext,
    id: KhanectId<"workflow">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Workflow>> {
    const existing = this.requireWorkflow(context, id);
    const archived = this.store.update(storeContext(context), "workflows", id, {
      status: "archived",
      archived_at: this.isoNow(),
      updated_at: this.isoNow(),
    });
    return ok({ ...existing, ...archived }, context.requestId);
  }

  private listScans(
    context: TenantContext,
    request: ApiRequest,
    workflowId: KhanectId<"workflow">,
  ): ApiResponse<ListEnvelope<Scan>> {
    this.requireWorkflow(context, workflowId);
    const records = this.store.list(storeContext(context), "scans", {
      filter: { workflow_id: workflowId },
    });
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private createScan(
    context: TenantContext,
    request: ApiRequest,
    workflowId: KhanectId<"workflow">,
  ): ApiResponse<ResourceEnvelope<Scan>> {
    const body = expectObject(request.body ?? {});
    const workflow = this.requireWorkflow(context, workflowId);
    const now = this.isoNow();
    const scan: Scan = {
      id: this.nextId("scan"),
      project_id: workflow.project_id,
      website_id: workflow.website_id,
      workflow_id: workflow.id,
      owner_user_id: context.ownerUserId,
      repository_id: optionalScanRepositoryId(body.repository_id),
      status: "queued",
      stage: "queued",
      readiness: "needs_setup",
      mode: optionalScanMode(body.mode) ?? "full",
      priority: optionalScanPriority(body.priority) ?? "normal",
      progress: { percent: 0, stage: "queued", queued_at: now },
      failure: null,
      retry_count: 0,
      source_scan_id: optionalScanId(body.source_scan_id),
      worker_id: null,
      request_id: context.requestId,
      metadata: safeObject(body.metadata),
      started_at: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
    };
    if (scan.repository_id) this.requireRepository(context, scan.repository_id);
    const createdScan = this.store.create(storeContext(context), "scans", scan);
    this.store.update(storeContext(context), "workflows", workflow.id, {
      status: "scanning",
      latest_scan_id: scan.id,
      updated_at: now,
    });
    this.store.update(storeContext(context), "websites", workflow.website_id, {
      latest_scan_id: scan.id,
      status: "scan_ready",
      updated_at: now,
    });
    this.createScanEvent(
      context,
      createdScan,
      "info",
      "scan.queued",
      "Scan queued for mock worker lease.",
      { mode: scan.mode, priority: scan.priority },
    );
    this.writeResourceAudit(context, {
      projectId: scan.project_id,
      websiteId: scan.website_id,
      resourceType: "scan",
      resourceId: scan.id,
      action: "scan.queued",
      metadata: { mode: scan.mode, priority: scan.priority },
    });
    return created(createdScan, context.requestId);
  }

  private getScan(
    context: TenantContext,
    id: KhanectId<"scan">,
    _request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<Scan>> {
    return ok(this.requireScan(context, id), context.requestId);
  }

  private runLocalMockWorker(
    context: TenantContext,
    request: ApiRequest,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ResourceEnvelope<JsonObject>> {
    this.requireLocalDevRequest(request);
    const scan = this.requireScan(context, scanId);
    if (scan.status !== "queued" && scan.status !== "running")
      throw new ApiRouteError(
        "CONFLICT",
        "Local mock worker can only run queued or running scans.",
        409,
        { scan_id: scan.id, status: scan.status },
      );

    const worker = createMockScanWorker({
      store: this.store,
      tenant: { ...context, projectId: scan.project_id },
      artifactRegistry: this.artifactRegistry,
      workerId: "worker_local_dev",
      now: this.#now,
      analysisFixtures: createAcmeCrmAnalysisFixtures(
        scan.id,
        this.requireWorkflow(context, scan.workflow_id).start_url,
      ),
    });
    const lease = worker.leaseNextScan();
    if (!lease || lease.scanId !== scan.id)
      throw new ApiRouteError("CONFLICT", "Local mock worker could not claim scan.", 409, {
        scan_id: scan.id,
      });

    let current = this.requireScan(context, scan.id);
    while (current.status === "running" && current.stage !== "completed") {
      current = worker.advance(scan.id);
    }
    const artifacts = this.artifactRegistry.listArtifacts({
      scanId: current.id,
      projectId: current.project_id,
    });
    const events = this.store.list(
      scanEventStoreContext(context, current.project_id),
      "scan_events",
      {
        filter: { scan_id: current.id },
      },
    );
    const readiness = evaluateReadiness({
      scan: current,
      artifacts,
      events,
      generatedAt: this.isoNow(),
    });
    return ok(
      {
        mode: "local_mock_only",
        scan: current,
        readiness,
        artifact_count: artifacts.length,
        artifact_types: artifacts.map((artifact) => artifact.type),
        artifact_ids: artifacts.map((artifact) => artifact.id),
      },
      context.requestId,
    );
  }

  private listScanEvents(
    context: TenantContext,
    request: ApiRequest,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ListEnvelope<ScanEvent>> {
    const scan = this.requireScan(context, scanId);
    const records = this.store.list(
      scanEventStoreContext(context, scan.project_id),
      "scan_events",
      { filter: { scan_id: scanId } },
    );
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private listScanArtifacts(
    context: TenantContext,
    request: ApiRequest,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ListEnvelope<Artifact>> {
    const scan = this.requireScan(context, scanId);
    const records = this.artifactRegistry.listArtifacts({
      scanId: scan.id,
      projectId: scan.project_id,
    });
    return listResponse(this.paginate(records, request), context.requestId);
  }

  private getScanReadiness(
    context: TenantContext,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ResourceEnvelope<ReturnType<typeof evaluateReadiness>>> {
    const scan = this.requireScan(context, scanId);
    const artifacts = this.artifactRegistry.listArtifacts({
      scanId: scan.id,
      projectId: scan.project_id,
    });
    const events = this.store.list(scanEventStoreContext(context, scan.project_id), "scan_events", {
      filter: { scan_id: scan.id },
    });
    return ok(
      evaluateReadiness({ scan, artifacts, events, generatedAt: this.isoNow() }),
      context.requestId,
    );
  }

  private getScanReport(
    context: TenantContext,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ResourceEnvelope<ReturnType<typeof readinessReportToArtifactContent>>> {
    const scan = this.requireScan(context, scanId);
    const artifacts = this.artifactRegistry.listArtifacts({
      scanId: scan.id,
      projectId: scan.project_id,
    });
    const events = this.store.list(scanEventStoreContext(context, scan.project_id), "scan_events", {
      filter: { scan_id: scan.id },
    });
    const report = createReadinessReport({ scan, artifacts, events, generatedAt: this.isoNow() });
    return ok(readinessReportToArtifactContent(report), context.requestId);
  }

  private getArtifact(
    context: TenantContext,
    artifactId: KhanectId<"artifact">,
  ): ApiResponse<ResourceEnvelope<Artifact>> {
    const artifact = this.requireArtifact(context, artifactId);
    return ok(artifact, context.requestId);
  }

  private previewArtifact(
    context: TenantContext,
    artifactId: KhanectId<"artifact">,
  ): ApiResponse<ResourceEnvelope<ArtifactPreview>> {
    this.requireArtifact(context, artifactId);
    const preview = this.artifactRegistry.previewArtifact(artifactId);
    if (!preview) throw new ApiRouteError("NOT_FOUND", "Artifact not found.", 404);
    return ok(preview, context.requestId);
  }

  private downloadArtifact(
    context: TenantContext,
    artifactId: KhanectId<"artifact">,
  ): ApiResponse<ResourceEnvelope<ArtifactDownload>> {
    this.requireArtifact(context, artifactId);
    const download = this.artifactRegistry.downloadArtifact(artifactId);
    if (!download) throw new ApiRouteError("NOT_FOUND", "Artifact not found.", 404);
    return ok(download, context.requestId);
  }

  private getOpenApiArtifact(
    context: TenantContext,
    artifactId: KhanectId<"artifact">,
  ): ApiResponse<ResourceEnvelope<ArtifactContent>> {
    const artifact = this.requireArtifact(context, artifactId);
    if (artifact.type !== "openapi_spec")
      throw new ApiRouteError("VALIDATION_FAILED", "Artifact is not an OpenAPI spec.", 422, {
        artifact_id: artifactId,
      });
    const content = this.artifactRegistry.getContent(artifactId);
    if (!content) throw new ApiRouteError("NOT_FOUND", "Artifact not found.", 404);
    return ok(content, context.requestId);
  }

  private listMcpServers(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ListEnvelope<HostedMcpServerMock>> {
    const projectId = request.query?.project_id as KhanectId<"project"> | undefined;
    if (projectId) this.requireProject(context, projectId);
    const servers = [...this.#mcpServers.values()]
      .filter((server) => (projectId ? server.project_id === projectId : true))
      .filter((server) => this.canAccessMcpServer(context, server));
    return listResponse(this.paginate(servers, request), context.requestId);
  }

  private createMcpServer(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<HostedMcpServerMock>> {
    const body = expectObject(request.body);
    const artifact = this.requireArtifact(
      context,
      requiredId(body, "artifact_id", "art_") as KhanectId<"artifact">,
    );
    if (artifact.type !== "mcp_bundle")
      throw new ApiRouteError(
        "VALIDATION_FAILED",
        "artifact_id must reference an MCP bundle artifact.",
        422,
        { artifact_id: artifact.id },
      );
    const now = this.isoNow();
    const scopes = stringArray(body.scopes);
    const server: HostedMcpServerMock = {
      id: this.nextId("mcpServer"),
      project_id: artifact.project_id,
      website_id: artifact.website_id,
      workflow_id: artifact.workflow_id,
      artifact_id: artifact.id,
      active_version: artifact.version,
      endpoint_url: null,
      status: "draft",
      scopes,
      readiness: artifact.readiness,
      label: optionalString(body.label) ?? `Hosted MCP ${artifact.version}`,
      published_at: null,
      paused_at: null,
      created_at: now,
      updated_at: now,
    };
    this.#mcpServers.set(server.id, server);
    return created({ ...server }, context.requestId);
  }

  private getMcpServer(
    context: TenantContext,
    id: KhanectId<"mcpServer">,
  ): ApiResponse<ResourceEnvelope<HostedMcpServerMock>> {
    return ok(this.requireMcpServer(context, id), context.requestId);
  }

  private publishMcpServer(
    context: TenantContext,
    id: KhanectId<"mcpServer">,
  ): ApiResponse<ResourceEnvelope<HostedMcpServerMock>> {
    const server = this.requireMcpServer(context, id);
    const planId = this.billingPlanId(context, server.project_id);
    const plan = getBillingPlan(planId);
    const activeCount = [...this.#mcpServers.values()].filter(
      (candidate) => candidate.project_id === server.project_id && candidate.status === "active",
    ).length;
    const entitlement = evaluateHostedPublishEntitlement(plan, activeCount);
    if (server.readiness !== "ready_hosted")
      throw new ApiRouteError(
        "HOSTED_MCP_NOT_ALLOWED",
        "Hosted MCP publish requires ready_hosted artifact readiness.",
        403,
        { readiness: server.readiness },
      );
    if (server.scopes.length === 0)
      throw new ApiRouteError(
        "HOSTED_MCP_NOT_ALLOWED",
        "Hosted MCP publish requires at least one scope.",
        403,
        { scopes: server.scopes },
      );
    if (!entitlement.allowed)
      throw new ApiRouteError("HOSTED_MCP_NOT_ALLOWED", entitlement.reason, 403, {
        plan_id: plan.id,
      });
    const now = this.isoNow();
    const published: HostedMcpServerMock = {
      ...server,
      status: "active",
      endpoint_url: `https://mcp.khanect.mock/s/${server.id}`,
      published_at: server.published_at ?? now,
      paused_at: null,
      updated_at: now,
    };
    this.#mcpServers.set(server.id, published);
    this.writeResourceAudit(context, {
      projectId: server.project_id,
      websiteId: server.website_id,
      resourceType: "mcp_server",
      resourceId: server.id,
      action: "mcp_server.published",
      metadata: { readiness: server.readiness, scope_count: server.scopes.length },
    });
    return ok({ ...published }, context.requestId);
  }

  private pauseMcpServer(
    context: TenantContext,
    id: KhanectId<"mcpServer">,
  ): ApiResponse<ResourceEnvelope<HostedMcpServerMock>> {
    const server = this.requireMcpServer(context, id);
    if (server.status !== "active" && server.status !== "publishing")
      throw new ApiRouteError(
        "CONFLICT",
        "Only active or publishing MCP servers can be paused.",
        409,
        { status: server.status },
      );
    const now = this.isoNow();
    const paused: HostedMcpServerMock = {
      ...server,
      status: "paused",
      paused_at: now,
      updated_at: now,
    };
    this.#mcpServers.set(server.id, paused);
    this.writeResourceAudit(context, {
      projectId: server.project_id,
      websiteId: server.website_id,
      resourceType: "mcp_server",
      resourceId: server.id,
      action: "mcp_server.paused",
      metadata: { previous_status: server.status },
    });
    return ok({ ...paused }, context.requestId);
  }

  private getMcpServerUsage(
    context: TenantContext,
    id: KhanectId<"mcpServer">,
  ): ApiResponse<
    ResourceEnvelope<ReturnType<typeof summarizeUsage> & { events: HostedUsageEvent[] }>
  > {
    const server = this.requireMcpServer(context, id);
    const events = this.usageEventsForServer(server);
    return ok(
      {
        ...summarizeUsage({
          project_id: server.project_id,
          plan: getBillingPlan(this.billingPlanId(context, server.project_id)),
          events,
        }),
        events,
      },
      context.requestId,
    );
  }

  private getUsageSummary(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<ReturnType<typeof summarizeUsage>>> {
    const projectId = this.requireUsageProject(context, request);
    const events = this.usageEventsForProject(context, projectId);
    return ok(
      summarizeUsage({
        project_id: projectId,
        plan: getBillingPlan(this.billingPlanId(context, projectId)),
        events,
      }),
      context.requestId,
    );
  }

  private listUsageEvents(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ListEnvelope<HostedUsageEvent>> {
    const projectId = this.requireUsageProject(context, request);
    return listResponse(
      this.paginate(this.usageEventsForProject(context, projectId), request),
      context.requestId,
    );
  }

  private getBillingSubscription(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<ReturnType<typeof createBillingSubscriptionMock>>> {
    const projectId = this.requireUsageProject(context, request);
    const events = this.usageEventsForProject(context, projectId);
    return ok(
      createBillingSubscriptionMock({
        project_id: projectId,
        plan: getBillingPlan(this.billingPlanId(context, projectId)),
        events,
      }),
      context.requestId,
    );
  }

  private rerunScan(
    context: TenantContext,
    request: ApiRequest,
    scanId: KhanectId<"scan">,
  ): ApiResponse<ResourceEnvelope<Scan>> {
    const source = this.requireScan(context, scanId);
    const body = expectObject(request.body ?? {});
    const workflow = this.requireWorkflow(context, source.workflow_id);
    const now = this.isoNow();
    const scan: Scan = {
      ...source,
      id: this.nextId("scan"),
      status: "queued",
      stage: "queued",
      readiness: "needs_setup",
      mode: optionalScanMode(body.mode) ?? "rerun",
      priority: optionalScanPriority(body.priority) ?? source.priority,
      progress: { percent: 0, stage: "queued", queued_at: now, rerun_of: source.id },
      failure: null,
      retry_count: source.retry_count + 1,
      source_scan_id: source.id,
      worker_id: null,
      request_id: context.requestId,
      metadata: safeObject(body.metadata),
      started_at: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
    };
    const createdScan = this.store.create(storeContext(context), "scans", scan);
    this.store.update(storeContext(context), "workflows", workflow.id, {
      status: "scanning",
      latest_scan_id: scan.id,
      updated_at: now,
    });
    this.store.update(storeContext(context), "websites", workflow.website_id, {
      latest_scan_id: scan.id,
      updated_at: now,
    });
    this.createScanEvent(
      context,
      createdScan,
      "info",
      "scan.rerun_queued",
      "Scan rerun queued for mock worker lease.",
      { source_scan_id: source.id },
    );
    return created(createdScan, context.requestId);
  }

  private getActivationAnalytics(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<ActivationAnalyticsSummary>> {
    const scope = this.analyticsScope(context, request);
    const websites = this.filteredByProjects(
      this.store.list(storeContext(context), "websites"),
      scope.projectIds,
    );
    const repositories = this.filteredByProjects(
      this.store.list(storeContext(context), "repositories"),
      scope.projectIds,
    );
    const workflows = this.filteredByProjects(
      this.store.list(storeContext(context), "workflows"),
      scope.projectIds,
    );
    const scans = this.filteredByProjects(
      this.store.list(storeContext(context), "scans"),
      scope.projectIds,
    );
    const events = scope.projectIds.flatMap((projectId) =>
      this.store.list(scanEventStoreContext(context, projectId), "scan_events"),
    );
    const usageEvents = scope.projectIds.flatMap((projectId) =>
      this.usageEventsForProject(context, projectId),
    );
    const readinessDistribution = emptyReadinessDistribution();
    for (const workflow of workflows) readinessDistribution[workflow.readiness] += 1;
    for (const scan of scans) readinessDistribution[scan.readiness] += 1;
    const hostedUsage = summarizeUsage({
      project_id: scope.projectId ?? ("proj_all" as KhanectId<"project">),
      plan: getBillingPlan("pro"),
      events: usageEvents,
    });
    const activeServers = [...this.#mcpServers.values()].filter(
      (server) => scope.projectIds.includes(server.project_id) && server.status === "active",
    ).length;
    const completedScans = scans.filter((scan) => scan.status === "completed").length;
    const failedScans = scans.filter((scan) => scan.status === "failed").length;
    const readyWorkflows = workflows.filter(
      (workflow) => workflow.readiness === "ready_local" || workflow.readiness === "ready_hosted",
    ).length;
    const metrics: AnalyticsMetric[] = [
      {
        label: "Connected websites",
        value: websites.filter(
          (website) => website.status === "connected" || website.status === "scan_ready",
        ).length,
        status: "ready_local",
        description: "Websites ready for workflow scan setup.",
      },
      {
        label: "Linked repositories",
        value: repositories.length,
        status: repositories.length > 0 ? "ready_local" : "needs_setup",
        description: "Repo metadata linked without raw source or secrets.",
      },
      {
        label: "Completed scans",
        value: completedScans,
        status: completedScans > 0 ? "ready_local" : "partial",
        description: "Workflow scans with completed lifecycle state.",
      },
      {
        label: "Ready workflows",
        value: readyWorkflows,
        status: readyWorkflows > 0 ? "ready_local" : "partial",
        description: "Workflows at ready_local or ready_hosted.",
      },
      {
        label: "Hosted published servers",
        value: activeServers,
        status: activeServers > 0 ? "ready_hosted" : "partial",
        description: "Hosted MCP mocks currently active behind gates.",
      },
      {
        label: "Billable hosted calls",
        value: hostedUsage.billable_calls,
        status: hostedUsage.billable_calls > 0 ? "ready_hosted" : "partial",
        description: "Policy-allowed hosted calls counted for usage analytics.",
      },
      {
        label: "Recovery events",
        value:
          events.filter((event) => event.level === "warning" || event.level === "error").length +
          failedScans,
        status: failedScans > 0 ? "warning" : "healthy",
        description: "Failures or warnings requiring support follow-up.",
      },
    ];
    return ok(
      {
        project_id: scope.projectId ?? "all",
        generated_at: this.isoNow(),
        metrics,
        readiness_distribution: readinessDistribution,
        hosted_usage: hostedUsage,
        support_signals: {
          failed_scans: failedScans,
          policy_blocked_calls: usageEvents.filter((event) => event.outcome === "policy_blocked")
            .length,
          request_ids: [
            ...new Set(
              [
                ...scans.map((scan) => scan.request_id),
                ...usageEvents.map((event) => event.request_id),
              ].filter(Boolean),
            ),
          ].slice(0, 10) as string[],
        },
      },
      context.requestId,
    );
  }

  private getActivationFunnel(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ResourceEnvelope<ActivationFunnelSummary>> {
    const scope = this.analyticsScope(context, request);
    const websites = this.filteredByProjects(
      this.store.list(storeContext(context), "websites"),
      scope.projectIds,
    );
    const repositories = this.filteredByProjects(
      this.store.list(storeContext(context), "repositories"),
      scope.projectIds,
    );
    const workflows = this.filteredByProjects(
      this.store.list(storeContext(context), "workflows"),
      scope.projectIds,
    );
    const scans = this.filteredByProjects(
      this.store.list(storeContext(context), "scans"),
      scope.projectIds,
    );
    const artifacts = scope.projectIds.flatMap((projectId) =>
      this.artifactRegistry.listArtifacts({ projectId }),
    );
    const activeServers = [...this.#mcpServers.values()].filter(
      (server) => scope.projectIds.includes(server.project_id) && server.status === "active",
    ).length;
    const usageEvents = scope.projectIds.flatMap((projectId) =>
      this.usageEventsForProject(context, projectId),
    );
    const stages: FunnelStageSummary[] = [
      funnelStage(
        "website_connect",
        "Website connected",
        websites.filter(
          (website) => website.status === "connected" || website.status === "scan_ready",
        ).length,
        "Connect target website with consent",
      ),
      funnelStage(
        "project_link",
        "Project linked",
        repositories.length,
        "Link local repo metadata with CLI",
      ),
      funnelStage(
        "workflow_scan",
        "Workflow scanned",
        scans.filter(
          (scan) =>
            scan.status === "completed" || scan.status === "running" || scan.status === "queued",
        ).length,
        "Run safe workflow scan",
      ),
      funnelStage(
        "artifact_review",
        "Artifacts reviewed",
        artifacts.length,
        "Review OpenAPI/MCP/report artifacts",
      ),
      funnelStage(
        "local_mcp",
        "Local MCP ready",
        workflows.filter(
          (workflow) =>
            workflow.readiness === "ready_local" || workflow.readiness === "ready_hosted",
        ).length,
        "Run local MCP from ready artifacts",
      ),
      funnelStage(
        "hosted_publish",
        "Hosted published",
        activeServers,
        "Publish only ready_hosted workflows",
      ),
      funnelStage(
        "usage_analytics",
        "Usage visible",
        usageEvents.length,
        "Inspect hosted usage and support request IDs",
      ),
    ];
    return ok(
      { project_id: scope.projectId ?? "all", generated_at: this.isoNow(), stages },
      context.requestId,
    );
  }

  private listAuditEvents(
    context: TenantContext,
    request: ApiRequest,
  ): ApiResponse<ListEnvelope<AuditEventSummary>> {
    const projectId = request.query?.project_id as KhanectId<"project"> | undefined;
    if (projectId) this.requireProject(context, projectId);
    const ownedProjectIds = new Set(
      this.store.list(storeContext(context), "projects").map((project) => project.id),
    );
    const action = request.query?.action;
    const resourceType = request.query?.resource_type;
    const severity = request.query?.severity;
    const events = apiAuditSink
      .list()
      .filter(
        (event) =>
          event.actor_user_id === context.ownerUserId ||
          (event.project_id ? ownedProjectIds.has(event.project_id) : false),
      )
      .filter((event) => (projectId ? event.project_id === projectId : true))
      .filter((event) => (action ? event.action === action : true))
      .filter((event) => (resourceType ? event.resource_type === resourceType : true))
      .filter((event) => (severity ? event.severity === severity : true))
      .map(toAuditEventSummary);
    return listResponse(this.paginate(events, request), context.requestId);
  }

  private analyticsScope(
    context: TenantContext,
    request: ApiRequest,
  ): { projectId?: KhanectId<"project">; projectIds: KhanectId<"project">[] } {
    const projectId = request.query?.project_id as KhanectId<"project"> | undefined;
    if (projectId) {
      this.requireProject(context, projectId);
      return { projectId, projectIds: [projectId] };
    }
    return {
      projectIds: this.store.list(storeContext(context), "projects").map((project) => project.id),
    };
  }

  private filteredByProjects<T extends { project_id: KhanectId<"project"> }>(
    records: T[],
    projectIds: KhanectId<"project">[],
  ): T[] {
    return records.filter((record) => projectIds.includes(record.project_id));
  }

  private writeResourceAudit(
    context: TenantContext,
    input: {
      projectId?: KhanectId<"project"> | null;
      websiteId?: KhanectId<"website"> | null;
      resourceType: string;
      resourceId?: string | null;
      action: string;
      severity?: AuditLog["severity"];
      metadata?: JsonObject;
    },
  ): void {
    apiAuditSink.write({
      actorUserId: context.ownerUserId,
      projectId: input.projectId ?? null,
      websiteId: input.websiteId ?? null,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      action: input.action,
      severity: input.severity ?? "info",
      requestId: context.requestId,
      metadata: input.metadata ?? {},
      now: this.#now(),
    });
  }

  private createScanEvent(
    context: TenantContext,
    scan: Scan,
    level: ScanEvent["level"],
    eventType: string,
    message: string,
    metadata: JsonObject,
  ): ScanEvent {
    const event: ScanEvent = {
      id: this.nextId("scanEvent"),
      scan_id: scan.id,
      project_id: scan.project_id,
      website_id: scan.website_id,
      workflow_id: scan.workflow_id,
      stage: scan.stage,
      level,
      event_type: eventType,
      message,
      metadata,
      duration_ms: null,
      retry_count: scan.retry_count,
      request_id: context.requestId,
      created_at: this.isoNow(),
    };
    return this.store.create(scanEventStoreContext(context, scan.project_id), "scan_events", event);
  }

  private requireLocalDevRequest(request: ApiRequest): void {
    const hostHeader = headerValue(request.headers?.host);
    const host = parseHostHeader(hostHeader);
    if (!this.#enableLocalMockWorkerEndpoint || !host || !isLocalhostName(host))
      throw new ApiRouteError(
        "FORBIDDEN",
        "Local mock worker endpoint is disabled unless explicitly enabled for localhost development.",
        403,
        {
          enabled: this.#enableLocalMockWorkerEndpoint,
          host: hostHeader ?? "missing",
        },
      );
  }

  private requireProject(context: TenantContext, id: KhanectId<"project">): Project {
    const project = this.store.get(storeContext(context), "projects", id);
    if (!project) throw new ApiRouteError("NOT_FOUND", "Project not found.", 404);
    return project;
  }

  private requireWebsite(
    context: TenantContext,
    id: KhanectId<"website">,
    options: { includeArchived?: boolean } = {},
  ): Website {
    const website = this.store.get(storeContext(context), "websites", id);
    if (!website || (!options.includeArchived && isArchived(website))) {
      throw new ApiRouteError("NOT_FOUND", "Website not found.", 404);
    }
    this.requireProject(context, website.project_id);
    return website;
  }

  private requireRepository(context: TenantContext, id: KhanectId<"repository">): Repository {
    const repository = this.store.get(storeContext(context), "repositories", id);
    if (!repository) throw new ApiRouteError("NOT_FOUND", "Repository not found.", 404);
    this.requireWebsite(context, repository.website_id);
    return repository;
  }

  private requireWorkflow(context: TenantContext, id: KhanectId<"workflow">): Workflow {
    const workflow = this.store.get(storeContext(context), "workflows", id);
    if (!workflow) throw new ApiRouteError("NOT_FOUND", "Workflow not found.", 404);
    this.requireWebsite(context, workflow.website_id);
    return workflow;
  }

  private requireScan(context: TenantContext, id: KhanectId<"scan">): Scan {
    const scan = this.store.get(storeContext(context), "scans", id);
    if (!scan) throw new ApiRouteError("NOT_FOUND", "Scan not found.", 404);
    this.requireWorkflow(context, scan.workflow_id);
    return scan;
  }

  private requireArtifact(context: TenantContext, id: KhanectId<"artifact">): Artifact {
    const artifact = this.artifactRegistry.getArtifact(id);
    if (!artifact) throw new ApiRouteError("NOT_FOUND", "Artifact not found.", 404);
    this.requireScan(context, artifact.scan_id);
    return artifact;
  }

  private requireMcpServer(
    context: TenantContext,
    id: KhanectId<"mcpServer">,
  ): HostedMcpServerMock {
    const server = this.#mcpServers.get(id);
    if (!server || !this.canAccessMcpServer(context, server))
      throw new ApiRouteError("NOT_FOUND", "MCP server not found.", 404);
    return { ...server, scopes: [...server.scopes] };
  }

  private canAccessMcpServer(context: TenantContext, server: HostedMcpServerMock): boolean {
    try {
      this.requireArtifact(context, server.artifact_id);
      return true;
    } catch {
      return false;
    }
  }

  private requireUsageProject(context: TenantContext, request: ApiRequest): KhanectId<"project"> {
    const queryProjectId = request.query?.project_id;
    const projectId = (queryProjectId ??
      this.store.list(storeContext(context), "projects")[0]?.id) as
      | KhanectId<"project">
      | undefined;
    if (!projectId)
      throw new ApiRouteError(
        "VALIDATION_FAILED",
        "project_id is required when no project exists.",
        422,
        { field: "project_id" },
      );
    this.requireProject(context, projectId);
    return projectId;
  }

  private usageEventsForProject(
    context: TenantContext,
    projectId: KhanectId<"project">,
  ): HostedUsageEvent[] {
    return [...this.#mcpServers.values()]
      .filter(
        (server) => server.project_id === projectId && this.canAccessMcpServer(context, server),
      )
      .flatMap((server) => this.usageEventsForServer(server));
  }

  private usageEventsForServer(server: HostedMcpServerMock): HostedUsageEvent[] {
    const tool = server.scopes[0]?.replace(".", "_") ?? "mock_tool_call";
    const outcomes =
      server.status === "active"
        ? (["success", "failure", "policy_blocked"] as const)
        : (["policy_blocked"] as const);
    return outcomes.map((outcome, index) =>
      createMockUsageEvent({
        sequence: index + 1,
        project_id: server.project_id,
        website_id: server.website_id,
        workflow_id: server.workflow_id,
        mcp_server_id: server.id,
        tool_name: tool,
        outcome,
        request_id: `${server.id}_req_${index + 1}`,
        occurred_at: this.isoNow(),
      }),
    );
  }

  private billingPlanId(context: TenantContext, projectId: KhanectId<"project">): BillingPlanId {
    const raw = this.requireProject(context, projectId).metadata.billing_plan;
    if (raw === "free_developer" || raw === "growth_enterprise" || raw === "pro") return raw;
    return "pro";
  }

  private paginate<T extends { id: string }>(
    records: T[],
    request: ApiRequest,
  ): { data: T[]; limit: number; next_cursor: string | null } {
    const limit = Math.min(Number(request.query?.limit ?? DEFAULT_LIMIT), MAX_LIMIT);
    if (!Number.isInteger(limit) || limit < 1)
      throw new ApiRouteError("VALIDATION_FAILED", "limit must be integer between 1 and 100.", 422);
    const cursor = request.query?.cursor;
    const sorted = [...records].sort((a, b) => a.id.localeCompare(b.id));
    const start = cursor ? sorted.findIndex((record) => record.id === cursor) + 1 : 0;
    const data = sorted.slice(Math.max(start, 0), Math.max(start, 0) + limit);
    const hasMore = sorted.length > Math.max(start, 0) + limit;
    return { data, limit, next_cursor: hasMore ? (data.at(-1)?.id ?? null) : null };
  }

  private prepareIdempotency(
    context: TenantContext,
    request: ApiRequest,
  ):
    | {
        cacheKey: string;
        key: string;
        fingerprint: string;
        cached?: ApiResponse;
        conflict?: boolean;
      }
    | undefined {
    if (request.method !== "POST" && request.method !== "PATCH" && request.method !== "DELETE")
      return undefined;
    const key = firstHeader(request.headers, "idempotency-key");
    if (!key) return undefined;
    const parsed = parsePath(request.path);
    const fingerprint = stableJson(request.body ?? null);
    const cacheKey = `${context.ownerUserId}:${request.method}:${parsed.normalizedPath}:${key}`;
    const existing = this.#idempotency.get(cacheKey);
    if (!existing) return { cacheKey, key, fingerprint };
    if (existing.fingerprint !== fingerprint) return { cacheKey, key, fingerprint, conflict: true };
    return { cacheKey, key, fingerprint, cached: existing.response };
  }

  private toErrorResponse(error: unknown, requestId: string): ApiResponse<ApiErrorEnvelope> {
    if (error instanceof AuthError)
      return errorResponse(
        requestId,
        error.status,
        error.code === "AUTH_REQUIRED" ? "AUTH_REQUIRED" : "FORBIDDEN",
        error.message,
        error.auditMetadata,
      );
    if (error instanceof ApiRouteError)
      return errorResponse(requestId, error.status, error.code, error.message, error.details);
    if (error instanceof TenantAccessError)
      return errorResponse(requestId, 404, "NOT_FOUND", "Resource not found.", {});
    if (error instanceof Error && error.name === "SchemaValidationError")
      return errorResponse(requestId, 422, "VALIDATION_FAILED", error.message, {});
    const message = error instanceof Error ? error.message : "Unexpected API failure.";
    return errorResponse(requestId, 500, "INTERNAL_ERROR", message, {});
  }

  private reserveSequenceFromId(id: string): void {
    const suffix = /_mock_(\d+)$/.exec(id)?.[1];
    if (suffix) this.#sequence = Math.max(this.#sequence, Number(suffix));
  }

  private nextId<
    K extends
      | "project"
      | "website"
      | "repository"
      | "workflow"
      | "scan"
      | "scanEvent"
      | "mcpServer",
  >(kind: K): KhanectId<K> {
    this.#sequence += 1;
    return createMockId(kind, `mock_${this.#sequence}`) as KhanectId<K>;
  }

  private isoNow(): string {
    return this.#now().toISOString();
  }
}

export function createKhanectResourceApi(options?: KhanectResourceApiOptions): KhanectResourceApi {
  return new KhanectResourceApi(options);
}

class ApiRouteError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly status: number,
    readonly details: JsonObject = {},
  ) {
    super(message);
    this.name = "ApiRouteError";
  }
}

function parsePath(path: string): ParsedPath {
  const normalizedPath = `/${path.split("?")[0]?.replace(/^\/+|\/+$/g, "") ?? ""}`;
  return {
    normalizedPath,
    parts: normalizedPath.split("/").filter(Boolean).map(decodeURIComponent),
  };
}

function headerValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parseHostHeader(value: string | undefined): string | undefined {
  const host = value?.trim().toLowerCase();
  if (!host) return undefined;
  if (host.startsWith("["))
    return host.slice(1, host.indexOf("]") === -1 ? undefined : host.indexOf("]"));
  const colonCount = host.split(":").length - 1;
  if (colonCount === 1) return host.split(":")[0];
  return host;
}

function isLocalhostName(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function storeContext(context: TenantContext): { ownerUserId: KhanectId<"user"> } {
  return { ownerUserId: context.ownerUserId };
}

function scanEventStoreContext(
  context: TenantContext,
  projectId: KhanectId<"project">,
): { ownerUserId: KhanectId<"user">; projectId: KhanectId<"project"> } {
  return { ownerUserId: context.ownerUserId, projectId };
}

function ok<T>(data: T, requestId: string): ApiResponse<ResourceEnvelope<T>> {
  return { status: 200, body: { data, request_id: requestId } };
}

function created<T>(data: T, requestId: string): ApiResponse<ResourceEnvelope<T>> {
  return { status: 201, body: { data, request_id: requestId } };
}

function listResponse<T>(
  page: { data: T[]; limit: number; next_cursor: string | null },
  requestId: string,
): ApiResponse<ListEnvelope<T>> {
  return {
    status: 200,
    body: {
      data: page.data,
      pagination: { limit: page.limit, next_cursor: page.next_cursor },
      request_id: requestId,
    },
  };
}

function errorResponse(
  requestId: string,
  status: number,
  code: ApiErrorCode,
  message: string,
  details: JsonObject,
): ApiResponse<ApiErrorEnvelope> {
  return {
    status,
    body: {
      error: {
        code,
        message,
        details: redactJsonValue(details) as JsonObject,
        retryable: status >= 500 || status === 429,
      },
      request_id: requestId,
    },
  };
}

function emptyReadinessDistribution(): Record<ReadinessStatus, number> {
  return { needs_setup: 0, blocked: 0, partial: 0, ready_local: 0, ready_hosted: 0 };
}

function funnelStage(
  id: FunnelStageSummary["id"],
  label: string,
  count: number,
  nextAction: string,
): FunnelStageSummary {
  return {
    id,
    label,
    count,
    dropoff_risk: count > 3 ? "low" : count > 0 ? "medium" : "high",
    next_action: nextAction,
  };
}

function toAuditEventSummary(event: AuditLog): AuditEventSummary {
  return {
    id: event.id,
    actor_user_id: event.actor_user_id ?? null,
    project_id: event.project_id ?? null,
    website_id: event.website_id ?? null,
    resource_type: event.resource_type,
    resource_id: event.resource_id ?? null,
    action: event.action,
    severity: event.severity,
    request_id: event.request_id ?? null,
    metadata: redactJsonValue(event.metadata) as JsonObject,
    created_at: event.created_at,
  };
}

function expectObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ApiRouteError("VALIDATION_FAILED", "Request body must be object.", 422);
  return value as Record<string, unknown>;
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.trim() === "")
    throw new ApiRouteError("VALIDATION_FAILED", `${key} is required.`, 422, { field: key });
  return value.trim();
}

function optionalString(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string")
    throw new ApiRouteError("VALIDATION_FAILED", "Expected string.", 422);
  return value;
}

function stringOrNull(value: unknown): string | null {
  return optionalString(value) ?? null;
}

function requiredId(body: Record<string, unknown>, key: string, prefix: string): string {
  const value = requiredString(body, key);
  if (!value.startsWith(prefix))
    throw new ApiRouteError("VALIDATION_FAILED", `${key} has invalid id prefix.`, 422, {
      field: key,
    });
  return value;
}

function optionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "boolean")
    throw new ApiRouteError("VALIDATION_FAILED", "Expected boolean.", 422);
  return value;
}

function safeObject(value: unknown): JsonObject {
  if (value === undefined || value === null) return {};
  if (typeof value !== "object" || Array.isArray(value))
    throw new ApiRouteError("VALIDATION_FAILED", "Expected object.", 422);
  validateSafeMetadata(value as JsonObject);
  return value as JsonObject;
}

function stringArray(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
    throw new ApiRouteError("VALIDATION_FAILED", "Expected string array.", 422);
  return value;
}

function jsonArray(value: unknown): JsonValue[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new ApiRouteError("VALIDATION_FAILED", "Expected array.", 422);
  return value as JsonValue[];
}

function mutablePatch(body: Record<string, unknown>, allowed: string[]): Record<string, unknown> {
  for (const key of Object.keys(body)) {
    if (IMMUTABLE_KEYS.has(key) || !allowed.includes(key))
      throw new ApiRouteError("VALIDATION_FAILED", `${key} cannot be changed.`, 422, {
        field: key,
      });
  }
  return { ...body };
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "project"
  );
}

function readWebsiteDevStorageSnapshot(path: string): WebsiteDevStorageSnapshot {
  if (!existsSync(path)) return { projects: [], websites: [] };
  const raw = readFileSync(path, "utf8");
  if (!raw.trim()) return { projects: [], websites: [] };
  const parsed = JSON.parse(raw) as Website[] | Partial<WebsiteDevStorageSnapshot>;
  if (Array.isArray(parsed)) return { projects: [], websites: parsed };
  return {
    projects: parsed.projects ?? [],
    websites: parsed.websites ?? [],
  };
}

function normalizeWebsiteUrl(value: string): string {
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Invalid protocol");
    return url.toString();
  } catch {
    throw new ApiRouteError("VALIDATION_FAILED", "url must be valid URL or bare domain.", 422, {
      field: "url",
    });
  }
}

function normalizeHost(url: string): string {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    throw new ApiRouteError("VALIDATION_FAILED", "url must be valid URL.", 422, { field: "url" });
  }
}

function includeArchived(request: ApiRequest): boolean {
  return request.query?.include_archived === "true";
}

function isArchived(record: { deleted_at?: string | null }): boolean {
  return Boolean(record.deleted_at);
}

function firstHeader(headers: ApiRequest["headers"], key: string): string | undefined {
  if (!headers) return undefined;
  const match = Object.entries(headers).find(
    ([header]) => header.toLowerCase() === key.toLowerCase(),
  );
  const value = match?.[1];
  return Array.isArray(value) ? value[0] : value;
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, child]) => `${JSON.stringify(key)}:${stableJson(child)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

function optionalProjectStatus(value: unknown): Project["status"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "active" || value === "disabled" || value === "archived") return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid project status.", 422);
}

function optionalWebsiteStatus(value: unknown): Website["status"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    value === "needs_setup" ||
    value === "connected" ||
    value === "scan_ready" ||
    value === "blocked" ||
    value === "disabled"
  )
    return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid website status.", 422);
}

function optionalReadinessStatus(value: unknown): ReadinessStatus | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    value === "needs_setup" ||
    value === "blocked" ||
    value === "partial" ||
    value === "ready_local" ||
    value === "ready_hosted"
  )
    return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid readiness status.", 422);
}

function optionalProvider(value: unknown): Repository["provider"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "local_cli" || value === "github" || value === "gitlab" || value === "manual")
    return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid repository provider.", 422);
}

function optionalWorkflowStatus(value: unknown): Workflow["status"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    value === "draft" ||
    value === "scanning" ||
    value === "active" ||
    value === "blocked" ||
    value === "archived"
  )
    return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid workflow status.", 422);
}

function optionalScanMode(value: unknown): Scan["mode"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "full" || value === "quick" || value === "rerun" || value === "verification_only")
    return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid scan mode.", 422);
}

function optionalScanPriority(value: unknown): Scan["priority"] | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "low" || value === "normal" || value === "high") return value;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid scan priority.", 422);
}

function optionalScanId(value: unknown): KhanectId<"scan"> | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.startsWith("scan_")) return value as KhanectId<"scan">;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid scan id.", 422, {
    field: "source_scan_id",
  });
}

function optionalScanRepositoryId(value: unknown): KhanectId<"repository"> | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.startsWith("repo_"))
    return value as KhanectId<"repository">;
  throw new ApiRouteError("VALIDATION_FAILED", "Invalid repository id.", 422, {
    field: "repository_id",
  });
}
