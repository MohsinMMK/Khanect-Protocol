import type { AuditLog, JsonObject, JsonValue } from "./entities.js";
import type { AuditSeverity } from "./statuses.js";
import { createMockId, type KhanectId } from "./ids.js";

const SECRET_KEY_PATTERN =
  /(password|passwd|secret|token|key|cookie|authorization|session|api[_-]?key|auth[_-]?header|private[_-]?key|access[_-]?key)/i;
const SECRET_QUERY_KEY_PATTERN =
  /^(access[_-]?token|refresh[_-]?token|token|api[_-]?key|key|secret|cookie|session)$/i;
const SECRET_VALUE_PATTERN =
  /(bearer\s+[a-z0-9._-]+|mock_[a-z0-9._-]+|sk_live_[a-z0-9._-]*|ghp_[a-z0-9._-]+|-----BEGIN\s+(RSA\s+)?PRIVATE KEY-----)/i;
const REDACTED = "[REDACTED]";

export interface AuditLogInput {
  actorUserId?: KhanectId<"user"> | null;
  projectId?: KhanectId<"project"> | null;
  websiteId?: KhanectId<"website"> | null;
  resourceType: string;
  resourceId?: string | null;
  action: string;
  severity?: AuditSeverity;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  metadata?: JsonObject;
  now?: Date;
  idSuffix?: string;
}

export function redactJsonValue<T extends JsonValue>(value: T): T {
  return redactUnknown(value, "value") as T;
}

export function redactJsonObject<T extends JsonObject>(value: T): T {
  return redactUnknown(value, "value") as T;
}

export function buildAuditLog(input: AuditLogInput): AuditLog {
  const now = input.now ?? new Date();
  return {
    id: createMockId(
      "auditLog",
      input.idSuffix ?? `${input.action.replace(/[^a-z0-9]+/gi, "_")}_${now.getTime()}`,
    ),
    actor_user_id: input.actorUserId ?? null,
    project_id: input.projectId ?? null,
    website_id: input.websiteId ?? null,
    resource_type: input.resourceType,
    resource_id: input.resourceId ?? null,
    action: input.action,
    severity: input.severity ?? "info",
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
    request_id: input.requestId ?? null,
    metadata: redactJsonObject(input.metadata ?? {}),
    created_at: now.toISOString(),
  };
}

export class InMemoryAuditSink {
  readonly #events: AuditLog[] = [];

  write(input: AuditLog | AuditLogInput): AuditLog {
    const event = isAuditLog(input)
      ? { ...input, metadata: redactJsonObject(input.metadata) }
      : buildAuditLog(input);
    const stored = deepFreezeAuditLog(cloneAuditLog(event));
    this.#events.push(stored);
    return cloneAuditLog(stored);
  }

  list(): readonly AuditLog[] {
    return this.#events.map((event) => cloneAuditLog(event));
  }

  clear(): void {
    this.#events.length = 0;
  }
}

export function isSecretLikeKey(key: string): boolean {
  return SECRET_KEY_PATTERN.test(key);
}

export function isSecretLikeValue(value: string): boolean {
  return SECRET_VALUE_PATTERN.test(value);
}

function redactUrlSecrets(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }

  let changed = false;
  for (const key of url.searchParams.keys()) {
    if (SECRET_QUERY_KEY_PATTERN.test(key)) {
      url.searchParams.set(key, REDACTED);
      changed = true;
    }
  }
  return changed ? url.toString() : value;
}

function redactUnknown(value: unknown, key: string): unknown {
  if (isSecretLikeKey(key)) return REDACTED;
  if (typeof value === "string")
    return isSecretLikeValue(value) ? REDACTED : redactUrlSecrets(value);
  if (Array.isArray(value)) return value.map((item) => redactUnknown(item, key)) as JsonValue[];
  if (!isJsonObject(value)) return value;

  const redacted: JsonObject = {};
  for (const [nestedKey, nestedValue] of Object.entries(value)) {
    redacted[nestedKey] = redactUnknown(nestedValue, nestedKey) as JsonValue;
  }
  return redacted;
}

function cloneAuditLog(value: AuditLog): AuditLog {
  return JSON.parse(JSON.stringify(value)) as AuditLog;
}

function deepFreezeAuditLog(value: AuditLog): AuditLog {
  deepFreezeUnknown(value);
  return value;
}

function deepFreezeUnknown(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  Object.freeze(value);
  const entries = Array.isArray(value) ? value : Object.values(value);
  for (const nested of entries) deepFreezeUnknown(nested);
}

function isAuditLog(value: AuditLog | AuditLogInput): value is AuditLog {
  return "created_at" in value && "id" in value;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
