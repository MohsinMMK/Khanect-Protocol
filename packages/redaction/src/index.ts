export const REDACTION_DESCRIPTOR = {
  name: "@khanect/redaction",
  summary: "secret redaction helpers",
  layer: "security package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof REDACTION_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return REDACTION_DESCRIPTOR;
}
