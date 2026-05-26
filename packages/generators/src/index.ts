export const GENERATORS_DESCRIPTOR = {
  name: '@khanect/generators',
  summary: 'deterministic mock artifact generators',
  layer: 'worker package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof GENERATORS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return GENERATORS_DESCRIPTOR;
}

export * from './openapi.js';
export * from './mcp.js';
