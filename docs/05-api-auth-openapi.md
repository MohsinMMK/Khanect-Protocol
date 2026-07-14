# API, Auth, And OpenAPI

## 1. Purpose

This document defines Khanect's API, authentication, authorization, target-site auth wrapper, generated OpenAPI lifecycle, and external agent access model.

Khanect exposes two API surfaces:

1. **Khanect Control API** — first-party API used by dashboard and CLI for users, websites, repositories, workflows, scans, artifacts, hosted MCP, usage, billing, and audit.
2. **Generated customer OpenAPI** — artifact generated from a target SaaS workflow and used to create workflow-level MCP tools.

The Control API manages the product. Generated OpenAPI describes a customer's workflow for agent use. These surfaces must remain separate to avoid leaking Khanect internals into customer-facing agent contracts.

## 2. Source Alignment

This spec aligns with:

- `docs/01-prd.md` — product scope, readiness, acceptance criteria.
- `docs/02-trd.md` — API groups, auth, OpenAPI/MCP validation, readiness gates.
- `docs/03-architecture.md` — control plane, runtime plane, trust boundaries.
- `docs/04-cli-and-installation.md` — CLI commands and output contracts.
- `docs/06-mcp-generative-ui.md` — MCP tool and UI output envelope.
- `docs/08-data-model.md` — entity fields and relationships.
- `docs/09-security-compliance.md` — tenant isolation, secrets, audit, retention.

API design principles:

- predictable REST resources,
- explicit auth and ownership checks,
- stable error envelope,
- cursor pagination,
- idempotency for retryable mutations,
- request IDs everywhere,
- OpenAPI-first contracts,
- generated tools curated by workflow readiness, not endpoint dumps.

## 3. API Surfaces

| Surface                    | Consumers                   | Purpose                                       | Auth                              |
| -------------------------- | --------------------------- | --------------------------------------------- | --------------------------------- |
| Dashboard API              | Khanect web app             | Product UI data/mutations.                    | User session/JWT.                 |
| CLI API                    | Khanect CLI                 | Local linking, scans, artifacts, MCP control. | CLI token via PKCE/device flow.   |
| Worker internal API/jobs   | Khanect workers             | Pipeline progress and artifacts.              | Internal service auth/job lease.  |
| Hosted MCP control API     | Dashboard/CLI               | Publish/pause/rollback hosted MCP.            | User auth + readiness gates.      |
| Hosted MCP runtime         | External MCP clients/agents | Tool execution.                               | MCP auth/scopes/policy gate.      |
| Generated customer OpenAPI | Artifacts/MCP generation    | Describes target workflow actions.            | Target-site auth scheme metadata. |

## 4. Base Conventions

### 4.1 Base URL and versioning

Beta default:

```text
https://api.khanect.dev/v1
```

Rules:

- Version lives in URL for major API compatibility.
- Minor additive changes do not change URL.
- Breaking changes require new version or compatibility flag.
- CLI reports `api_compatibility` in `khanect version`.

### 4.2 IDs

Opaque prefixed IDs:

| Prefix   | Resource                            |
| -------- | ----------------------------------- |
| `usr_`   | user                                |
| `proj_`  | project/workspace                   |
| `web_`   | website                             |
| `repo_`  | repository linkage                  |
| `wf_`    | workflow                            |
| `scan_`  | scan                                |
| `ev_`    | scan event                          |
| `art_`   | artifact                            |
| `oauth_` | OAuth/target auth connection        |
| `mcp_`   | MCP server                          |
| `use_`   | usage event                         |
| `bill_`  | billing account/subscription record |
| `audit_` | audit log                           |
| `req_`   | request ID                          |

IDs must not encode tenant, email, URL, or sensitive values.

### 4.3 HTTP semantics

| Method   | Use                                  |
| -------- | ------------------------------------ |
| `GET`    | Read/list resources.                 |
| `POST`   | Create resources or trigger actions. |
| `PATCH`  | Partial update.                      |
| `DELETE` | Delete/archive where supported.      |

Rules:

- Use nouns in paths.
- Use action subpaths only for commands/lifecycle transitions: `/publish`, `/pause`, `/rollback`, `/cancel`, `/rerun`.
- Use `202 Accepted` for asynchronous operations.
- Use `409 Conflict` for state/version conflicts.
- Use `422 Unprocessable Entity` for semantic validation errors.

### 4.4 Headers

Request headers:

| Header                           |                         Required | Purpose                         |
| -------------------------------- | -------------------------------: | ------------------------------- |
| `Authorization: Bearer <token>`  | yes except public auth callbacks | User/CLI auth.                  |
| `Content-Type: application/json` |                        mutations | JSON body.                      |
| `Accept: application/json`       |                      recommended | JSON responses.                 |
| `Idempotency-Key`                |              retryable mutations | Prevent duplicate side effects. |
| `X-Khanect-Client`               |                         optional | `dashboard`, `cli`, `worker`.   |
| `X-Khanect-CLI-Version`          |                              CLI | Compatibility diagnostics.      |
| `X-Request-ID`                   |                         optional | Client-provided correlation.    |

Response headers:

| Header                  | Purpose                          |
| ----------------------- | -------------------------------- |
| `X-Request-ID`          | Server request ID.               |
| `X-RateLimit-Limit`     | Rate limit ceiling.              |
| `X-RateLimit-Remaining` | Remaining requests.              |
| `X-RateLimit-Reset`     | Reset timestamp.                 |
| `Retry-After`           | Retry delay for `429`/transient. |

### 4.5 Envelope rules

Single resource responses:

```json
{
  "data": {
    "id": "web_123"
  },
  "request_id": "req_123"
}
```

List responses:

```json
{
  "data": [],
  "page": {
    "next_cursor": "cur_abc",
    "has_more": false
  },
  "request_id": "req_123"
}
```

Action responses:

```json
{
  "data": {
    "status": "queued",
    "scan_id": "scan_123"
  },
  "next_action": "khanect scan status scan_123 --watch",
  "request_id": "req_123"
}
```

## 5. Error Model

### 5.1 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "safe_inputs is required for this workflow.",
    "details": {
      "field_errors": [
        {
          "field": "safe_inputs",
          "message": "Provide synthetic test values."
        }
      ]
    },
    "retryable": false,
    "next_action": "Add --safe-inputs or create scan in dashboard wizard.",
    "docs_url": "https://docs.khanect.dev/errors/validation_failed"
  },
  "request_id": "req_123"
}
```

### 5.2 Common error codes

| Code                       | HTTP | Meaning                                         |
| -------------------------- | ---: | ----------------------------------------------- |
| `AUTH_REQUIRED`            |  401 | Missing/expired auth.                           |
| `FORBIDDEN`                |  403 | Authenticated but not allowed.                  |
| `NOT_FOUND`                |  404 | Resource missing/inaccessible.                  |
| `VALIDATION_FAILED`        |  422 | Request shape/fields invalid.                   |
| `CONFLICT`                 |  409 | State/version conflict.                         |
| `RATE_LIMITED`             |  429 | Rate limit exceeded.                            |
| `IDEMPOTENCY_CONFLICT`     |  409 | Same key with different body.                   |
| `WEBSITE_UNREACHABLE`      |  422 | Target website cannot be reached.               |
| `PROJECT_NOT_LINKED`       |  422 | Local/API project linkage missing.              |
| `SCAN_NOT_READY`           |  409 | Action requires later scan state.               |
| `READINESS_GATE_FAILED`    |  409 | Artifact/runtime action blocked by readiness.   |
| `ARTIFACT_NOT_FOUND`       |  404 | Artifact missing/inaccessible.                  |
| `PATCH_CONFLICT`           |  409 | Generated patch cannot apply safely.            |
| `HOSTED_MCP_NOT_ALLOWED`   |  403 | Plan/readiness/security gate blocks hosted MCP. |
| `UNSAFE_OPERATION_BLOCKED` |  409 | Forbidden/destructive action risk.              |
| `AUTH_WRAPPER_REQUIRED`    |  422 | Target-site auth missing.                       |
| `TRANSIENT_ERROR`          |  503 | Retryable upstream/internal failure.            |

### 5.3 Validation error detail schema

```json
{
  "field_errors": [
    {
      "field": "workflow.safe_inputs.email",
      "message": "Must use synthetic test domain.",
      "code": "unsafe_value"
    }
  ],
  "resource_errors": [
    {
      "resource": "website",
      "id": "web_123",
      "message": "Website is blocked by auth setup."
    }
  ]
}
```

## 6. Pagination, Filtering, Sorting

### 6.1 Cursor pagination

List endpoints support:

```text
?limit=50&cursor=cur_abc
```

Response:

```json
{
  "data": [],
  "page": {
    "next_cursor": "cur_next",
    "has_more": true
  },
  "request_id": "req_123"
}
```

Rules:

- Default `limit`: 50.
- Maximum `limit`: 100.
- Cursor is opaque.
- Sort order stable by `created_at desc, id desc` unless specified.

### 6.2 Filters

Common filters:

- `project_id`,
- `website_id`,
- `workflow_id`,
- `scan_id`,
- `status`,
- `type`,
- `created_after`,
- `created_before`.

### 6.3 Sorting

Optional:

```text
?sort=-created_at
?sort=status,-created_at
```

Only documented sort fields allowed.

## 7. Idempotency

Idempotency applies to mutation endpoints that may be retried:

- `POST /projects`,
- `PATCH /projects/{project_id}`,
- `POST /websites`,
- `PATCH /websites/{website_id}`,
- `POST /websites/{website_id}/repositories`,
- `PATCH /repositories/{repository_id}`,
- `POST /repositories/{repository_id}/fingerprint`,
- `POST /websites/{website_id}/workflows`,
- `PATCH /workflows/{workflow_id}`,
- `DELETE /workflows/{workflow_id}`,
- `POST /workflows/{workflow_id}/scans`,
- `POST /scans/{scan_id}/rerun`,
- `POST /mcp-servers`,
- `POST /mcp-servers/{mcp_id}/publish`,
- billing checkout creation.

Rules:

- Client sends `Idempotency-Key`.
- Current in-process mock API stores method/path/body hash/result in memory, keyed by authenticated user + normalized path + method + key.
- Same key/body returns same result.
- Same key/different body returns `IDEMPOTENCY_CONFLICT` (`409`).
- Durable TTL-backed idempotency storage is deferred until database-backed API implementation.

## 8. Authentication Architecture

### 8.1 User/dashboard auth

Dashboard uses secure session or JWT-based auth.

Requirements:

- HTTP-only secure cookies if cookie sessions are used.
- CSRF protection for cookie-auth mutations.
- Short-lived access tokens where bearer auth is used.
- Refresh/revocation support.
- Session/user ID attached to audit events.

Current mock baseline (TP-007): local API helpers accept only deterministic `Authorization: Bearer mock_<subject>` tokens for tests and mock development. Missing/expired/invalid bearer credentials return `AUTH_REQUIRED` (`401`); disabled users and tenant denials return `FORBIDDEN` (`403`). Unknown server errors map to `INTERNAL_ERROR` (`500`) and must not masquerade as authorization denials. Production provider selection, PKCE/device endpoints, cookie sessions, CSRF middleware, refresh rotation, and remote revocation are deferred.

### 8.2 CLI auth

CLI supports:

- authorization code + PKCE for normal desktop login,
- device authorization flow for headless/SSH,
- secure token storage via OS keychain where possible,
- strict file permissions for fallback storage,
- remote token revocation on logout where possible.

CLI auth endpoints can be first-party wrappers around auth provider flows.

### 8.3 Service/worker auth

Worker/internal service access requires:

- internal service token or mTLS where infrastructure supports it,
- job lease validation,
- least-privilege artifact/storage access,
- no user token reuse for worker internals.

### 8.4 Hosted MCP auth

Hosted MCP runtime must authenticate external MCP clients separately from dashboard/CLI.

Requirements:

- caller identity or trusted integration token,
- tool-level scopes,
- audience/resource binding to prevent token replay,
- policy gate before execution,
- usage and audit event on each call,
- no raw target-site credentials exposed to callers.

OAuth 2.1-style PKCE/resource/scopes are preferred for production hosted MCP. Beta may use simpler tokens only if scope, audit, revocation, and isolation remain enforceable.

## 9. Authorization And Tenant Isolation

### 9.1 Ownership rules

| Resource         | Access rule                                           |
| ---------------- | ----------------------------------------------------- |
| project          | User owns project or has future workspace membership. |
| website          | User can access parent project.                       |
| repository       | User can access website/project.                      |
| workflow         | User can access website.                              |
| scan             | User can access workflow/website.                     |
| scan event       | User can access scan.                                 |
| artifact         | User can access scan.                                 |
| oauth connection | User can access website and has owner/admin role.     |
| MCP server       | User can access source artifact/project.              |
| usage event      | User can access project/MCP server.                   |
| billing          | User owns billing account or role permits.            |
| audit log        | User owns project or role permits.                    |

### 9.2 Row-level isolation

Beta can isolate by `owner_user_id`; future workspaces add `workspace_id`.

Rules:

- API handlers must check ownership even if database RLS exists.
- Signed artifact URLs require prior ownership check.
- Hosted MCP runtime must resolve tenant from MCP server record, not caller-provided tenant ID.
- Logs/analytics must avoid cross-tenant joins without aggregation safeguards.

Current mock baseline (TP-007): `@khanect/auth` exposes `authenticateRequest`, tenant context, and `assertTenantAccess`; `apps/api` wraps these in framework-neutral `requireApiAuth` and `requireOwnedResource` helpers. Tenant identity is derived from the authenticated mock session, not caller-provided `owner_user_id`, `project_id`, or `workspace_id`. Denied cross-tenant access writes redacted audit evidence.

### 9.3 Scope model

Scopes are attached to generated workflow actions and hosted MCP tool calls.

Scope format:

```text
<resource>.<action>
```

Examples:

- `contacts.read`
- `contacts.write`
- `contacts.create`
- `deals.read`
- `reports.generate`
- `mcp.publish`
- `artifacts.download`

Scope rules:

- Generated MCP tools declare required scopes.
- Hosted runtime checks token scopes before tool execution.
- Scopes are narrow and workflow-specific where possible.
- Broad scopes require explicit UI/CLI confirmation.

## 10. Resource Schemas

Schemas below define API response shape. Implementation may add metadata fields if backward-compatible.

Current implementation note: `packages/shared` exports mock-safe TypeScript schema types, status unions, prefixed ID validation, secret-safe metadata validation, and JSON serialization helpers for these resource shapes. `packages/storage` exports in-memory mock persistence that requires tenant context (`ownerUserId`, optional `projectId`) for CRUD/list operations so future API handlers cannot widen reads with caller-supplied filters. Raw target auth values remain out of API schemas; only `secret_ref` references are accepted for auth connection records.

### 10.1 User

```json
{
  "id": "usr_123",
  "email": "founder@example.com",
  "name": "Founder",
  "avatar_url": "https://...",
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

### 10.2 Project

```json
{
  "id": "proj_123",
  "owner_user_id": "usr_123",
  "name": "Example CRM",
  "slug": "example-crm",
  "workspace_id": null,
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

### 10.3 Website

```json
{
  "id": "web_123",
  "project_id": "proj_123",
  "owner_user_id": "usr_123",
  "name": "Example CRM",
  "url": "https://app.example-crm.com",
  "status": "needs_setup",
  "auth_required": true,
  "repo_linked": false,
  "latest_scan_id": null,
  "readiness_summary": {
    "ready_local": 0,
    "ready_hosted": 0,
    "blocked": 0
  },
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

Website statuses:

- `needs_setup`,
- `connected`,
- `scan_ready`,
- `blocked`,
- `disabled`.

### 10.4 Repository

```json
{
  "id": "repo_123",
  "project_id": "proj_123",
  "website_id": "web_123",
  "provider": "local_cli",
  "repo_root_name": "example-crm",
  "framework": "vite-react",
  "package_manager": "pnpm",
  "repo_fingerprint": "sha256:abc123",
  "default_branch": "main",
  "metadata": {
    "has_package_json": true,
    "has_openapi": false
  },
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

### 10.5 Workflow

```json
{
  "id": "wf_123",
  "website_id": "web_123",
  "project_id": "proj_123",
  "name": "Create CRM contact",
  "start_url": "https://app.example-crm.com/contacts/new",
  "goal": "Create a contact with safe synthetic data.",
  "entities": ["contact"],
  "safe_inputs": {
    "email": "test-contact+scan@example.com"
  },
  "forbidden_actions": ["send email", "delete contact"],
  "success_signals": ["contact appears in contacts table"],
  "auth_hints": {
    "login_required": true,
    "role": "admin_test_user"
  },
  "status": "active",
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

### 10.6 Scan

```json
{
  "id": "scan_123",
  "workflow_id": "wf_123",
  "website_id": "web_123",
  "project_id": "proj_123",
  "status": "running",
  "stage": "browser_verifying",
  "readiness": "partial",
  "progress": {
    "completed_steps": 7,
    "total_steps": 9
  },
  "retry_count": 1,
  "failure": null,
  "created_at": "2026-05-25T00:00:00Z",
  "started_at": "2026-05-25T00:01:00Z",
  "completed_at": null,
  "updated_at": "2026-05-25T00:05:00Z"
}
```

Scan statuses:

- `queued`,
- `running`,
- `completed`,
- `failed`,
- `cancelled`.

Scan stages:

- `queued`,
- `url_extracting`,
- `repo_analyzing`,
- `workflow_mapping`,
- `openapi_generating`,
- `mcp_generating`,
- `patch_packaging`,
- `browser_verifying`,
- `report_generating`,
- `completed`,
- `failed`.

Readiness statuses:

- `needs_setup`,
- `blocked`,
- `partial`,
- `ready_local`,
- `ready_hosted`.

### 10.7 Scan Event

```json
{
  "id": "ev_123",
  "scan_id": "scan_123",
  "stage": "mcp_generating",
  "level": "info",
  "message": "Generated 1 workflow-level MCP tool.",
  "metadata": {
    "tool_count": 1,
    "tool_names": ["crm_create_contact"]
  },
  "retry_count": 0,
  "duration_ms": 1200,
  "request_id": "req_123",
  "created_at": "2026-05-25T00:04:00Z"
}
```

### 10.8 Artifact

```json
{
  "id": "art_123",
  "scan_id": "scan_123",
  "workflow_id": "wf_123",
  "website_id": "web_123",
  "project_id": "proj_123",
  "type": "mcp_bundle",
  "version": "v1",
  "storage_key": "projects/proj_123/scans/scan_123/artifacts/art_123.json",
  "checksum": "sha256:abc123",
  "size_bytes": 42212,
  "validation_status": "passed",
  "readiness": "ready_local",
  "metadata": {
    "tool_count": 1,
    "scopes": ["contacts.create"]
  },
  "created_at": "2026-05-25T00:00:00Z"
}
```

Artifact types:

- `openapi_spec`,
- `mcp_bundle`,
- `cli_patch`,
- `verification_transcript`,
- `readiness_report`,
- `generative_ui_examples`,
- `logs_bundle`.

Validation statuses:

- `pending`,
- `passed`,
- `failed`,
- `skipped`.

Current implementation note:

- `packages/artifacts` provides a mock-first per-instance `ArtifactRegistry` used by tests and the local API. It stores immutable cloned content plus metadata, assigns `vN` per `(scan_id, type)`, computes `sha256:` checksums from canonical JSON, and exposes preview/download helpers without global mutable state.
- Generated OpenAPI artifacts use `type: "openapi_spec"`, `content_type: "application/vnd.oai.openapi+json"`, and `schema_version: "v1"` unless caller overrides.
- Generated MCP bundle artifacts use `type: "mcp_bundle"`, default `content_type: "application/vnd.khanect.mcp-bundle+json"`, and previews summarize `tool_count`; Generative UI example artifacts use `type: "generative_ui_examples"`, default `content_type: "application/vnd.khanect.generative-ui+json"`, and previews summarize `component_count`.

### 10.9 OAuth / Target Auth Connection

```json
{
  "id": "oauth_123",
  "website_id": "web_123",
  "project_id": "proj_123",
  "type": "target_site_session",
  "status": "active",
  "scopes": ["contacts.read", "contacts.create"],
  "secret_ref": "secret://khanect/proj_123/oauth_123",
  "expires_at": "2026-06-25T00:00:00Z",
  "last_rotated_at": "2026-05-25T00:00:00Z",
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

API must never return raw secret values.

### 10.10 MCP Server

```json
{
  "id": "mcp_123",
  "project_id": "proj_123",
  "website_id": "web_123",
  "workflow_id": "wf_123",
  "artifact_id": "art_mcp_123",
  "active_version": "v3",
  "endpoint_url": "https://mcp.khanect.dev/s/mcp_123",
  "status": "active",
  "scopes": ["contacts.create"],
  "readiness": "ready_hosted",
  "published_at": "2026-05-25T00:00:00Z",
  "paused_at": null,
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

MCP server statuses:

- `draft`,
- `publishing`,
- `active`,
- `paused`,
- `failed`,
- `rolled_back`,
- `archived`.

### 10.11 Usage Event

```json
{
  "id": "use_123",
  "project_id": "proj_123",
  "website_id": "web_123",
  "mcp_server_id": "mcp_123",
  "workflow_id": "wf_123",
  "tool_name": "crm_create_contact",
  "status": "succeeded",
  "latency_ms": 842,
  "billable": true,
  "metadata": {
    "side_effect": "create_record"
  },
  "created_at": "2026-05-25T00:00:00Z"
}
```

### 10.12 Audit Log

```json
{
  "id": "audit_123",
  "actor_user_id": "usr_123",
  "project_id": "proj_123",
  "website_id": "web_123",
  "resource_type": "mcp_server",
  "resource_id": "mcp_123",
  "action": "hosted_mcp.published",
  "ip_address": "203.0.113.10",
  "user_agent": "khanect-cli/0.1.0",
  "metadata": {
    "artifact_id": "art_mcp_123",
    "version": "v3"
  },
  "created_at": "2026-05-25T00:00:00Z"
}
```

Audit metadata must not include secrets.

## 11. Endpoint Reference

### 11.1 Auth endpoints

| Method | Path                              | Purpose                   |
| ------ | --------------------------------- | ------------------------- |
| `GET`  | `/auth/session`                   | Return current session.   |
| `POST` | `/auth/logout`                    | Revoke/delete session.    |
| `POST` | `/auth/cli/pkce/start`            | Start CLI PKCE login.     |
| `POST` | `/auth/cli/pkce/complete`         | Complete CLI PKCE login.  |
| `POST` | `/auth/cli/device/start`          | Start device flow.        |
| `POST` | `/auth/cli/device/poll`           | Poll device flow.         |
| `GET`  | `/auth/oauth/{provider}/start`    | Start dashboard OAuth.    |
| `GET`  | `/auth/oauth/{provider}/callback` | Complete dashboard OAuth. |

#### `GET /auth/session`

Response:

```json
{
  "data": {
    "user": {
      "id": "usr_123",
      "email": "founder@example.com",
      "name": "Founder"
    },
    "projects": [
      {
        "id": "proj_123",
        "name": "Example CRM"
      }
    ],
    "auth_method": "session"
  },
  "request_id": "req_123"
}
```

#### `POST /auth/cli/device/start`

Request:

```json
{
  "client_name": "khanect-cli",
  "cli_version": "0.1.0-beta",
  "scopes": ["cli"]
}
```

Response:

```json
{
  "data": {
    "device_code": "dev_abc",
    "user_code": "QK7D-P9LM",
    "verification_uri": "https://app.khanect.dev/device",
    "verification_uri_complete": "https://app.khanect.dev/device?code=QK7D-P9LM",
    "expires_in": 900,
    "interval": 5
  },
  "request_id": "req_123"
}
```

#### `POST /auth/cli/device/poll`

Request:

```json
{
  "device_code": "dev_abc"
}
```

Success response:

```json
{
  "data": {
    "access_token": "redacted_token_value",
    "refresh_token": "redacted_refresh_value",
    "expires_in": 3600,
    "token_type": "Bearer",
    "user": {
      "id": "usr_123",
      "email": "founder@example.com"
    }
  },
  "request_id": "req_123"
}
```

## 12. Project And Website Endpoints

Current implementation note (TP-008): `apps/api/src/resources.ts` provides framework-neutral in-process resource handling for tests and local mock development. It is not yet bound to a production HTTP router. All endpoints require mock bearer auth from TP-007, return `{ data, request_id }` or `{ data, pagination, request_id }`, map errors to `{ error: { code, message, details, retryable }, request_id }`, and enforce owner/project/website relationships before child access or mutation. Missing or inaccessible tenant resources return `NOT_FOUND` to avoid cross-tenant disclosure.

### 12.1 Projects

| Method  | Path                     | Purpose                   |
| ------- | ------------------------ | ------------------------- |
| `GET`   | `/projects`              | List accessible projects. |
| `POST`  | `/projects`              | Create project.           |
| `GET`   | `/projects/{project_id}` | Project detail.           |
| `PATCH` | `/projects/{project_id}` | Update project metadata.  |

Create project request:

```json
{
  "name": "Example CRM"
}
```

### 12.2 Websites

| Method   | Path                              | Purpose                                                                                     |
| -------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET`    | `/websites`                       | List websites; archived rows are hidden unless `include_archived=true`.                     |
| `POST`   | `/websites`                       | Connect website. Bare domains normalize to `https://`.                                      |
| `GET`    | `/websites/{website_id}`          | Website detail; archived rows are hidden unless `include_archived=true`.                    |
| `PATCH`  | `/websites/{website_id}`          | Update website. Bare domains normalize to `https://`.                                       |
| `DELETE` | `/websites/{website_id}`          | Soft archive website by setting `deleted_at`; JSON dev storage keeps the archived record.   |
| `POST`   | `/websites/{website_id}/restore`  | Clear `deleted_at`; returns owned active or archived record without exposing other tenants. |
| `GET`    | `/websites/{website_id}/status`   | Website readiness/status summary.                                                           |
| `POST`   | `/websites/{website_id}/validate` | Reachability validation (deferred in TP-008 mock; no real network reachability checks yet). |

Websites are implemented as the first real Control API resource slice in `apps/api`. Dev persistence uses JSON file storage under `apps/api/dev-data/websites.json` only when explicitly configured for local development/tests. `apps/api` also exposes a localhost-only, process-memory `/api/resources` bridge for local preview; it permits `GET`, `POST`, `PATCH`, and `DELETE`, returns `405` with `Allow` for unsupported methods, and accepts `OPTIONS` preflight from `http://localhost:5173`. It is mock-only and loses records on restart. Browser code must not import this Node-backed API/storage module directly; it uses a browser-safe memory adapter by default and switches to the local bridge only when both browser configuration keys are present.

#### `POST /websites`

Request:

```json
{
  "project_id": "proj_123",
  "url": "app.example-crm.com",
  "name": "Example CRM",
  "status": "connected",
  "auth_required": true,
  "repo_linked": false,
  "readiness": "partial",
  "metadata": { "source": "dev" }
}
```

Response:

```json
{
  "data": {
    "id": "web_123",
    "project_id": "proj_123",
    "url": "https://app.example-crm.com/",
    "normalized_host": "app.example-crm.com",
    "name": "Example CRM",
    "status": "connected",
    "auth_required": true,
    "repo_linked": false,
    "readiness": "partial",
    "deleted_at": null
  },
  "next_action": "khanect project link --website web_123",
  "request_id": "req_123"
}
```

## 13. Repository Endpoints

| Method  | Path                                        | Purpose                              |
| ------- | ------------------------------------------- | ------------------------------------ |
| `GET`   | `/websites/{website_id}/repositories`       | List repo linkages.                  |
| `POST`  | `/websites/{website_id}/repositories`       | Create/update repo linkage from CLI. |
| `GET`   | `/repositories/{repository_id}`             | Repo linkage detail.                 |
| `PATCH` | `/repositories/{repository_id}`             | Update repo metadata.                |
| `POST`  | `/repositories/{repository_id}/fingerprint` | Update repo fingerprint.             |

### `POST /websites/{website_id}/repositories`

Request:

```json
{
  "provider": "local_cli",
  "repo_root_name": "example-crm",
  "framework": "vite-react",
  "package_manager": "pnpm",
  "repo_fingerprint": "sha256:abc123",
  "metadata": {
    "has_package_json": true,
    "has_openapi": false,
    "detected_routes": 12
  }
}
```

Response:

```json
{
  "data": {
    "id": "repo_123",
    "website_id": "web_123",
    "framework": "vite-react",
    "repo_fingerprint": "sha256:abc123"
  },
  "request_id": "req_123"
}
```

## 14. Workflow Endpoints

| Method   | Path                               | Purpose           |
| -------- | ---------------------------------- | ----------------- |
| `GET`    | `/websites/{website_id}/workflows` | List workflows.   |
| `POST`   | `/websites/{website_id}/workflows` | Create workflow.  |
| `GET`    | `/workflows/{workflow_id}`         | Workflow detail.  |
| `PATCH`  | `/workflows/{workflow_id}`         | Update workflow.  |
| `DELETE` | `/workflows/{workflow_id}`         | Archive workflow. |

### `POST /websites/{website_id}/workflows`

Request:

```json
{
  "name": "Create CRM contact",
  "start_url": "https://app.example-crm.com/contacts/new",
  "goal": "Create a contact with safe synthetic data.",
  "entities": ["contact"],
  "safe_inputs": {
    "first_name": "Test",
    "last_name": "Contact",
    "email": "test-contact+scan@example.com"
  },
  "forbidden_actions": ["send email", "delete contact"],
  "success_signals": ["contact appears in contacts table"],
  "auth_hints": {
    "login_required": true,
    "role": "admin_test_user"
  }
}
```

Response:

```json
{
  "data": {
    "id": "wf_123",
    "website_id": "web_123",
    "name": "Create CRM contact",
    "status": "active"
  },
  "next_action": "khanect scan create --workflow wf_123",
  "request_id": "req_123"
}
```

## 15. Scan Endpoints

| Method | Path                             | Purpose                                                      |
| ------ | -------------------------------- | ------------------------------------------------------------ |
| `GET`  | `/workflows/{workflow_id}/scans` | List workflow scans.                                         |
| `POST` | `/workflows/{workflow_id}/scans` | Create scan.                                                 |
| `GET`  | `/scans/{scan_id}`               | Scan detail.                                                 |
| `GET`  | `/scans/{scan_id}/events`        | Scan event list.                                             |
| `GET`  | `/scans/{scan_id}/logs`          | Sanitized scan logs (deferred beyond current mock API).      |
| `GET`  | `/scans/{scan_id}/report`        | Readiness report summary (deferred beyond current mock API). |
| `POST` | `/scans/{scan_id}/cancel`        | Cancel active scan (deferred beyond current mock API).       |
| `POST` | `/scans/{scan_id}/rerun`         | Rerun scan.                                                  |

### `POST /workflows/{workflow_id}/scans`

Request:

```json
{
  "mode": "full",
  "priority": "normal",
  "overrides": {
    "safe_inputs": {
      "email": "test-contact+scan2@example.com"
    }
  }
}
```

Current in-process mock response `201 Created` (future HTTP adapter may return `202 Accepted` after durable queue enqueue):

```json
{
  "data": {
    "id": "scan_123",
    "workflow_id": "wf_123",
    "status": "queued",
    "stage": "queued",
    "mode": "full",
    "priority": "normal",
    "progress": {
      "percent": 0,
      "stage": "queued"
    }
  },
  "request_id": "req_123"
}
```

Current mock lifecycle behavior:

- `POST /workflows/{workflow_id}/scans` creates a queued scan, stores `request_id`, updates workflow/website latest scan pointers, and emits `scan.queued`.
- `GET /scans/{scan_id}` returns scan status, stage, progress, retry count, worker ID, and failure metadata when present.
- `POST /scans/{scan_id}/rerun` creates a new queued scan with `mode=rerun`, `source_scan_id`, and incremented retry count.
- Worker-owned transitions append `scan.lease_claimed`, `scan.heartbeat`, `scan.stage_changed`, `scan.failed`, `scan.retry_queued`, and `scan.completed` events.

### `GET /scans/{scan_id}/events`

Response:

```json
{
  "data": [
    {
      "id": "ev_123",
      "scan_id": "scan_123",
      "stage": "openapi_generating",
      "level": "info",
      "message": "Generated OpenAPI artifact.",
      "metadata": {
        "artifact_id": "art_openapi_123"
      },
      "created_at": "2026-05-25T00:00:00Z"
    }
  ],
  "pagination": {
    "limit": 25,
    "next_cursor": null
  },
  "request_id": "req_123"
}
```

## 16. Artifact Endpoints

| Method | Path                                | Purpose                             |
| ------ | ----------------------------------- | ----------------------------------- |
| `GET`  | `/scans/{scan_id}/artifacts`        | List scan artifacts.                |
| `GET`  | `/artifacts/{artifact_id}`          | Artifact metadata.                  |
| `GET`  | `/artifacts/{artifact_id}/preview`  | Preview artifact or patch summary.  |
| `GET`  | `/artifacts/{artifact_id}/download` | Signed download URL or stream.      |
| `GET`  | `/artifacts/{artifact_id}/openapi`  | Export generated OpenAPI.           |
| `GET`  | `/artifacts/{artifact_id}/mcp`      | Export MCP bundle metadata/content. |

### `GET /artifacts/{artifact_id}/preview`

Response for patch artifact:

```json
{
  "data": {
    "artifact_id": "art_patch_123",
    "type": "cli_patch",
    "version": "v1",
    "summary": {
      "creates": [".khanect/generated/mcp/server.ts"],
      "modifies": ["package.json"],
      "deletes": []
    },
    "checks": {
      "schema_valid": true,
      "conflicts_known": false,
      "requires_confirmation": true
    },
    "next_commands": ["khanect patch preview art_patch_123", "khanect patch apply art_patch_123"]
  },
  "request_id": "req_123"
}
```

### `GET /artifacts/{artifact_id}/download`

Production response shape may return a short-lived signed URL or stream. Current mock/local API returns artifact bytes inline with immutable metadata:

```json
{
  "data": {
    "artifact_id": "art_openapi_123",
    "filename": "art_openapi_123-openapi_spec-v1.json",
    "content_type": "application/vnd.oai.openapi+json",
    "size_bytes": 42212,
    "checksum": "sha256:abc123",
    "content": { "openapi": "3.1.0" }
  },
  "request_id": "req_123"
}
```

Signed URLs or inline streams must be generated only after scan-lineage authorization. Current handlers load artifact metadata, authorize access through `artifact.scan_id`, and return 404-style not-found responses for cross-tenant artifacts.

## 17. Target-Site Auth Wrapper Endpoints

Target-site auth wrapper converts existing customer website auth into scoped, auditable agent-facing access.

| Method  | Path                                       | Purpose                            |
| ------- | ------------------------------------------ | ---------------------------------- |
| `GET`   | `/websites/{website_id}/auth-connections`  | List target auth connections.      |
| `POST`  | `/websites/{website_id}/auth-connections`  | Create auth connection metadata.   |
| `GET`   | `/auth-connections/{connection_id}`        | Connection detail.                 |
| `PATCH` | `/auth-connections/{connection_id}`        | Update metadata/scopes.            |
| `POST`  | `/auth-connections/{connection_id}/rotate` | Rotate secret/session.             |
| `POST`  | `/auth-connections/{connection_id}/revoke` | Revoke connection.                 |
| `POST`  | `/auth-connections/{connection_id}/test`   | Test auth without exposing secret. |

### `POST /websites/{website_id}/auth-connections`

Request:

```json
{
  "type": "target_site_session",
  "display_name": "Admin test session",
  "scopes": ["contacts.read", "contacts.create"],
  "expires_at": "2026-06-25T00:00:00Z",
  "secret_input": {
    "mode": "browser_capture_reference",
    "reference_id": "cap_123"
  }
}
```

Response:

```json
{
  "data": {
    "id": "oauth_123",
    "website_id": "web_123",
    "type": "target_site_session",
    "status": "active",
    "scopes": ["contacts.read", "contacts.create"],
    "secret_ref": "secret://redacted",
    "expires_at": "2026-06-25T00:00:00Z"
  },
  "request_id": "req_123"
}
```

Rules:

- API never returns `secret_input` or raw token/cookie values.
- Secret refs are not usable by clients.
- Rotation/revocation writes audit event.
- Hosted MCP can only use active scoped auth connections.

## 18. MCP Server Control Endpoints

Current local implementation is deterministic mock control-plane behavior only: it stores MCP servers in the per-instance API mock, derives project/website/workflow ownership from `mcp_bundle` artifacts, never provisions external endpoints, and returns mock endpoint URLs only after publish gates pass. Production hosted runtime deployment, rollback execution, secret storage, OAuth client registration, and paid checkout remain future work.

| Method | Path                             | Purpose                            | Current mock status              |
| ------ | -------------------------------- | ---------------------------------- | -------------------------------- |
| `GET`  | `/mcp-servers`                   | List hosted MCP servers.           | Implemented                      |
| `POST` | `/mcp-servers`                   | Create draft server from artifact. | Implemented                      |
| `GET`  | `/mcp-servers/{mcp_id}`          | Server status/detail.              | Implemented                      |
| `POST` | `/mcp-servers/{mcp_id}/publish`  | Publish active runtime.            | Mock publish only; no deployment |
| `POST` | `/mcp-servers/{mcp_id}/pause`    | Pause runtime.                     | Implemented                      |
| `POST` | `/mcp-servers/{mcp_id}/rollback` | Roll back to version.              | Deferred                         |
| `GET`  | `/mcp-servers/{mcp_id}/usage`    | Usage summary.                     | Implemented                      |

### `POST /mcp-servers`

Request:

```json
{
  "artifact_id": "art_mcp_123",
  "website_id": "web_123",
  "name": "Example CRM Contacts MCP",
  "scopes": ["contacts.create"]
}
```

Response:

```json
{
  "data": {
    "id": "mcp_123",
    "status": "draft",
    "artifact_id": "art_mcp_123",
    "readiness": "ready_hosted"
  },
  "request_id": "req_123"
}
```

### `POST /mcp-servers/{mcp_id}/publish`

Request:

```json
{}
```

Current mock ignores publish request body fields; `active_version` remains artifact version captured when draft server was created.

Success response:

```json
{
  "data": {
    "id": "mcp_123",
    "status": "active",
    "active_version": "v1",
    "endpoint_url": "https://mcp.khanect.mock/s/mcp_123"
  },
  "request_id": "req_123"
}
```

Blocked response:

```json
{
  "error": {
    "code": "HOSTED_MCP_NOT_ALLOWED",
    "message": "Hosted MCP publish requires ready_hosted artifact readiness.",
    "details": {
      "readiness": "ready_local"
    },
    "retryable": false
  },
  "request_id": "req_123"
}
```

Other mock publish blockers use same envelope shape with one detail object per failure, for example `{ "scopes": [] }` when scopes are empty or `{ "plan_id": "free_developer" }` when plan entitlement blocks hosted publish. Mock publish succeeds only when same-tenant artifact access is valid, artifact readiness is `ready_hosted`, scopes are non-empty, and plan entitlement allows another hosted server. Cross-tenant reads, publish, pause, usage, and billing requests return not found/denied through normal API error envelopes.

## 19. Usage, Billing, And Audit Endpoints

### 19.1 Usage

| Method | Path                          | Purpose                                     |
| ------ | ----------------------------- | ------------------------------------------- |
| `GET`  | `/usage/summary`              | Agent traffic and business outcome summary. |
| `GET`  | `/usage/events`               | Usage event list.                           |
| `GET`  | `/mcp-servers/{mcp_id}/usage` | Runtime usage.                              |

Usage summary response:

```json
{
  "data": {
    "project_id": "proj_123",
    "period_start": "2026-05-01T00:00:00.000Z",
    "period_end": "2026-06-01T00:00:00.000Z",
    "plan": {
      "id": "pro",
      "name": "Pro",
      "hostedPublishAllowed": true,
      "includedHostedCalls": 1000,
      "alertThresholdRatio": 0.8,
      "overageUnitCents": 2,
      "maxHostedServers": 5
    },
    "attempted_calls": 3,
    "billable_calls": 1,
    "successful_calls": 1,
    "failed_calls": 1,
    "blocked_calls": 1,
    "remaining_included_calls": 999,
    "overage_calls": 0,
    "limit_status": "ok",
    "overage_risk": false
  },
  "request_id": "req_123"
}
```

Mock usage events are generated deterministically per MCP server with unique `use_` IDs, project/website/workflow/server attribution, outcome, billable flag, policy status, request ID, and timestamp. `GET /usage/events` supports normal list pagination with `limit` and cursor IDs.

### 19.2 Billing

| Method | Path                       | Purpose                        | Current mock status               |
| ------ | -------------------------- | ------------------------------ | --------------------------------- |
| `GET`  | `/billing/subscription`    | Current plan and limits.       | Implemented as deterministic mock |
| `POST` | `/billing/checkout`        | Create checkout session.       | Deferred                          |
| `POST` | `/billing/portal`          | Create billing portal session. | Deferred                          |
| `POST` | `/billing/webhooks/stripe` | Stripe webhook.                | Deferred                          |

`GET /billing/subscription` returns mock account/subscription data, plan limits, current usage summary, latest draft invoice, and `hosted_publish_entitled`. It is generated from local fixtures and same-tenant project state; it does not call Stripe or persist paid billing records.

### 19.3 Audit

| Method | Path                       | Purpose             |
| ------ | -------------------------- | ------------------- |
| `GET`  | `/audit/events`            | List audit events.  |
| `GET`  | `/audit/events/{audit_id}` | Audit event detail. |

Audit list filters:

- `resource_type`,
- `resource_id`,
- `action`,
- `actor_user_id`,
- `created_after`,
- `created_before`.

## 20. Generated OpenAPI Lifecycle

Generated OpenAPI is a customer workflow artifact, not the Khanect Control API spec.

Lifecycle:

1. Worker maps workflow evidence.
2. Generator creates OpenAPI 3.x operations.
3. Validator checks schema.
4. Readiness gate checks evidence/auth/examples/confidence.
5. Artifact registry stores immutable spec.
6. MCP generator consumes spec plus workflow metadata.
7. CLI/dashboard let user preview/download spec.
8. Hosted MCP references artifact version when published.

```mermaid
flowchart LR
  Evidence["UI + repo evidence"] --> Mapping["Workflow mapping"]
  Mapping --> Spec["OpenAPI generation"]
  Spec --> Validate["OpenAPI validation"]
  Validate --> Artifact["Artifact registry"]
  Artifact --> MCP["MCP generation"]
  Artifact --> CLI["CLI export"]
  MCP --> Hosted["Hosted MCP publish"]
```

## 21. Generated OpenAPI Requirements

Generated OpenAPI must include:

- `openapi` version 3.x,
- `info.title`, `info.version`, `info.description`,
- server URL or placeholder server variables,
- paths and operations,
- stable `operationId`,
- tags,
- request bodies,
- response schemas,
- error responses,
- examples,
- auth/security schemes,
- `x-khanect` metadata.

Current implementation note:

- `packages/generators` exports `generateWorkflowOpenApi` and `validateGeneratedOpenApi` for deterministic mock-first generation. It accepts workflow/scan/artifact IDs, start URL, workflow goal, optional URL evidence, optional repository route/API/schema evidence, confidence/readiness, and required scopes.
- Generated specs use OpenAPI `3.1.0`, stable unique operation IDs, a `targetAuth` bearer security scheme, request/response schemas, synthetic examples, and root plus per-operation `x-khanect` metadata containing workflow, scan, artifact, confidence, readiness, scopes, evidence refs, timestamp, and version.
- `packages/generators` also exports `generateMcpBundle` and `validateMcpBundle`. The MCP generator consumes a generated `OpenApiDocument` plus source/target artifact IDs and emits a mock-safe bundle with manifest, tool definitions, tool map, schemas, policy config, hosted/local runtime manifests, and `x_khanect` lineage. Tool names are normalized to unique lowercase snake_case names no longer than 64 characters; side effects, confirmation defaults, scopes, readiness, and the docs-aligned `status`/`meta` output envelope are validated locally without external services.

### 21.1 Operation example

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "Example CRM Agent API",
    "version": "scan_123-v1",
    "description": "Generated workflow API for Example CRM contacts."
  },
  "paths": {
    "/contacts": {
      "post": {
        "operationId": "crm_create_contact",
        "summary": "Create CRM contact",
        "description": "Creates a contact using validated CRM fields. Intended for safe agent-driven contact creation.",
        "tags": ["contacts"],
        "security": [
          {
            "khanectTargetAuth": ["contacts.create"]
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CreateContactRequest"
              },
              "examples": {
                "safeSynthetic": {
                  "value": {
                    "first_name": "Test",
                    "last_name": "Contact",
                    "email": "test-contact+scan@example.com"
                  }
                }
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Contact created.",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Contact"
                }
              }
            }
          },
          "400": {
            "description": "Validation failed.",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        },
        "x-khanect": {
          "workflow_id": "wf_123",
          "scan_id": "scan_123",
          "artifact_id": "art_openapi_123",
          "confidence": 0.86,
          "readiness": "ready_local",
          "side_effect": "create_record",
          "required_scopes": ["contacts.create"],
          "evidence_refs": [
            "repo:src/routes/contacts.ts:createContact",
            "ui:https://app.example-crm.com/contacts/new"
          ]
        }
      }
    }
  }
}
```

### 21.2 `x-khanect` metadata schema

```json
{
  "workflow_id": "wf_123",
  "scan_id": "scan_123",
  "artifact_id": "art_openapi_123",
  "confidence": 0.86,
  "readiness": "ready_local",
  "side_effect": "create_record",
  "required_scopes": ["contacts.create"],
  "evidence_refs": ["repo:...", "ui:..."],
  "generated_at": "2026-05-25T00:00:00Z",
  "version": "v1"
}
```

## 22. OpenAPI Readiness Gating

A generated OpenAPI artifact can be `ready_local` when:

- spec validates,
- operation IDs are stable and unique,
- request/response schemas exist,
- important examples exist,
- auth scheme is declared when needed,
- evidence references exist,
- side effects are declared,
- confidence threshold passes or limitation is explicit.

A generated OpenAPI artifact can support `ready_hosted` only when:

- `ready_local` gates pass,
- browser verification passes or approved exception exists,
- scopes are mapped,
- target auth wrapper is configured,
- policy gate is configured,
- audit logging is enabled.

## 23. MCP Compatibility Rules

Generated MCP tools are derived from generated OpenAPI plus workflow metadata.

Rules:

- Do not convert every endpoint into a tool by default.
- Tool appears only if workflow evidence and descriptions are sufficient.
- Tool name should usually match `operationId` when workflow-level.
- Tool input schema comes from OpenAPI request schema.
- Tool output envelope follows `docs/06-mcp-generative-ui.md`.
- Required scopes come from OpenAPI security and `x-khanect.required_scopes`.
- Side effect level must be visible to hosted runtime policy gate.

## 24. External Agent Access

External agents should not call target websites directly in beta. They should call:

- Khanect-hosted MCP tools, or
- user-hosted MCP tools generated by Khanect.

Hosted MCP runtime owns:

- caller auth,
- scope enforcement,
- policy decision,
- target-site auth wrapper access,
- tool execution,
- result normalization,
- generative UI envelope,
- usage events,
- audit logs,
- rate limits.

Control API is not external agent execution surface.

## 25. Rate Limits

Beta rate limit dimensions:

| Dimension         | Applies to                            |
| ----------------- | ------------------------------------- |
| user              | dashboard/CLI API requests.           |
| project           | scan creation and artifact downloads. |
| website           | extraction and verification.          |
| hosted MCP server | external tool calls.                  |
| token/client      | CLI/device auth.                      |
| billing plan      | scans, hosted calls, retention.       |

Rate-limited response:

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Scan creation limit reached for current plan.",
    "details": {
      "limit": 10,
      "remaining": 0,
      "reset_at": "2026-06-01T00:00:00Z"
    },
    "retryable": true,
    "next_action": "Wait until reset or upgrade plan."
  },
  "request_id": "req_123"
}
```

## 26. Security Requirements

- All endpoints require auth unless explicitly public auth callback/webhook.
- API checks ownership for every resource access.
- Secrets are stored outside normal metadata.
- API never returns raw target credentials, cookies, tokens, or auth headers.
- Artifact downloads require permission checks and short-lived signed URLs.
- Logs and errors are redacted.
- Hosted MCP runtime uses scoped secret refs only.
- Billing webhooks verify signatures.
- State-changing endpoints write audit events where security relevant.
- Dangerous actions require explicit confirmation fields or dedicated action endpoints.

## 27. Webhooks

### 27.1 Stripe webhook

`POST /billing/webhooks/stripe`

Requirements:

- verify Stripe signature,
- do not require user bearer auth,
- idempotently process event IDs,
- update billing account/subscription,
- write audit event for plan changes,
- never log raw payment details.

### 27.2 Future webhooks

Future webhooks may include:

- repository provider events,
- hosted MCP health events,
- auth provider events.

All webhooks require signature verification and idempotency.

## 28. Observability

Every API request should produce:

- request ID,
- route/method/status,
- latency,
- user/project/website IDs where safe,
- error code where failed,
- rate limit metadata where relevant.

Never log:

- bearer tokens,
- cookies,
- auth headers,
- raw secrets,
- target-site credentials,
- full sensitive customer records.

Trace key flows:

- CLI login,
- website connect,
- project link,
- scan create → worker job,
- artifact download,
- hosted MCP publish,
- hosted MCP tool call.

## 29. API Acceptance Criteria

API/auth/OpenAPI implementation is beta-ready when:

1. Dashboard and CLI can authenticate and call Control API.
2. Resource ownership checks prevent cross-tenant access.
3. Website, repository, workflow, scan, artifact, MCP server, usage, billing, and audit endpoints exist for first vertical slice.
4. Error envelope includes code, message, retryable, next action, request ID.
5. Cursor pagination works on list endpoints.
6. Idempotency works on retryable mutations.
7. Target-site auth wrapper stores only secret refs and returns no raw secrets.
8. Generated OpenAPI validates and includes `x-khanect` metadata.
9. Readiness gates block hosted publish until requirements pass.
10. Hosted MCP control endpoints enforce auth, scopes, plan, readiness, policy, and audit.
11. Artifact downloads use signed URLs or authenticated streaming.
12. Audit logs record sensitive actions.
13. Rate limiting exists for API and hosted MCP calls.
14. OpenAPI for Khanect Control API can be generated and used by CLI/dashboard.

## 30. Open Questions

1. Is FastAPI/Pydantic final for Control API implementation?
2. Which auth provider handles dashboard login and CLI PKCE/device flow?
3. What exact token TTL and refresh rotation policy should beta use?
4. Which endpoints require idempotency in beta v1?
5. Should artifact download stream through API or use signed URLs only?
6. What exact confidence threshold is required for `ready_local`?
7. What exact hosted MCP auth model ships first: OAuth 2.1, integration token, or hybrid?
8. What target-site auth capture mechanism is acceptable in beta?
9. Which scopes are canonical for first CRM-like workflow?
10. What rate limits apply to Free/Pro/Growth plans?
11. Which audit events are visible to users in beta dashboard?
12. Should Control API expose command-schema metadata for agent-native CLI use?

## Mock-To-Actual Control API Skeleton

The contract-first skeleton for the dashboard-to-backend migration now lives at:

- `docs/openapi/khanect-control-api.yaml`

This OpenAPI file defines the first-pass Khanect Control API resources for auth session, workspace shell context, websites, workflows, scans, readiness reports, artifacts, analytics, audit events, and settings. The current Vite web app does not call these endpoints yet. It uses TanStack Query fetch-wrapper adapters backed by typed fixtures, so the UI can migrate endpoint-by-endpoint without external network calls.

Implementation guardrails for this phase:

- keep generated customer OpenAPI separate from the Khanect Control API;
- keep mock auth auto logged in until real auth/session endpoints exist;
- add route guards only after backend session semantics are approved;
- preserve redaction, no-secret, and mock-safe claims in fixtures and tests;
- treat `docs/openapi/khanect-control-api.yaml` as the source reference for future REST client generation.

## 29. Milestone 1 Website Readiness API Boundary and Drift Inventory

### Contract quarantine

Website Readiness is contract-only target module. It does **not** add an endpoint, operation ID, ID grammar, serialized enum, Control API resource, or generated customer OpenAPI operation. Current Control API and generated customer OpenAPI remain separate from Website Readiness target contracts. Existing API examples above describe current or planned SaaS Action Readiness/control-plane material and are not evidence of Website Readiness runtime support.

[ADR-005](adr/ADR-005-api-version-and-id-grammar-reconciliation.md) defers reconciliation. The [glossary](website-readiness/glossary.md) reserves Website Readiness namespaces without source/API migration.

### Read-only pre-existing drift inventory

This inventory records differences; it does not normalize or select a winner.

| Area                  | Control OpenAPI YAML                                                                         | Shared/runtime/prose                                                                                                                                       | Disposition                                                   |
| --------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Workspace/project IDs | YAML `WorkspaceId` path parameter pattern `workspace_[a-z0-9_]+`                             | shared/prose use `proj_...` project IDs                                                                                                                    | Deferred under ADR-005.                                       |
| Workflow IDs          | YAML `WorkflowId` path parameter pattern `workflow_[a-z0-9_]+`                               | shared/prose use `wf_...`                                                                                                                                  | Deferred under ADR-005.                                       |
| Artifact IDs          | YAML `ArtifactId` path parameter pattern `artifact_[a-z0-9_]+`                               | shared/prose use `art_...`                                                                                                                                 | Deferred under ADR-005.                                       |
| ID body grammar       | YAML path parameter bodies permit lowercase letters, digits, underscores only (`[a-z0-9_]+`) | `packages/shared/src/ids.ts` accepts uppercase letters, digits, underscores, and hyphens after shared prefix                                               | Pre-existing grammar drift; no migration selected.            |
| Workspace readiness   | YAML schema `Workspace` enum `needs_setup`, `ready_local`, `ready_hosted`                    | shared `READINESS_STATUSES` also includes `blocked`, `partial`                                                                                             | Pre-existing omission; no docs-only fix.                      |
| Workflow status       | YAML enum `draft`, `ready_local`, `blocked`, `archived`                                      | shared `WORKFLOW_STATUSES`: `draft`, `scanning`, `active`, `blocked`, `archived`                                                                           | Pre-existing semantic/enum drift; no migration selected.      |
| Scan status           | YAML enum `queued`, `running`, `blocked`, `completed`, `failed`                              | shared `SCAN_STATUSES`: `queued`, `running`, `completed`, `failed`, `cancelled`                                                                            | Pre-existing YAML-only `blocked` and shared-only `cancelled`. |
| Artifact type         | YAML `Artifact.type`: `openapi`, `mcp_server`, `patch`, `report`                             | shared `ARTIFACT_TYPES`: `openapi_spec`, `mcp_bundle`, `cli_patch`, `verification_transcript`, `readiness_report`, `generative_ui_examples`, `logs_bundle` | Inventory/compatibility mapping deferred.                     |
| Artifact status       | YAML `Artifact` has no status field/enum counterpart                                         | shared `ARTIFACT_STATUSES`: `available`, `expired`, `deleted`, `failed`                                                                                    | Pre-existing missing YAML counterpart; no docs-only fix.      |

No YAML edit, endpoint addition, prefix change, enum normalization, generated customer API change, or compatibility claim is authorized. Future work must assign owner and approved migration before new Website Readiness API publication.

### Target auth and claims boundary

Target metadata upload is not an API operation today. If implemented later, it must follow strict allowlist, fresh per-upload consent, local fail-closed rejection, and deferred operational privacy controls in [ADR-012](adr/ADR-012-log-retention-and-redaction.md). Current mock auth/Control API behavior is not evidence of target privacy, hosted readiness, OAuth/provider, or compliance support.
