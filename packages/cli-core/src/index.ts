export const CLI_CORE_DESCRIPTOR = {
  name: '@khanect/cli-core',
  summary: 'CLI command primitives',
  layer: 'local package',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof CLI_CORE_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return CLI_CORE_DESCRIPTOR;
}
