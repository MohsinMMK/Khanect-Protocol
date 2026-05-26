export const WEB_DESCRIPTOR = {
  name: '@khanect/web',
  summary: 'dashboard web UI',
  layer: 'control-plane app',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WEB_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return WEB_DESCRIPTOR;
}
