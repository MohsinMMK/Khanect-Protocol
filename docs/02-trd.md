# Technical Requirements Document

## 1. Technical Summary

Khanect is an AI-agent readiness platform for SaaS products. Technically, it combines a dashboard, API service, worker pipeline, CLI, artifact registry, local MCP runtime, and hosted MCP runtime. It scans one workflow at a time, collects website and repository evidence, generates OpenAPI/MCP/patch artifacts, verifies behavior safely, and exposes readiness reports.

The system must support this beta loop:

1. user signs in,
2. user connects website,
3. user links repository or local project,
4. user defines one workflow with safe inputs and forbidden actions,
5. worker pipeline extracts website and repo evidence,
6. system maps workflow-level actions,
7. system generates OpenAPI, MCP bundle, generative UI metadata, and patch artifacts,
8. system validates generated artifacts,
9. system performs safe browser verification where possible,
10. user previews/applies patch with CLI,
11. user runs local MCP,
12. user optionally publishes hosted MCP when readiness gates pass.

Primary engineering goals:

- build a reliable vertical slice before broad framework coverage,
- prefer evidence-backed generation over speculative generation,
- generate small agent-friendly tool surfaces instead of endpoint dumps,
- keep local developer validation independent from hosted plans,
- isolate hosted MCP from core API for security and scaling,
- preserve auditability across scans, artifacts, patches, and agent calls.

## 2. Source Alignment

This TRD refines and must remain consistent with:

- PRD: `docs/01-prd.md`
- Architecture: `docs/03-architecture.md`
- CLI spec: `docs/04-cli-and-installation.md`
- API/Auth/OpenAPI: `docs/05-api-auth-openapi.md`
- MCP/Generative UI: `docs/06-mcp-generative-ui.md`
- Design system: `docs/07-design-system.md`
- Data model: `docs/08-data-model.md`
- Security: `docs/09-security-compliance.md`
- Roadmap: `docs/10-roadmap.md`
- GTM/pricing: `docs/11-gtm-monetization.md`
- Backlog: `docs/12-implementation-backlog.md`

Where docs conflict, use this precedence:

1. PRD for product intent and readiness definitions,
2. security doc for safety constraints,
3. architecture/data/API docs for technical contracts,
4. CLI/MCP docs for command and artifact shape,
5. roadmap/backlog for sequencing.

## 3. Technical Principles

1. **Evidence-first generation.** Generated artifacts must point to source evidence: URL extraction, repo paths, schemas, handlers, forms, auth guards, or browser verification.
2. **Workflow-level abstraction.** MCP tools should map to user/business goals, not raw endpoint lists.
3. **Safe by default.** No destructive browser verification in beta. Forbidden actions block verification and hosted readiness.
4. **Local-first runtime.** Generated MCP must run locally without hosted plan.
5. **Hosted isolation.** Hosted MCP runtime must run separately from core API and worker services.
6. **Version everything.** Scans, artifacts, OpenAPI specs, MCP bundles, patches, hosted runtimes, and reports must be immutable or versioned after publication.
7. **Observable pipeline.** Every scan stage needs structured events, logs, durations, retry counts, and failure classification.
8. **Explicit policy gates.** Hosted publish, patch apply, destructive actions, secret access, and production auth all require explicit checks and consent.
9. **Small surface area.** Beta should prioritize one supported vertical slice over universal framework support.
10. **No secret leakage.** Secrets, cookies, auth headers, and credentials must be redacted from logs, reports, prompts, and artifacts.

## 4. Proposed Technology Stack

### 4.1 Frontend

| Layer         | Requirement                                                            |
| ------------- | ---------------------------------------------------------------------- |
| Framework     | Vite+ generated React app using TypeScript.                            |
| Routing       | File-based or explicit route registry aligned with Vite+ conventions.  |
| Styling       | Tailwind CSS and design tokens from `docs/07-design-system.md`.        |
| Components    | shadcn-style primitives or local component system using design tokens. |
| Data fetching | TanStack Query or equivalent cache/query layer.                        |
| Forms         | Type-safe forms with schema validation, preferably Zod-compatible.     |
| State         | Server state through query cache; local UI state only where needed.    |
| Charts        | Lightweight chart layer for scan/usage/billing metrics.                |
| Accessibility | Keyboard support, semantic controls, visible focus, status text.       |

### 4.2 Backend API

| Layer      | Requirement                                                                           |
| ---------- | ------------------------------------------------------------------------------------- |
| Runtime    | Python FastAPI or equivalent typed API service.                                       |
| Validation | Pydantic models or equivalent request/response schemas.                               |
| Auth       | Session/JWT auth for Khanect users; future workspace roles.                           |
| Database   | PostgreSQL-compatible database; Supabase acceptable for beta.                         |
| ORM/query  | SQLAlchemy, Prisma, or Supabase client, chosen for schema migrations and type safety. |
| Jobs       | Queue-backed worker dispatch for long-running scans.                                  |
| Storage    | Object storage for artifacts, logs, transcripts, patch bundles.                       |
| API shape  | REST JSON for dashboard and CLI; OpenAPI generated from backend.                      |

### 4.3 Worker system

| Layer          | Requirement                                                                                                                                                                                                                                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker runtime | Separate worker process/service from API.                                                                                                                                                                                                                                                                                                                      |
| Queue          | Durable queue or DB-backed job leasing in beta; current mock worker leases queued scans from in-memory storage with deterministic heartbeats, retries, and completion/failure transitions.                                                                                                                                                                     |
| Stages         | URL extraction, repo analysis, mapping, OpenAPI generation, MCP generation, patch packaging, browser verification, report generation.                                                                                                                                                                                                                          |
| External tools | Firecrawl or equivalent extraction; browser automation for verification; code analysis tools for repo scanning. Current mock analyzer implementation uses caller-supplied fixtures only: no network fetches, no browser clicks, no form submissions, no repo cloning, and no file-system mutation. Production Firecrawl/browser/repo adapters remain deferred. |
| AI generation  | Provider-abstracted LLM calls with structured prompts, schema validation, retries, cost tracking.                                                                                                                                                                                                                                                              |
| State          | Workers write progress to DB and artifacts to storage; workers remain mostly stateless.                                                                                                                                                                                                                                                                        |

### 4.4 CLI

| Layer        | Requirement                                                                       |
| ------------ | --------------------------------------------------------------------------------- |
| Runtime      | Node.js/TypeScript or Python, optimized for easy installation.                    |
| Distribution | npm, standalone binary, or package manager path; beta can start with npm.         |
| Auth         | Device code or browser login; stores token in local secure config when available. |
| Config       | `.khanect/project.json` plus user-level config.                                   |
| Output       | Human-readable by default; `--json` for automation.                               |
| Patch apply  | Preview-first, confirmation-required, conflict-aware.                             |
| Local MCP    | Runs generated bundle from local project or artifact cache.                       |

### 4.4.1 Implemented workspace foundation

The repository foundation uses a Vite+ managed pnpm TypeScript workspace with canonical paths aligned to downstream tasks:

- apps: `apps/web`, `apps/api`, `apps/worker`, `apps/cli`, `apps/local-mcp`, `apps/hosted-runtime`.
- packages: `packages/shared`, `packages/storage`, `packages/ui`, `packages/cli-core`, `packages/workers`, `packages/analyzers`, `packages/artifacts`, `packages/readiness`, `packages/generators`, `packages/generative-ui`, `packages/redaction`, `packages/observability`, `packages/patches`, `packages/mcp-runtime`, `packages/billing`.

Current code is mock-first scaffold only. `packages/analyzers` provides safe fixture-only URL extraction and repository signal analysis; `packages/workers` can attach deterministic analyzer summaries to `url_extracting` and `repo_analyzing` stage progress/events from explicit fixtures. The dashboard is a Vite React app in `apps/web` using the shadcn monorepo UI package in `packages/ui`; Vite serves mock-safe `/health` and `/dev-shell.json` preview routes without a custom Node web server. Real FastAPI/Python services, Supabase, Firecrawl, browser verification, Stripe, secrets, hosted runtime behavior, remote repository cloning, and deploy infrastructure remain deferred to owning implementation tasks. Root JavaScript/TypeScript gates are `vp install`, `vp check`, `vp test`, and `vp build`; production preview uses `vp preview apps/web`; local route smoke covers `/`, `/health`, and `/dev-shell.json` through Vite. Smoke tests run through Vite+/Vitest and do not require external services.

### 4.5 Hosted MCP runtime

| Layer         | Requirement                                                      |
| ------------- | ---------------------------------------------------------------- |
| Runtime       | Isolated server processes or containers, separate from core API. |
| Protocol      | MCP-compatible server transport, with auth and scopes.           |
| Auth          | OAuth/resource-scoped or token-based delegated access model.     |
| Policy        | Tool-call policy gate before execution.                          |
| Observability | Per-tool call logs, latency, status, request ID, audit link.     |
| Versioning    | Publish creates immutable version; pause and rollback supported. |

## 5. Vite+ Usage Model

Vite+ is the canonical JavaScript/TypeScript workflow for the Khanect workspace. The dashboard is already a Vite React app under `apps/web`, and repo-wide JS/TS lifecycle commands run through `vp`.

### 5.1 Vite+ prerequisites

The implementation must account for Vite+'s current expectations:

- modern Node.js runtime,
- package manager detection,
- Vite-compatible TypeScript config,
- Tailwind-compatible styling,
- generated route/component conventions,
- clean separation between app code and generated runtime artifacts.

### 5.2 Vite+ roles in Khanect

Vite+ is used for:

- running the Khanect dashboard app with `vp dev apps/web`,
- previewing the dashboard with `vp preview apps/web`,
- installing workspace dependencies with `vp install`,
- running static checks with `vp check`,
- running Vitest suites with `vp test`,
- producing production frontend output with `vp build`,
- executing package-local test scripts through Vite+/Vitest-compatible commands.

### 5.3 Vite+ constraints

- Vite+ should not block backend, worker, or CLI development.
- Generated patches must be clearly reviewable even if Vite+ generated them.
- Target SaaS apps may not use Vite; Khanect must degrade gracefully.
- Framework-specific patch generation must be gated by repo fingerprint confidence.
- shadcn write-stage commands use official package-manager forms (`pnpm dlx` or `npx`) rather than `vp dlx` for `init`/`add`.

### 5.4 Vite+ command matrix

| Command                    | Technical requirement                                                              |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `vp install`               | Install dependencies through the detected workspace package manager.               |
| `vp dev apps/web`          | Serve the Vite React dashboard and mock-safe `/health` + `/dev-shell.json` routes. |
| `vp preview apps/web`      | Preview the production dashboard and Vite plugin routes.                           |
| `vp check`                 | Run formatting, linting, and type checks together.                                 |
| `vp test`                  | Run repo-wide Vite+/Vitest tests.                                                  |
| `vp build`                 | Produce static frontend output.                                                    |
| package-local `test`       | Delegate to `vp test run <workspace>` from repo root.                              |
| shadcn package-manager CLI | Generate or add components with official shadcn `pnpm dlx`/`npx` commands.         |

## 6. System Architecture Requirements

### 6.1 Major subsystems

| Subsystem           | Responsibilities                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------- |
| Dashboard           | Web UI for onboarding, websites, workflows, scans, reports, artifacts, hosted MCP, billing. |
| Control API         | Auth, CRUD, scan orchestration, artifact metadata, CLI endpoints, billing, hosted control.  |
| Worker system       | Long-running scan and generation pipeline.                                                  |
| Artifact registry   | Stores generated OpenAPI, MCP, patches, reports, transcripts, logs, versions.               |
| CLI                 | Local auth, project linking, patch preview/apply, local MCP run, scan/report commands.      |
| Local MCP runtime   | Runs generated server bundle in user's repo or artifact cache.                              |
| Hosted MCP runtime  | Production agent endpoint with scopes, auth, audit, usage, rollback.                        |
| Observability plane | Metrics, logs, traces, scan events, audit events.                                           |

### 6.2 Data flow

1. Dashboard/API creates website, workflow, and scan records through mock-first resource helpers (`POST /websites/{website_id}/workflows`, `POST /workflows/{workflow_id}/scans`).
2. Scan job enters in-memory queue state (`status=queued`, `stage=queued`) and emits `scan.queued` event.
3. Worker claims job lease, records worker ID/lease expiry/heartbeat metadata, and emits lease events.
4. Worker writes `scan_events` for stage changes, retries, failures, and completion.
5. Worker extracts website evidence from explicit fixtures in current mocks, redacts secret-like URL/form values, blocks unsafe/private/cross-origin links by default, and stores sanitized evidence summaries.
6. Worker analyzes caller-supplied repository fixture maps in current mocks, skips default ignored/forbidden/secret-like paths such as `.env*`, `.git/`, `node_modules/`, build output, and caller-forbidden prefixes, then stores route/API/schema/auth/form/OpenAPI signal summaries.
7. Worker generates artifacts.
8. Validator checks schemas and readiness gates.
9. Browser verification runs with safe inputs when allowed.
10. Report generator writes readiness report.
11. CLI/dashboard reads artifact metadata and downloads content.
12. User runs local MCP or publishes hosted MCP.
13. Runtime emits usage and audit events.

### 6.3 Trust boundaries

| Boundary                     | Requirement                                             |
| ---------------------------- | ------------------------------------------------------- |
| User browser ↔ Dashboard     | User auth, CSRF/session protection where applicable.    |
| Dashboard/CLI ↔ API          | Authenticated JSON API; request IDs; rate limits.       |
| API ↔ Worker                 | Internal auth or trusted network; job lease protection. |
| Worker ↔ external website    | Safe crawling, auth wrapper, rate limits, consent.      |
| Worker ↔ repository          | Least-privilege repo access; no secret leakage.         |
| API/Worker ↔ object storage  | Signed access; tenant isolation.                        |
| Hosted MCP ↔ target SaaS     | Scoped delegated auth; policy gate; audit.              |
| External agents ↔ Hosted MCP | MCP auth, scopes, rate limits, tool-call validation.    |

## 7. Frontend Requirements

### 7.1 App structure

Dashboard should include:

- public marketing/landing shell where needed,
- auth pages,
- onboarding flow,
- project/website list,
- website detail,
- workflow list,
- workflow scan wizard,
- scan progress screen,
- readiness report screen,
- artifact preview screens,
- CLI setup instructions,
- hosted MCP management,
- usage/billing screens,
- settings.

### 7.2 Dashboard UX requirements

| Area           | Requirement                                                                                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home           | Show connected websites, recent scans, readiness stats, and next action.                                                                                                                 |
| Website detail | Show status, repo linkage, workflows, scans, hosted endpoints.                                                                                                                           |
| Scan wizard    | Collect workflow name, start URL, goal, entities, safe inputs, auth hints, forbidden actions, success signals.                                                                           |
| Scan progress  | Show scan status, stage, percent, retries, recent events, and next action from framework-neutral view-model contracts; raw logs/evidence previews arrive in later artifact/report tasks. |
| Report         | Show readiness status, confidence, artifacts, evidence, failures, next steps.                                                                                                            |
| Artifacts      | Preview OpenAPI, MCP bundle, patch, UI examples, transcript.                                                                                                                             |
| CLI setup      | Show install, login, link, preview/apply, local run commands.                                                                                                                            |
| Hosted MCP     | Show publish eligibility, scopes, endpoint, version, status, rollback.                                                                                                                   |
| Analytics      | Show usage, successful tool calls, failure rates, billing usage.                                                                                                                         |

### 7.3 State and fetching

- Use query keys by resource: user, project, website, workflow, scan, artifact, MCP server, usage.
- Use polling or server-sent events for active scan progress.
- Mutations must invalidate relevant queries.
- Failed requests must show actionable errors.
- Long-running scan creation must return immediately with scan ID.
- Report/artifact views should handle large artifacts through lazy loading or preview ranges.

### 7.4 Design system requirements

- Follow tokens and spacing in `docs/07-design-system.md`.
- Use status language consistently: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.
- Avoid nested cards and low-information layouts.
- Use tables/split panels for operational data.
- Support dark/light themes when token system exists.
- Do not display raw secret-like values.

### 7.5 Accessibility requirements

- Forms must have labels and helper/error text.
- Scan status must be readable without color alone.
- Keyboard users must complete onboarding and scan wizard.
- Code/artifact previews need copy buttons with accessible labels.
- Destructive or publish actions require clear confirmation dialogs.

## 8. Backend API Requirements

### 8.1 API conventions

- Use JSON over HTTPS.
- Use stable REST resources aligned with `docs/05-api-auth-openapi.md`.
- Use consistent envelopes for errors and pagination.
- Include request ID in responses.
- Validate all inputs with server-side schemas.
- Generate backend OpenAPI for Khanect API.
- Use idempotency keys for mutation endpoints that can be retried.

### 8.2 Core API groups

| Group               | Required capabilities                                                |
| ------------------- | -------------------------------------------------------------------- |
| Auth                | Login/session, logout, current user, token refresh where needed.     |
| Projects/workspaces | Create/list/update project, future member roles.                     |
| Websites            | Connect, validate, list, detail, status, repo linkage.               |
| Repositories        | Link local repo metadata, fingerprint, status, supported stack info. |
| Workflows           | Create/list/update workflow intake and safe inputs.                  |
| Scans               | Create, status, events, logs, cancel, rerun, report.                 |
| Artifacts           | List, preview, download, OpenAPI export, MCP export, patch export.   |
| MCP servers         | Publish, status, pause, rollback, versions, scopes.                  |
| Usage/billing       | Usage summary, plan, limits, billing events.                         |
| Audit               | Security-sensitive event listing for owner/admin.                    |

### 8.3 Error model

Errors must include:

- `code`,
- `message`,
- `details`,
- `request_id`,
- `retryable`,
- optional `next_action`,
- optional `docs_url`.

Example codes:

- `AUTH_REQUIRED`,
- `FORBIDDEN`,
- `VALIDATION_FAILED`,
- `WEBSITE_UNREACHABLE`,
- `REPO_NOT_LINKED`,
- `SCAN_NOT_READY`,
- `ARTIFACT_NOT_FOUND`,
- `READINESS_GATE_FAILED`,
- `HOSTED_MCP_NOT_ALLOWED`,
- `RATE_LIMITED`.

### 8.4 Idempotency and concurrency

- Scan creation should deduplicate accidental duplicate submissions when idempotency key matches.
- Patch and hosted publish actions must avoid duplicate side effects.
- Worker job lease must prevent two workers processing same scan stage concurrently.
- Artifact version creation must be atomic.
- Hosted rollback must be atomic from user's perspective.

## 9. Data Storage Requirements

### 9.1 Core entities

Use `docs/08-data-model.md` as canonical entity map. Technical implementation must support:

- users,
- projects/workspaces,
- websites,
- repositories,
- workflows,
- scans,
- scan events,
- artifacts,
- OAuth/auth connections,
- MCP servers,
- usage events,
- billing accounts,
- audit logs.

### 9.2 Storage requirements

| Data type        | Storage                                                     |
| ---------------- | ----------------------------------------------------------- |
| Metadata         | PostgreSQL tables.                                          |
| Artifacts        | Object storage with DB metadata.                            |
| Logs/transcripts | Object storage or append-only log table with retention.     |
| Secrets/tokens   | Vault-backed or encrypted secret storage; never plain DB.   |
| Generated specs  | Object storage; content-addressed where possible.           |
| Usage events     | DB table optimized for aggregation; later warehouse/export. |
| Audit logs       | Append-only DB table with retention policy.                 |

### 9.3 Versioning

- Each scan creates immutable artifact versions.
- Artifact IDs must be stable references.
- Hosted MCP server references specific artifact version.
- Rollback switches hosted active version to previous artifact version.
- Reports must show artifact version and scan ID.

### 9.4 Retention

- Beta can define simple default retention for scan logs and artifacts.
- Plan-level retention must be represented in data model.
- Deletion must remove or anonymize user-owned artifacts where legally required.
- Audit logs may have separate retention and deletion behavior.

## 10. Authentication and Authorization Requirements

### 10.1 Khanect user auth

- Users must authenticate before accessing dashboard, API, CLI, or artifacts.
- CLI should use browser login or device-code flow.
- Tokens must be scoped and revocable.
- User identity must attach to audit events.
- Future workspace role model must not require data model rewrite.

### 10.2 Target-site authentication

- Target-site auth must be explicit and consent-based.
- Store only required session/token material.
- Use encrypted storage for target credentials/tokens.
- Workers must not print target auth material to logs.
- Scans must fail with `auth_blocked` when auth is required but unavailable.

### 10.3 Hosted MCP auth

Production MCP expectations have moved toward explicit OAuth/resource/scoped models. Khanect hosted MCP must support a defensible delegated access design.

Requirements:

- hosted MCP validates caller identity or trusted integration token,
- tool calls are checked against scopes before execution,
- target-site auth wrapper binds delegated action to approved website/workflow,
- audit event records caller, tool, scope, outcome, and request ID,
- rate limits apply per server/user/workflow where possible,
- invalid or missing scope returns structured MCP error.

### 10.4 Authorization model

Minimum beta authorization:

| Resource   | Owner rule                                                |
| ---------- | --------------------------------------------------------- |
| Project    | User owns or belongs to project.                          |
| Website    | User can access parent project.                           |
| Workflow   | User can access website.                                  |
| Scan       | User can access workflow/website.                         |
| Artifact   | User can access scan.                                     |
| MCP server | User can access source artifact/project.                  |
| Billing    | User owns billing account or project role permits access. |

## 11. CLI Requirements

### 11.1 Command families

CLI must implement or prepare for commands in `docs/04-cli-and-installation.md`:

- `khanect version`
- `khanect update`
- `khanect doctor`
- `khanect completion <shell>`
- `khanect config get|set|list`
- `khanect login`
- `khanect logout`
- `khanect whoami`
- `khanect project link`
- `khanect website connect`
- `khanect website status`
- `khanect scan create`
- `khanect scan status <scan_id>`
- `khanect scan logs <scan_id>`
- `khanect scan report <scan_id>`
- `khanect artifacts list`
- `khanect artifacts preview <artifact_id>`
- `khanect artifacts openapi <artifact_id>`
- `khanect artifacts mcp <artifact_id>`
- `khanect patch preview <artifact_id>`
- `khanect patch apply <artifact_id>`
- `khanect mcp call`
- `khanect mcp tools`
- `khanect mcp publish`
- `khanect mcp status`
- `khanect mcp pause`
- `khanect mcp rollback <version>`

### 11.2 Local config files

`.khanect/project.json` should include:

- project ID,
- website ID,
- API base URL,
- linked repo root,
- artifact cache path,
- generated runtime path,
- last linked timestamp.

Generated runtime files should live under predictable paths such as:

- `.khanect/generated/openapi.json`,
- `.khanect/generated/mcp/`,
- `.khanect/generated/patches/`,
- `.khanect/logs/`.

### 11.3 CLI output behavior

- Default output: concise human-readable.
- `--json`: machine-readable with stable keys.
- Errors: include code, message, next action, and request ID.
- Long-running operations: print scan ID and polling instructions.
- Patch apply: show file changes and require confirmation unless explicit noninteractive flag exists.

### 11.4 CLI security

- Local tokens should use OS keychain where available.
- Config files must not store secrets in plain text.
- `doctor` must redact sensitive values.
- Patch preview must not execute generated code.
- Local MCP must warn when required environment variables are missing.

## 12. Worker Pipeline Requirements

### 12.1 Scan stages

Canonical scan stages:

1. `queued`
2. `url_extracting`
3. `repo_analyzing`
4. `workflow_mapping`
5. `openapi_generating`
6. `mcp_generating`
7. `patch_packaging`
8. `browser_verifying`
9. `report_generating`
10. `completed` or `failed`

### 12.2 Job leasing

- Worker claims scan job with lease expiration.
- Worker heartbeat extends lease.
- Expired leases can be reclaimed safely.
- Stage outputs must be idempotent or versioned.
- Worker crash must leave scan recoverable or clearly failed.

### 12.3 Stage outputs

| Stage                | Output                                                           |
| -------------------- | ---------------------------------------------------------------- |
| URL extraction       | page/form/link/content evidence, safe crawl log.                 |
| Repo analysis        | route/handler/schema/auth/form/data mappings, repo fingerprint.  |
| Workflow mapping     | candidate workflow actions, inputs, outputs, scopes, confidence. |
| OpenAPI generation   | validated OpenAPI spec artifact.                                 |
| MCP generation       | tool definitions, server scaffold, output envelope.              |
| Patch packaging      | previewable patch bundle and manifest.                           |
| Browser verification | transcript, pass/fail, screenshots/DOM evidence where allowed.   |
| Report generation    | readiness report with artifacts, evidence, failures, next steps. |

### 12.4 Retry behavior

Retryable:

- transient network errors,
- worker lease loss without side effects,
- extraction service timeout,
- LLM structured-output parse failure,
- browser automation timeout,
- object storage transient failure.

Not retryable without user action:

- missing auth,
- forbidden action risk,
- unsupported framework,
- invalid user-provided URL,
- missing safe inputs for risky workflow,
- readiness gate failure caused by missing evidence.

### 12.5 Failure taxonomy

Worker failures must map to PRD failure taxonomy:

- `missing_setup`,
- `unsupported_stack`,
- `insufficient_evidence`,
- `schema_invalid`,
- `verification_failed`,
- `forbidden_action_risk`,
- `auth_blocked`,
- `transient_error`.

Every failure must include:

- scan ID,
- stage,
- code,
- retryable flag,
- human summary,
- technical details reference,
- recommended next action.

## 13. URL Extraction Requirements

- Extract page title, headings, forms, inputs, labels, buttons, links, semantic regions, and visible status messages.
- Record start URL and discovered relevant URLs within safe boundaries.
- Never submit forms or click destructive actions during extraction.
- Respect user-provided forbidden actions.
- Rate limit crawls per website.
- Record extraction evidence in sanitized form.
- Support authenticated extraction only through approved target-site auth wrapper.
- Mark evidence confidence when page content is incomplete or blocked.

## 14. Repository Analysis Requirements

Repository analysis should identify:

- framework and package manager,
- app routes/pages,
- API routes/handlers,
- schemas/types/validators,
- database models,
- auth guards/middleware,
- form components,
- server actions or mutations,
- environment variables needed for runtime,
- test files related to workflow,
- existing OpenAPI or API docs,
- existing MCP or integration code.

Analysis requirements:

- Do not read ignored or forbidden paths.
- Redact secret-like values.
- Produce evidence references as file paths and symbols, not full sensitive snippets where unnecessary.
- Assign confidence per mapping.
- Emit `unsupported_stack` when framework cannot be analyzed safely.
- Avoid changing repo during analysis.

## 15. Workflow Mapping Requirements

Mapping converts evidence into workflow-level actions.

Each candidate action must include:

- action name,
- user goal,
- source UI evidence,
- source backend evidence,
- required inputs,
- optional inputs,
- response shape,
- side-effect level,
- auth scope,
- forbidden action analysis,
- success signals,
- confidence score,
- readiness blockers.

Tool-surface rules:

- Prefer one high-level tool for one user goal.
- Avoid exposing internal CRUD endpoints unless they align with workflow intent.
- Exclude low-confidence or unrelated endpoints from default MCP surface.
- Mark destructive or irreversible actions as blocked for beta verification unless explicitly safe.

## 16. OpenAPI Generation Requirements

### 16.1 Spec requirements

Generated OpenAPI must include:

- OpenAPI 3.x version,
- operation IDs,
- tags,
- summaries,
- descriptions,
- request schemas,
- response schemas,
- error responses,
- auth/security schemes,
- examples,
- x-khanect metadata.

### 16.2 x-khanect metadata

Each generated operation should include metadata:

- scan ID,
- workflow ID,
- artifact ID,
- source evidence references,
- confidence,
- readiness status,
- side-effect level,
- required scopes,
- generated timestamp,
- version.

### 16.3 Validation requirements

- Spec must pass OpenAPI schema validation.
- Operation IDs must be unique and stable.
- Request/response schemas must be valid JSON Schema-compatible structures.
- Auth schemes must match target-site/hosted requirements.
- Invalid specs cannot be marked `ready_local`.

## 17. MCP Generation Requirements

### 17.1 Tool definition requirements

Each MCP tool must include:

- stable tool name,
- concise title,
- clear description,
- when-to-use guidance,
- input schema,
- output schema/envelope,
- side-effect declaration,
- auth scope,
- readiness status,
- examples where useful,
- error taxonomy.

### 17.2 Tool naming rules

- Use namespaced, action-oriented names.
- Avoid vague names like `process_data` or `call_api`.
- Prefer `crm_create_contact` over `post_contacts` when workflow evidence supports it.
- Keep names stable across reruns when source evidence is unchanged.

### 17.3 Output envelope

MCP outputs should support:

- `data`,
- `ui`,
- `warnings`,
- `audit`,
- `metadata`,
- `fallback_text`.

### 17.4 Production MCP safeguards

Hosted MCP must include:

- auth before tool execution,
- scope check before tool execution,
- policy gate for side-effect level,
- request validation,
- rate limiting,
- audit event write,
- structured errors,
- no secret output,
- per-tool observability.

## 18. Generative UI Requirements

Generative UI metadata should be generated when it improves human review or agent client usability.

Required UI shapes for beta:

- record card,
- records table,
- confirmation result,
- error/fallback message.

Requirements:

- UI metadata must not replace structured data.
- Every UI response must include fallback text.
- Generated UI schemas must be versioned.
- Report UI should preview generated UI examples.
- Sensitive fields must be excluded or masked by default.

## 19. Patch Packaging Requirements

Patch artifact must include:

- manifest,
- file list,
- diff or generated files,
- target paths,
- required dependencies,
- environment variables,
- apply instructions,
- rollback guidance where possible,
- generated code boundary markers.

Patch rules:

- Preview before apply.
- Confirm before apply.
- Stop on conflicts.
- Do not overwrite user changes silently.
- Do not execute generated code during preview.
- Store patch version tied to artifact ID.

## 20. Browser Verification Requirements

Browser verification must:

- use safe test inputs,
- respect forbidden actions,
- avoid destructive production mutation by default,
- record transcript and status,
- identify success signal,
- stop before forbidden submit/purchase/delete/send actions,
- classify failures clearly,
- redact sensitive page content where needed.

Verification can produce:

- pass/fail/blocked status,
- transcript,
- screenshot or DOM evidence if safe,
- detected UI states,
- errors,
- next action.

Verification gates:

- `ready_hosted` requires passed verification or explicit approved exception.
- `ready_local` requires schema validation and enough evidence even if browser proof is partial.
- `blocked` requires clear reason and user action.

## 21. Readiness Model

Statuses:

| Status         | Meaning                                                          |
| -------------- | ---------------------------------------------------------------- |
| `needs_setup`  | User must connect repo/auth/safe inputs before scan can succeed. |
| `blocked`      | System found non-retryable blocker.                              |
| `partial`      | Some artifacts exist but readiness gates not satisfied.          |
| `ready_local`  | Valid artifacts can be inspected and run locally.                |
| `ready_hosted` | Hosted MCP publish gates passed.                                 |

Readiness gate matrix:

| Gate              | ready_local              | ready_hosted             |
| ----------------- | ------------------------ | ------------------------ |
| Valid OpenAPI     | Required                 | Required                 |
| Valid MCP bundle  | Required                 | Required                 |
| Evidence links    | Required                 | Required                 |
| Patch preview     | Required if patch exists | Required if patch exists |
| Safe verification | Preferred                | Required                 |
| Auth scope model  | Required if auth needed  | Required                 |
| Policy gate       | Optional local warning   | Required                 |
| Audit logging     | Optional local warning   | Required                 |
| Hosted config     | Not required             | Required                 |

## 22. Hosted MCP Runtime Requirements

Hosted MCP runtime must be deployable separately from core API.

Required capabilities:

- publish artifact version,
- create hosted server record,
- expose endpoint,
- enforce auth/scopes,
- run tool policy gate,
- call target SaaS through approved wrapper,
- emit usage events,
- emit audit logs,
- support status checks,
- support pause,
- support rollback,
- support per-server rate limits.

Runtime lifecycle:

1. `draft`
2. `publishing`
3. `active`
4. `paused`
5. `failed`
6. `rolled_back`
7. `deleted` or `archived`

Hosted runtime isolation:

- Do not share process memory with core API.
- Do not expose internal API credentials to tool callers.
- Use separate secrets per hosted server or tenant where practical.
- Keep runtime logs sanitized.

## 23. Observability Requirements

### 23.1 Metrics

Track:

- API request latency and error rate,
- dashboard load errors,
- scan stage durations,
- scan success/failure rate,
- worker retry counts,
- extraction failures,
- repo analysis failures,
- schema validation failures,
- browser verification failures,
- artifact generation counts,
- hosted MCP call volume,
- hosted MCP latency,
- hosted MCP success/failure rate,
- billing usage,
- rate limit events.

### 23.2 Logs

Logs must include:

- request ID,
- user/project/website/scan IDs where safe,
- stage name,
- error code,
- retry count,
- duration,
- sanitized technical details.

Logs must not include:

- credentials,
- cookies,
- auth headers,
- raw tokens,
- secret env vars,
- full sensitive customer records,
- unredacted target-site sessions.

### 23.3 Tracing

Use distributed tracing or trace-like correlation for:

- API request → job enqueue,
- worker stage execution,
- artifact writes,
- verification runs,
- hosted MCP tool calls,
- target-site wrapper calls.

### 23.4 Audit logs

Audit logs required for:

- login/logout where relevant,
- website connection,
- repo linkage,
- target auth changes,
- scan start/cancel/rerun,
- artifact generation,
- hosted publish/pause/rollback,
- MCP tool calls,
- billing plan changes,
- secret/config changes.

## 24. Security Requirements

### 24.1 Tenant isolation

- Every query must be scoped by owner/project/workspace.
- Artifact access must verify project ownership.
- Hosted MCP must not cross tenant boundaries.
- Object storage keys must include tenant/project scoping.

### 24.2 Secret handling

- Secrets stored encrypted or in managed secret store.
- No secrets in logs, prompts, artifacts, reports, CLI config, or browser screenshots.
- Redaction layer applies before persistence and display.
- Secret access is audited.

### 24.3 Safe crawling and verification

- Respect robots/legal constraints where applicable.
- Limit crawl scope to connected website and workflow-relevant pages.
- Avoid destructive actions.
- Honor forbidden actions.
- Require user-provided safe inputs for risky workflows.

### 24.4 Policy gates

Policy gate must run before:

- patch apply,
- hosted publish,
- hosted tool execution,
- target-site mutation,
- destructive verification,
- scope escalation,
- secret access.

Policy output should include allow/deny, reason, required scope, audit metadata, and next action.

## 25. Performance Targets

Beta targets:

| Area                     | Target                                                                       |
| ------------------------ | ---------------------------------------------------------------------------- |
| Dashboard core page load | Fast enough for interactive use; avoid multi-second blocking fetch chains.   |
| API p95 for simple reads | Under 500ms excluding cold starts where possible.                            |
| CLI simple commands      | Under 2s for local/config commands; remote commands return progress quickly. |
| Scan start               | Returns scan ID within seconds.                                              |
| Scan progress updates    | Visible within 5s of stage changes.                                          |
| Local MCP startup        | Under 10s for generated beta bundle.                                         |
| Hosted MCP tool overhead | Low enough to preserve agent UX; measure per tool.                           |

Long-running scans may take minutes, but must show progress, stage, and logs.

## 26. Reliability Targets

- Scan stages are restartable or clearly fail with recovery action.
- Retryable failures auto-retry with capped attempts.
- Non-retryable failures produce actionable `blocked`/`needs_setup` states.
- Generated artifacts are immutable after version creation.
- Hosted MCP supports rollback to last healthy version.
- Worker crashes do not lose scan history.
- Duplicate job processing is prevented by leases/idempotency.
- Object storage write failures do not produce fake readiness.

## 27. Scalability Targets

Beta scalability should support:

- multiple users running scans concurrently,
- multiple scans queued per user/project,
- workers horizontally scalable by job type,
- artifact storage growth with retention policy,
- hosted MCP runtime separated for independent scaling,
- usage event aggregation without blocking tool calls.

Post-beta expansion should consider:

- dedicated queues per stage,
- distributed tracing backend,
- warehouse export for usage analytics,
- MCP gateway if many hosted servers exist,
- regional hosted runtime deployment.

## 28. Deployment Requirements

Initial topology:

- frontend static deployment,
- API service,
- worker service,
- PostgreSQL/Supabase,
- object storage,
- hosted MCP runtime service/container pool,
- observability stack,
- secret store.

Deployment requirements:

- separate environments: local, staging, production,
- migrations run safely,
- workers and API can deploy independently,
- hosted MCP runtime deploys independently,
- environment config documented,
- rollback path for API and hosted runtime,
- CI validates tests, lint, types, and schema checks.

## 29. Testing Requirements

### 29.1 Test categories

| Category           | Requirement                                                        |
| ------------------ | ------------------------------------------------------------------ |
| Unit               | Core validators, readiness gates, schema transforms, policy gates. |
| API integration    | Auth, CRUD, scans, artifacts, hosted MCP control.                  |
| Worker integration | Stage execution with mocked external services.                     |
| CLI integration    | Login mock, project link, patch preview/apply, local MCP run.      |
| Contract           | Backend OpenAPI, generated OpenAPI, MCP schemas.                   |
| Browser/e2e        | Dashboard onboarding, scan wizard, report view.                    |
| Security           | Authz checks, redaction, secret handling, tenant isolation.        |
| Load smoke         | Queue/worker and hosted MCP basic concurrency.                     |

### 29.2 Golden path test

A beta golden path test should validate:

1. create user/project/website,
2. link repo metadata,
3. create CRM-like workflow,
4. run scan with mocked extraction/repo evidence,
5. generate OpenAPI,
6. generate MCP bundle,
7. generate patch manifest,
8. produce report,
9. run local MCP tool listing,
10. block hosted publish until gates pass,
11. publish when gates pass,
12. emit usage/audit event for hosted tool call.

### 29.3 AI/eval tests

- Structured generation outputs validate against schemas.
- Tool naming follows conventions.
- Low-confidence mappings do not become hosted-ready.
- Forbidden actions block verification.
- Endpoint dumps are rejected when workflow tool surface is expected.
- Hallucinated fields/routes fail evidence checks.

## 30. CI/CD Requirements

CI should follow the official Vite+ CI path when a workflow is added: install `vp` with the official setup action, then run `vp install`, `vp check`, `vp test`, and `vp build` before any repo-specific gates. For frontend release checks, add `vp preview apps/web` or equivalent preview smoke plus `/`, `/health`, and `/dev-shell.json` route checks when CI support exists.

CI must run:

- frontend typecheck,
- frontend lint,
- frontend tests,
- backend tests,
- backend type/static checks where configured,
- migrations check,
- generated OpenAPI validation,
- MCP schema validation,
- CLI tests,
- security/static scans where practical,
- docs link/heading sanity checks where practical.

CD must support:

- staging deploy,
- production deploy,
- rollback,
- migration ordering,
- environment-specific secrets,
- smoke tests after deploy.

## 31. Constraints

- Verification is non-destructive in beta.
- Whole-app crawling is not a beta requirement.
- Universal framework support is not a beta requirement.
- IDE-agent integration must not block CLI-first delivery.
- Team workspace UI is not required in beta, but model should allow it.
- Formal compliance certifications are not claimed in beta.
- Hosted MCP should be gated until auth/scope/audit controls are working.
- Generated patches must be previewed before apply.
- Raw endpoint-to-MCP conversion must not be default product behavior.

## 32. Implementation Sequence

Recommended vertical build order:

1. SaaS shell, auth, data model, project/website CRUD.
2. CLI login and project linking.
3. Workflow intake and scan lifecycle with events.
4. Artifact registry and report shell.
5. Mock worker path for one CRM-like workflow.
6. OpenAPI generation and validation.
7. MCP generation and local runtime.
8. Patch packaging and preview/apply.
9. Real URL extraction.
10. Real repo analysis.
11. Workflow mapping confidence/evidence.
12. Browser verification and readiness gates.
13. Hosted MCP publish/pause/rollback.
14. Usage, billing, audit hardening.
15. Beta polish, docs, onboarding, reliability.

First vertical slice:

- sign in,
- connect website,
- link repo through CLI,
- create CRM contact workflow,
- start scan with mocked extraction,
- generate simple OpenAPI artifact,
- generate simple MCP bundle,
- preview patch,
- show readiness report,
- run local MCP tool listing.

## 33. Technical Acceptance Criteria

TRD implementation is beta-ready when:

1. Core API resources exist and enforce authz.
2. Dashboard supports website, workflow, scan, report, artifact, and MCP flows.
3. CLI supports login, project link, scan status/report, artifact preview, patch preview/apply, local MCP run/tools.
4. Worker pipeline emits structured stage events and failure taxonomy.
5. Generated OpenAPI validates and links to evidence.
6. Generated MCP bundle validates and runs locally.
7. Generated patch can be previewed and applied with confirmation.
8. Browser verification respects safe inputs and forbidden actions.
9. Readiness report accurately distinguishes `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.
10. Hosted MCP publish is gated by auth, scopes, audit, and readiness.
11. Usage and audit events are recorded for critical actions.
12. Secrets are redacted from logs, reports, artifacts, and CLI output.
13. CI validates contracts, tests, and schemas.
14. One CRM-like workflow works end-to-end in staging.

## 34. Open Technical Questions

1. Which backend stack is final: FastAPI/Supabase, full custom Postgres, or another Vite+ integrated backend?
2. Which queue should power beta workers: DB leases, Redis queue, cloud queue, or task runner?
3. Which object storage provider is selected?
4. Which repo providers are supported in beta: local only, GitHub, GitLab?
5. Which framework fingerprints are officially supported first?
6. Which LLM provider and fallback strategy should generation use?
7. What exact browser verification engine is selected?
8. What exact hosted MCP transport and auth mechanism ship first?
9. How are target-site credentials collected and refreshed safely?
10. What plan limits apply to scans, artifacts, hosted calls, and retention?
11. What artifact format is canonical for patch bundles?
12. What minimum evidence threshold qualifies `ready_local`?
13. What policy engine abstraction is needed before hosted beta?
14. What observability vendor/tooling is selected for staging and production?

## 35. Launch Engineering Definition

Engineering launch is ready when Khanect can repeatedly run the beta story in staging and production-like conditions:

> connect a SaaS website, link a repo, define one workflow, scan evidence, generate valid OpenAPI and MCP artifacts, preview/apply patch, run local MCP, verify safety, produce readiness report, and publish hosted MCP only when policy and readiness gates pass.

The engineering bar is not number of supported frameworks. The bar is one trustworthy, evidence-backed, safe, observable, end-to-end workflow.

## 36. Milestone 1 Website Readiness Target Overlay

This section defines future Website Readiness target contract. Existing mock worker, Control API, workflow scoring, browser, hosted-runtime, provider, and storage text elsewhere remains current-state history or later SaaS Action Readiness planning unless separately evidenced.

### Local target flow and profiles

`public-web-v1-local` is local-first target profile; `public-web-v1-full` is reserved with no invented provider/cloud/pass rules. Local source-derived analysis stays local. Optional visible **Upload metadata** action must show exact payload summary and require fresh confirmation every upload. Allowed categories: versioned module/profile/assessment/check/gate IDs, normalized outcomes/verdicts, scores, timestamps/durations, tool/browser versions, coarse counts, salted tenant-scoped IDs (pseudonymous and potentially identifying), evidence digests, and redaction report. Every allowlisted field/value must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks. Host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, and direct personal data are prohibited. Unknown fields, missing consent, or redaction uncertainty fail closed with local rejection evidence; no background upload or raw-source fallback.

Retention, recipients, region, subprocessors, legal basis, re-identification controls, signing, and full-profile support remain deferred under [ADR-012](adr/ADR-012-log-retention-and-redaction.md) and [ADR-004](adr/ADR-004-full-versus-local-readiness-profiles.md).

### Target gates and evidence

Website Readiness uses separate namespaced assessment/check/gate and future conceptual `CustomerAgentHandoffState` types; it does not replace shared website/workflow/readiness statuses. [ADR-018](adr/ADR-018-m4-1-private-handoff-record-boundary.md) defines no M4.1 `CustomerAgentHandoffState` enum, values, or wire state; artifact/rejection presence has only local emitted/withheld/absent meaning. Mandatory local-profile gates are evidence integrity, scope completeness, privacy/egress safety, security baseline, accessibility baseline, performance budget, search-readiness baseline, agent-readability baseline, and customer-agent handoff safety only when a handoff is proposed/emitted. Under ADR-015, handoff is bounded diagnosis and never Khanect repository mutation. Exact check composition and thresholds remain versioned profile details.

Diagnostic score is explanatory only. Aggregate assessment eligibility is binary `pass` or `non-passing`; every applicable mandatory gate must pass. Missing, stale, `unknown`, `blocked`, or `error` evidence is non-passing. `not_applicable` needs explicit profile rule, reason, and evidence. No richer aggregate serialization is specified. See [validation contract](website-readiness/validation-contract.md) and [ADR-003](adr/ADR-003-score-and-mandatory-gate-semantics.md).

### Target browser and proof limits

Playwright Chromium, Firefox, and WebKit coverage is target contract, not current support. Chromium-only evidence is partial and leaves affected three-engine browser gates `unknown`/non-passing. Lighthouse is Chromium-only target contract. Exact Lighthouse 100 language is permitted only for named pinned fixture with recorded Lighthouse/Chromium/configuration/environment/date evidence. Gate A normative fixtures are design evidence only; they do not prove runtime, browser, cloud, upload, or policy enforcement.

### Technical non-goals

No source migration, API/ID change, adapter signing implementation, credential broker, storage selection, provider OAuth, crawler, remote PR, merge, deploy, or hosted implementation follows from this target overlay. See [ADR register](adr/ADR-005-api-version-and-id-grammar-reconciliation.md) for deferred architecture decisions.
