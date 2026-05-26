export const WORKERS_DESCRIPTOR = {
  name: '@khanect/workers',
  summary: 'worker stage descriptors',
  layer: 'worker package',
  readiness: 'blocked',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WORKERS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return WORKERS_DESCRIPTOR;
}
