export const CLI_DESCRIPTOR = {
  name: '@khanect/cli',
  summary: 'developer CLI',
  layer: 'local app',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof CLI_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return CLI_DESCRIPTOR;
}
