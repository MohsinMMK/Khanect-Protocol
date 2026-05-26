export const MCP_RUNTIME_DESCRIPTOR = {
  name: '@khanect/mcp-runtime',
  summary: 'MCP runtime descriptors',
  layer: 'runtime package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof MCP_RUNTIME_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return MCP_RUNTIME_DESCRIPTOR;
}
