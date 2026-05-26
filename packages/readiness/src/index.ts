export const READINESS_DESCRIPTOR = {
  name: '@khanect/readiness',
  summary: 'readiness gate helpers',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof READINESS_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return READINESS_DESCRIPTOR;
}
