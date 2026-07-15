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

const SENSITIVE_KEY = /(?:authorization|cookie|password|passwd|secret|token|api[_-]?key)/i;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const ASSIGNMENT =
  /\b(authorization|cookie|password|passwd|secret|token|api[_-]?key)\b\s*[:=]\s*([^\s,;]+)/gi;

export function redactSensitiveText(value: unknown, maxLength = 4_096): string {
  if (typeof value !== "string") return "[REDACTED]";
  const bounded = value.slice(0, Math.max(0, maxLength));
  return bounded
    .replace(BEARER, "Bearer [REDACTED]")
    .replace(ASSIGNMENT, (_match, key: string) => `${key}=[REDACTED]`);
}

export function redactSourcePath(value: unknown): string {
  if (typeof value !== "string" || value.includes("\0")) return "[REDACTED]";
  const segments = value.replaceAll("\\", "/").split("/");
  return segments
    .map((segment) =>
      SENSITIVE_KEY.test(segment) || /^(?:\.env(?:\..*)?|\.npmrc|\.pypirc)$/i.test(segment)
        ? "[REDACTED]"
        : segment,
    )
    .join("/");
}

export function containsSensitiveKey(value: unknown): boolean {
  return typeof value === "string" && SENSITIVE_KEY.test(value);
}
