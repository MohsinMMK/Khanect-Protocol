import {
  type JsonObject,
  type JsonValue,
  type KhanectId,
  type ReadinessStatus,
} from "@khanect/shared";

export interface WorkflowOpenApiInput {
  workflowId: KhanectId<"workflow">;
  scanId: KhanectId<"scan">;
  artifactId: KhanectId<"artifact">;
  name: string;
  goal: string;
  startUrl: string;
  version?: string;
  generatedAt?: string;
  confidence?: number;
  readiness?: ReadinessStatus;
  requiredScopes?: readonly string[];
  urlEvidence?: {
    title?: string | null;
    forms?: readonly {
      selector: string;
      method: string;
      action: string | null;
      inputs: readonly {
        name: string | null;
        type: string;
        label: string | null;
        redacted?: boolean;
      }[];
    }[];
    evidence?: readonly {
      kind: string;
      source: string;
      selector?: string;
      confidence?: string;
      detail?: string;
    }[];
  };
  repoAnalysis?: {
    routes?: readonly {
      path: string;
      route?: string;
      method?: string;
      symbol?: string;
      confidence?: string;
    }[];
    apiHandlers?: readonly {
      path: string;
      route?: string;
      method?: string;
      symbol?: string;
      confidence?: string;
    }[];
    schemas?: readonly { path: string; symbol?: string; confidence?: string }[];
    evidence?: readonly {
      kind: string;
      source: string;
      selector?: string;
      confidence?: string;
      detail?: string;
    }[];
  };
}

export type OpenApiDocument = JsonObject;

export interface OpenApiValidationResult {
  valid: boolean;
  issues: string[];
}

export function generateWorkflowOpenApi(input: WorkflowOpenApiInput): OpenApiDocument {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const routeCandidates = [
    ...(input.repoAnalysis?.apiHandlers ?? []),
    ...(input.repoAnalysis?.routes ?? []),
  ];
  const operations =
    routeCandidates.length > 0
      ? routeCandidates.slice(0, 12)
      : [
          {
            route: pathFromUrl(input.startUrl),
            method: "POST",
            path: "fixture",
            symbol: input.name,
            confidence: "medium",
          },
        ];
  const paths: JsonObject = {};
  const usedOperationIds = new Set<string>();

  operations.forEach((candidate, index) => {
    const method = normalizeMethod(candidate.method, index);
    const path = normalizeRoute(candidate.route ?? pathFromUrl(input.startUrl));
    const operationId = uniqueOperationId(
      operationIdFrom(input.name, method, path, candidate.symbol),
      usedOperationIds,
    );
    const evidenceRefs = evidenceRefsFor(input, candidate.path ?? input.startUrl);
    paths[path] = {
      ...(isJsonObject(paths[path]) ? paths[path] : {}),
      [method.toLowerCase()]: {
        operationId,
        tags: [slug(input.name)],
        summary: `${input.name}: ${method} ${path}`,
        description: input.goal,
        security: input.requiredScopes?.length
          ? [{ targetAuth: input.requiredScopes }]
          : [{ targetAuth: [] }],
        requestBody: {
          required: method !== "GET",
          content: {
            "application/json": {
              schema: requestSchemaFrom(input),
              examples: { fixture: { value: examplePayloadFrom(input) } },
            },
          },
        },
        responses: {
          "200": {
            description: "Workflow action result.",
            content: {
              "application/json": {
                schema: responseSchema(),
                examples: { success: { value: { ok: true, workflow_id: input.workflowId } } },
              },
            },
          },
          "400": { description: "Invalid workflow action input." },
        },
        "x-khanect": xKhanect(input, evidenceRefs, generatedAt),
      },
    } as JsonObject;
  });

  return {
    openapi: "3.1.0",
    info: {
      title: `${input.name} Agent API`,
      version: input.version ?? `${input.scanId}-v1`,
      description: `Generated workflow API for ${input.goal}`,
    },
    servers: [
      {
        url: new URL(input.startUrl).origin,
        description: "Target SaaS origin inferred from scan fixture.",
      },
    ],
    paths,
    components: {
      securitySchemes: {
        targetAuth: {
          type: "http",
          scheme: "bearer",
          description:
            "Target-site auth wrapper token. Khanect stores only secret refs in production.",
        },
      },
    },
    "x-khanect": xKhanect(input, evidenceRefsFor(input, input.startUrl), generatedAt),
  };
}

export function validateGeneratedOpenApi(document: OpenApiDocument): OpenApiValidationResult {
  const issues: string[] = [];
  if (typeof document.openapi !== "string" || !document.openapi.startsWith("3."))
    issues.push("openapi must be 3.x");
  if (
    !isJsonObject(document.info) ||
    typeof document.info.title !== "string" ||
    typeof document.info.version !== "string"
  )
    issues.push("info.title and info.version required");
  if (!isJsonObject(document.paths) || Object.keys(document.paths).length === 0)
    issues.push("at least one path required");
  if (!isJsonObject(document["x-khanect"])) issues.push("root x-khanect metadata required");

  const operationIds = new Set<string>();
  for (const [path, item] of Object.entries(isJsonObject(document.paths) ? document.paths : {})) {
    if (!isJsonObject(item)) {
      issues.push(`path ${path} must be object`);
      continue;
    }
    for (const [method, operation] of Object.entries(item)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
      if (!isJsonObject(operation)) {
        issues.push(`${method.toUpperCase()} ${path} operation must be object`);
        continue;
      }
      if (typeof operation.operationId !== "string" || operation.operationId.length === 0)
        issues.push(`${method.toUpperCase()} ${path} operationId required`);
      else if (operationIds.has(operation.operationId))
        issues.push(`duplicate operationId ${operation.operationId}`);
      else operationIds.add(operation.operationId);
      if (!isJsonObject(operation["x-khanect"]))
        issues.push(`${method.toUpperCase()} ${path} x-khanect metadata required`);
    }
  }

  return { valid: issues.length === 0, issues };
}

function xKhanect(
  input: WorkflowOpenApiInput,
  evidenceRefs: string[],
  generatedAt: string,
): JsonObject {
  return {
    workflow_id: input.workflowId,
    scan_id: input.scanId,
    artifact_id: input.artifactId,
    confidence: input.confidence ?? 0.75,
    readiness: input.readiness ?? "ready_local",
    required_scopes: [...(input.requiredScopes ?? [`${slug(input.name)}.execute`])],
    evidence_refs: evidenceRefs,
    generated_at: generatedAt,
    version: input.version ?? "v1",
  };
}

function evidenceRefsFor(input: WorkflowOpenApiInput, fallback: string): string[] {
  const refs = [
    ...(input.urlEvidence?.evidence ?? []).map(
      (evidence) =>
        `${evidence.kind}:${evidence.source}${evidence.selector ? `#${evidence.selector}` : ""}`,
    ),
    ...(input.repoAnalysis?.evidence ?? []).map(
      (evidence) =>
        `${evidence.kind}:${evidence.source}${evidence.selector ? `#${evidence.selector}` : ""}`,
    ),
    fallback,
  ];
  return [...new Set(refs)].slice(0, 20);
}

function requestSchemaFrom(input: WorkflowOpenApiInput): JsonObject {
  const form = input.urlEvidence?.forms?.[0];
  const properties: JsonObject = {};
  const required: JsonValue[] = [];
  for (const field of form?.inputs ?? []) {
    const name = field.name ?? slug(field.label ?? "input");
    properties[name] = {
      type: field.type === "number" ? "number" : "string",
      description: field.label ?? name,
      "x-khanect-redacted": Boolean(field.redacted),
    };
    if (field.type !== "hidden") required.push(name);
  }
  if (Object.keys(properties).length === 0)
    properties.input = { type: "object", additionalProperties: true };
  return { type: "object", properties, required };
}

function responseSchema(): JsonObject {
  return {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      workflow_id: { type: "string" },
      result: { type: "object", additionalProperties: true },
    },
    required: ["ok"],
  };
}

function examplePayloadFrom(input: WorkflowOpenApiInput): JsonObject {
  const schema = requestSchemaFrom(input);
  const properties = isJsonObject(schema.properties) ? schema.properties : {};
  return Object.fromEntries(Object.keys(properties).map((key) => [key, `example_${key}`]));
}

function pathFromUrl(url: string): string {
  return new URL(url).pathname || "/";
}

function normalizeRoute(route: string): string {
  const trimmed = route.trim() || "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function normalizeMethod(method: string | undefined, index: number): string {
  const upper = method?.toUpperCase();
  if (upper && ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(upper)) return upper;
  return index === 0 ? "POST" : "GET";
}

function operationIdFrom(name: string, method: string, path: string, symbol?: string): string {
  return slug(`${symbol ?? name}_${method}_${path}`);
}

function uniqueOperationId(base: string, used: Set<string>): string {
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "workflow"
  );
}

function isJsonObject(value: unknown): value is JsonObject {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
