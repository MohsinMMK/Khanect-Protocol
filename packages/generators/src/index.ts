export const GENERATORS_DESCRIPTOR = {
  name: '@khanect/generators',
  summary: 'artifact generator descriptors',
  layer: 'worker package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof GENERATORS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return GENERATORS_DESCRIPTOR;
}
