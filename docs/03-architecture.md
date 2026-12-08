# Architecture

## 1. Overview

Khanect is an AI-agent readiness platform for SaaS products. It connects to a SaaS website and repository, scans one workflow at a time, generates evidence-backed OpenAPI/MCP/patch artifacts, verifies behavior safely, and lets users run local or hosted MCP runtimes.

The architecture has two planes:

1. **Control plane** — dashboard, API, database, worker orchestration, artifact registry, billing, audit, and user-facing lifecycle controls.
2. **Runtime plane** — generated local MCP servers and hosted MCP servers that expose approved workflow-level tools to AI agents.

Core architecture goals:

- workflow-first generation, not raw endpoint conversion,
- narrow agent tool surfaces with scopes and side-effect labels,
- safe non-destructive verification by default,
- local-first developer validation,
- hosted runtime isolation from control API,
- immutable artifacts and versioned hosted deployments,
- full observability across scans, generation, verification, and tool calls,
- tenant isolation, redaction, and auditability.

## 2. Source Alignment

This architecture implements the product and technical requirements in:

- `docs/01-prd.md` — product scope, readiness model, success criteria.
- `docs/02-trd.md` — technical requirements, stack, gates, testing.
- `docs/04-cli-and-installation.md` — CLI command surface and local project layout.
- `docs/05-api-auth-openapi.md` — resource model, API conventions, auth, OpenAPI.
- `docs/06-mcp-generative-ui.md` — MCP tool and generative UI contracts.
- `docs/08-data-model.md` — entity model.
- `docs/09-security-compliance.md` — security boundaries and compliance readiness.
- `docs/12-implementation-backlog.md` — implementation sequence.

Architecture decisions should preserve PRD/TRD intent: one trustworthy workflow end-to-end beats broad but unsafe framework coverage.

## 3. System Context

```mermaid
flowchart LR
  Founder["SaaS Founder / Engineer"] --> Dashboard["Khanect Dashboard"]
  Founder --> CLI["Khanect CLI"]

  Dashboard --> API["Control API"]
  CLI --> API

  API --> DB[("PostgreSQL / Supabase")]
  API --> Queue["Job Queue / DB Leases"]
  API --> Obj["Artifact Object Storage"]
  API --> Secrets["Secret Store / KMS"]
  API --> Billing["Billing Provider"]
  API --> Obs["Observability"]

  Queue --> Workers["Worker Service"]
  Workers --> Obj
  Workers --> DB
  Workers --> Secrets
  Workers --> Extract["URL Extraction"]
  Workers --> Browser["Browser Verification"]
  Workers --> Repo["Target Repository"]
  Workers --> Site["Target SaaS Website"]
  Workers --> LLM["LLM / Generation Provider"]

  CLI --> LocalMCP["Local MCP Runtime"]
  API --> HostedCtl["Hosted MCP Control"]
  HostedCtl --> HostedMCP["Hosted MCP Runtime"]
  HostedMCP --> Secrets
  HostedMCP --> Site
  Agent["External AI Agent / MCP Client"] --> HostedMCP
```

### Context summary

| Actor/system          | Role                                                             |
| --------------------- | ---------------------------------------------------------------- |
| SaaS founder/engineer | Uses dashboard and CLI to connect, scan, review, run, publish.   |
| Dashboard             | Human control center for product workflow.                       |
| CLI                   | Local developer bridge for repo linking, patch apply, local MCP. |
| Control API           | Authenticated resource API and orchestration entrypoint.         |
| Worker service        | Executes scan/generation/verification pipeline.                  |
| Artifact registry     | Stores immutable generated outputs and reports.                  |
| Local MCP runtime     | Runs generated MCP bundle in developer environment.              |
| Hosted MCP runtime    | Production endpoint for external agent tool calls.               |
| Target SaaS           | Website/repo being made agent-ready.                             |
| External AI agent     | Calls hosted MCP tools once published.                           |

## 4. Architecture Style

Khanect starts as a modular service architecture, not a large microservice mesh.

```text
apps/
  web              dashboard/web UI (canonical path for dashboard work)
  api              control API
  worker           scan/generation workers
  cli              local developer CLI
  local-mcp        local MCP runtime
  hosted-runtime   hosted MCP runtime service
packages/
  shared           shared schemas/types/contracts (canonical path)
  storage          mock persistence contracts
  ui               design-system helpers
  cli-core         CLI primitives
  workers          worker stage helpers
  analyzers        URL/repo analysis helpers
  artifacts        artifact metadata helpers
  readiness        readiness gates and policy checks
  generators       OpenAPI/MCP/patch generation helpers
  generative-ui    generative UI metadata helpers
  redaction        secret detection/redaction utilities
  observability    shared logging/metrics/tracing helpers
  patches          patch manifest/apply helpers
  mcp-runtime      local/hosted MCP runtime helpers
  billing          usage/billing mock helpers
```

Recommended deployment split:

- dashboard static app,
- API service,
- worker service,
- hosted MCP runtime service/container pool,
- managed Postgres/Supabase,
- object storage,
- secret store,
- observability stack.

This split keeps early implementation manageable while preserving isolation for long-running workers and hosted MCP security.

## 5. Major Subsystems

### 5.1 Dashboard

Dashboard is user control center. It must not run generation logic client-side.

Responsibilities:

- sign-in/onboarding,
- project and website management,
- repository/linking status,
- workflow intake wizard,
- scan progress and logs,
- readiness report,
- artifact preview,
- CLI command guidance,
- hosted MCP publish/status/rollback,
- usage/billing views,
- settings and future workspace controls.

Key architecture rules:

- treat API as source of truth,
- use polling/SSE for scan progress,
- never display secrets,
- show readiness states consistently,
- lazy-load large artifacts.

### 5.2 Control API

Control API is authenticated backend for dashboard and CLI.

Responsibilities:

- auth/session management,
- resource CRUD,
- scan creation/cancel/rerun,
- job enqueue/lease creation,
- artifact metadata and signed downloads,
- hosted MCP control operations,
- billing and usage summaries,
- audit event reads,
- backend OpenAPI contract.

Control API should remain thin around generation. It orchestrates work, enforces authz, and returns state; workers perform heavy analysis and generation.

### 5.3 Worker service

Workers perform long-running, retryable scan stages. Current mock implementation in `packages/workers` leases scans from in-memory storage and advances them deterministically for local API/UI integration tests without external network calls.

Responsibilities:

- URL extraction,
- repo analysis,
- workflow mapping,
- OpenAPI generation,
- MCP generation,
- generative UI metadata generation,
- patch packaging,
- browser verification,
- report generation.

Worker rules:

- claim jobs by lease,
- heartbeat active leases,
- write stage, retry, failure, and completion events,
- persist artifacts immutably,
- classify failures,
- redact before persistence,
- avoid destructive target actions.

TP-011 mock lifecycle exposes scan creation/status/event/rerun contracts in `apps/api`, deterministic worker transition helpers in `packages/workers`, and scan intake/progress view-model contracts in `apps/web`. Production queue adapters, SSE transport, cancel endpoint behavior, and external analyzer/generator side effects remain deferred.

### 5.4 Artifact registry

Artifact registry combines DB metadata and object storage bytes.

Artifact types:

- `openapi_spec`,
- `mcp_bundle`,
- `cli_patch`,
- `verification_transcript`,
- `readiness_report`,
- `generative_ui_examples`,
- logs/evidence bundles.

Rules:

- artifacts are immutable after version creation,
- corrections create new versions,
- object reads require signed URLs or API streaming,
- metadata stores checksum, validation status, evidence refs, readiness status,
- hosted MCP points at exact artifact version.

### 5.5 CLI

CLI bridges Khanect cloud state and local repository.

Responsibilities:

- login/logout/whoami,
- project link,
- website connect/status,
- scan create/status/logs/report,
- artifact preview/export,
- patch preview/apply,
- local MCP run/tools,
- hosted MCP publish/status/pause/rollback.

Local files:

```text
.khanect/
  project.json
  generated/
    openapi.json
    mcp/
    patches/
  logs/
```

Rules:

- preview before apply,
- confirm before apply,
- never store secrets in plain config,
- support `--json`,
- local MCP must work without hosted plan.

### 5.6 Local MCP runtime

Local MCP runtime runs generated bundle for developer validation.

Responsibilities:

- load generated MCP bundle,
- expose tool schemas,
- validate tool inputs,
- call local or configured target adapter,
- print sanitized logs,
- support `khanect mcp tools --bundle <mcp-bundle.json>`.

Local runtime is allowed to warn when hosted-only gates are missing. It should not require hosted billing.

### 5.7 Hosted MCP runtime

Hosted MCP runtime is production-facing and isolated from control API.

Responsibilities:

- serve MCP endpoint,
- authenticate caller,
- enforce scopes,
- evaluate policy gate,
- execute approved tool call through target auth wrapper,
- rate limit,
- write usage event,
- write audit event,
- expose status/health/version,
- support pause/rollback.

Hosted runtime must never expose raw target credentials to AI clients or generated tool output.

### 5.8 Observability plane

Observability spans API, workers, CLI where possible, artifact generation, and runtime calls.

Responsibilities:

- request IDs,
- structured logs,
- metrics,
- traces/correlation IDs,
- scan events,
- audit logs,
- usage events,
- failure dashboards.

## 6. Control Plane vs Runtime Plane

```text
CONTROL PLANE
  Dashboard / CLI
      ↓
  Control API ── DB ── Object Storage ── Secret Store
      ↓
  Queue / Job Leases
      ↓
  Workers ── external extractors / repo / browser / LLM
      ↓
  Versioned artifacts + readiness report

RUNTIME PLANE
  Local MCP Runtime ← generated bundle → Hosted MCP Runtime
                                  ↓
                         Target SaaS via auth wrapper
                                  ↓
                         usage + audit + observability
```

Separation rules:

- control plane creates, validates, stores, and publishes artifacts,
- runtime plane executes already-approved tool definitions,
- hosted runtime references immutable artifact versions,
- runtime plane must not mutate artifact definitions,
- control API can pause/rollback hosted runtime but should not handle agent tool calls inline.

## 7. Website Connection Flow

```mermaid
sequenceDiagram
  actor U as User
  participant D as Dashboard/CLI
  participant A as Control API
  participant DB as Database
  participant W as Worker
  participant S as Target Website

  U->>D: Submit website URL
  D->>A: POST /websites
  A->>A: Validate URL shape + auth
  A->>S: Reachability check
  A->>DB: Create website(status)
  A-->>D: Website record + next action
  opt Optional background fingerprint
    A->>W: Enqueue lightweight website check
    W->>S: Safe fetch / metadata check
    W->>DB: Update website status/evidence
  end
```

Status outcomes:

| Status        | Meaning                                         |
| ------------- | ----------------------------------------------- |
| `needs_setup` | User must provide repo/auth/safe inputs.        |
| `connected`   | Website reachable and owned/accepted.           |
| `scan_ready`  | Enough context exists for workflow intake.      |
| `blocked`     | Reachability/auth/consent problem blocks scans. |

## 8. Repository Link Flow

```mermaid
sequenceDiagram
  actor U as User
  participant CLI as Khanect CLI
  participant API as Control API
  participant DB as Database
  participant FS as Local Repo

  U->>CLI: khanect login
  CLI->>API: Auth flow
  API-->>CLI: Token
  U->>CLI: khanect project link
  CLI->>FS: Detect repo root + package/framework hints
  CLI->>API: POST repo linkage metadata
  API->>DB: Store repository record/fingerprint
  API-->>CLI: Linked project + website IDs
  CLI->>FS: Write .khanect/project.json
```

Repo link architecture constraints:

- local repo scan should avoid secret values,
- CLI may send metadata before full source evidence,
- cloud repo integration can be added later,
- `.khanect/project.json` stores references, not secrets.

## 9. Workflow Scan Lifecycle

Workflow scan is central unit of work.

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> url_extracting
  url_extracting --> repo_analyzing
  repo_analyzing --> workflow_mapping
  workflow_mapping --> openapi_generating
  openapi_generating --> mcp_generating
  mcp_generating --> patch_packaging
  patch_packaging --> browser_verifying
  browser_verifying --> report_generating
  report_generating --> completed

  url_extracting --> failed
  repo_analyzing --> failed
  workflow_mapping --> failed
  openapi_generating --> failed
  mcp_generating --> failed
  patch_packaging --> failed
  browser_verifying --> failed

  failed --> queued: retry/rerun if allowed
```

Canonical stages:

| Stage                | Owner      | Output                                  |
| -------------------- | ---------- | --------------------------------------- |
| `queued`             | API/queue  | job lease candidate                     |
| `url_extracting`     | worker     | sanitized website evidence              |
| `repo_analyzing`     | worker     | repo fingerprint and code evidence      |
| `workflow_mapping`   | worker     | candidate actions and confidence        |
| `openapi_generating` | worker     | validated OpenAPI artifact              |
| `mcp_generating`     | worker     | MCP bundle and tool schemas             |
| `patch_packaging`    | worker     | patch bundle + manifest                 |
| `browser_verifying`  | worker     | safe transcript and verification status |
| `report_generating`  | worker     | readiness report                        |
| `completed`/`failed` | worker/API | terminal scan state                     |

Every transition writes `scan_events` with timestamp, stage, status, message, metadata, duration, retry count, and request/job IDs.

## 10. Generation Pipeline

```mermaid
flowchart TD
  Intake["Workflow intake"] --> URL["URL extraction"]
  Intake --> Repo["Repo analysis"]
  URL --> Map["Workflow mapping"]
  Repo --> Map
  Map --> OAPI["OpenAPI generation"]
  Map --> MCP["MCP generation"]
  OAPI --> Validate["Schema validation"]
  MCP --> Validate
  MCP --> UI["Generative UI metadata"]
  Validate --> Patch["Patch packaging"]
  Patch --> Verify["Browser verification"]
  Verify --> Report["Readiness report"]
  Validate --> Report
  UI --> Report
```

### 10.1 URL extraction

Collects:

- page structure,
- forms/inputs/buttons/labels,
- links and route hints,
- visible validation/status messages,
- safe crawl evidence,
- auth blockers.

Constraints:

- no destructive actions,
- respect forbidden actions,
- rate limit,
- sanitize before persistence,
- use approved target auth wrapper for authenticated pages.

### 10.2 Repository analysis

Identifies:

- framework/package manager,
- routes/pages,
- API handlers,
- schemas/types/validators,
- auth guards,
- form components,
- server actions/mutations,
- data models,
- related tests,
- existing OpenAPI/MCP/integration code.

Output should include evidence references by path/symbol and confidence score.

### 10.3 Workflow mapping

Maps UI/repo evidence into workflow-level actions.

Each action includes:

- action name,
- user goal,
- required inputs,
- outputs,
- side-effect level,
- auth scope,
- success signal,
- forbidden-action analysis,
- evidence refs,
- confidence,
- blockers.

Rules:

- workflow tool beats endpoint dump,
- low-confidence actions stay out of default MCP surface,
- destructive/irreversible actions are blocked for beta verification unless explicitly safe.

### 10.4 OpenAPI generation

Generates OpenAPI 3.x operation set with:

- stable operation IDs,
- request/response schemas,
- errors,
- auth/security schemes,
- examples,
- `x-khanect` metadata for evidence/readiness/confidence/version.

OpenAPI must validate before `ready_local`.

### 10.5 MCP generation

Generates MCP bundle with:

- stable tool names,
- tool descriptions,
- input schemas,
- output envelope,
- side-effect declarations,
- scope requirements,
- examples,
- structured errors,
- generated server scaffold.

Tool surface must stay small and user-goal oriented.

### 10.6 Generative UI metadata

Generates optional UI hints for:

- record card,
- records table,
- confirmation result,
- error/fallback message.

Rules:

- structured data remains source of truth,
- every UI result has fallback text,
- sensitive fields masked by default.

### 10.7 Patch packaging

Produces:

- manifest,
- file list,
- diffs/generated files,
- dependency notes,
- env vars,
- apply instructions,
- rollback guidance,
- generated code boundaries.

Patch preview is mandatory before apply.

### 10.8 Browser verification

Runs safe verification using workflow safe inputs.

Verification records:

- transcript,
- pass/fail/blocked status,
- success signal,
- errors,
- evidence refs,
- screenshots/DOM only where safe.

Hosted readiness requires passed verification or explicitly approved exception.

## 11. Readiness Architecture

Readiness is computed from validation gates, not worker optimism.

```mermaid
flowchart LR
  Evidence["Evidence"] --> Gates["Readiness Gates"]
  Schemas["OpenAPI/MCP Validation"] --> Gates
  Safety["Forbidden Action + Safe Inputs"] --> Gates
  Auth["Auth/Scope Model"] --> Gates
  Verify["Browser Verification"] --> Gates
  Policy["Policy/Audit Runtime"] --> Gates
  Gates --> Needs["needs_setup"]
  Gates --> Blocked["blocked"]
  Gates --> Partial["partial"]
  Gates --> Local["ready_local"]
  Gates --> Hosted["ready_hosted"]
```

Status meanings:

| Status         | Meaning                                           |
| -------------- | ------------------------------------------------- |
| `needs_setup`  | Missing repo/auth/safe inputs or required config. |
| `blocked`      | Non-retryable blocker.                            |
| `partial`      | Artifacts exist but gates incomplete.             |
| `ready_local`  | Valid artifacts can be inspected and run locally. |
| `ready_hosted` | Hosted publish gates passed.                      |

Gate ownership:

| Gate                          | Owner            | Required for local | Required for hosted |
| ----------------------------- | ---------------- | -----------------: | ------------------: |
| OpenAPI validation            | worker/generator |                yes |                 yes |
| MCP validation                | worker/generator |                yes |                 yes |
| Evidence references           | mapper           |                yes |                 yes |
| Safe inputs/forbidden actions | intake/verifier  |                yes |                 yes |
| Browser verification          | verifier         |          preferred |                 yes |
| Scope model                   | mapper/auth      |        when needed |                 yes |
| Policy gate                   | runtime/control  |            warning |                 yes |
| Audit logging                 | runtime/control  |            warning |                 yes |
| Hosted config                 | control/runtime  |                 no |                 yes |

## 12. Data Architecture

```mermaid
erDiagram
  USERS ||--o{ PROJECTS : owns
  PROJECTS ||--o{ WEBSITES : contains
  WEBSITES ||--o{ REPOSITORIES : links
  WEBSITES ||--o{ WORKFLOWS : defines
  WORKFLOWS ||--o{ SCANS : runs
  SCANS ||--o{ SCAN_EVENTS : emits
  SCANS ||--o{ ARTIFACTS : produces
  ARTIFACTS ||--o{ MCP_SERVERS : publishes
  PROJECTS ||--o{ USAGE_EVENTS : records
  PROJECTS ||--o{ BILLING_ACCOUNTS : bills
  PROJECTS ||--o{ AUDIT_LOGS : audits
  WEBSITES ||--o{ OAUTH_CONNECTIONS : authenticates
```

### Core persistence

| Entity              | Purpose                                      |
| ------------------- | -------------------------------------------- |
| users               | Khanect identity.                            |
| projects/workspaces | Ownership and future collaboration boundary. |
| websites            | Connected SaaS apps.                         |
| repositories        | Linked local/cloud repo metadata.            |
| workflows           | User-defined business actions.               |
| scans               | One pipeline run for one workflow.           |
| scan_events         | Stage progress, logs, retry metadata.        |
| artifacts           | Versioned generated outputs.                 |
| oauth_connections   | Target-site auth wrappers/metadata.          |
| mcp_servers         | Hosted runtime deployments.                  |
| usage_events        | Hosted/local usage and billing signals.      |
| billing_accounts    | Plan, usage, limits.                         |
| audit_logs          | Security-sensitive events.                   |

### Storage split

| Content          | Location                               |
| ---------------- | -------------------------------------- |
| Metadata         | Postgres/Supabase.                     |
| Artifact bytes   | Object storage.                        |
| Secrets          | KMS/Vault/managed secret store.        |
| Logs/transcripts | Object storage or append-only DB refs. |
| Audit logs       | Append-only DB table.                  |
| Usage events     | DB table, later warehouse/export.      |

## 13. API Architecture

API resources align to product entities.

```text
/auth/*
/projects/*
/websites/*
/repositories/*
/workflows/*
/scans/*
/artifacts/*
/mcp-servers/*
/usage/*
/billing/*
/audit/*
```

API rules:

- JSON over HTTPS,
- request ID on every response,
- stable error envelope,
- idempotency for retryable mutations,
- resource ownership checks in every handler,
- signed artifact URLs or authenticated streaming,
- backend OpenAPI generated and validated.

Error envelope:

```json
{
  "code": "READINESS_GATE_FAILED",
  "message": "Hosted publish requires passed browser verification.",
  "details": {},
  "request_id": "req_123",
  "retryable": false,
  "next_action": "Review verification blockers and rerun scan."
}
```

## 14. CLI Architecture

CLI talks to Control API and local filesystem.

```mermaid
flowchart LR
  CLI["khanect CLI"] --> Config[".khanect/project.json"]
  CLI --> API["Control API"]
  CLI --> Patch["Patch Preview/Apply"]
  CLI --> Local["Local MCP Runtime"]
  API --> Artifacts["Artifact Registry"]
  Artifacts --> CLI
  Patch --> Repo["Local Repo"]
  Local --> Repo
```

Command groups:

- utility: version/update/doctor/completion/config,
- auth: login/logout/whoami,
- project: link,
- website: connect/status,
- scan: create/status/logs/report,
- artifacts: list/preview/openapi/mcp,
- patch: preview/apply,
- mcp: run/tools/publish/status/pause/rollback.

Architecture rules:

- command output human-readable by default,
- `--json` stable for automation,
- local token via keychain when available,
- patch preview does not execute code,
- patch apply is confirmation-gated,
- local MCP uses generated bundle.

## 15. Hosted MCP Architecture

Hosted MCP is production-facing runtime. It needs control-plane integration but separate execution path.

```mermaid
sequenceDiagram
  participant Agent as MCP Client / AI Agent
  participant RT as Hosted MCP Runtime
  participant Auth as Auth/Scope Layer
  participant Policy as Policy Gate
  participant Wrap as Target Auth Wrapper
  participant Site as Target SaaS
  participant Obs as Usage/Audit/Logs

  Agent->>RT: Tool call
  RT->>Auth: Authenticate + validate scope
  Auth-->>RT: caller + scopes
  RT->>Policy: Check tool, side effect, tenant, readiness
  Policy-->>RT: allow/deny
  RT->>Wrap: Load scoped target credentials
  Wrap->>Site: Execute approved action
  Site-->>Wrap: Response
  Wrap-->>RT: Sanitized result
  RT->>Obs: Write usage + audit
  RT-->>Agent: MCP output envelope
```

### Hosted runtime components

| Component               | Responsibility                                             |
| ----------------------- | ---------------------------------------------------------- |
| MCP transport           | Serve MCP-compatible endpoint.                             |
| Auth layer              | Verify caller identity/token.                              |
| Scope layer             | Check tool-level permissions.                              |
| Policy gate             | Allow/deny based on readiness, side effect, tenant, state. |
| Tool executor           | Executes generated tool adapter.                           |
| Target auth wrapper     | Safely uses target-site credentials/session.               |
| Usage writer            | Records billable/non-billable usage.                       |
| Audit writer            | Records security trail.                                    |
| Health/version endpoint | Runtime status and rollback support.                       |

### Hosted lifecycle

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> publishing
  publishing --> active
  publishing --> failed
  active --> paused
  paused --> active
  active --> rolled_back
  rolled_back --> active
  active --> archived
  failed --> draft
```

### MCP gateway evolution

Beta may run direct hosted MCP runtime per deployment. Post-beta, if many hosted servers exist, introduce MCP gateway/control layer for:

- centralized OAuth/OIDC,
- dynamic client registration,
- routing to runtime instances,
- tool allowlists,
- rate limits,
- request/response logging,
- policy enforcement,
- audit fanout.

## 16. Security Architecture

### 16.1 Trust boundaries

| Boundary                     | Control                                   |
| ---------------------------- | ----------------------------------------- |
| User → Dashboard             | Khanect auth, session protection.         |
| CLI → API                    | token auth, request IDs, rate limits.     |
| API → DB                     | service auth, row ownership checks.       |
| API/Worker → Object storage  | scoped signed URLs/service credentials.   |
| API/Worker/Runtime → Secrets | least-privilege secret references.        |
| Worker → Target website      | safe crawling, auth wrapper, rate limits. |
| Worker → Repo                | least-privilege access, redaction.        |
| Agent → Hosted MCP           | auth, scopes, policy, rate limits.        |
| Hosted MCP → Target SaaS     | scoped delegated auth, audit.             |

### 16.2 Tenant isolation

- Use `owner_user_id` for solo beta isolation.
- Preserve `workspace_id` path for future teams.
- Every API query scopes by accessible project.
- Artifact access checks ownership before signed URL.
- Runtime tool calls check MCP server ownership/tenant.
- Logs and analytics must not mix tenant data.

### 16.3 Secret handling

Secret values include:

- target-site credentials,
- session tokens,
- repository tokens,
- OAuth client secrets,
- hosted MCP runtime secrets,
- Stripe/webhook secrets.

Rules:

- store secrets through KMS/Vault/managed secret store,
- store only references and metadata in DB,
- redact before logging or artifact writing,
- never show saved secrets in UI,
- audit secret access and rotation.

### 16.4 Policy gates

Policy gates run before:

- hosted publish,
- hosted tool execution,
- patch apply,
- destructive verification,
- target-site mutation,
- secret access,
- scope escalation.

Policy result shape:

```json
{
  "decision": "allow",
  "reason": "ready_hosted and scope matched",
  "required_scope": "contacts.write",
  "side_effect": "create_record",
  "audit_metadata": {}
}
```

## 17. Observability Architecture

```text
request_id / trace_id
  API request
    → DB writes
    → queue job
    → worker stages
    → artifact writes
    → verification
    → report
    → hosted publish
    → hosted tool calls
```

### Signals

| Signal       | Examples                                                                      |
| ------------ | ----------------------------------------------------------------------------- |
| Metrics      | API p95, scan durations, retry counts, validation failures, MCP call latency. |
| Logs         | structured JSON, request ID, stage, code, duration, sanitized details.        |
| Traces       | API → queue → worker → artifact → runtime correlation.                        |
| Scan events  | user-visible progress and technical metadata.                                 |
| Audit logs   | security-sensitive actions.                                                   |
| Usage events | hosted tool calls and billing signals.                                        |

### Redaction pipeline

All logs/reports/artifacts pass through redaction before persistence/display:

```text
raw event → secret detection → field allowlist → redaction → persistence → UI/API/CLI
```

No credentials, cookies, auth headers, tokens, or sensitive record payloads should appear in logs or reports.

## 18. Reliability and Retry Architecture

### Worker recovery

```mermaid
flowchart TD
  Claim["Claim job lease"] --> Work["Run stage"]
  Work --> Heartbeat["Heartbeat lease"]
  Work --> Success["Write output + event"]
  Work --> Fail["Classify failure"]
  Fail --> Retryable{"Retryable?"}
  Retryable -->|yes| Backoff["Backoff + retry"]
  Retryable -->|no| Terminal["failed/blocked/needs_setup"]
  Backoff --> Claim
```

Retryable failures:

- transient network errors,
- extraction timeout,
- LLM structured parse failure,
- browser automation timeout,
- object storage transient failure,
- worker crash before committed output.

Non-retryable without user action:

- missing auth,
- invalid URL,
- forbidden-action risk,
- unsupported stack,
- missing safe inputs,
- insufficient evidence,
- readiness gate failure.

### Idempotency rules

- scan creation accepts idempotency keys,
- artifact version creation is atomic,
- stage outputs are versioned or safe to overwrite before publication,
- hosted publish cannot create duplicate active runtimes for same version,
- rollback is atomic from user perspective.

## 19. Versioning Architecture

Versioned resources:

- scans,
- artifacts,
- OpenAPI specs,
- MCP bundles,
- patch bundles,
- readiness reports,
- hosted MCP deployments.

Rules:

- artifact bytes immutable after creation,
- artifact metadata can update validation/readiness until finalized,
- hosted runtime references exact artifact version,
- rollback switches active runtime version pointer,
- reports show scan ID, artifact IDs, versions, checksums.

## 20. Failure Architecture

Failure taxonomy:

| Code                    | Meaning                                            |
| ----------------------- | -------------------------------------------------- |
| `missing_setup`         | User must provide repo/auth/safe inputs/config.    |
| `unsupported_stack`     | Framework or repo pattern unsupported.             |
| `insufficient_evidence` | Scan cannot prove mapping safely.                  |
| `schema_invalid`        | Generated OpenAPI/MCP failed validation.           |
| `verification_failed`   | Browser verification did not reach success signal. |
| `forbidden_action_risk` | Workflow may perform destructive/forbidden action. |
| `auth_blocked`          | Target auth/session unavailable or invalid.        |
| `transient_error`       | Network/provider/worker/rate-limit issue.          |

Failure response must include:

- scan ID,
- stage,
- code,
- retryable flag,
- summary,
- technical details reference,
- next action.

## 21. Deployment Architecture

### Beta topology

```text
Internet
  ├─ Dashboard static hosting
  ├─ Control API service
  ├─ Hosted MCP runtime service
  └─ CLI users calling API

Private/managed services
  ├─ Postgres/Supabase
  ├─ Object storage
  ├─ Secret store/KMS
  ├─ Queue/DB leases
  ├─ Worker service
  ├─ Observability
  └─ Billing provider webhooks
```

### Environment separation

| Environment | Purpose                                      |
| ----------- | -------------------------------------------- |
| local       | development, local API/worker/CLI/runtime.   |
| staging     | full integration and golden-path validation. |
| production  | beta users and hosted runtime.               |

Deployment rules:

- API and workers deploy independently,
- hosted runtime deploys independently,
- migrations run before incompatible app deploys,
- secrets are environment-specific,
- rollback plan exists for API and runtime,
- smoke tests run after deploy.

## 22. Scalability Architecture

Beta scale target is modest but architecture must not block growth.

Scale dimensions:

| Dimension     | Beta approach                   | Later evolution                          |
| ------------- | ------------------------------- | ---------------------------------------- |
| API           | single scalable service         | autoscaled API replicas                  |
| Workers       | shared queue/leases             | per-stage queues and worker pools        |
| Artifacts     | object storage                  | lifecycle policies and CDN/signed ranges |
| Hosted MCP    | isolated service/container pool | gateway + per-tenant/runtime routing     |
| Usage events  | DB writes                       | stream/warehouse aggregation             |
| Observability | shared stack                    | trace backend + dashboards + alerts      |

Avoid premature microservices, but keep hosted runtime and workers separate because security and workload profiles differ.

## 23. Data Flow Examples

### 23.1 Happy path scan to local MCP

```text
User creates workflow
  → API creates scan
  → worker extracts URL evidence
  → worker analyzes repo evidence
  → worker maps workflow action
  → worker generates OpenAPI/MCP/patch
  → validators pass
  → browser verification passes or partially passes
  → report says ready_local
  → user previews patch in CLI
  → user applies patch
  → user runs khanect mcp call <tool_name> --bundle <mcp-bundle.json> --input '<json-object>'
  → local MCP lists workflow tool
```

### 23.2 Hosted publish path

```text
ready_local artifact
  → hosted readiness gates checked
  → scopes/auth/policy/audit verified
  → user confirms publish
  → hosted runtime deploys artifact version
  → endpoint active
  → external agent calls tool
  → runtime auth + scope + policy gate
  → target SaaS call through auth wrapper
  → usage + audit written
  → structured MCP output returned
```

### 23.3 Blocked path

```text
scan reaches browser verification
  → forbidden action detected
  → verifier stops before action
  → failure classified forbidden_action_risk
  → report status blocked
  → next action asks user to provide safer test workflow/input or explicit non-beta approval path
```

## 24. Architecture Decisions

| Decision                                  | Rationale                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| Separate worker service from API          | Long-running scans need retries, leases, and provider calls without blocking API.     |
| Separate hosted MCP runtime               | Production agent calls need stricter auth, scopes, policy, scaling, and isolation.    |
| Artifact registry with immutable versions | Reports, patches, local runtime, and hosted runtime need stable reproducible outputs. |
| Local-first MCP                           | Developers need trust before hosted publish or paid runtime.                          |
| Workflow-first mapping                    | Endpoint dumps cause tool bloat and poor agent behavior.                              |
| Policy gates before hosted execution      | Valid tool call is not automatically safe action.                                     |
| DB leases acceptable for beta             | Simpler than dedicated queue; can evolve to queue by stage.                           |
| Mermaid + tables in docs                  | Diagrams explain flow; tables make requirements actionable.                           |

## 25. Evolution Path

### Phase 1: Vertical slice

- dashboard shell,
- API resources,
- CLI login/link,
- scan lifecycle,
- mocked worker evidence,
- OpenAPI/MCP artifact generation,
- patch preview,
- readiness report,
- local MCP tool listing.

### Phase 2: Real evidence

- real URL extraction,
- repo analysis,
- workflow mapping,
- schema validation,
- browser verification,
- failure taxonomy,
- evidence-linked reports.

### Phase 3: Hosted runtime

- hosted publish,
- scoped auth wrapper,
- policy gate,
- usage/audit events,
- pause/rollback,
- billing limits.

### Phase 4: Production hardening

- per-stage queues,
- stronger MCP gateway/control layer,
- workspace/team roles,
- expanded framework support,
- advanced analytics,
- compliance controls,
- retention policies.

## 26. Open Architecture Questions

1. Which queue/lease backend should ship first: DB leases, Redis, or cloud queue?
2. Which object storage and secret store are final for beta?
3. Which LLM provider abstraction and model fallback should generation use?
4. Which browser verification engine should be canonical?
5. Which repo integration ships first: local metadata only or GitHub app?
6. Which hosted MCP transport/auth combination ships first?
7. Does beta need MCP gateway, or direct hosted runtime per deployment is enough?
8. What exact policy gate engine/API should be used before hosted tool execution?
9. What minimum evidence threshold qualifies `ready_local`?
10. What audit/usage fields are required for billing accuracy?
11. What data retention defaults apply to scan logs and artifacts?
12. Which framework is canonical for demo and first supported path?

## 27. Architecture Acceptance Criteria

Architecture is ready for implementation when:

1. System can run full CRM-like workflow from website connection to local MCP.
2. Control plane and hosted runtime responsibilities are separate.
3. Worker pipeline has deterministic stages, events, retries, and failure taxonomy.
4. Artifact versions are immutable and referenced by report/runtime.
5. Readiness gates compute `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.
6. Hosted MCP requires auth, scopes, policy, audit, and rate limits.
7. Secrets are stored outside ordinary metadata and redacted everywhere.
8. CLI can link repo, preview/apply patch, and run local MCP.
9. Observability ties API, worker, artifacts, verification, and runtime calls together.
10. One vertical slice can be built without committing to all future framework support.

## 28. Milestone 1 Website Readiness Target Boundaries

This is future target architecture, not a statement that existing mock-first services implement Website Readiness. Existing Control API/workflow/MCP architecture remains SaaS Action Readiness and shared-platform history unless separately evidenced.

### Module and trust boundary

Website Readiness is first target module; SaaS Action Readiness remains separate/additive. Future local assessment operates on bounded scope with local source-derived evidence. A user-triggered strict-metadata upload is only future target: it needs payload summary and fresh confirmation, rejects unknown/redaction-uncertain/consentless payloads locally, and has no raw-source fallback. Operational cloud/privacy controls remain deferred.

Future Website Readiness is diagnosis-only under [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md): it emits bounded evidence and customer-agent handoff, while customer-controlled AI agent owns repository discovery, changes, tests, review, and deployment decisions. Website Readiness does not generate/apply patches, execute remediation shell commands, merge, deploy, or create remote PRs. Existing SaaS Action Readiness patch behavior remains separate current/history material.

### ADR-controlled target decisions

- [ADR-001](adr/ADR-001-open-core-license-and-proprietary-boundary.md): local CLI, local MCP, schemas, policy engine, evidence format, adapters, and generated skills are open-core architecture intent; no repository/file license activation.
- [ADR-002](adr/ADR-002-module-namespace-and-action-readiness-compatibility.md) and [ADR-003](adr/ADR-003-score-and-mandatory-gate-semantics.md): separate namespaces, gates over score, fail-closed evidence.
- [ADR-004](adr/ADR-004-full-versus-local-readiness-profiles.md), [ADR-008](adr/ADR-008-browser-adapter-reference-engine.md), and [ADR-012](adr/ADR-012-log-retention-and-redaction.md): local/full profile, browser/tool, and strict-egress target boundaries. Chromium-only evidence remains partial/non-passing for current three-engine browser-dependent gates.
- [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md): diagnosis-only Website Readiness and customer-agent repository ownership.
- [ADR-005](adr/ADR-005-api-version-and-id-grammar-reconciliation.md), [ADR-006](adr/ADR-006-source-and-deployment-revision-marker.md), [ADR-007](adr/ADR-007-mixed-runtime-adapter-manifest-and-signing.md), [ADR-011](adr/ADR-011-provider-credential-locality-and-broker.md), [ADR-013](adr/ADR-013-control-plane-storage-ports-and-decision-trigger.md), and [ADR-017](adr/ADR-017-bounded-public-crawl-scope.md): deferred architecture decisions. [ADR-016](adr/ADR-016-bounded-public-deployment-verifier-security.md) remaining secure-temp/browser/Lighthouse/hosted/expansion scope is deferred; [ADR-020](adr/ADR-020-m4-2-static-verifier-security-profile.md) controls M4.2 selected-target static implementation and validation, not runtime evidence or support.

No source migration, package ownership assignment, API change, provider/database choice, browser support activation, or runtime implementation is authorized by this section. This architecture overlay summarizes and links [Website Readiness contracts](website-readiness/glossary.md); it does not establish a competing authority.
