import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";

export const MCP_RUNTIME_DESCRIPTOR = {
  name: "@khanect/mcp-runtime",
  summary: "Local MCP runtime loader and policy gate",
  layer: "runtime package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof MCP_RUNTIME_DESCRIPTOR;
export type McpSideEffect =
  | "read_only"
  | "create_record"
  | "update_record"
  | "send_message"
  | "trigger_workflow"
  | "delete_record"
  | "billing_action"
  | "unknown";
export type RuntimeStatus = "success" | "error" | "needs_confirmation" | "partial";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface RuntimeToolDefinition {
  name: string;
  title: string;
  description: string;
  version: string;
  input_schema: JsonObject;
  output_schema: JsonObject;
  required_scopes: string[];
  side_effect: McpSideEffect;
  confirmation_required: boolean;
  readiness: string;
  x_khanect: JsonObject;
}

export interface RuntimeBundle {
  kind: "khanect.mcp_bundle";
  version: string;
  manifest: JsonObject;
  tools: RuntimeToolDefinition[];
  policy_config: JsonObject;
  x_khanect: JsonObject;
}

export interface RuntimeToolSummary {
  name: string;
  title: string;
  description: string;
  version: string;
  required_scopes: string[];
  side_effect: McpSideEffect;
  confirmation_required: boolean;
  readiness: string;
}

export interface LoadBundleOptions {
  bundlePath?: string;
  bundle?: unknown;
  cwd?: string;
}

export interface RuntimeInvocationOptions {
  toolName: string;
  input?: JsonObject;
  confirmed?: boolean;
  requestId?: string;
  now?: Date;
}

export interface RuntimeInvocationEnvelope {
  status: RuntimeStatus;
  data?: JsonObject;
  error?: {
    code: string;
    message: string;
    recoverable: boolean;
    next_action?: string;
  };
  meta: {
    tool: string;
    request_id: string;
    workflow_id?: string;
    scan_id?: string;
    mcp_artifact_id?: string;
    side_effect: McpSideEffect;
    confirmation_required: boolean;
    confirmed: boolean;
    mock: true;
    generated_at: string;
  };
}

const RISKY_SIDE_EFFECTS = new Set<McpSideEffect>([
  "send_message",
  "trigger_workflow",
  "delete_record",
  "billing_action",
  "unknown",
]);
const DESTRUCTIVE_BETA_BLOCKED = new Set<McpSideEffect>(["delete_record", "billing_action"]);
const SENSITIVE_PATTERN = /(token|secret|password|cookie|authorization|api[_-]?key)/i;

export function describeWorkspace(): KhanectDescriptor {
  return MCP_RUNTIME_DESCRIPTOR;
}

export async function loadMcpRuntimeBundle(options: LoadBundleOptions): Promise<RuntimeBundle> {
  const raw =
    options.bundlePath === undefined
      ? options.bundle
      : (JSON.parse(
          await readFile(resolve(options.cwd ?? process.cwd(), options.bundlePath), "utf8"),
        ) as unknown);
  return validateRuntimeBundle(raw);
}

export function validateRuntimeBundle(raw: unknown): RuntimeBundle {
  if (!isObject(raw))
    throw new McpRuntimeError("INVALID_BUNDLE", "MCP bundle must be a JSON object.");
  if (raw.kind !== "khanect.mcp_bundle")
    throw new McpRuntimeError("INVALID_BUNDLE", "MCP bundle kind must be khanect.mcp_bundle.");
  if (!Array.isArray(raw.tools) || raw.tools.length === 0)
    throw new McpRuntimeError("INVALID_BUNDLE", "MCP bundle must include at least one tool.");
  const tools = raw.tools.map((tool) => validateTool(tool));
  const duplicate = firstDuplicate(tools.map((tool) => tool.name));
  if (duplicate !== undefined)
    throw new McpRuntimeError("INVALID_BUNDLE", `MCP bundle has duplicate tool ${duplicate}.`);
  return {
    kind: "khanect.mcp_bundle",
    version: typeof raw.version === "string" ? raw.version : "v1",
    manifest: jsonObject(raw.manifest),
    tools,
    policy_config: jsonObject(raw.policy_config),
    x_khanect: jsonObject(raw.x_khanect),
  };
}

export function listRuntimeTools(bundle: RuntimeBundle): RuntimeToolSummary[] {
  return bundle.tools.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    version: tool.version,
    required_scopes: [...tool.required_scopes],
    side_effect: tool.side_effect,
    confirmation_required: tool.confirmation_required,
    readiness: tool.readiness,
  }));
}

export async function invokeRuntimeTool(
  bundle: RuntimeBundle,
  options: RuntimeInvocationOptions,
): Promise<RuntimeInvocationEnvelope> {
  const tool = bundle.tools.find((candidate) => candidate.name === options.toolName);
  if (tool === undefined)
    throw new McpRuntimeError("TOOL_NOT_FOUND", `Tool ${options.toolName} not found.`);
  const input = options.input ?? {};
  assertSafeInput(input);
  const confirmed = options.confirmed === true;
  const requestId = options.requestId ?? randomUUID();
  const generatedAt = (options.now ?? new Date()).toISOString();
  const meta: RuntimeInvocationEnvelope["meta"] = {
    tool: tool.name,
    request_id: requestId,
    side_effect: tool.side_effect,
    confirmation_required: tool.confirmation_required,
    confirmed,
    mock: true,
    generated_at: generatedAt,
  };
  const workflowId = stringField(tool.x_khanect.workflow_id);
  const scanId = stringField(tool.x_khanect.scan_id);
  const mcpArtifactId = stringField(tool.x_khanect.mcp_artifact_id);
  if (workflowId !== undefined) meta.workflow_id = workflowId;
  if (scanId !== undefined) meta.scan_id = scanId;
  if (mcpArtifactId !== undefined) meta.mcp_artifact_id = mcpArtifactId;

  if (DESTRUCTIVE_BETA_BLOCKED.has(tool.side_effect)) {
    return {
      status: "error",
      error: {
        code: "POLICY_BLOCKED",
        message: `${tool.side_effect} tools are blocked in beta local mock runtime.`,
        recoverable: false,
        next_action: "Use non-destructive read/create/update mock tools only.",
      },
      meta,
    };
  }

  if ((tool.confirmation_required || RISKY_SIDE_EFFECTS.has(tool.side_effect)) && !confirmed) {
    return {
      status: "needs_confirmation",
      error: {
        code: "CONFIRMATION_REQUIRED",
        message: `Tool ${tool.name} requires explicit confirmation.`,
        recoverable: true,
        next_action: "Re-run with --confirm or -y after reviewing side effects.",
      },
      meta,
    };
  }

  return {
    status: "success",
    data: {
      ok: true,
      mock: true,
      input_hash: stableHash(input),
      echoed_input: redactJson(input),
      tool: tool.name,
      readiness: tool.readiness,
    },
    meta,
  };
}

function validateTool(raw: unknown): RuntimeToolDefinition {
  if (!isObject(raw))
    throw new McpRuntimeError("INVALID_BUNDLE", "MCP tool must be a JSON object.");
  const name = stringField(raw.name);
  if (name === undefined || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(name))
    throw new McpRuntimeError("INVALID_BUNDLE", "MCP tool name must be snake_case.");
  const sideEffect = sideEffectField(raw.side_effect);
  return {
    name,
    title: stringField(raw.title) ?? name,
    description: stringField(raw.description) ?? `Run ${name}.`,
    version: stringField(raw.version) ?? "1.0.0",
    input_schema: jsonObject(raw.input_schema),
    output_schema: jsonObject(raw.output_schema),
    required_scopes: stringArray(raw.required_scopes),
    side_effect: sideEffect,
    confirmation_required: raw.confirmation_required === true,
    readiness: stringField(raw.readiness) ?? "ready_local",
    x_khanect: jsonObject(raw.x_khanect),
  };
}

function assertSafeInput(input: JsonObject): void {
  for (const key of Object.keys(flattenJson(input))) {
    if (SENSITIVE_PATTERN.test(key))
      throw new McpRuntimeError(
        "UNSAFE_INPUT",
        `Input field ${key} looks sensitive and is not accepted by mock runtime.`,
      );
  }
}

function flattenJson(value: JsonValue, prefix = ""): Record<string, JsonValue> {
  if (!isObject(value)) return prefix ? { [prefix]: value } : {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) =>
      Object.entries(flattenJson(child, prefix ? `${prefix}.${key}` : key)),
    ),
  );
}

function redactJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map((item) => redactJson(item));
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      SENSITIVE_PATTERN.test(key) ? "[redacted]" : redactJson(child),
    ]),
  );
}

function stableHash(value: JsonValue): string {
  return createHash("sha256")
    .update(JSON.stringify(sortJson(value)))
    .digest("hex")
    .slice(0, 16);
}

function sortJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map((item) => sortJson(item));
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortJson(value[key] ?? null)]),
  );
}

function jsonObject(value: unknown): JsonObject {
  return isObject(value) ? value : {};
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.length > 0)
    : [];
}

const VALID_SIDE_EFFECTS = new Set<McpSideEffect>([
  "read_only",
  "create_record",
  "update_record",
  "send_message",
  "trigger_workflow",
  "delete_record",
  "billing_action",
  "unknown",
]);

function sideEffectField(value: unknown): McpSideEffect {
  const sideEffect = stringField(value);
  if (sideEffect !== undefined && VALID_SIDE_EFFECTS.has(sideEffect as McpSideEffect))
    return sideEffect as McpSideEffect;
  return "unknown";
}

function firstDuplicate(values: string[]): string | undefined {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) return value;
    seen.add(value);
  }
  return undefined;
}

export class McpRuntimeError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "McpRuntimeError";
  }
}
