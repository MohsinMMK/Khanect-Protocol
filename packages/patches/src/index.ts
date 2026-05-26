export const PATCHES_DESCRIPTOR = {
  name: '@khanect/patches',
  summary: 'patch manifest helpers',
  layer: 'local package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof PATCHES_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return PATCHES_DESCRIPTOR;
}
