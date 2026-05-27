export const READINESS_STATUSES = [
  "needs_setup",
  "blocked",
  "partial",
  "ready_local",
  "ready_hosted",
] as const;
export type ReadinessStatus = (typeof READINESS_STATUSES)[number];

export const USER_STATUSES = ["active", "disabled", "deleted"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PROJECT_STATUSES = ["active", "disabled", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const WEBSITE_STATUSES = [
  "needs_setup",
  "connected",
  "scan_ready",
  "blocked",
  "disabled",
] as const;
export type WebsiteStatus = (typeof WEBSITE_STATUSES)[number];

export const REPOSITORY_PROVIDERS = ["local_cli", "github", "gitlab", "manual"] as const;
export type RepositoryProvider = (typeof REPOSITORY_PROVIDERS)[number];

export const WORKFLOW_STATUSES = ["draft", "scanning", "active", "blocked", "archived"] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export const SCAN_STATUSES = ["queued", "running", "completed", "failed", "cancelled"] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export const SCAN_STAGES = [
  "queued",
  "url_extracting",
  "repo_analyzing",
  "workflow_mapping",
  "openapi_generating",
  "mcp_generating",
  "patch_packaging",
  "browser_verifying",
  "report_generating",
  "completed",
  "failed",
] as const;
export type ScanStage = (typeof SCAN_STAGES)[number];

export const SCAN_EVENT_LEVELS = ["debug", "info", "warning", "error"] as const;
export type ScanEventLevel = (typeof SCAN_EVENT_LEVELS)[number];

export const ARTIFACT_TYPES = [
  "openapi_spec",
  "mcp_bundle",
  "cli_patch",
  "verification_transcript",
  "readiness_report",
  "generative_ui_examples",
  "logs_bundle",
] as const;
export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

export const ARTIFACT_STATUSES = ["available", "expired", "deleted", "failed"] as const;
export type ArtifactStatus = (typeof ARTIFACT_STATUSES)[number];

export const VALIDATION_STATUSES = ["pending", "passed", "failed", "skipped"] as const;
export type ValidationStatus = (typeof VALIDATION_STATUSES)[number];

export const OAUTH_CONNECTION_TYPES = [
  "target_site_session",
  "oauth",
  "api_key",
  "browser_capture_reference",
] as const;
export type OAuthConnectionType = (typeof OAUTH_CONNECTION_TYPES)[number];

export const OAUTH_CONNECTION_STATUSES = [
  "active",
  "expired",
  "revoked",
  "failed",
  "needs_rotation",
] as const;
export type OAuthConnectionStatus = (typeof OAUTH_CONNECTION_STATUSES)[number];

export const MCP_SERVER_MODES = ["local", "self_hosted", "hosted"] as const;
export type McpServerMode = (typeof MCP_SERVER_MODES)[number];

export const MCP_SERVER_STATUSES = [
  "draft",
  "publishing",
  "active",
  "paused",
  "failed",
  "rolled_back",
  "archived",
] as const;
export type McpServerStatus = (typeof MCP_SERVER_STATUSES)[number];

export const USAGE_EVENT_TYPES = [
  "tool_call",
  "tool_success",
  "tool_error",
  "hosted_runtime_start",
  "hosted_runtime_stop",
  "business_outcome",
  "rate_limit_block",
  "policy_block",
] as const;
export type UsageEventType = (typeof USAGE_EVENT_TYPES)[number];

export const USAGE_EVENT_STATUSES = ["succeeded", "failed", "blocked", "rate_limited"] as const;
export type UsageEventStatus = (typeof USAGE_EVENT_STATUSES)[number];

export const BILLING_PLANS = ["free", "pro", "growth", "enterprise"] as const;
export type BillingPlan = (typeof BILLING_PLANS)[number];

export const BILLING_STATUSES = [
  "trialing",
  "active",
  "past_due",
  "canceled",
  "incomplete",
] as const;
export type BillingStatus = (typeof BILLING_STATUSES)[number];

export const AUDIT_SEVERITIES = ["info", "warning", "critical"] as const;
export type AuditSeverity = (typeof AUDIT_SEVERITIES)[number];

export function isOneOf<T extends readonly string[]>(
  allowed: T,
  value: unknown,
): value is T[number] {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}
