import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import {
  invokeRuntimeTool,
  loadMcpRuntimeBundle,
  type JsonObject,
  type LoadBundleOptions,
  type RuntimeBundle,
  type RuntimeInvocationEnvelope,
  type RuntimeToolDefinition,
} from "@khanect/mcp-runtime";

export const MCP_SERVER_DESCRIPTOR = {
  name: "@khanect/mcp-server",
  summary: "Official MCP SDK local stdio server for Khanect bundles",
  layer: "runtime package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof MCP_SERVER_DESCRIPTOR;

export interface LocalMcpServer {
  server: Server;
  bundle: RuntimeBundle;
  tools: Tool[];
}

export interface LocalMcpToolCall {
  name: string;
  arguments?: JsonObject;
  confirmed?: boolean;
  requestId?: string;
  now?: Date;
}

export function describeWorkspace(): KhanectDescriptor {
  return MCP_SERVER_DESCRIPTOR;
}

export async function createLocalMcpServer(options: LoadBundleOptions): Promise<LocalMcpServer> {
  const bundle = await loadMcpRuntimeBundle(options);
  const tools = listLocalMcpServerTools(bundle);
  const server = new Server(
    {
      name: stringField(bundle.manifest.name) ?? "khanect-local-mcp",
      version: "0.1.0",
    },
    {
      capabilities: { tools: { listChanged: false } },
      instructions: "Khanect local MCP server exposes generated tools through a mock-safe runtime.",
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const requestId = requestIdFromMeta(request);
    return callLocalMcpServerTool(bundle, {
      name: request.params.name,
      arguments: jsonObject(request.params.arguments),
      ...(requestId === undefined ? {} : { requestId }),
    });
  });

  return { server, bundle, tools };
}

export async function runLocalMcpServer(options: LoadBundleOptions): Promise<LocalMcpServer> {
  const localServer = await createLocalMcpServer(options);
  await localServer.server.connect(new StdioServerTransport());
  return localServer;
}

export function listLocalMcpServerTools(bundle: RuntimeBundle): Tool[] {
  return bundle.tools.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: objectSchema(tool.input_schema),
    outputSchema: objectSchema(tool.output_schema),
    annotations: toolAnnotations(tool),
    _meta: {
      "khanect/version": tool.version,
      "khanect/readiness": tool.readiness,
      "khanect/required_scopes": tool.required_scopes,
      "khanect/side_effect": tool.side_effect,
      "khanect/confirmation_required": tool.confirmation_required,
      ...tool.x_khanect,
    },
  }));
}

export async function callLocalMcpServerTool(
  bundle: RuntimeBundle,
  call: LocalMcpToolCall,
): Promise<CallToolResult> {
  const runtimeCall = {
    toolName: call.name,
    input: call.arguments ?? {},
    ...(call.confirmed === undefined ? {} : { confirmed: call.confirmed }),
    ...(call.requestId === undefined ? {} : { requestId: call.requestId }),
    ...(call.now === undefined ? {} : { now: call.now }),
  };
  const envelope = await invokeRuntimeTool(bundle, runtimeCall);

  return runtimeEnvelopeToMcpResult(envelope);
}

function runtimeEnvelopeToMcpResult(envelope: RuntimeInvocationEnvelope): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(envelope, null, 2),
      },
    ],
    structuredContent: envelope as unknown as Record<string, unknown>,
    isError: envelope.status === "error",
  };
}

const DESTRUCTIVE_SIDE_EFFECTS: ReadonlySet<RuntimeToolDefinition["side_effect"]> = new Set([
  "delete_record",
  "billing_action",
]);
const IDEMPOTENT_SIDE_EFFECTS: ReadonlySet<RuntimeToolDefinition["side_effect"]> = new Set([
  "read_only",
  "update_record",
  "trigger_workflow",
]);

function toolAnnotations(tool: RuntimeToolDefinition): Tool["annotations"] {
  return {
    title: tool.title,
    readOnlyHint: tool.side_effect === "read_only",
    destructiveHint: DESTRUCTIVE_SIDE_EFFECTS.has(tool.side_effect),
    idempotentHint: IDEMPOTENT_SIDE_EFFECTS.has(tool.side_effect),
    openWorldHint: false,
  };
}

function objectSchema(value: JsonObject): Tool["inputSchema"] {
  return {
    type: "object",
    ...value,
  } as Tool["inputSchema"];
}

function jsonObject(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function requestIdFromMeta(request: {
  params: { _meta?: { progressToken?: unknown } | undefined };
}): string | undefined {
  return stringField(request.params._meta?.progressToken as unknown);
}
