export const API_DESCRIPTOR = {
  name: '@khanect/api',
  summary: 'control API',
  layer: 'control-plane app',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof API_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return API_DESCRIPTOR;
}
