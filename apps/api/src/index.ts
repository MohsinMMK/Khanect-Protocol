export const API_DESCRIPTOR = {
  name: '@khanect/api',
  summary: 'control API with mock auth, tenant isolation, and audit helpers',
  layer: 'control-plane app',
  readiness: 'ready_local',
  mockSafe: true,
  auth: 'mock_bearer',
  tenantIsolation: 'owner_user_id',
  audit: 'redacted_in_memory',
} as const;

export type KhanectDescriptor = typeof API_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return API_DESCRIPTOR;
}

export * from './auth.js';
export * from './resources.js';
