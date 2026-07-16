# Data Model

## 1. Purpose

This document defines Khanect Protocol's beta data model: entities, fields, relationships, lifecycle states, ownership rules, indexes, retention, and security constraints.

The model supports solo-user beta first while leaving clean upgrade path for workspaces and roles. Core objects are websites, repositories, workflows, scans, scan events, artifacts, target auth connections, MCP servers, usage events, billing accounts, and audit logs.

Design goals:

- clear ownership and tenant isolation,
- immutable artifact/version history,
- auditable credential and hosted runtime changes,
- scan pipeline observability,
- generated OpenAPI/MCP lineage,
- billing and usage metering,
- safe future workspace migration,
- no raw secrets in normal database columns.

## 2. Source Alignment

This data model aligns with:

- `docs/01-prd.md` — product scope, journeys, functional requirements.
- `docs/02-trd.md` — backend, worker, artifact, OpenAPI/MCP generation requirements.
- `docs/03-architecture.md` — control plane, worker plane, runtime plane, storage boundaries.
- `docs/04-cli-and-installation.md` — CLI project linking, scans, artifacts, patches.
- `docs/05-api-auth-openapi.md` — resource schemas, statuses, auth, scopes, API endpoints.
- `docs/06-mcp-generative-ui.md` — MCP artifacts, tool metadata, usage/audit events.
- `docs/07-design-system.md` — visible statuses and product UI requirements.
- `docs/09-security-compliance.md` — RLS, secret handling, audit, retention.

## 3. Storage Model

Recommended beta storage:

| Store                      | Data                                                                  |
| -------------------------- | --------------------------------------------------------------------- |
| Postgres                   | relational entities, metadata, statuses, ownership, audit summaries.  |
| Object storage             | generated artifacts, logs bundles, transcripts, specs, patch bundles. |
| Secret manager/KMS/Vault   | target auth secrets, API tokens, session secrets, webhook secrets.    |
| Queue/job store            | worker job leases and retry metadata if not modeled in Postgres.      |
| Analytics warehouse/future | aggregated usage and product analytics.                               |

Rules:

- Postgres stores secret references only.
- Object storage keys are not treated as authorization; API must authorize before signed URL.
- Artifact metadata in Postgres is source of truth for version and access.
- Audit records must avoid raw secrets and sensitive payloads.

Current implementation note:

- `packages/shared` exports dependency-free TypeScript entity types, prefixed ID helpers, lifecycle status unions, lightweight validators, safe metadata checks, and JSON serialization helpers for users, projects, websites, repositories, workflows, scans, scan events, artifacts, OAuth/target auth connections, MCP servers, usage events, billing accounts, and audit logs.
- `packages/storage` provides mock-first in-memory persistence for local development/tests. It enforces tenant context boundaries with `ownerUserId` and optional `projectId`; cross-tenant reads return no records and cross-tenant writes throw instead of widening scope.
- `packages/artifacts` provides a mock-first per-instance artifact registry for immutable generated outputs. It clones metadata/content on write/read, computes canonical `sha256:` checksums, versions artifacts per `(scan_id, type)`, and exposes preview/download helpers for local API tests.
- `packages/generators` provides deterministic mock-first OpenAPI generation and validation. Generated specs carry `x-khanect` lineage metadata that points back to workflow, scan, artifact, readiness, scopes, and evidence refs.
- Future `workspaces` and `workspace_members` remain planned schema work; current mock storage preserves `workspace_id` fields but does not implement membership authorization.

## 4. Naming And ID Conventions

IDs are opaque strings with prefixes.

| Prefix   | Entity              |
| -------- | ------------------- |
| `usr_`   | `users`             |
| `proj_`  | `projects`          |
| `web_`   | `websites`          |
| `repo_`  | `repositories`      |
| `wf_`    | `workflows`         |
| `scan_`  | `scans`             |
| `ev_`    | `scan_events`       |
| `art_`   | `artifacts`         |
| `oauth_` | `oauth_connections` |
| `mcp_`   | `mcp_servers`       |
| `use_`   | `usage_events`      |
| `bill_`  | `billing_accounts`  |
| `audit_` | `audit_logs`        |

Common columns:

| Column       | Type                 | Rule                             |
| ------------ | -------------------- | -------------------------------- |
| `id`         | text                 | opaque prefixed primary key.     |
| `created_at` | timestamptz          | set on insert.                   |
| `updated_at` | timestamptz          | update on mutation.              |
| `deleted_at` | timestamptz nullable | soft delete/archive when needed. |
| `metadata`   | jsonb                | non-secret structured metadata.  |

## 5. Entity Summary

| Entity              | Purpose                                            | Owner scope        |
| ------------------- | -------------------------------------------------- | ------------------ |
| `users`             | Khanect accounts.                                  | self               |
| `projects`          | Product container for one SaaS app/workspace unit. | `owner_user_id`    |
| `websites`          | Connected SaaS applications.                       | project/user       |
| `repositories`      | Repo metadata and CLI linkage.                     | project/website    |
| `workflows`         | One agent-ready business workflow.                 | project/website    |
| `scans`             | One analysis/generation run.                       | project/workflow   |
| `scan_events`       | Stage logs, progress, retries, warnings.           | scan               |
| `artifacts`         | Generated outputs and object storage metadata.     | scan/project       |
| `oauth_connections` | Target-site auth wrapper metadata and secret refs. | website/project    |
| `mcp_servers`       | Local/self-hosted/hosted MCP server state.         | project/workflow   |
| `usage_events`      | Hosted MCP traffic and outcome metering.           | project/MCP server |
| `billing_accounts`  | Plan, Stripe customer/subscription state.          | owner/workspace    |
| `audit_logs`        | Security and operational audit trail.              | project/user       |
| `workspaces`        | Future multi-user account container.               | workspace          |
| `workspace_members` | Future roles/membership.                           | workspace          |

## 6. Relationship Overview

```mermaid
erDiagram
  users ||--o{ projects : owns
  projects ||--o{ websites : contains
  websites ||--o{ repositories : links
  websites ||--o{ workflows : defines
  workflows ||--o{ scans : runs
  scans ||--o{ scan_events : emits
  scans ||--o{ artifacts : produces
  websites ||--o{ oauth_connections : authorizes
  artifacts ||--o{ mcp_servers : publishes
  mcp_servers ||--o{ usage_events : meters
  projects ||--o{ audit_logs : records
  users ||--o{ billing_accounts : owns
  projects ||--o{ billing_accounts : billed_by
```

Ownership path:

```text
users → projects → websites → workflows → scans → artifacts
                         ↘ oauth_connections
artifacts → mcp_servers → usage_events
projects → audit_logs
```

## 7. Lifecycle Status Standards

### 7.1 Readiness statuses

Use these across workflows, scans, artifacts, and MCP readiness summaries:

| Status         | Meaning                                       |
| -------------- | --------------------------------------------- |
| `needs_setup`  | Required setup missing.                       |
| `blocked`      | Cannot proceed until user/system fixes issue. |
| `partial`      | Some outputs exist, not fully ready.          |
| `ready_local`  | Safe enough for local MCP/install flow.       |
| `ready_hosted` | Safe enough for hosted MCP publish/runtime.   |

### 7.2 Scan statuses

| Status      | Meaning                                             |
| ----------- | --------------------------------------------------- |
| `queued`    | Waiting for worker.                                 |
| `running`   | Worker active.                                      |
| `completed` | Run finished. Check readiness/artifacts for result. |
| `failed`    | Run ended with error.                               |
| `cancelled` | User/system cancelled.                              |

### 7.3 MCP server statuses

| Status        | Meaning                               |
| ------------- | ------------------------------------- |
| `draft`       | Created but not published/running.    |
| `publishing`  | Hosted deployment in progress.        |
| `active`      | Runtime accepting calls.              |
| `paused`      | Runtime intentionally stopped.        |
| `failed`      | Runtime/deploy failed.                |
| `rolled_back` | Runtime reverted to previous version. |
| `archived`    | No longer active.                     |

## 8. `users`

Khanect account identity.

### 8.1 Fields

| Field                   | Type        | Required | Notes                             |
| ----------------------- | ----------- | -------: | --------------------------------- |
| `id`                    | text        |      yes | `usr_` prefixed primary key.      |
| `email`                 | citext/text |      yes | unique canonical email.           |
| `name`                  | text        |       no | display name.                     |
| `avatar_url`            | text        |       no | external avatar.                  |
| `auth_provider`         | text        |       no | `github`, `google`, `email`, etc. |
| `auth_provider_subject` | text        |       no | provider subject ID.              |
| `status`                | text        |      yes | `active`, `disabled`, `deleted`.  |
| `last_login_at`         | timestamptz |       no | auth analytics/support.           |
| `metadata`              | jsonb       |      yes | non-secret preferences.           |
| `created_at`            | timestamptz |      yes | insert timestamp.                 |
| `updated_at`            | timestamptz |      yes | mutation timestamp.               |

### 8.2 Constraints and indexes

- primary key: `id`.
- unique: `lower(email)`.
- unique nullable pair: `(auth_provider, auth_provider_subject)`.
- index: `(status, created_at desc)`.

### 8.3 Security

Users can read/update their own profile. Admin/support access requires separate policy and audit logging.

## 9. `projects`

Project is beta container for one customer app and related objects. It also creates bridge to future workspace model.

### 9.1 Fields

| Field                | Type        | Required | Notes                             |
| -------------------- | ----------- | -------: | --------------------------------- |
| `id`                 | text        |      yes | `proj_` primary key.              |
| `owner_user_id`      | text        |      yes | FK to `users.id`.                 |
| `workspace_id`       | text        |       no | future FK to `workspaces.id`.     |
| `name`               | text        |      yes | display name.                     |
| `slug`               | text        |      yes | URL-safe within owner/workspace.  |
| `status`             | text        |      yes | `active`, `disabled`, `archived`. |
| `default_website_id` | text        |       no | optional FK to `websites.id`.     |
| `metadata`           | jsonb       |      yes | non-secret project metadata.      |
| `created_at`         | timestamptz |      yes | created.                          |
| `updated_at`         | timestamptz |      yes | updated.                          |
| `deleted_at`         | timestamptz |       no | soft deletion.                    |

### 9.2 Constraints and indexes

- FK: `owner_user_id → users.id`.
- unique: `(owner_user_id, slug)` where `workspace_id is null`.
- future unique: `(workspace_id, slug)`.
- index: `(owner_user_id, status)`.
- index: `(workspace_id, status)` future.

### 9.3 Lifecycle

- created during onboarding or first website connect,
- current in-process mock API creates projects with `active` status, generated `proj_` IDs, owner from mock bearer auth, slug from name unless provided, and non-secret metadata only,
- `default_website_id` may be set only to an accessible website belonging to same project,
- archives when user deletes project,
- child records soft-deleted or retained according to retention policy.

## 10. `websites`

Connected SaaS application target.

### 10.1 Fields

| Field               | Type        | Required | Notes                                                            |
| ------------------- | ----------- | -------: | ---------------------------------------------------------------- |
| `id`                | text        |      yes | `web_` primary key.                                              |
| `project_id`        | text        |      yes | FK to `projects.id`.                                             |
| `owner_user_id`     | text        |      yes | denormalized for RLS/query speed.                                |
| `name`              | text        |      yes | user-facing app name.                                            |
| `url`               | text        |      yes | canonical base URL.                                              |
| `normalized_host`   | text        |      yes | host for uniqueness/reachability.                                |
| `status`            | text        |      yes | `needs_setup`, `connected`, `scan_ready`, `blocked`, `disabled`. |
| `auth_required`     | boolean     |      yes | whether target login needed.                                     |
| `repo_linked`       | boolean     |      yes | true if repository linkage exists.                               |
| `latest_scan_id`    | text        |       no | FK to latest scan.                                               |
| `readiness`         | text        |      yes | canonical readiness summary.                                     |
| `readiness_summary` | jsonb       |      yes | counts by readiness status.                                      |
| `metadata`          | jsonb       |      yes | framework hints, labels, non-secret.                             |
| `created_at`        | timestamptz |      yes | created.                                                         |
| `updated_at`        | timestamptz |      yes | updated.                                                         |
| `deleted_at`        | timestamptz |       no | soft deletion.                                                   |

### 10.2 Constraints and indexes

- FK: `project_id → projects.id`.
- FK: `owner_user_id → users.id`.
- unique recommended: `(project_id, normalized_host)` where `deleted_at is null`.
- index: `(owner_user_id, status)`.
- index: `(project_id, created_at desc)`.
- index: `(readiness)`.

### 10.3 Implementation notes

- Current in-process mock API creates websites only after parent project authorization succeeds.
- Website creates derive `owner_user_id` from authenticated user, copy `project_id` from accessible parent project, normalize host from URL, set `repo_linked=false`, and start with `readiness=needs_setup`.
- `GET /websites/{website_id}/status` returns current status/readiness summary only; real reachability validation remains deferred.
- Mutations reject attempts to change immutable owner/project relationships.

### 10.4 Status values

| Status        | Meaning                                   |
| ------------- | ----------------------------------------- |
| `needs_setup` | URL saved but repo/auth/workflow missing. |
| `connected`   | URL reachable and basic setup complete.   |
| `scan_ready`  | Can start workflow scan.                  |
| `blocked`     | Setup or verification blocker exists.     |
| `disabled`    | User disabled website.                    |

## 11. `repositories`

Repository metadata and CLI linkage. Does not store source code by default.

### 11.1 Fields

| Field              | Type        | Required | Notes                                      |
| ------------------ | ----------- | -------: | ------------------------------------------ |
| `id`               | text        |      yes | `repo_` primary key.                       |
| `project_id`       | text        |      yes | FK.                                        |
| `website_id`       | text        |      yes | FK.                                        |
| `owner_user_id`    | text        |      yes | denormalized.                              |
| `provider`         | text        |      yes | `local_cli`, `github`, `gitlab`, `manual`. |
| `repo_url`         | text        |       no | remote URL if connected.                   |
| `repo_root_name`   | text        |       no | local repo folder name.                    |
| `framework`        | text        |       no | detected framework.                        |
| `package_manager`  | text        |       no | npm/pnpm/yarn/bun/etc.                     |
| `default_branch`   | text        |       no | branch.                                    |
| `repo_fingerprint` | text        |       no | hash of non-secret project markers.        |
| `last_seen_commit` | text        |       no | commit SHA if available.                   |
| `metadata`         | jsonb       |      yes | detected routes, files, flags.             |
| `linked_at`        | timestamptz |      yes | initial link timestamp.                    |
| `last_synced_at`   | timestamptz |       no | latest CLI/API sync.                       |
| `created_at`       | timestamptz |      yes | created.                                   |
| `updated_at`       | timestamptz |      yes | updated.                                   |

### 11.2 Constraints and indexes

- FK: `project_id → projects.id`.
- FK: `website_id → websites.id`.
- unique: `(website_id, provider, repo_fingerprint)` where fingerprint exists.
- index: `(project_id, updated_at desc)`.
- index: `(website_id)`.

### 11.3 Security

Repository tokens are secrets and must be stored in secret manager. Postgres may store `secret_ref` only if remote provider integration is used.

Current in-process mock API only stores non-secret repository metadata. Repository create/list under `/websites/{website_id}/repositories` first verifies website/project ownership, inherits `owner_user_id` and `project_id` from the parent website, sets the parent website `repo_linked=true`, and rejects immutable owner/project/website relationship changes. Fingerprint updates are limited to `repo_fingerprint`, `last_seen_commit`, `metadata`, and sync timestamps.

## 12. `workflows`

One user-defined business workflow intended for agent readiness.

### 12.1 Fields

| Field               | Type         | Required | Notes                                                 |
| ------------------- | ------------ | -------: | ----------------------------------------------------- |
| `id`                | text         |      yes | `wf_` primary key.                                    |
| `project_id`        | text         |      yes | FK.                                                   |
| `website_id`        | text         |      yes | FK.                                                   |
| `owner_user_id`     | text         |      yes | denormalized.                                         |
| `name`              | text         |      yes | user-facing workflow name.                            |
| `goal`              | text         |      yes | natural-language objective.                           |
| `start_url`         | text         |      yes | start page/route.                                     |
| `entities`          | text[]/jsonb |      yes | business entities affected.                           |
| `safe_inputs`       | jsonb        |      yes | non-secret synthetic/approved inputs.                 |
| `forbidden_actions` | jsonb        |      yes | user-declared forbidden actions.                      |
| `success_signals`   | jsonb        |      yes | expected verification evidence.                       |
| `auth_hints`        | jsonb        |      yes | role/login notes, no secrets.                         |
| `status`            | text         |      yes | `draft`, `scanning`, `active`, `archived`, `blocked`. |
| `readiness`         | text         |      yes | canonical readiness status.                           |
| `latest_scan_id`    | text         |       no | FK to scans.                                          |
| `metadata`          | jsonb        |      yes | non-secret workflow metadata.                         |
| `created_at`        | timestamptz  |      yes | created.                                              |
| `updated_at`        | timestamptz  |      yes | updated.                                              |
| `archived_at`       | timestamptz  |       no | archived timestamp.                                   |

### 12.2 Constraints and indexes

- FK: `project_id → projects.id`.
- FK: `website_id → websites.id`.
- index: `(website_id, status)`.
- index: `(website_id, readiness)`.
- index: `(owner_user_id, updated_at desc)`.
- optional GIN index on `entities`/metadata if heavily queried.

### 12.3 Implementation notes

- Current in-process mock API creates workflows only beneath authorized websites.
- Workflow create inherits `owner_user_id` and `project_id` from parent website, defaults `start_url` to website URL, defaults `status=draft`, and starts with `readiness=needs_setup`.
- `DELETE /workflows/{workflow_id}` is archival: it sets `status=archived` and `archived_at`; it does not hard-delete.
- Mutations reject owner/project/website relationship changes and validate non-secret `safe_inputs`, `auth_hints`, and `metadata`.

### 12.4 Workflow status

| Status     | Meaning                            |
| ---------- | ---------------------------------- |
| `draft`    | Intake incomplete.                 |
| `scanning` | Active scan in progress.           |
| `active`   | Usable workflow definition.        |
| `blocked`  | Missing setup or unsafe condition. |
| `archived` | Hidden from active use.            |

## 13. `scans`

One pipeline run for analysis, generation, validation, and report output.

### 13.1 Fields

| Field            | Type        | Required | Notes                                          |
| ---------------- | ----------- | -------: | ---------------------------------------------- |
| `id`             | text        |      yes | `scan_` primary key.                           |
| `project_id`     | text        |      yes | FK.                                            |
| `website_id`     | text        |      yes | FK.                                            |
| `workflow_id`    | text        |      yes | FK.                                            |
| `owner_user_id`  | text        |      yes | denormalized.                                  |
| `repository_id`  | text        |       no | FK if repo linked.                             |
| `status`         | text        |      yes | scan status.                                   |
| `stage`          | text        |      yes | current pipeline stage.                        |
| `readiness`      | text        |      yes | current output readiness.                      |
| `mode`           | text        |      yes | `full`, `quick`, `rerun`, `verification_only`. |
| `priority`       | text        |      yes | `low`, `normal`, `high`.                       |
| `progress`       | jsonb       |      yes | completed/total steps.                         |
| `failure`        | jsonb       |       no | error code/message/safe metadata.              |
| `retry_count`    | integer     |      yes | retry attempts.                                |
| `source_scan_id` | text        |       no | previous scan for rerun.                       |
| `worker_id`      | text        |       no | current worker/session.                        |
| `request_id`     | text        |       no | create request ID.                             |
| `metadata`       | jsonb       |      yes | non-secret run metadata.                       |
| `created_at`     | timestamptz |      yes | queued timestamp.                              |
| `started_at`     | timestamptz |       no | worker start.                                  |
| `completed_at`   | timestamptz |       no | terminal timestamp.                            |
| `updated_at`     | timestamptz |      yes | latest mutation.                               |

### 13.2 Stages

| Stage                | Meaning                                      |
| -------------------- | -------------------------------------------- |
| `queued`             | Awaiting worker.                             |
| `url_extracting`     | Target UI/URL evidence collection.           |
| `repo_analyzing`     | Repository route/API/form analysis.          |
| `workflow_mapping`   | Workflow-to-endpoint/form mapping.           |
| `openapi_generating` | Generated OpenAPI artifact creation.         |
| `mcp_generating`     | MCP bundle/tool generation.                  |
| `patch_packaging`    | CLI patch bundle creation.                   |
| `browser_verifying`  | Browser verification/non-destructive checks. |
| `report_generating`  | Readiness/report generation.                 |
| `completed`          | Terminal successful pipeline state.          |
| `failed`             | Terminal failure state.                      |

### 13.3 Constraints and indexes

- FK: `workflow_id → workflows.id`.
- FK: `website_id → websites.id`.
- FK: `project_id → projects.id`.
- index: `(workflow_id, created_at desc)`.
- index: `(website_id, status)`.
- index: `(project_id, created_at desc)`.
- index: `(status, stage)` for worker queue views.
- index: `(readiness)` for dashboards.

## 14. `scan_events`

Append-only event log for scan progress, warnings, retries, and sanitized diagnostics.

### 14.1 Fields

| Field         | Type        | Required | Notes                                |
| ------------- | ----------- | -------: | ------------------------------------ |
| `id`          | text        |      yes | `ev_` primary key.                   |
| `scan_id`     | text        |      yes | FK.                                  |
| `project_id`  | text        |      yes | denormalized.                        |
| `website_id`  | text        |      yes | denormalized.                        |
| `workflow_id` | text        |      yes | denormalized.                        |
| `stage`       | text        |      yes | pipeline stage.                      |
| `level`       | text        |      yes | `debug`, `info`, `warning`, `error`. |
| `event_type`  | text        |      yes | structured event type.               |
| `message`     | text        |      yes | safe human text.                     |
| `metadata`    | jsonb       |      yes | redacted structured context.         |
| `duration_ms` | integer     |       no | stage/action duration.               |
| `retry_count` | integer     |      yes | retries at event.                    |
| `request_id`  | text        |       no | correlation ID.                      |
| `created_at`  | timestamptz |      yes | append timestamp.                    |

### 14.2 Constraints and indexes

- FK: `scan_id → scans.id`.
- append-only except retention deletion.
- index: `(scan_id, created_at asc)`.
- index: `(scan_id, level)`.
- index: `(project_id, created_at desc)`.

### 14.3 Redaction

Do not store raw cookies, bearer tokens, target credentials, or sensitive customer records in `metadata` or `message`.

## 15. `artifacts`

Generated immutable metadata for specs, MCP bundles, patches, reports, transcripts, UI examples, logs bundles.

### 15.1 Fields

| Field                | Type        | Required | Notes                                        |
| -------------------- | ----------- | -------: | -------------------------------------------- |
| `id`                 | text        |      yes | `art_` primary key.                          |
| `project_id`         | text        |      yes | FK.                                          |
| `website_id`         | text        |      yes | FK.                                          |
| `workflow_id`        | text        |      yes | FK.                                          |
| `scan_id`            | text        |      yes | FK.                                          |
| `owner_user_id`      | text        |      yes | denormalized.                                |
| `type`               | text        |      yes | artifact type.                               |
| `version`            | text        |      yes | immutable artifact version label.            |
| `status`             | text        |      yes | `available`, `expired`, `deleted`, `failed`. |
| `validation_status`  | text        |      yes | `pending`, `passed`, `failed`, `skipped`.    |
| `readiness`          | text        |      yes | canonical readiness.                         |
| `storage_key`        | text        |      yes | object storage key.                          |
| `checksum`           | text        |      yes | content checksum.                            |
| `size_bytes`         | bigint      |       no | content size.                                |
| `content_type`       | text        |       no | MIME type.                                   |
| `schema_version`     | text        |       no | artifact schema version.                     |
| `source_artifact_id` | text        |       no | lineage/reference.                           |
| `metadata`           | jsonb       |      yes | tool counts, file summaries, scopes.         |
| `created_at`         | timestamptz |      yes | created.                                     |
| `expires_at`         | timestamptz |       no | optional retention expiry.                   |
| `deleted_at`         | timestamptz |       no | soft delete.                                 |

### 15.2 Types

| Type                      | Purpose                           |
| ------------------------- | --------------------------------- |
| `openapi_spec`            | Generated OpenAPI spec.           |
| `mcp_bundle`              | Generated MCP server/tool bundle. |
| `cli_patch`               | Patch package for local repo.     |
| `verification_transcript` | Browser verification evidence.    |
| `readiness_report`        | Human-readable readiness report.  |
| `generative_ui_examples`  | MCP UI example payloads.          |
| `logs_bundle`             | Sanitized logs archive.           |

### 15.3 Constraints and indexes

- FK: `scan_id → scans.id`.
- FK: `workflow_id → workflows.id`.
- unique: `(scan_id, type, version)`.
- index: `(workflow_id, type, created_at desc)`.
- index: `(project_id, type, created_at desc)`.
- index: `(readiness, validation_status)`.
- index: `(checksum)` optional for dedupe.

### 15.4 Immutability

Artifact content and metadata should be immutable after creation except:

- `status`,
- `validation_status` if async validation completes,
- `expires_at`,
- `deleted_at`,
- safe access metadata.

New content requires new artifact version.

Current mock registry behavior:

- artifact IDs use `art_` mock IDs and object-storage-like keys under `projects/{project_id}/scans/{scan_id}/artifacts/{type}-{version}.json`,
- versions increment as `v1`, `v2`, ... per scan and artifact type,
- content and metadata are defensively cloned, so caller mutation cannot alter stored artifacts,
- preview metadata includes content kind, top-level keys, OpenAPI path count/title when available, checksum, size, version, and content type,
- download metadata includes deterministic filename, checksum, size, content type, and inline cloned content for local/mock API use.

## 16. `oauth_connections`

Target-site auth wrapper metadata. Name kept for OAuth-style wrapper, even when connection is session/cookie/API-key based internally.

### 16.1 Fields

| Field             | Type         | Required | Notes                                                                   |
| ----------------- | ------------ | -------: | ----------------------------------------------------------------------- |
| `id`              | text         |      yes | `oauth_` primary key.                                                   |
| `project_id`      | text         |      yes | FK.                                                                     |
| `website_id`      | text         |      yes | FK.                                                                     |
| `owner_user_id`   | text         |      yes | denormalized.                                                           |
| `workflow_id`     | text         |       no | optional workflow-specific auth.                                        |
| `type`            | text         |      yes | `target_site_session`, `oauth`, `api_key`, `browser_capture_reference`. |
| `display_name`    | text         |      yes | user-facing label.                                                      |
| `status`          | text         |      yes | `active`, `expired`, `revoked`, `failed`, `needs_rotation`.             |
| `scopes`          | text[]/jsonb |      yes | allowed workflow scopes.                                                |
| `secret_ref`      | text         |      yes | secret manager reference only.                                          |
| `expires_at`      | timestamptz  |       no | credential expiry.                                                      |
| `last_rotated_at` | timestamptz  |       no | rotation timestamp.                                                     |
| `last_tested_at`  | timestamptz  |       no | last connection test.                                                   |
| `failure`         | jsonb        |       no | safe error info.                                                        |
| `metadata`        | jsonb        |      yes | non-secret auth metadata.                                               |
| `created_at`      | timestamptz  |      yes | created.                                                                |
| `updated_at`      | timestamptz  |      yes | updated.                                                                |
| `revoked_at`      | timestamptz  |       no | revoked timestamp.                                                      |

### 16.2 Constraints and indexes

- FK: `website_id → websites.id`.
- FK: `workflow_id → workflows.id` nullable.
- index: `(website_id, status)`.
- index: `(project_id, status)`.
- index: `(expires_at)` for rotation warnings.
- never unique on `secret_ref` exposed to users.

### 16.3 Security

- Raw secret values never stored in this table.
- `secret_ref` is not sufficient to fetch secret without server-side authz.
- rotate/revoke/test operations write audit logs.

## 17. `mcp_servers`

MCP server state for local, self-hosted, and hosted runtimes.

### 17.1 Fields

| Field                       | Type         | Required | Notes                                |
| --------------------------- | ------------ | -------: | ------------------------------------ |
| `id`                        | text         |      yes | `mcp_` primary key.                  |
| `project_id`                | text         |      yes | FK.                                  |
| `website_id`                | text         |      yes | FK.                                  |
| `workflow_id`               | text         |      yes | FK.                                  |
| `artifact_id`               | text         |      yes | FK to active/current MCP bundle.     |
| `target_auth_connection_id` | text         |       no | FK to `oauth_connections`.           |
| `owner_user_id`             | text         |      yes | denormalized.                        |
| `name`                      | text         |      yes | display name.                        |
| `mode`                      | text         |      yes | `local`, `self_hosted`, `hosted`.    |
| `status`                    | text         |      yes | MCP status.                          |
| `readiness`                 | text         |      yes | canonical readiness.                 |
| `endpoint_url`              | text         |       no | hosted/self-hosted endpoint.         |
| `active_version`            | text         |       no | artifact/runtime version.            |
| `scopes`                    | text[]/jsonb |      yes | scopes server can expose.            |
| `tool_manifest`             | jsonb        |      yes | generated tools summary, no secrets. |
| `policy_config`             | jsonb        |      yes | side effects/confirmation rules.     |
| `last_health_check_at`      | timestamptz  |       no | runtime health.                      |
| `published_at`              | timestamptz  |       no | hosted publish timestamp.            |
| `paused_at`                 | timestamptz  |       no | pause timestamp.                     |
| `metadata`                  | jsonb        |      yes | non-secret runtime metadata.         |
| `created_at`                | timestamptz  |      yes | created.                             |
| `updated_at`                | timestamptz  |      yes | updated.                             |
| `archived_at`               | timestamptz  |       no | archived timestamp.                  |

### 17.2 Constraints and indexes

- FK: `artifact_id → artifacts.id`.
- FK: `workflow_id → workflows.id`.
- FK: `target_auth_connection_id → oauth_connections.id` nullable.
- unique recommended: `(project_id, name)` where `archived_at is null`.
- index: `(project_id, status)`.
- index: `(website_id, status)`.
- index: `(mode, status)`.
- index: `(readiness)`.

### 17.3 Runtime invariants

Hosted MCP active state requires:

- `mode = hosted`,
- `status = active`,
- `readiness = ready_hosted`,
- active artifact,
- active target auth connection when required,
- policy config valid,
- scopes non-empty for mutating tools.

## 18. `usage_events`

Metered runtime and business outcome events.

### 18.1 Fields

| Field              | Type        | Required | Notes                                             |
| ------------------ | ----------- | -------: | ------------------------------------------------- |
| `id`               | text        |      yes | `use_` primary key.                               |
| `project_id`       | text        |      yes | FK.                                               |
| `website_id`       | text        |       no | FK when known.                                    |
| `workflow_id`      | text        |       no | FK when tool/workflow scoped.                     |
| `mcp_server_id`    | text        |       no | FK for hosted runtime.                            |
| `owner_user_id`    | text        |      yes | denormalized.                                     |
| `tool_name`        | text        |       no | MCP tool name.                                    |
| `event_type`       | text        |      yes | usage event type.                                 |
| `status`           | text        |      yes | `succeeded`, `failed`, `blocked`, `rate_limited`. |
| `latency_ms`       | integer     |       no | runtime latency.                                  |
| `billable`         | boolean     |      yes | whether event counts for billing.                 |
| `billable_units`   | numeric     |      yes | units counted.                                    |
| `business_outcome` | text        |       no | outcome label.                                    |
| `request_id`       | text        |       no | correlation ID.                                   |
| `metadata`         | jsonb       |      yes | redacted event metadata.                          |
| `created_at`       | timestamptz |      yes | event timestamp.                                  |

### 18.2 Event types

- `tool_call`,
- `tool_success`,
- `tool_error`,
- `hosted_runtime_start`,
- `hosted_runtime_stop`,
- `business_outcome`,
- `rate_limit_block`,
- `policy_block`.

### 18.3 Constraints and indexes

- FK: `mcp_server_id → mcp_servers.id` nullable.
- index: `(project_id, created_at desc)`.
- index: `(mcp_server_id, created_at desc)`.
- index: `(owner_user_id, created_at desc)`.
- index: `(event_type, status)`.
- index: `(request_id)`.

### 18.4 Privacy

Usage metadata must not store full tool inputs if those inputs may include sensitive target records. Prefer summary fields.

## 19. `billing_accounts`

Stripe/customer plan state.

### 19.1 Fields

| Field                    | Type        | Required | Notes                                                       |
| ------------------------ | ----------- | -------: | ----------------------------------------------------------- |
| `id`                     | text        |      yes | `bill_` primary key.                                        |
| `owner_user_id`          | text        |      yes | FK to users.                                                |
| `project_id`             | text        |       no | FK if project-scoped billing.                               |
| `workspace_id`           | text        |       no | future workspace billing.                                   |
| `stripe_customer_id`     | text        |       no | Stripe customer.                                            |
| `stripe_subscription_id` | text        |       no | Stripe subscription.                                        |
| `plan`                   | text        |      yes | `free`, `pro`, `growth`, `enterprise`.                      |
| `status`                 | text        |      yes | `trialing`, `active`, `past_due`, `canceled`, `incomplete`. |
| `current_period_start`   | timestamptz |       no | billing period.                                             |
| `current_period_end`     | timestamptz |       no | billing period.                                             |
| `limits`                 | jsonb       |      yes | websites/scans/hosted calls/etc.                            |
| `usage_snapshot`         | jsonb       |      yes | cached usage summary.                                       |
| `metadata`               | jsonb       |      yes | non-sensitive Stripe metadata.                              |
| `created_at`             | timestamptz |      yes | created.                                                    |
| `updated_at`             | timestamptz |      yes | updated.                                                    |

### 19.2 Constraints and indexes

- FK: `owner_user_id → users.id`.
- unique: `stripe_customer_id` when not null.
- unique: `stripe_subscription_id` when not null.
- index: `(owner_user_id, status)`.
- index: `(plan, status)`.

### 19.3 Limits JSON example

```json
{
  "websites": 3,
  "monthly_scans": 20,
  "hosted_mcp_enabled": true,
  "monthly_hosted_calls": 10000,
  "artifact_retention_days": 90,
  "team_members": 1
}
```

## 20. `audit_logs`

Security and operational audit trail.

### 20.1 Fields

| Field           | Type        | Required | Notes                                 |
| --------------- | ----------- | -------: | ------------------------------------- |
| `id`            | text        |      yes | `audit_` primary key.                 |
| `actor_user_id` | text        |       no | FK to users; null for system/webhook. |
| `project_id`    | text        |       no | FK when project scoped.               |
| `website_id`    | text        |       no | FK when website scoped.               |
| `resource_type` | text        |      yes | affected entity type.                 |
| `resource_id`   | text        |       no | affected ID.                          |
| `action`        | text        |      yes | canonical action name.                |
| `severity`      | text        |      yes | `info`, `warning`, `critical`.        |
| `ip_address`    | inet/text   |       no | request IP when available.            |
| `user_agent`    | text        |       no | client UA.                            |
| `request_id`    | text        |       no | correlation ID.                       |
| `metadata`      | jsonb       |      yes | redacted details.                     |
| `created_at`    | timestamptz |      yes | event timestamp.                      |

### 20.2 Required actions

| Action                   | Trigger                                 |
| ------------------------ | --------------------------------------- |
| `auth.login`             | user logs in.                           |
| `website.created`        | website connected.                      |
| `website.updated`        | website changed.                        |
| `website.disabled`       | website disabled/deleted.               |
| `credential.added`       | target auth added.                      |
| `credential.rotated`     | target auth rotated.                    |
| `credential.revoked`     | target auth revoked.                    |
| `scan.started`           | scan queued/started.                    |
| `scan.retried`           | scan rerun.                             |
| `artifact.generated`     | artifact created.                       |
| `artifact.downloaded`    | artifact download URL/stream requested. |
| `patch.applied`          | patch apply metadata reported.          |
| `hosted_mcp.published`   | hosted MCP published.                   |
| `hosted_mcp.paused`      | hosted MCP paused.                      |
| `hosted_mcp.rolled_back` | hosted MCP rollback.                    |
| `mcp.tool_called`        | sensitive/mutating tool executed.       |
| `billing.changed`        | plan/subscription changed.              |

### 20.3 Constraints and indexes

- append-only except retention deletion.
- index: `(project_id, created_at desc)`.
- index: `(actor_user_id, created_at desc)`.
- index: `(resource_type, resource_id, created_at desc)`.
- index: `(action, created_at desc)`.
- index: `(request_id)`.

### 20.4 Audit safety

Metadata must exclude:

- raw secrets,
- auth headers,
- cookies,
- full payment data,
- sensitive target records,
- unredacted tool inputs.

## 21. Optional Worker Job Table

If queue provider does not supply durable job metadata, use `worker_jobs`.

### 21.1 Fields

| Field              | Type        | Required | Notes                                                   |
| ------------------ | ----------- | -------: | ------------------------------------------------------- |
| `id`               | text        |      yes | job ID.                                                 |
| `scan_id`          | text        |      yes | related scan.                                           |
| `type`             | text        |      yes | job type/stage.                                         |
| `status`           | text        |      yes | `queued`, `leased`, `completed`, `failed`, `cancelled`. |
| `lease_owner`      | text        |       no | worker ID.                                              |
| `lease_expires_at` | timestamptz |       no | lease expiry.                                           |
| `attempts`         | integer     |      yes | attempt count.                                          |
| `max_attempts`     | integer     |      yes | retry ceiling.                                          |
| `payload`          | jsonb       |      yes | non-secret job payload.                                 |
| `last_error`       | jsonb       |       no | safe error info.                                        |
| `created_at`       | timestamptz |      yes | created.                                                |
| `updated_at`       | timestamptz |      yes | updated.                                                |

## 22. Future Workspace Model

Beta can ship solo-user but should reserve workspace fields.

### 22.1 `workspaces`

| Field           | Type        | Required | Notes                             |
| --------------- | ----------- | -------: | --------------------------------- |
| `id`            | text        |      yes | `ws_` primary key.                |
| `name`          | text        |      yes | workspace name.                   |
| `slug`          | text        |      yes | unique slug.                      |
| `owner_user_id` | text        |      yes | workspace owner.                  |
| `status`        | text        |      yes | `active`, `disabled`, `archived`. |
| `metadata`      | jsonb       |      yes | non-secret metadata.              |
| `created_at`    | timestamptz |      yes | created.                          |
| `updated_at`    | timestamptz |      yes | updated.                          |

### 22.2 `workspace_members`

| Field          | Type        | Required | Notes                                               |
| -------------- | ----------- | -------: | --------------------------------------------------- |
| `id`           | text        |      yes | member ID.                                          |
| `workspace_id` | text        |      yes | FK.                                                 |
| `user_id`      | text        |      yes | FK.                                                 |
| `role`         | text        |      yes | `owner`, `admin`, `developer`, `viewer`, `billing`. |
| `status`       | text        |      yes | `active`, `invited`, `removed`.                     |
| `created_at`   | timestamptz |      yes | created.                                            |
| `updated_at`   | timestamptz |      yes | updated.                                            |

Migration rule: all tenant-owned tables add nullable `workspace_id`; RLS can check either solo owner or workspace membership.

## 23. Row-Level Security And Authorization

### 23.1 Beta RLS principle

Solo beta isolates by `owner_user_id` and validates ownership in API handlers.

Recommended RLS pattern:

```sql
owner_user_id = current_setting('app.current_user_id', true)
```

For records without direct `owner_user_id`, enforce through parent join or denormalize owner/project fields.

### 23.2 Access matrix

| Entity              | Read                | Write                                            |
| ------------------- | ------------------- | ------------------------------------------------ |
| `users`             | self                | self-limited                                     |
| `projects`          | owner/future member | owner/admin                                      |
| `websites`          | project access      | owner/admin/developer                            |
| `repositories`      | website access      | owner/admin/developer                            |
| `workflows`         | website access      | owner/admin/developer                            |
| `scans`             | workflow access     | owner/admin/developer for create/cancel/rerun    |
| `scan_events`       | scan access         | worker/system only                               |
| `artifacts`         | scan access         | worker/system only; user delete/download actions |
| `oauth_connections` | website access      | owner/admin; secret operations audited           |
| `mcp_servers`       | project access      | owner/admin/developer for publish/pause/rollback |
| `usage_events`      | project access      | system write                                     |
| `billing_accounts`  | owner/billing role  | owner/billing role                               |
| `audit_logs`        | owner/admin         | system append only                               |

### 23.3 Denormalization

Denormalize `project_id`, `website_id`, `workflow_id`, `owner_user_id` into child tables where it improves RLS and query performance. Enforce consistency in application/service layer or database triggers.

## 24. Index Strategy

Core dashboard queries:

| Query                          | Index                                                 |
| ------------------------------ | ----------------------------------------------------- |
| user's projects                | `projects(owner_user_id, status)`                     |
| project websites               | `websites(project_id, created_at desc)`               |
| website workflows by readiness | `workflows(website_id, readiness)`                    |
| latest scans                   | `scans(project_id, created_at desc)`                  |
| scan timeline                  | `scan_events(scan_id, created_at asc)`                |
| scan artifacts                 | `artifacts(scan_id, type, version)`                   |
| hosted MCP list                | `mcp_servers(project_id, status)`                     |
| usage summary                  | `usage_events(project_id, created_at desc)`           |
| audit events                   | `audit_logs(project_id, created_at desc)`             |
| expiring credentials           | `oauth_connections(expires_at) where status='active'` |

Use JSONB GIN indexes sparingly after query patterns are real.

## 25. Retention And Deletion

Beta defaults:

| Data                     | Retention                                                          |
| ------------------------ | ------------------------------------------------------------------ |
| User/project metadata    | until deletion.                                                    |
| Websites/workflows       | until archived/deleted.                                            |
| Scan events              | retained while website active; configurable later.                 |
| Artifacts                | retained by version unless website/project deleted or plan expiry. |
| Verification transcripts | retained with scan/report; redact sensitive data.                  |
| Usage events             | retained for billing/analytics period.                             |
| Audit logs               | retained for security review; longer than operational logs.        |
| Secrets                  | revoked/deleted when connection/website deleted.                   |

Deletion behavior:

- user deletes website → revoke target auth, pause hosted MCP, mark website deleted, preserve minimal audit.
- project deletion → cascade soft-delete operational records, delete/revoke secrets, expire artifacts by policy.
- artifact deletion → delete object storage content or mark unavailable, preserve audit metadata.

## 26. Data Integrity Rules

- `mcp_servers.artifact_id` must reference `artifacts.type = 'mcp_bundle'`.
- hosted active MCP requires artifact `readiness = ready_hosted`.
- local MCP can use artifact `readiness = ready_local`.
- `artifacts.scan_id` must belong to same workflow/website/project fields.
- `scan_events.scan_id` parent fields must match parent scan.
- `usage_events.mcp_server_id` must belong to same project.
- `oauth_connections.secret_ref` required for active connections.
- Raw secrets forbidden in `metadata` columns.
- Audit logs append-only.

## 27. Example Resource Graph

```json
{
  "project": {
    "id": "proj_123",
    "owner_user_id": "usr_123",
    "name": "Example CRM"
  },
  "website": {
    "id": "web_123",
    "project_id": "proj_123",
    "url": "https://app.example-crm.com",
    "readiness": "ready_local"
  },
  "workflow": {
    "id": "wf_123",
    "website_id": "web_123",
    "name": "Create CRM contact"
  },
  "scan": {
    "id": "scan_123",
    "workflow_id": "wf_123",
    "status": "completed",
    "readiness": "ready_hosted"
  },
  "artifacts": [
    {
      "id": "art_openapi_123",
      "type": "openapi_spec",
      "version": "v1"
    },
    {
      "id": "art_mcp_123",
      "type": "mcp_bundle",
      "version": "v3"
    }
  ],
  "mcp_server": {
    "id": "mcp_123",
    "artifact_id": "art_mcp_123",
    "status": "active",
    "readiness": "ready_hosted"
  }
}
```

## 28. Migration Strategy

Recommended migration order:

1. `users`.
2. `projects`.
3. `websites`.
4. `repositories`.
5. `workflows`.
6. `scans`.
7. `scan_events`.
8. `artifacts`.
9. `oauth_connections`.
10. `mcp_servers`.
11. `usage_events`.
12. `billing_accounts`.
13. `audit_logs`.
14. optional `worker_jobs`.
15. future `workspaces`, `workspace_members`.

Migration rules:

- add tables before code paths depend on them,
- backfill owner/project IDs before enabling RLS,
- add indexes after bulk backfill where needed,
- do not store secrets during migrations,
- validate metadata JSON against application schemas.

## 29. Acceptance Criteria

Data model is beta-ready when:

1. All tenant-owned tables include direct or derivable `owner_user_id`/`project_id`.
2. Website → workflow → scan → artifact lineage is queryable.
3. Artifact versions are immutable and downloadable only after authz.
4. Target auth uses secret refs only; no raw secrets in Postgres metadata.
5. MCP servers reference immutable MCP bundle artifacts.
6. Hosted MCP active state enforces `ready_hosted` and valid auth connection.
7. Usage events support billing summaries and tool-level analytics.
8. Audit logs capture required sensitive actions and include request IDs.
9. Scan events support progress timeline and debugging without leaking secrets.
10. RLS/handler authorization prevents cross-tenant access.
11. Indexes support dashboard, report, scan, artifact, usage, and audit queries.
12. Retention/deletion policy covers secrets, artifacts, usage, and audit.
13. Future workspace migration path is documented and compatible.
14. API schemas in `docs/05-api-auth-openapi.md` can be backed by these entities.
15. MCP/generative UI artifacts in `docs/06-mcp-generative-ui.md` can be represented by artifacts/MCP/usage tables.

## 30. Open Questions

1. Should `projects` ship in beta or should `websites` be top-level with project added later?
2. Which Postgres provider/RLS system is final?
3. Should IDs be generated in application code or database functions?
4. Should artifact metadata be normalized further for generated tools and schemas?
5. Should usage events be copied to analytics warehouse early or kept in Postgres for beta?
6. What exact retention windows apply per plan?
7. Should scan event metadata be encrypted at rest beyond database encryption?
8. Should audit logs be immutable with database-level append-only enforcement?
9. Which fields require full-text search, if any?
10. How much target record data can be stored in verification transcripts after redaction?

## 31. Milestone 1 Website Readiness Conceptual Boundary

This is conceptual target model only. It does not add tables, fields, IDs, migrations, source changes, or Control API schemas. Existing resource IDs and status contracts remain canonical within current contracts; API/ID reconciliation is deferred under [ADR-005](adr/ADR-005-api-version-and-id-grammar-reconciliation.md).

Future Website Readiness concepts are module/profile/version, assessment, check, evidence tier/freshness, per-gate verdict, binary assessment eligibility, future conceptual `CustomerAgentHandoffState`, strict metadata upload request, and local rejection evidence. [ADR-018](adr/ADR-018-m4-1-private-handoff-record-boundary.md) defines no M4.1 `CustomerAgentHandoffState` enum, values, or wire state; artifact/rejection presence has only local emitted/withheld/absent meaning. M4.1 handoff records are closed metadata/codes; templates accept only closed enums, Khanect-owned IDs, bounded numeric/coarse-count values, and authorized normalized temporal values. Trusted local construction mints random library-owned `assessment_id`/`target_ref` references without target/caller payload. Serialized references are pseudonymous/potentially identifying; grammar/digest-valid wire values have unknown issuance provenance and cannot prove randomness/non-derivation. M4.1 itself does not persist/manage retention. Customer-controlled AI agent owns repository changes. Concepts use the separate namespace in [glossary](website-readiness/glossary.md), not website/workflow/readiness field reuse.

Conceptual evidence boundary: analysis and source-derived evidence remain local by default. A user-triggered upload may contain only strict allowlisted metadata and its redaction report after fresh per-upload confirmation. Local rejection evidence records absent consent, unknown field, or redaction uncertainty without retaining prohibited payload. Host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, and direct personal data are outside target upload payload.

Retention, deletion, recipients, region, subprocessors, legal basis, re-identification controls, signing, persistence provider, and full-profile state remain deferred. See [ADR-012](adr/ADR-012-log-retention-and-redaction.md), [ADR-013](adr/ADR-013-control-plane-storage-ports-and-decision-trigger.md), and [public-web-v1](website-readiness/public-web-v1.md).
