import {
  type JsonObject,
  type JsonValue,
  READINESS_STATUSES,
  type KhanectId,
  type ReadinessStatus,
} from "@khanect/shared";
import type { OpenApiDocument } from "./openapi.js";

export const MCP_SIDE_EFFECTS = [
  "read_only",
  "create_record",
  "update_record",
  "send_message",
  "trigger_workflow",
  "delete_record",
  "billing_action",
  "unknown",
] as const;
export type McpSideEffect = (typeof MCP_SIDE_EFFECTS)[number];

export interface McpBundleInput {
  openApi: OpenApiDocument;
  openApiArtifactId: KhanectId<"artifact">;
  mcpArtifactId: KhanectId<"artifact">;
  workflowId?: KhanectId<"workflow">;
  scanId?: KhanectId<"scan">;
  runtimeMode?: "local" | "hosted";
  generatedAt?: string;
  serverName?: string;
}

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  version: string;
  input_schema: JsonObject;
  output_schema: JsonObject;
  required_scopes: string[];
  side_effect: McpSideEffect;
  confirmation_required: boolean;
  readiness: ReadinessStatus;
  x_khanect: JsonObject;
}

export interface McpBundle {
  kind: "khanect.mcp_bundle";
  version: "v1";
  manifest: JsonObject;
  tools: McpToolDefinition[];
  tool_map: JsonObject;
  schemas: JsonObject;
  policy_config: JsonObject;
  hosted_manifest: JsonObject;
  local_manifest: JsonObject;
  x_khanect: JsonObject;
}

export interface McpValidationResult {
  valid: boolean;
  issues: string[];
}

const METHOD_SIDE_EFFECT: Record<string, McpSideEffect> = {
  get: "read_only",
  post: "create_record",
  put: "update_record",
  patch: "update_record",
  delete: "delete_record",
};

export function generateMcpBundle(input: McpBundleInput): McpBundle {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const rootMeta = jsonObject(input.openApi["x-khanect"]);
  const workflowId = input.workflowId ?? String(rootMeta.workflow_id ?? "wf_unknown");
  const scanId = input.scanId ?? String(rootMeta.scan_id ?? "scan_unknown");
  const readiness = readinessFrom(rootMeta.readiness);
  const operations = collectOperations(input.openApi);
  const usedNames = new Set<string>();
  const tools = operations.map((operation) =>
    toolFromOperation(operation, input, { workflowId, scanId, readiness, generatedAt }, usedNames),
  );
  const toolMap = Object.fromEntries(
    tools.map((tool) => [
      tool.name,
      {
        source_operation_id: tool.x_khanect.source_operation_id,
        workflow_id: workflowId,
        artifact_id: input.openApiArtifactId,
      },
    ]),
  ) as JsonObject;
  const schemas = Object.fromEntries(
    tools.flatMap((tool) => [
      [`${tool.name}.input`, tool.input_schema],
      [`${tool.name}.output`, tool.output_schema],
    ]),
  ) as JsonObject;
  const policyConfig = {
    beta_destructive_actions_blocked: true,
    require_confirmation_for: [
      "send_message",
      "trigger_workflow",
      "delete_record",
      "billing_action",
      "unknown",
    ],
    tools: Object.fromEntries(
      tools.map((tool) => [
        tool.name,
        {
          side_effect: tool.side_effect,
          confirmation_required: tool.confirmation_required,
          required_scopes: tool.required_scopes,
          readiness: tool.readiness,
        },
      ]),
    ) as JsonObject,
  } satisfies JsonObject;
  const manifest = {
    name: slug(input.serverName ?? titleFromOpenApi(input.openApi)),
    title: input.serverName ?? titleFromOpenApi(input.openApi),
    version: String(jsonObject(input.openApi.info).version ?? "v1"),
    generated_at: generatedAt,
    tool_count: tools.length,
    tools: tools.map((tool) => tool.name),
    runtime_modes: ["local", "hosted"],
  } satisfies JsonObject;
  const lineage = {
    workflow_id: workflowId,
    scan_id: scanId,
    openapi_artifact_id: input.openApiArtifactId,
    mcp_artifact_id: input.mcpArtifactId,
    generated_at: generatedAt,
    source: "generated_openapi",
  } satisfies JsonObject;

  return {
    kind: "khanect.mcp_bundle",
    version: "v1",
    manifest,
    tools,
    tool_map: toolMap,
    schemas,
    policy_config: policyConfig,
    hosted_manifest: {
      enabled: input.runtimeMode !== "local",
      readiness,
      policy_config_ref: "#/policy_config",
      tool_manifest_ref: "#/tools",
      requires_artifact_pin: true,
    },
    local_manifest: {
      enabled: true,
      command: "khanect mcp call <tool_name> --bundle <mcp-bundle.json> --input '{}'",
      tool_manifest_ref: "#/tools",
      mock_safe: true,
    },
    x_khanect: lineage,
  };
}

export function validateMcpBundle(bundle: McpBundle): McpValidationResult {
  const issues: string[] = [];
  if (bundle.kind !== "khanect.mcp_bundle") issues.push("bundle kind must be khanect.mcp_bundle");
  if (!Array.isArray(bundle.tools) || bundle.tools.length === 0)
    issues.push("at least one MCP tool required");
  const names = new Set<string>();
  for (const tool of bundle.tools) {
    if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(tool.name) || tool.name.length > 64)
      issues.push(`invalid tool name ${tool.name}`);
    if (names.has(tool.name)) issues.push(`duplicate tool name ${tool.name}`);
    names.add(tool.name);
    for (const field of ["title", "description", "version"] as const)
      if (!tool[field]) issues.push(`${tool.name} ${field} required`);
    if (!jsonObject(tool.input_schema).type) issues.push(`${tool.name} input_schema required`);
    if (!jsonObject(tool.output_schema).type) issues.push(`${tool.name} output_schema required`);
    if (!tool.required_scopes.length) issues.push(`${tool.name} required_scopes required`);
    if (!MCP_SIDE_EFFECTS.includes(tool.side_effect))
      issues.push(`${tool.name} side_effect invalid`);
    if (!READINESS_STATUSES.includes(tool.readiness)) issues.push(`${tool.name} readiness invalid`);
    if (
      !tool.x_khanect.workflow_id ||
      !tool.x_khanect.scan_id ||
      !tool.x_khanect.openapi_artifact_id ||
      !tool.x_khanect.mcp_artifact_id
    )
      issues.push(`${tool.name} x_khanect lineage incomplete`);
    if (
      ["send_message", "trigger_workflow", "delete_record", "billing_action", "unknown"].includes(
        tool.side_effect,
      ) &&
      !tool.confirmation_required
    )
      issues.push(`${tool.name} risky side effect requires confirmation`);
  }
  if (!jsonObject(bundle.policy_config).tools) issues.push("policy_config.tools required");
  if (!jsonObject(bundle.hosted_manifest).requires_artifact_pin)
    issues.push("hosted_manifest requires artifact pinning");
  return { valid: issues.length === 0, issues };
}

interface OperationInfo {
  path: string;
  method: string;
  operation: JsonObject;
}

function collectOperations(openApi: OpenApiDocument): OperationInfo[] {
  const paths = jsonObject(openApi.paths);
  const operations: OperationInfo[] = [];
  for (const [path, item] of Object.entries(paths)) {
    const pathItem = jsonObject(item);
    for (const [method, operation] of Object.entries(pathItem)) {
      if (["get", "post", "put", "patch", "delete"].includes(method) && isJsonObject(operation))
        operations.push({ path, method, operation });
    }
  }
  return operations;
}

function toolFromOperation(
  operationInfo: OperationInfo,
  input: McpBundleInput,
  lineage: {
    workflowId: string;
    scanId: string;
    readiness: ReadinessStatus;
    generatedAt: string;
  },
  usedNames: Set<string>,
): McpToolDefinition {
  const op = operationInfo.operation;
  const sourceOperationId = String(
    op.operationId ?? `${operationInfo.method}_${operationInfo.path}`,
  );
  const name = uniqueToolName(slug(sourceOperationId), usedNames);
  const xk = jsonObject(op["x-khanect"]);
  const sideEffect = inferSideEffect(operationInfo.method, op);
  const requiredScopes = scopesFrom(op, xk, name);
  return {
    name,
    title: String(op.summary ?? sourceOperationId).slice(0, 120),
    description: String(op.description ?? op.summary ?? `Execute ${sourceOperationId}.`),
    version: "1.0.0",
    input_schema: requestSchema(op),
    output_schema: outputEnvelopeSchema(),
    required_scopes: requiredScopes,
    side_effect: sideEffect,
    confirmation_required: confirmationRequired(sideEffect),
    readiness: readinessFrom(xk.readiness ?? lineage.readiness),
    x_khanect: {
      workflow_id: String(xk.workflow_id ?? lineage.workflowId),
      scan_id: String(xk.scan_id ?? lineage.scanId),
      openapi_artifact_id: input.openApiArtifactId,
      mcp_artifact_id: input.mcpArtifactId,
      source_operation_id: sourceOperationId,
      source_path: operationInfo.path,
      source_method: operationInfo.method.toUpperCase(),
      evidence_refs: Array.isArray(xk.evidence_refs)
        ? (xk.evidence_refs.slice(0, 20) as JsonValue[])
        : [],
      confidence: typeof xk.confidence === "number" ? xk.confidence : 0.75,
      generated_at: lineage.generatedAt,
    },
  };
}

function requestSchema(operation: JsonObject): JsonObject {
  const body = jsonObject(operation.requestBody);
  const content = jsonObject(body.content);
  const json = jsonObject(content["application/json"]);
  const schema = jsonObject(json.schema);
  if (schema.type) return schema;
  return {
    type: "object",
    additionalProperties: false,
    properties: {},
    required: [],
  };
}

function outputEnvelopeSchema(): JsonObject {
  return {
    $id: "https://schemas.khanect.dev/mcp/tool-output-envelope.json",
    type: "object",
    additionalProperties: false,
    required: ["status", "meta"],
    properties: {
      status: {
        type: "string",
        enum: ["success", "error", "needs_confirmation", "partial"],
      },
      data: {
        type: "object",
        description: "Machine-readable normalized result.",
        additionalProperties: true,
      },
      ui: { $ref: "#/definitions/GenerativeUI" },
      error: { $ref: "#/definitions/ToolError" },
      meta: { $ref: "#/definitions/ToolMeta" },
    },
    definitions: {
      ToolError: {
        type: "object",
        required: ["code", "message", "recoverable"],
        properties: {
          code: { type: "string" },
          message: { type: "string" },
          recoverable: { type: "boolean" },
          retryable: { type: "boolean" },
          fields: { type: "object", additionalProperties: true },
          next_action: { type: "string" },
        },
      },
      ToolMeta: {
        type: "object",
        required: ["tool", "request_id"],
        properties: {
          tool: { type: "string" },
          workflow_id: { type: "string" },
          scan_id: { type: "string" },
          artifact_id: { type: "string" },
          artifact_version: { type: "string" },
          readiness: {
            type: "string",
            enum: ["needs_setup", "blocked", "partial", "ready_local", "ready_hosted"],
          },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          side_effect: { type: "string" },
          request_id: { type: "string" },
          duration_ms: { type: "integer", minimum: 0 },
        },
      },
      GenerativeUI: {
        type: "object",
        required: ["type", "version", "title"],
        properties: {
          type: { type: "string" },
          version: { type: "string" },
          title: { type: "string" },
          subtitle: { type: "string" },
          message: { type: "string" },
          components: { type: "array", items: { type: "object" } },
          actions: { type: "array", items: { type: "object" } },
          fallback_text: { type: "string" },
        },
      },
    },
  };
}

function scopesFrom(operation: JsonObject, xk: JsonObject, fallback: string): string[] {
  const scopes = Array.isArray(xk.required_scopes)
    ? xk.required_scopes.filter((scope): scope is string => typeof scope === "string")
    : [];
  if (scopes.length) return scopes;
  const security = Array.isArray(operation.security) ? operation.security : [];
  for (const entry of security) {
    const targetAuth = jsonObject(entry).targetAuth;
    if (Array.isArray(targetAuth))
      return targetAuth.filter((scope): scope is string => typeof scope === "string");
  }
  return [`${fallback}.execute`];
}

function inferSideEffect(method: string, operation: JsonObject): McpSideEffect {
  const text =
    `${operation.operationId ?? ""} ${operation.summary ?? ""} ${operation.description ?? ""}`.toLowerCase();
  if (/delete|remove|archive/.test(text)) return "delete_record";
  if (/invoice|billing|subscription|payment/.test(text)) return "billing_action";
  if (/send|invite|email|sms|message/.test(text)) return "send_message";
  if (/trigger|run|execute|start/.test(text) && method !== "get") return "trigger_workflow";
  return METHOD_SIDE_EFFECT[method] ?? "unknown";
}

function confirmationRequired(sideEffect: McpSideEffect): boolean {
  return [
    "send_message",
    "trigger_workflow",
    "delete_record",
    "billing_action",
    "unknown",
  ].includes(sideEffect);
}

function readinessFrom(value: unknown): ReadinessStatus {
  return typeof value === "string" && READINESS_STATUSES.includes(value as ReadinessStatus)
    ? (value as ReadinessStatus)
    : "ready_local";
}

function titleFromOpenApi(openApi: OpenApiDocument): string {
  return String(jsonObject(openApi.info).title ?? "Khanect MCP Server");
}

function uniqueToolName(baseValue: string, used: Set<string>): string {
  const base = (baseValue || "workflow_tool").slice(0, 64).replace(/_+$/g, "") || "workflow_tool";
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    const suffixText = `_${suffix}`;
    candidate = `${base.slice(0, 64 - suffixText.length).replace(/_+$/g, "")}${suffixText}`;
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
      .replace(/^_+|_+$/g, "") || "workflow_tool"
  );
}

function jsonObject(value: unknown): JsonObject {
  return isJsonObject(value) ? value : {};
}

function isJsonObject(value: unknown): value is JsonObject {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
