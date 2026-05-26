import type { KhanectId } from './ids.js';
import type {
  ArtifactStatus,
  ArtifactType,
  AuditSeverity,
  BillingPlan,
  BillingStatus,
  McpServerMode,
  McpServerStatus,
  OAuthConnectionStatus,
  OAuthConnectionType,
  ProjectStatus,
  ReadinessStatus,
  RepositoryProvider,
  ScanEventLevel,
  ScanStage,
  ScanStatus,
  UsageEventStatus,
  UsageEventType,
  UserStatus,
  ValidationStatus,
  WebsiteStatus,
  WorkflowStatus,
} from './statuses.js';

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface Timestamped {
  created_at: string;
  updated_at: string;
}

export interface SoftDeletable {
  deleted_at?: string | null;
}

export interface User extends Timestamped {
  id: KhanectId<'user'>;
  email: string;
  name?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
  auth_provider_subject?: string | null;
  status: UserStatus;
  last_login_at?: string | null;
  metadata: JsonObject;
}

export interface Project extends Timestamped, SoftDeletable {
  id: KhanectId<'project'>;
  owner_user_id: KhanectId<'user'>;
  workspace_id?: string | null;
  name: string;
  slug: string;
  status: ProjectStatus;
  default_website_id?: KhanectId<'website'> | null;
  metadata: JsonObject;
}

export interface Website extends Timestamped, SoftDeletable {
  id: KhanectId<'website'>;
  project_id: KhanectId<'project'>;
  owner_user_id: KhanectId<'user'>;
  name: string;
  url: string;
  normalized_host: string;
  status: WebsiteStatus;
  auth_required: boolean;
  repo_linked: boolean;
  latest_scan_id?: KhanectId<'scan'> | null;
  readiness: ReadinessStatus;
  readiness_summary: Partial<Record<ReadinessStatus, number>>;
  metadata: JsonObject;
}

export interface Repository extends Timestamped {
  id: KhanectId<'repository'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  owner_user_id: KhanectId<'user'>;
  provider: RepositoryProvider;
  repo_url?: string | null;
  repo_root_name?: string | null;
  framework?: string | null;
  package_manager?: string | null;
  default_branch?: string | null;
  repo_fingerprint?: string | null;
  last_seen_commit?: string | null;
  metadata: JsonObject;
  linked_at: string;
  last_synced_at?: string | null;
}

export interface Workflow extends Timestamped {
  id: KhanectId<'workflow'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  owner_user_id: KhanectId<'user'>;
  name: string;
  goal: string;
  start_url: string;
  entities: string[];
  safe_inputs: JsonObject;
  forbidden_actions: JsonValue[];
  success_signals: JsonValue[];
  auth_hints: JsonObject;
  status: WorkflowStatus;
  readiness: ReadinessStatus;
  latest_scan_id?: KhanectId<'scan'> | null;
  metadata: JsonObject;
  archived_at?: string | null;
}

export interface Scan extends Timestamped {
  id: KhanectId<'scan'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  workflow_id: KhanectId<'workflow'>;
  owner_user_id: KhanectId<'user'>;
  repository_id?: KhanectId<'repository'> | null;
  status: ScanStatus;
  stage: ScanStage;
  readiness: ReadinessStatus;
  mode: 'full' | 'quick' | 'rerun' | 'verification_only';
  priority: 'low' | 'normal' | 'high';
  progress: JsonObject;
  failure?: JsonObject | null;
  retry_count: number;
  source_scan_id?: KhanectId<'scan'> | null;
  worker_id?: string | null;
  request_id?: string | null;
  metadata: JsonObject;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface ScanEvent {
  id: KhanectId<'scanEvent'>;
  scan_id: KhanectId<'scan'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  workflow_id: KhanectId<'workflow'>;
  stage: ScanStage;
  level: ScanEventLevel;
  event_type: string;
  message: string;
  metadata: JsonObject;
  duration_ms?: number | null;
  retry_count: number;
  request_id?: string | null;
  created_at: string;
}

export interface Artifact extends SoftDeletable {
  id: KhanectId<'artifact'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  workflow_id: KhanectId<'workflow'>;
  scan_id: KhanectId<'scan'>;
  owner_user_id: KhanectId<'user'>;
  type: ArtifactType;
  version: string;
  status: ArtifactStatus;
  validation_status: ValidationStatus;
  readiness: ReadinessStatus;
  storage_key: string;
  checksum: string;
  size_bytes?: number | null;
  content_type?: string | null;
  schema_version?: string | null;
  source_artifact_id?: KhanectId<'artifact'> | null;
  metadata: JsonObject;
  created_at: string;
  expires_at?: string | null;
}

export interface OAuthConnection extends Timestamped {
  id: KhanectId<'oauthConnection'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  owner_user_id: KhanectId<'user'>;
  workflow_id?: KhanectId<'workflow'> | null;
  type: OAuthConnectionType;
  display_name: string;
  status: OAuthConnectionStatus;
  scopes: string[];
  secret_ref: string;
  expires_at?: string | null;
  last_rotated_at?: string | null;
  last_tested_at?: string | null;
  failure?: JsonObject | null;
  metadata: JsonObject;
  revoked_at?: string | null;
}

export interface McpServer extends Timestamped {
  id: KhanectId<'mcpServer'>;
  project_id: KhanectId<'project'>;
  website_id: KhanectId<'website'>;
  workflow_id: KhanectId<'workflow'>;
  artifact_id: KhanectId<'artifact'>;
  target_auth_connection_id?: KhanectId<'oauthConnection'> | null;
  owner_user_id: KhanectId<'user'>;
  name: string;
  mode: McpServerMode;
  status: McpServerStatus;
  readiness: ReadinessStatus;
  endpoint_url?: string | null;
  active_version?: string | null;
  scopes: string[];
  tool_manifest: JsonObject;
  policy_config: JsonObject;
  last_health_check_at?: string | null;
  published_at?: string | null;
  paused_at?: string | null;
  metadata: JsonObject;
  archived_at?: string | null;
}

export interface UsageEvent {
  id: KhanectId<'usageEvent'>;
  project_id: KhanectId<'project'>;
  website_id?: KhanectId<'website'> | null;
  workflow_id?: KhanectId<'workflow'> | null;
  mcp_server_id?: KhanectId<'mcpServer'> | null;
  owner_user_id: KhanectId<'user'>;
  tool_name?: string | null;
  event_type: UsageEventType;
  status: UsageEventStatus;
  latency_ms?: number | null;
  billable: boolean;
  billable_units: number;
  business_outcome?: string | null;
  request_id?: string | null;
  metadata: JsonObject;
  created_at: string;
}

export interface BillingAccount extends Timestamped {
  id: KhanectId<'billingAccount'>;
  owner_user_id: KhanectId<'user'>;
  project_id?: KhanectId<'project'> | null;
  workspace_id?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  plan: BillingPlan;
  status: BillingStatus;
  current_period_start?: string | null;
  current_period_end?: string | null;
  limits: JsonObject;
  usage_snapshot: JsonObject;
  metadata: JsonObject;
}

export interface AuditLog {
  id: KhanectId<'auditLog'>;
  actor_user_id?: KhanectId<'user'> | null;
  project_id?: KhanectId<'project'> | null;
  website_id?: KhanectId<'website'> | null;
  resource_type: string;
  resource_id?: string | null;
  action: string;
  severity: AuditSeverity;
  ip_address?: string | null;
  user_agent?: string | null;
  request_id?: string | null;
  metadata: JsonObject;
  created_at: string;
}

export interface EntityMap {
  users: User;
  projects: Project;
  websites: Website;
  repositories: Repository;
  workflows: Workflow;
  scans: Scan;
  scan_events: ScanEvent;
  artifacts: Artifact;
  oauth_connections: OAuthConnection;
  mcp_servers: McpServer;
  usage_events: UsageEvent;
  billing_accounts: BillingAccount;
  audit_logs: AuditLog;
}

export type EntityTable = keyof EntityMap;
export type EntityRecord = EntityMap[EntityTable];
