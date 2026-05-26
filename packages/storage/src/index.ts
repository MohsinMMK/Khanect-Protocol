export const STORAGE_DESCRIPTOR = {
  name: '@khanect/storage',
  summary: 'mock persistence contracts',
  layer: 'shared package',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof STORAGE_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return STORAGE_DESCRIPTOR;
}
