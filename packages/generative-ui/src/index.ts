export const GENERATIVE_UI_DESCRIPTOR = {
  name: '@khanect/generative-ui',
  summary: 'generative UI metadata helpers',
  layer: 'shared package',
  readiness: 'partial',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof GENERATIVE_UI_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return GENERATIVE_UI_DESCRIPTOR;
}
