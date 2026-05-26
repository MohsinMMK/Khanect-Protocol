export const ANALYZERS_DESCRIPTOR = {
  name: '@khanect/analyzers',
  summary: 'safe analyzer adapters',
  layer: 'worker package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof ANALYZERS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return ANALYZERS_DESCRIPTOR;
}
