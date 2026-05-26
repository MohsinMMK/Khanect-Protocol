export const ARTIFACTS_DESCRIPTOR = {
  name: '@khanect/artifacts',
  summary: 'artifact metadata helpers',
  layer: 'shared package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof ARTIFACTS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return ARTIFACTS_DESCRIPTOR;
}
