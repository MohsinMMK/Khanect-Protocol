export const WORKER_DESCRIPTOR = {
  name: "@khanect/worker",
  summary: "scan/generation worker",
  layer: "worker app",
  readiness: "blocked",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WORKER_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return WORKER_DESCRIPTOR;
}
