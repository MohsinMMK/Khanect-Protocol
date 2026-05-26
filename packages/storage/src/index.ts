export const STORAGE_DESCRIPTOR = {
  name: '@khanect/storage',
  summary: 'mock persistence contracts',
  layer: 'shared package',
  readiness: 'ready_local',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof STORAGE_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return STORAGE_DESCRIPTOR;
}

export * from './memory-store.js';
