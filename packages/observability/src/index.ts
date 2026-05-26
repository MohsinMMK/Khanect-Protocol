export const OBSERVABILITY_DESCRIPTOR = {
  name: '@khanect/observability',
  summary: 'request ID and event helpers',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof OBSERVABILITY_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return OBSERVABILITY_DESCRIPTOR;
}
