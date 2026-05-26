export const SHARED_DESCRIPTOR = {
  name: '@khanect/shared',
  summary: 'shared contracts and readiness vocabulary',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof SHARED_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return SHARED_DESCRIPTOR;
}
