export const LOCAL_MCP_DESCRIPTOR = {
  name: '@khanect/local-mcp',
  summary: 'local MCP runtime',
  layer: 'runtime app',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof LOCAL_MCP_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return LOCAL_MCP_DESCRIPTOR;
}
