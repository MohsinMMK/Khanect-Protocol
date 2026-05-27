export const HOSTED_RUNTIME_DESCRIPTOR = {
  name: "@khanect/hosted-runtime",
  summary: "hosted MCP runtime",
  layer: "runtime app",
  readiness: "blocked",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof HOSTED_RUNTIME_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return HOSTED_RUNTIME_DESCRIPTOR;
}
