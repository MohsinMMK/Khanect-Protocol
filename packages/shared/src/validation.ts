import { ID_PREFIXES, type EntityKind, isKhanectId } from "./ids.js";
import type { EntityMap, EntityTable, JsonObject, JsonValue } from "./entities.js";
import {
  ARTIFACT_STATUSES,
  ARTIFACT_TYPES,
  AUDIT_SEVERITIES,
  BILLING_PLANS,
  BILLING_STATUSES,
  MCP_SERVER_MODES,
  MCP_SERVER_STATUSES,
  OAUTH_CONNECTION_STATUSES,
  OAUTH_CONNECTION_TYPES,
  PROJECT_STATUSES,
  READINESS_STATUSES,
  REPOSITORY_PROVIDERS,
  SCAN_EVENT_LEVELS,
  SCAN_STAGES,
  SCAN_STATUSES,
  USAGE_EVENT_STATUSES,
  USAGE_EVENT_TYPES,
  USER_STATUSES,
  VALIDATION_STATUSES,
  WEBSITE_STATUSES,
  WORKFLOW_STATUSES,
  isOneOf,
} from "./statuses.js";

export class SchemaValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Schema validation failed: ${issues.join("; ")}`);
    this.name = "SchemaValidationError";
    this.issues = issues;
  }
}

const SECRET_KEY_PATTERN =
  /(password|passwd|secret|token|api[_-]?key|cookie|authorization|auth[_-]?header|session)/i;
const SECRET_VALUE_PATTERN =
  /(bearer\s+[a-z0-9._-]+|sk_live_|ghp_[a-z0-9]|-----BEGIN\s+(RSA\s+)?PRIVATE KEY-----)/i;

const TABLE_ID_KIND: Record<EntityTable, EntityKind> = {
  users: "user",
  projects: "project",
  websites: "website",
  repositories: "repository",
  workflows: "workflow",
  scans: "scan",
  scan_events: "scanEvent",
  artifacts: "artifact",
  oauth_connections: "oauthConnection",
  mcp_servers: "mcpServer",
  usage_events: "usageEvent",
  billing_accounts: "billingAccount",
  audit_logs: "auditLog",
};

export function validateEntity<T extends EntityTable>(table: T, value: unknown): EntityMap[T] {
  const issues: string[] = [];
  if (!isObject(value)) throw new SchemaValidationError([`${table} must be object`]);
  requireId(issues, value, "id", TABLE_ID_KIND[table]);
  requireSafeMetadata(issues, value, "metadata");

  switch (table) {
    case "users":
      requireEmail(issues, value, "email");
      requireEnum(issues, value, "status", USER_STATUSES);
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "projects":
      requireId(issues, value, "owner_user_id", "user");
      requireString(issues, value, "name");
      requireString(issues, value, "slug");
      requireEnum(issues, value, "status", PROJECT_STATUSES);
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "websites":
      requireOwnedProjectFields(issues, value);
      requireString(issues, value, "name");
      requireUrl(issues, value, "url");
      requireString(issues, value, "normalized_host");
      requireEnum(issues, value, "status", WEBSITE_STATUSES);
      requireEnum(issues, value, "readiness", READINESS_STATUSES);
      requireBoolean(issues, value, "auth_required");
      requireBoolean(issues, value, "repo_linked");
      requireObject(issues, value, "readiness_summary");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "repositories":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireEnum(issues, value, "provider", REPOSITORY_PROVIDERS);
      requireTimestamp(issues, value, "linked_at");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "workflows":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireString(issues, value, "name");
      requireString(issues, value, "goal");
      requireUrl(issues, value, "start_url");
      requireArray(issues, value, "entities");
      requireSafeMetadata(issues, value, "safe_inputs");
      requireArray(issues, value, "forbidden_actions");
      requireArray(issues, value, "success_signals");
      requireSafeMetadata(issues, value, "auth_hints");
      requireEnum(issues, value, "status", WORKFLOW_STATUSES);
      requireEnum(issues, value, "readiness", READINESS_STATUSES);
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "scans":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireId(issues, value, "workflow_id", "workflow");
      requireEnum(issues, value, "status", SCAN_STATUSES);
      requireEnum(issues, value, "stage", SCAN_STAGES);
      requireEnum(issues, value, "readiness", READINESS_STATUSES);
      requireEnum(issues, value, "mode", ["full", "quick", "rerun", "verification_only"] as const);
      requireEnum(issues, value, "priority", ["low", "normal", "high"] as const);
      requireObject(issues, value, "progress");
      requireNumber(issues, value, "retry_count");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "scan_events":
      requireId(issues, value, "scan_id", "scan");
      requireId(issues, value, "project_id", "project");
      requireId(issues, value, "website_id", "website");
      requireId(issues, value, "workflow_id", "workflow");
      requireEnum(issues, value, "stage", SCAN_STAGES);
      requireEnum(issues, value, "level", SCAN_EVENT_LEVELS);
      requireString(issues, value, "event_type");
      requireString(issues, value, "message");
      requireSafeMetadata(issues, value, "metadata");
      requireNumber(issues, value, "retry_count");
      requireTimestamp(issues, value, "created_at");
      break;
    case "artifacts":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireId(issues, value, "workflow_id", "workflow");
      requireId(issues, value, "scan_id", "scan");
      requireEnum(issues, value, "type", ARTIFACT_TYPES);
      requireString(issues, value, "version");
      requireEnum(issues, value, "status", ARTIFACT_STATUSES);
      requireEnum(issues, value, "validation_status", VALIDATION_STATUSES);
      requireEnum(issues, value, "readiness", READINESS_STATUSES);
      requireString(issues, value, "storage_key");
      requireString(issues, value, "checksum");
      requireTimestamp(issues, value, "created_at");
      break;
    case "oauth_connections":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireEnum(issues, value, "type", OAUTH_CONNECTION_TYPES);
      requireString(issues, value, "display_name");
      requireEnum(issues, value, "status", OAUTH_CONNECTION_STATUSES);
      requireArray(issues, value, "scopes");
      requireSecretRef(issues, value, "secret_ref");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "mcp_servers":
      requireOwnedProjectFields(issues, value);
      requireId(issues, value, "website_id", "website");
      requireId(issues, value, "workflow_id", "workflow");
      requireId(issues, value, "artifact_id", "artifact");
      requireString(issues, value, "name");
      requireEnum(issues, value, "mode", MCP_SERVER_MODES);
      requireEnum(issues, value, "status", MCP_SERVER_STATUSES);
      requireEnum(issues, value, "readiness", READINESS_STATUSES);
      requireArray(issues, value, "scopes");
      requireSafeMetadata(issues, value, "tool_manifest");
      requireSafeMetadata(issues, value, "policy_config");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "usage_events":
      requireId(issues, value, "project_id", "project");
      requireId(issues, value, "owner_user_id", "user");
      requireEnum(issues, value, "event_type", USAGE_EVENT_TYPES);
      requireEnum(issues, value, "status", USAGE_EVENT_STATUSES);
      requireBoolean(issues, value, "billable");
      requireNumber(issues, value, "billable_units");
      requireTimestamp(issues, value, "created_at");
      break;
    case "billing_accounts":
      requireId(issues, value, "owner_user_id", "user");
      requireEnum(issues, value, "plan", BILLING_PLANS);
      requireEnum(issues, value, "status", BILLING_STATUSES);
      requireObject(issues, value, "limits");
      requireObject(issues, value, "usage_snapshot");
      requireTimestamp(issues, value, "created_at");
      requireTimestamp(issues, value, "updated_at");
      break;
    case "audit_logs":
      requireString(issues, value, "resource_type");
      requireString(issues, value, "action");
      requireEnum(issues, value, "severity", AUDIT_SEVERITIES);
      requireSafeMetadata(issues, value, "metadata");
      requireTimestamp(issues, value, "created_at");
      break;
    default:
      table satisfies never;
  }

  if (issues.length > 0) throw new SchemaValidationError(issues);
  return value as unknown as EntityMap[T];
}

export function validateSafeMetadata(metadata: JsonObject, path = "metadata"): void {
  const issues: string[] = [];
  inspectJsonForSecrets(metadata, path, issues);
  if (issues.length > 0) throw new SchemaValidationError(issues);
}

export function assertNoRawSecrets(value: JsonValue, path = "value"): void {
  const issues: string[] = [];
  inspectJsonForSecrets(value, path, issues);
  if (issues.length > 0) throw new SchemaValidationError(issues);
}

function requireOwnedProjectFields(issues: string[], value: Record<string, unknown>): void {
  requireId(issues, value, "project_id", "project");
  requireId(issues, value, "owner_user_id", "user");
}

function requireId(
  issues: string[],
  value: Record<string, unknown>,
  key: string,
  kind: EntityKind,
): void {
  if (!isKhanectId(kind, value[key])) issues.push(`${key} must be ${ID_PREFIXES[kind]} id`);
}

function requireString(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "string" || value[key].length === 0)
    issues.push(`${key} must be non-empty string`);
}

function requireEmail(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "string" || !value[key].includes("@"))
    issues.push(`${key} must be email string`);
}

function requireUrl(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "string") {
    issues.push(`${key} must be URL string`);
    return;
  }
  try {
    new URL(value[key]);
  } catch {
    issues.push(`${key} must be URL string`);
  }
}

function requireTimestamp(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "string" || Number.isNaN(Date.parse(value[key] as string))) {
    issues.push(`${key} must be ISO timestamp string`);
  }
}

function requireBoolean(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "boolean") issues.push(`${key} must be boolean`);
}

function requireNumber(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "number" || Number.isNaN(value[key]))
    issues.push(`${key} must be number`);
}

function requireObject(issues: string[], value: Record<string, unknown>, key: string): void {
  if (!isJsonObject(value[key])) issues.push(`${key} must be object`);
}

function requireArray(issues: string[], value: Record<string, unknown>, key: string): void {
  if (!Array.isArray(value[key])) issues.push(`${key} must be array`);
}

function requireSafeMetadata(issues: string[], value: Record<string, unknown>, key: string): void {
  if (!isJsonObject(value[key])) {
    issues.push(`${key} must be object`);
    return;
  }
  inspectJsonForSecrets(value[key], key, issues);
}

function requireSecretRef(issues: string[], value: Record<string, unknown>, key: string): void {
  if (typeof value[key] !== "string" || !value[key].startsWith("secret://")) {
    issues.push(`${key} must be secret:// reference`);
  }
  if (
    typeof value[key] === "string" &&
    SECRET_VALUE_PATTERN.test(value[key].replace(/^secret:\/\//, ""))
  ) {
    issues.push(`${key} must not contain raw secret material`);
  }
}

function requireEnum<T extends readonly string[]>(
  issues: string[],
  value: Record<string, unknown>,
  key: string,
  allowed: T,
): void {
  if (!isOneOf(allowed, value[key])) issues.push(`${key} must be one of ${allowed.join(", ")}`);
}

function inspectJsonForSecrets(value: unknown, path: string, issues: string[]): void {
  if (typeof value === "string") {
    if (SECRET_VALUE_PATTERN.test(value)) issues.push(`${path} appears to contain raw secret`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectJsonForSecrets(item, `${path}[${index}]`, issues));
    return;
  }
  if (!isObject(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_KEY_PATTERN.test(key)) issues.push(`${path}.${key} uses secret-like key`);
    inspectJsonForSecrets(nested, `${path}.${key}`, issues);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJsonObject(value: unknown): value is JsonObject {
  return isObject(value);
}
