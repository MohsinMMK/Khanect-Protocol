export const BILLING_DESCRIPTOR = {
  name: '@khanect/billing',
  summary: 'usage and billing mock descriptors',
  layer: 'control-plane package',
  readiness: 'blocked',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof BILLING_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return BILLING_DESCRIPTOR;
}
