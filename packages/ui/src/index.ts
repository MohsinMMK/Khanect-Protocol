export const UI_DESCRIPTOR = {
  name: '@khanect/ui',
  summary: 'design token helpers',
  layer: 'frontend package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof UI_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return UI_DESCRIPTOR;
}
