import {
  invokeRuntimeTool,
  listRuntimeTools,
  loadMcpRuntimeBundle,
  type LoadBundleOptions,
  type RuntimeInvocationOptions,
} from "@khanect/mcp-runtime";
export {
  callLocalMcpServerTool,
  createLocalMcpServer,
  listLocalMcpServerTools,
  runLocalMcpServer,
} from "@khanect/mcp-server";

export const LOCAL_MCP_DESCRIPTOR = {
  name: "@khanect/local-mcp",
  summary: "local MCP runtime app facade",
  layer: "runtime app",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof LOCAL_MCP_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return LOCAL_MCP_DESCRIPTOR;
}

export async function listLocalMcpTools(options: LoadBundleOptions) {
  const bundle = await loadMcpRuntimeBundle(options);
  return listRuntimeTools(bundle);
}

export async function runLocalMcpTool(
  loadOptions: LoadBundleOptions,
  invocation: RuntimeInvocationOptions,
) {
  const bundle = await loadMcpRuntimeBundle(loadOptions);
  return invokeRuntimeTool(bundle, invocation);
}
