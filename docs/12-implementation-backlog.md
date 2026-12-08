# Implementation Backlog

## 1. Purpose And Guardrails

This backlog translates docs `01`–`11` into implementation-ready work for Khanect Protocol. It is a planning artifact, not evidence that implementation exists.

Guardrails:

- Use roadmap phases from `docs/10-roadmap.md` as sequence authority.
- Treat security and compliance controls from `docs/09-security-compliance.md` as backlog work, not launch notes.
- Prefer vertical slices that produce demoable, verifiable capability.
- Keep generated OpenAPI/MCP scope workflow-first, not endpoint-dump-first.
- Mark future expansion as `Deferred` instead of implying beta scope.
- Avoid “completed”, “shipped”, or “implemented” wording unless future work proves it in code.

## 2. Backlog Operating Model

### 2.1 Statuses

| Status     | Meaning                                         |
| ---------- | ----------------------------------------------- |
| `Planned`  | In beta or pre-beta scope, not yet implemented. |
| `Blocked`  | Requires upstream decision or dependency.       |
| `Deferred` | Explicitly out of beta or later roadmap phase.  |

### 2.2 Priorities

| Priority | Meaning                                                               |
| -------- | --------------------------------------------------------------------- |
| `P0`     | Required for vertical slice, security launch gate, or beta readiness. |
| `P1`     | Required for complete beta experience after first vertical slice.     |
| `P2`     | Useful hardening, scale, or post-beta expansion.                      |

### 2.3 Task Candidate Template

Future Taskplane packets should preserve these fields:

- **Phase:** Roadmap phase number/name.
- **Priority:** P0/P1/P2.
- **Status:** Planned/Blocked/Deferred.
- **Source docs:** Requirements source.
- **Inputs:** Docs, schemas, prior artifacts, API endpoints, or user data needed.
- **Outputs:** Files, endpoints, migrations, UI screens, CLI commands, artifacts, or runbooks produced.
- **Dependencies:** Earlier task candidates or external provider decisions.
- **Acceptance criteria:** User/system-visible done criteria.
- **Verification gates:** Tests, validation, review, security checks, or manual evidence required.
- **Notes:** Constraints, risks, and “not implemented yet” caveats.

### 2.4 Dependency Spine

1. Tooling, app shell, design tokens, API service, database, auth, RLS, audit, and redaction.
2. CLI install/login/config plus project/website linking.
3. Workflow intake, scan orchestration, event persistence, URL extraction, repo analysis, and evidence storage.
4. OpenAPI generation, MCP generation, generative UI metadata, patch packaging, artifact registry, and reports.
5. Browser verification and readiness scoring with non-destructive/security gates.
6. Local MCP runtime and patch apply/rollback.
7. Hosted MCP runtime, billing, usage, audit, rate limits, scopes, and publish controls.
8. Beta launch readiness, support, GTM claims, docs, metrics, and feedback loop.
9. Post-beta expansion: teams, enterprise controls, marketplace, deeper compliance evidence.

## 3. Phase And Epic Map

| Roadmap phase                        | Backlog epics           | Primary source docs                | Exit theme                                                       |
| ------------------------------------ | ----------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| 1 Core SaaS shell and baseline       | E01, E02, E03           | `01`, `02`, `03`, `07`, `08`, `09` | Authenticated shell, data model, tenant isolation.               |
| 2 CLI and project linking            | E04                     | `04`, `05`, `08`, `09`             | CLI can authenticate, link repo/website, show safe status.       |
| 3 Workflow scan and evidence MVP     | E05, E06, E07, E08      | `01`, `02`, `03`, `08`, `09`, `10` | Workflow produces scan progress and evidence/report skeleton.    |
| 4 Artifact generation and reports    | E09, E10, E11, E12, E13 | `05`, `06`, `07`, `08`             | OpenAPI/MCP/patch/report artifacts are valid and previewable.    |
| 5 Browser verification and readiness | E14                     | `02`, `06`, `09`, `10`             | Non-destructive verification creates readiness evidence.         |
| 6 Local MCP runtime and patch apply  | E15                     | `04`, `06`, `10`                   | Developer can run local MCP and apply patch safely.              |
| 7 Hosted MCP, billing, usage, audit  | E16, E17, E18           | `05`, `06`, `08`, `09`, `11`       | Hosted calls are gated, metered, auditable, and plan-controlled. |
| 8 Beta launch readiness              | E19                     | `09`, `10`, `11`                   | Security/support/GTM gates pass for external beta.               |
| 9 Post-beta expansion                | E20                     | `01`, `08`, `10`, `11`             | Expansion is explicitly deferred until beta evidence exists.     |

## 4. Detailed Epics And Task Candidates

### E01 — SaaS Shell And Product Navigation

**Target outcome:** Baseline authenticated product shell for managing websites, workflows, scans, artifacts, MCP servers, usage, billing, and audit.

| Field        | Value                                                                   |
| ------------ | ----------------------------------------------------------------------- |
| Phase        | 1 Core SaaS shell and data/security baseline                            |
| Priority     | P0                                                                      |
| Status       | Planned                                                                 |
| Source docs  | `01-prd`, `02-trd`, `03-architecture`, `07-design-system`, `10-roadmap` |
| Dependencies | None                                                                    |

Task candidates:

1. **Create frontend app shell and route inventory**
   - Inputs: design tokens and navigation requirements.
   - Outputs: Vite+ React/TypeScript app shell, protected route placeholders, layout primitives.
   - Acceptance criteria: authenticated shell includes dashboard, websites, workflows, scans, artifacts, MCP servers, billing, audit/settings navigation.
   - Verification gates: `vp install`, `vp check`, `vp test`, `vp build`, plus route smoke for `vp dev apps/web` at `/`, `/health`, and `/dev-shell.json`.
2. **Implement design-system foundation**
   - Inputs: root `DESIGN.md`, `docs/07-design-system.md`.
   - Outputs: shadcn/Base UI primitives, semantic Tailwind tokens, Hugeicons, fonts, status badges.
   - Acceptance criteria: readiness/status/risk colors use tokens; no raw custom color scatter.
   - Verification gates: `vp check`, `vp test`, `vp build`, package-local UI tests when `packages/ui` is touched, and dark/light token review.
3. **Create dashboard home and empty states**
   - Inputs: PRD personas and design empty-state copy.
   - Outputs: dashboard cards for connected websites, workflows, readiness, hosted usage, blockers.
   - Acceptance criteria: empty and connected states explain next action without claiming scans exist.
   - Verification gates: UI tests for empty/loaded states.

### E02 — Data Model, Migrations, And RLS Baseline

**Target outcome:** Core relational model exists with tenant ownership, lifecycle statuses, immutable artifact lineage, and future workspace path.

| Field        | Value                                                            |
| ------------ | ---------------------------------------------------------------- |
| Phase        | 1 Core SaaS shell and data/security baseline                     |
| Priority     | P0                                                               |
| Status       | Planned                                                          |
| Source docs  | `08-data-model`, `05-api-auth-openapi`, `09-security-compliance` |
| Dependencies | E01 shell/tooling choices                                        |

Task candidates:

1. **Create core schema migrations**
   - Outputs: tables for users, projects, websites, repositories, workflows, scans, scan events, artifacts, OAuth connections, MCP servers, usage events, billing accounts, audit logs.
   - Acceptance criteria: IDs use documented prefixes; entities include ownership and lifecycle fields.
   - Verification gates: migration test, schema lint, relationship/index review.
2. **Implement RLS and ownership enforcement**
   - Outputs: RLS policies or equivalent authz helpers for tenant-owned tables.
   - Acceptance criteria: user cannot read/update another user's project, website, scan, artifact, or MCP server.
   - Verification gates: cross-tenant SQL/API integration tests for `TI-01`–`TI-05`.
3. **Implement immutable artifact metadata model**
   - Outputs: artifact versions, checksum, validation status, evidence refs, signed-download metadata.
   - Acceptance criteria: corrections create new versions; hosted MCP points at exact artifact version.
   - Verification gates: artifact lineage unit/integration tests.

### E03 — Auth, API Foundation, Audit, And Secret Safety

**Target outcome:** Control API exposes predictable authenticated resources with request IDs, error envelope, object authorization, redaction, and audit hooks.

| Field        | Value                                                            |
| ------------ | ---------------------------------------------------------------- |
| Phase        | 1 Core SaaS shell and data/security baseline                     |
| Priority     | P0                                                               |
| Status       | Planned                                                          |
| Source docs  | `05-api-auth-openapi`, `08-data-model`, `09-security-compliance` |
| Dependencies | E02 schema baseline                                              |

Task candidates:

1. **Implement API base conventions**
   - Outputs: FastAPI service, versioned `/v1`, response/error envelopes, cursor pagination, request IDs, rate-limit headers scaffolding.
   - Acceptance criteria: API docs expose conventions; validation errors use documented envelope.
   - Verification gates: API contract tests, OpenAPI generation check.
2. **Implement user auth and object authorization middleware**
   - Outputs: session/JWT auth, auth context, owner derivation, object-level auth helper.
   - Acceptance criteria: unauthenticated requests fail; foreign IDs return `403`/`404`.
   - Verification gates: `AC-01`, `AC-02`, `AC-04` tests.
3. **Implement secret reference model and redaction**
   - Outputs: secret manager adapter interface, `secret_ref` persistence, log/error/artifact redaction filters.
   - Acceptance criteria: API never returns raw secret; canary secret absent from logs/artifacts.
   - Verification gates: `SC-01`–`SC-07` tests.
4. **Implement audit event pipeline**
   - Outputs: audit writer for website, credential, scan, artifact, patch, hosted MCP, billing actions.
   - Acceptance criteria: sensitive operations emit audit rows with request ID and redacted metadata.
   - Verification gates: `LOG` control tests, audit immutability review.

### E04 — CLI Foundation And Local Project Linking

**Target outcome:** Developer can install CLI, authenticate, link local repo/website, inspect status, and receive stable text/JSON output without leaking secrets.

| Field        | Value                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------- |
| Phase        | 2 CLI and project linking                                                                   |
| Priority     | P0                                                                                          |
| Status       | Planned                                                                                     |
| Source docs  | `04-cli-and-installation`, `05-api-auth-openapi`, `08-data-model`, `09-security-compliance` |
| Dependencies | E03 auth/API foundation                                                                     |

Task candidates:

1. **Create CLI package and command grammar**
   - Outputs: `khanect` CLI with `version`, `update`, `doctor`, `completion`, `config`, `login`, `logout`, `whoami`.
   - Acceptance criteria: global flags work; text and `--json` envelopes are stable.
   - Verification gates: CLI command tests and snapshot tests.
2. **Implement browser/device login and token storage**
   - Outputs: login flow, secure token storage fallback, revocation-aware logout.
   - Acceptance criteria: tokens are scoped/revocable; config avoids raw token display.
   - Verification gates: `AC-03`, token redaction tests, platform storage tests.
3. **Implement project/website linking**
   - Outputs: `.khanect/project.json`, repo fingerprint, `website connect/status`, `project link`.
   - Acceptance criteria: project file contains no secrets; linked resources can be resolved by API.
   - Verification gates: JSON schema validation, dirty/missing repo diagnostics, API integration tests.
4. **Implement `khanect doctor`**
   - Outputs: local environment, auth, project, package manager, artifact cache, local MCP readiness checks.
   - Acceptance criteria: failures include next action; no secrets in output.
   - Verification gates: fixture-based doctor tests.

### E05 — Website And Repository Resource Management

**Target outcome:** SaaS target websites and repository linkages can be created, reviewed, scoped, and audited through UI, API, and CLI.

| Field        | Value                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------- |
| Phase        | 3 Workflow scan and evidence MVP                                                                  |
| Priority     | P0                                                                                                |
| Status       | Planned                                                                                           |
| Source docs  | `01-prd`, `03-architecture`, `04-cli-and-installation`, `08-data-model`, `09-security-compliance` |
| Dependencies | E02, E03, E04                                                                                     |

Task candidates:

1. **Implement website CRUD and consent UX**
   - Outputs: API endpoints, dashboard screens, CLI commands for connected websites.
   - Acceptance criteria: ownership/consent captured; audit entries written; target URL validated.
   - Verification gates: API/UI tests, `SCAN`/SSRF control checks.
2. **Implement repository metadata and fingerprinting**
   - Outputs: repository model, framework/package manager detection, override metadata.
   - Acceptance criteria: repo tokens/credentials are secret refs only; fingerprint visible in status.
   - Verification gates: repo fixture tests and secret redaction tests.

### E06 — Workflow Intake And Guided Hints

**Target outcome:** User can define one business workflow with safe inputs, forbidden actions, success signals, and target auth metadata.

| Field        | Value                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Phase        | 3 Workflow scan and evidence MVP                                                               |
| Priority     | P0                                                                                             |
| Status       | Planned                                                                                        |
| Source docs  | `01-prd`, `05-api-auth-openapi`, `07-design-system`, `08-data-model`, `09-security-compliance` |
| Dependencies | E05 website/repository resources                                                               |

Task candidates:

1. **Implement workflow API and dashboard wizard**
   - Outputs: workflow create/edit endpoints and scan wizard steps.
   - Acceptance criteria: workflow ties to one website; captures start URL, goal, entities, safe inputs, forbidden actions, success signals.
   - Verification gates: API validation tests, UI form tests, accessibility checks.
2. **Implement CLI workflow creation**
   - Outputs: `khanect scan create` or workflow intake command path sharing API with dashboard.
   - Acceptance criteria: CLI and UI produce same structured workflow hints.
   - Verification gates: CLI/API integration tests.
3. **Implement target auth metadata setup**
   - Outputs: OAuth/credential metadata forms and secret-ref write flow.
   - Acceptance criteria: UI shows configured/last rotated/expires/scopes only; raw secrets never re-render.
   - Verification gates: `SC-07`, audit tests, UI redaction tests.

### E07 — Scan Lifecycle, Jobs, And Evidence Events

**Target outcome:** Long-running scan jobs progress through documented stages, persist events, classify failures, and expose status through UI/API/CLI.

| Field        | Value                                                                             |
| ------------ | --------------------------------------------------------------------------------- |
| Phase        | 3 Workflow scan and evidence MVP                                                  |
| Priority     | P0                                                                                |
| Status       | Planned                                                                           |
| Source docs  | `02-trd`, `03-architecture`, `05-api-auth-openapi`, `08-data-model`, `10-roadmap` |
| Dependencies | E06 workflow intake                                                               |

Task candidates:

1. **Implement scan state machine and job enqueue**
   - Outputs: scan create/cancel/rerun endpoints, queue/job lease, retry counters.
   - Acceptance criteria: states match `queued`, `running`, `completed`, `failed`, `cancelled`; readiness can be `needs_setup`, `blocked`, `partial`.
   - Verification gates: state-transition unit tests, idempotency tests.
2. **Implement scan event stream and logs**
   - Outputs: scan events table/API, dashboard timeline, CLI `scan status/logs/report`.
   - Acceptance criteria: events include stage, progress, request ID, redacted details, next action.
   - Verification gates: event integration tests, redaction tests.
3. **Implement failure taxonomy**
   - Outputs: structured failure reasons for setup, auth, extraction, repo access, validation, verification, transient upstream.
   - Acceptance criteria: failed scans explain cause and user/system next action.
   - Verification gates: fixture tests for each failure class.

### E08 — URL Extraction And Repository Analysis

**Target outcome:** Scan pipeline gathers page and repository evidence needed for workflow mapping without destructive target behavior.

| Field        | Value                                                                            |
| ------------ | -------------------------------------------------------------------------------- |
| Phase        | 3 Workflow scan and evidence MVP                                                 |
| Priority     | P0                                                                               |
| Status       | Planned                                                                          |
| Source docs  | `01-prd`, `02-trd`, `03-architecture`, `08-data-model`, `09-security-compliance` |
| Dependencies | E07 scan lifecycle                                                               |

Task candidates:

1. **Integrate Firecrawl or extraction adapter**
   - Outputs: URL extraction worker stage, page maps, form summaries, route evidence.
   - Acceptance criteria: crawl respects workflow scope and forbidden actions; failures retry/classify.
   - Verification gates: adapter mocks, SSRF/private IP tests, safe-scope tests.
2. **Implement repository signal analysis**
   - Outputs: framework/package manager/routes/API/auth guards/schema/form signals.
   - Acceptance criteria: no full code intelligence required; detected signals stored structurally; override supported.
   - Verification gates: fixture repos for Next/React/FastAPI-like patterns, override tests.
3. **Implement evidence bundle storage**
   - Outputs: object storage artifacts for extracted pages, repo signals, logs with checksums.
   - Acceptance criteria: evidence references link to scan and report; artifact ACLs enforced.
   - Verification gates: signed URL authz tests, checksum tests.

### E09 — OpenAPI Generation

**Target outcome:** Workflow scan evidence can generate a validated workflow-level OpenAPI artifact with auth, examples, and `x-khanect` metadata.

| Field        | Value                                                   |
| ------------ | ------------------------------------------------------- |
| Phase        | 4 Artifact generation and reports                       |
| Priority     | P0                                                      |
| Status       | Planned                                                 |
| Source docs  | `05-api-auth-openapi`, `06-mcp-generative-ui`, `02-trd` |
| Dependencies | E08 evidence gathering                                  |

Task candidates:

1. **Build OpenAPI generation prompt/schema pipeline**
   - Outputs: generator inputs, output schema, repair loop, validation stage.
   - Acceptance criteria: spec validates before readiness; invalid specs produce actionable errors.
   - Verification gates: OpenAPI schema validation, golden fixtures.
2. **Add auth/scope/example metadata**
   - Outputs: operations with auth schemes, scopes, examples, `x-khanect` evidence lineage.
   - Acceptance criteria: operations are workflow-level and not raw endpoint dumps.
   - Verification gates: metadata lint tests and human review checklist.
3. **Expose preview/download paths**
   - Outputs: API, dashboard artifact preview, CLI `artifacts openapi`.
   - Acceptance criteria: artifact downloads require authz; preview handles validation errors.
   - Verification gates: artifact ACL and UI/CLI preview tests.

### E10 — MCP Tool And Bundle Generation

**Target outcome:** Validated OpenAPI/evidence can generate MCP tool definitions, server scaffold, manifest, scopes, side effects, and policy metadata.

| Field        | Value                                                                   |
| ------------ | ----------------------------------------------------------------------- |
| Phase        | 4 Artifact generation and reports                                       |
| Priority     | P0                                                                      |
| Status       | Planned                                                                 |
| Source docs  | `06-mcp-generative-ui`, `05-api-auth-openapi`, `09-security-compliance` |
| Dependencies | E09 OpenAPI generation                                                  |

Task candidates:

1. **Implement MCP manifest and tool schema generator**
   - Outputs: tool names, descriptions, input/output JSON Schemas, readiness, `x_khanect` lineage.
   - Acceptance criteria: tool names follow conventions; schemas validate; side-effect level declared.
   - Verification gates: JSON Schema validation, manifest golden tests.
2. **Implement scope and policy metadata mapping**
   - Outputs: required scopes, confirmation flags, blocked reasons, policy gate config.
   - Acceptance criteria: unknown/destructive actions are blocked or require confirmation per side-effect model.
   - Verification gates: side-effect policy tests, security review checklist.
3. **Package MCP server scaffold**
   - Outputs: local/hosted-compatible bundle structure and runtime instructions.
   - Acceptance criteria: bundle pins artifact version and target auth requirements.
   - Verification gates: bundle schema tests, smoke start test with mock adapter.

### E11 — Generative UI Metadata

**Target outcome:** MCP tool responses can include renderer-independent UI metadata aligned to product components and fallbacks.

| Field        | Value                                      |
| ------------ | ------------------------------------------ |
| Phase        | 4 Artifact generation and reports          |
| Priority     | P1                                         |
| Status       | Planned                                    |
| Source docs  | `06-mcp-generative-ui`, `07-design-system` |
| Dependencies | E10 MCP bundle generation                  |

Task candidates:

1. **Define and validate UI payload schemas**
   - Outputs: `record_card`, `records_table`, `confirmation`, `status_panel`, `artifact_preview` schemas.
   - Acceptance criteria: every payload includes fallback text and accessible labels.
   - Verification gates: schema tests and design review.
2. **Generate UI examples for MCP bundle**
   - Outputs: examples tied to tool outputs and readiness states.
   - Acceptance criteria: UI metadata maps to product status copy and risk colors.
   - Verification gates: golden examples and renderer smoke fixtures.

### E12 — Patch Packaging And Local Apply Safety

**Target outcome:** Generated files are packaged into reviewable, reversible patches that CLI can preview/apply safely.

| Field        | Value                                                                                                                                                                                                                                                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase        | 4 Artifact generation and reports; Phase 6 local apply                                                                                                                                                                                                                                                                                               |
| Priority     | P0                                                                                                                                                                                                                                                                                                                                                   |
| Status       | Implemented locally by TP-021 — TP-016 is superseded; mock-first patch bundle validation, preview, dry-run, confirmed apply, checksum/target preflight, and CLI fixture loading are covered by full-suite tests. The `patch_apply_safety` gate in `@khanect/readiness` now defaults to `passed` and references `packages/patches/src/index.test.ts`. |
| Source docs  | `04-cli-and-installation`, `06-mcp-generative-ui`, `09-security-compliance`                                                                                                                                                                                                                                                                          |
| Dependencies | E09, E10                                                                                                                                                                                                                                                                                                                                             |

Task candidates:

1. **Create patch artifact format**
   - Outputs: patch manifest, created/modified file list, checksums, rollback notes.
   - Acceptance criteria: generated files placed predictably; preview lists all changes.
   - Verification gates: manifest schema tests, checksum tests.
2. **Implement CLI patch preview/apply**
   - Outputs: `patch preview`, `patch apply`, dirty-file detection, confirmation prompts.
   - Acceptance criteria: dirty touched files stop apply by default; `--yes` never bypasses security gates.
   - Verification gates: fixture repo apply tests, rollback-note checks.

### E13 — Readiness Reports And Artifact Previews

**Target outcome:** Users can inspect executive summary, evidence, artifacts, logs, and next actions from dashboard and CLI without misleading claims.

| Field        | Value                                                         |
| ------------ | ------------------------------------------------------------- |
| Phase        | 4 Artifact generation and reports                             |
| Priority     | P0                                                            |
| Status       | Planned                                                       |
| Source docs  | `01-prd`, `03-architecture`, `07-design-system`, `10-roadmap` |
| Dependencies | E07 scan events, E09/E10/E12 artifacts                        |

Task candidates:

1. **Build report data model and API**
   - Outputs: readiness report artifact, sections, evidence references, next action model.
   - Acceptance criteria: handles `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted` clearly.
   - Verification gates: report schema tests, status fixture tests.
2. **Build dashboard report interface**
   - Outputs: Summary, Evidence, OpenAPI, MCP, Patch, Logs tabs.
   - Acceptance criteria: summary shows readiness, confidence, outputs, warnings, next command/action.
   - Verification gates: UI tests and accessibility checks.
3. **Build CLI report and artifact commands**
   - Outputs: `scan report`, `artifacts list/preview/openapi/mcp`.
   - Acceptance criteria: stable JSON output and safe local downloads.
   - Verification gates: CLI snapshot and authz tests.

### E14 — Browser Verification And Readiness Scoring

**Target outcome:** Non-destructive browser checks validate workflow assumptions and produce evidence for readiness gates.

| Field        | Value                                                                         |
| ------------ | ----------------------------------------------------------------------------- |
| Phase        | 5 Browser verification and readiness                                          |
| Priority     | P0                                                                            |
| Status       | Planned                                                                       |
| Source docs  | `01-prd`, `02-trd`, `03-architecture`, `09-security-compliance`, `10-roadmap` |
| Dependencies | E08 evidence, E09/E10 generated artifacts                                     |

Task candidates:

1. **Implement safe browser verification worker stage**
   - Outputs: browser-use/Playwright adapter, safe input executor, forbidden-action guard.
   - Acceptance criteria: verification avoids production mutation; destructive or unknown flows block.
   - Verification gates: non-destructive test fixtures, forbidden-action tests.
2. **Implement verification transcript and confidence scoring**
   - Outputs: transcript artifact, screenshots/log refs where safe, confidence score, failure reason.
   - Acceptance criteria: readiness requires validation/evidence; auto-retry history visible.
   - Verification gates: transcript redaction tests, scoring fixture tests.
3. **Connect readiness gates**
   - Outputs: readiness transition logic for `partial`, `ready_local`, `ready_hosted`.
   - Acceptance criteria: hosted publish impossible until `ready_hosted` and security gates pass.
   - Verification gates: gate matrix tests.

### E15 — Local MCP Runtime

**Target outcome:** Developer can run generated MCP locally, inspect tools, and see sanitized logs without hosted plan.

| Field        | Value                                                                       |
| ------------ | --------------------------------------------------------------------------- |
| Phase        | 6 Local MCP runtime and patch apply                                         |
| Priority     | P0                                                                          |
| Status       | Planned                                                                     |
| Source docs  | `04-cli-and-installation`, `06-mcp-generative-ui`, `09-security-compliance` |
| Dependencies | E10 bundle generation, E12 patch packaging, E14 `ready_local` path          |

Task candidates:

1. **Implement local MCP runner**
   - Outputs: `khanect mcp call`, artifact cache loading, local config/env validation.
   - Acceptance criteria: server starts from generated bundle; missing config shows clear next action.
   - Verification gates: CLI smoke tests and mock MCP client tests.
2. **Implement local tool listing and logs**
   - Outputs: `khanect mcp tools`, sanitized runtime logs, readiness display.
   - Acceptance criteria: listing includes names, schemas, scopes, side effects, readiness.
   - Verification gates: JSON snapshot tests and redaction tests.
3. **Document local-first developer path in product UI**
   - Outputs: report commands, copyable CLI snippets, status badges.
   - Acceptance criteria: local MCP path does not imply hosted eligibility.
   - Verification gates: UI copy review.

### E16 — Hosted MCP Runtime And Publish Controls

**Target outcome:** Qualified workflows can publish immutable hosted MCP versions with policy gates, scopes, pause/resume/rollback, and runtime isolation.

| Field        | Value                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| Phase        | 7 Hosted MCP, billing, usage, and audit                                                              |
| Priority     | P1                                                                                                   |
| Status       | Planned                                                                                              |
| Source docs  | `02-trd`, `03-architecture`, `05-api-auth-openapi`, `06-mcp-generative-ui`, `09-security-compliance` |
| Dependencies | E10, E14 `ready_hosted`, E17 plan gate                                                               |

Task candidates:

1. **Implement hosted MCP control API**
   - Outputs: publish/status/pause/resume/rollback endpoints and CLI/dashboard controls.
   - Acceptance criteria: publish requires eligible plan, `ready_hosted`, consent, target auth, immutable artifact version.
   - Verification gates: readiness/plan/authz integration tests.
2. **Implement hosted runtime service**
   - Outputs: isolated runtime worker/container, policy gate, scoped target auth access, request IDs.
   - Acceptance criteria: runtime resolves tenant from server ID; spoofed tenant ignored/blocked; rate limits enforced.
   - Verification gates: `MCP`, `TI-05`, rate-limit, policy tests.
3. **Implement pause/revoke/rollback safety**
   - Outputs: runtime lifecycle states and audit entries.
   - Acceptance criteria: paused server rejects calls; rollback pins previous artifact version; revoke prevents target access.
   - Verification gates: lifecycle integration tests.

### E17 — Billing, Usage Metering, And Analytics

**Target outcome:** Plans, Stripe billing, hosted usage metering, quotas, and outcome analytics support monetization without bypassing security gates.

**Current implementation note:** Mock control API and dashboard contracts expose activation analytics, funnel stages, hosted usage summaries, readiness distribution, and support signals from in-memory scan/audit/usage state. Real Stripe metering persistence, analytics warehouse export, and retention policy remain deferred.

| Field        | Value                                                            |
| ------------ | ---------------------------------------------------------------- |
| Phase        | 7 Hosted MCP, billing, usage, and audit                          |
| Priority     | P1                                                               |
| Status       | Planned                                                          |
| Source docs  | `08-data-model`, `09-security-compliance`, `11-gtm-monetization` |
| Dependencies | E03 API/audit, E16 hosted runtime                                |

Task candidates:

1. **Implement billing account and Stripe integration**
   - Outputs: billing accounts, Stripe customer/subscription refs, checkout, portal, webhook processing.
   - Acceptance criteria: webhook signature verified; idempotency prevents duplicate billing state changes.
   - Verification gates: Stripe fixture tests, `API`/billing security tests.
2. **Implement hosted usage event metering**
   - Outputs: usage events for attempted/blocked/success/failed/mutating calls, latency bands, workflow attribution.
   - Acceptance criteria: usage links to request IDs and MCP server; plan quotas/rate limits enforced.
   - Verification gates: metering integration tests and aggregation tests.
3. **Build billing and usage dashboard**
   - Outputs: plan state, hosted calls, outcomes, limits, alerts.
   - Acceptance criteria: plan state controls hosted access; no unsupported compliance claims.
   - Verification gates: UI tests and GTM copy review.

### E18 — Security, Privacy, Compliance, And Incident Controls

**Target outcome:** Security controls from `docs/09` are explicitly implemented, evidenced, and treated as beta launch gates.

| Field        | Value                                          |
| ------------ | ---------------------------------------------- |
| Phase        | 1–8 cross-cutting, required before beta launch |
| Priority     | P0                                             |
| Status       | Planned                                        |
| Source docs  | `09-security-compliance`, `10-roadmap`         |
| Dependencies | E02, E03, E07, E14, E16, E17 as relevant       |

Task candidates:

1. **Implement access-control and tenant-isolation control suite**
   - Covers: `AC-01`–`AC-06`, `TI-01`–`TI-06`.
   - Acceptance criteria: control evidence exists and tests pass for auth, owner checks, RLS, artifact URLs, support/admin audit.
   - Verification gates: security integration test suite and checklist.
2. **Implement secret-handling and target-auth control suite**
   - Covers: `SC-01`–`SC-07`, consent/ownership controls, rotation/revocation.
   - Acceptance criteria: no raw secrets in DB/logs/UI/artifacts; target auth metadata only visible.
   - Verification gates: canary secret scans, credential lifecycle tests.
3. **Implement safe scanning/artifact/logging/privacy controls**
   - Covers: SSRF prevention, forbidden actions, artifact ACLs, signed URL TTL, redaction, retention policy.
   - Acceptance criteria: private IPs blocked; artifacts authorized; logs redacted; retention documented.
   - Verification gates: `SCAN`, `ART`, `LOG`, `PRV` tests.
4. **Implement incident response and vendor evidence basics**
   - Outputs: incident runbook, vendor/data inventory, contact path, backup/restore evidence.
   - Acceptance criteria: beta launch checklist can be reviewed by security-conscious buyer without SOC 2 claim.
   - Verification gates: tabletop review and docs check.

### E19 — Beta Launch Hardening, Support, And GTM Readiness

**Target outcome:** External beta only starts when product, security, support, docs, analytics, and GTM claims match actual readiness.

**Current implementation note:** Dashboard view models now render a beta launch checklist covering product path, hosted gates, docs/onboarding, support traceability, and GTM claim review. TP-021 supersedes TP-016 and closes the mock-first patch apply safety blocker with tested local bundle preview/apply controls. Current release decision remains `not_release_ready` until public support contact, incident rota, canonical CRM demo app, hosted runtime production controls, browser/SSRF sandboxing, and external launch approval evidence are complete.

| Field        | Value                                                         |
| ------------ | ------------------------------------------------------------- |
| Phase        | 8 Beta launch readiness                                       |
| Priority     | P0                                                            |
| Status       | Planned                                                       |
| Source docs  | `10-roadmap`, `11-gtm-monetization`, `09-security-compliance` |
| Dependencies | E01–E18 launch gates                                          |

Task candidates:

1. **Build CRM-like beta demo workflow**
   - Outputs: repeatable staged workflow from website connection to local MCP and optional hosted publish.
   - Acceptance criteria: one CRM-like workflow can be scanned, reviewed, patched, run locally, and reported end to end.
   - Verification gates: staging E2E script and launch checklist.
2. **Create support traceability and runbooks**
   - Outputs: request ID search, support triage guide, known-limitations page, feedback loop.
   - Acceptance criteria: support can diagnose failed scan/artifact/runtime call from request ID.
   - Verification gates: support drill.
3. **Implement product analytics and activation funnel metrics**
   - Outputs: metrics for website connect, project link, scan, artifact review, local MCP, hosted publish, usage.
   - Acceptance criteria: metrics avoid raw sensitive payloads and show drop-off risks.
   - Verification gates: analytics event tests and privacy review.
4. **Review GTM/security claims**
   - Outputs: beta positioning, pricing hypotheses, launch materials, customer-facing limits.
   - Acceptance criteria: no SOC 2/certification or hosted-safety claims beyond implemented controls.
   - Verification gates: GTM/security copy review.

### E20 — Deferred Post-Beta Expansion

**Target outcome:** Non-beta work is visible but intentionally deferred until beta evidence supports it.

| Field        | Value                                                          |
| ------------ | -------------------------------------------------------------- |
| Phase        | 9 Post-beta expansion                                          |
| Priority     | P2                                                             |
| Status       | Deferred                                                       |
| Source docs  | `01-prd`, `08-data-model`, `10-roadmap`, `11-gtm-monetization` |
| Dependencies | Beta metrics and support patterns                              |

Deferred candidates:

- Multi-user workspaces, roles, SSO/SCIM, and enterprise policy controls.
- Marketplace distribution and public template gallery.
- Advanced compliance evidence exports beyond beta security evidence.
- Multi-workflow orchestration and broad framework customization.
- Homebrew/standalone binary distribution if npm path proves insufficient.
- Team billing, advanced retention controls, and analytics warehouse exports.

## 5. First Vertical Slice

Build smallest useful demo path before broad coverage:

1. Authenticated dashboard shell with website connect.
2. Core schema, ownership/RLS/authz, audit, and redaction tests.
3. CLI login and project link with safe `.khanect/project.json`.
4. Workflow intake for one CRM contact workflow with safe inputs and forbidden actions.
5. Scan lifecycle with mocked extraction/repo evidence, events, and report skeleton.
6. Generate valid simple OpenAPI artifact with lineage.
7. Generate valid simple MCP bundle with tool schema, scopes, side effect, and readiness.
8. Generate patch preview and CLI-safe apply path.
9. Show readiness report with evidence and clear next action.
10. Run local MCP with mock adapter.

Replace mocks in order: Firecrawl extraction → repo signal analysis → browser verification → hosted runtime → billing/usage.

## 6. Verification Gates By Workstream

| Workstream           | Minimum gates                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend/design      | `vp install`, `vp check`, `vp test`, `vp build`, `vp dev apps/web` route smoke for `/`, `/health`, `/dev-shell.json`, accessibility smoke checks, token/status copy review. |
| API/auth             | OpenAPI generation, authz integration tests, error envelope tests, idempotency tests.                                                                                       |
| Data/RLS             | Migration tests, schema lint, cross-tenant SQL/API tests, artifact lineage tests.                                                                                           |
| CLI                  | Command tests, JSON snapshot tests, redaction tests, fixture repo tests.                                                                                                    |
| Worker/scan          | State-machine tests, job lease tests, retry/failure taxonomy fixtures, adapter mocks.                                                                                       |
| OpenAPI/MCP          | Schema validation, golden fixtures, side-effect/scope policy tests, bundle smoke tests.                                                                                     |
| Patch/local runtime  | Dirty-file conflict tests, rollback manifest checks, local MCP mock-client smoke tests.                                                                                     |
| Browser verification | Non-destructive fixture runs, forbidden-action tests, transcript redaction, readiness gate tests.                                                                           |
| Hosted runtime       | Policy gate tests, tenant spoofing tests, rate-limit tests, pause/rollback/revoke tests.                                                                                    |
| Billing/usage        | Stripe webhook signature/idempotency tests, usage aggregation tests, quota/rate-limit tests.                                                                                |
| Security/compliance  | Canary secret scans, SSRF/private IP tests, artifact ACL tests, audit evidence, incident tabletop.                                                                          |
| GTM/beta             | Staging E2E demo, support request-ID drill, claims review, beta launch checklist.                                                                                           |

## 7. Open Questions And Blocked Decisions

| Question                                                           | Impact                                                                 | Owner                   | Needed before           |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------- | ----------------------- |
| Which auth provider/session model ships first?                     | Determines API auth, dashboard session, CLI login, CSRF controls.      | Engineering/Product     | E03/E04 implementation. |
| Which database/provider and migration tool ships first?            | Determines RLS mechanics and migration/test strategy.                  | Engineering             | E02 implementation.     |
| Which queue/job system ships in beta?                              | Determines worker leases, retries, observability, and local dev setup. | Engineering             | E07 implementation.     |
| Which secret manager/KMS is available for beta?                    | Determines `secret_ref` adapter and rotation/revocation controls.      | Engineering/Ops         | E03/E06/E16.            |
| Which browser verification adapter is approved?                    | Determines transcript format, safety model, and CI feasibility.        | Engineering/Security    | E14.                    |
| How much target-site auth is allowed in first beta?                | Affects readiness gates, hosted eligibility, and qualification.        | Product/Security        | E06/E14/E16.            |
| Does first beta include real Stripe billing or gated manual plans? | Affects hosted MCP launch and pricing validation.                      | Product/Ops             | E16/E17.                |
| What exact CRM-like demo app/workflow anchors launch?              | Affects E2E fixtures, GTM assets, and support runbooks.                | Product/GTM/Engineering | E19.                    |

## 8. Explicit Out-Of-Scope For First Beta

These items remain backlog-visible but should not block first vertical slice unless customer discovery changes priority:

- Fully automatic end-to-end app refactors.
- Arbitrary multi-workflow orchestration.
- Destructive production write tests.
- Unsupported framework deep customization.
- Complete SOC 2 compliance or certification claims.
- Enterprise SSO/SCIM and complex team roles.
- Marketplace distribution.
- Universal agent memory or broad agent runtime hosting beyond scoped MCP.

## 9. Backlog Readiness Checklist

Before converting an epic into Taskplane packets, confirm:

- Task has one clear output surface or closely related output set.
- Dependencies fit dependency spine and roadmap phase.
- Acceptance criteria are verifiable from UI/API/CLI/artifact behavior.
- Security/privacy/audit implications are explicit.
- Tests or manual verification gates are named.
- Task does not claim implementation already exists.
- Deferred decisions are captured as blockers/open questions rather than hidden assumptions.

### E01A — Mock-To-Actual Frontend Foundation

**Status:** Planned foundation in code; backend remains unimplemented.

**Source docs:** `docs/05-api-auth-openapi.md`, `docs/openapi/khanect-control-api.yaml`, `docs/08-data-model.md`.

**Outputs:** TanStack Router code route tree, TanStack Query provider, auto logged-in mock auth provider, typed fixtures wrapping `createPreviewShell`, and fetch-wrapper adapters that do not call network.

**Acceptance criteria:** Top-level dashboard tabs keep main-content breadcrumbs and page headers; detail/create/edit placeholder routes resolve through the router; sidebar navigation uses TanStack links while preserving shadcn `SidebarMenuButton` icon + span structure; `/health` and `/dev-shell.json` remain Vite-served.

**Next actualization step:** Replace one fetch-wrapper adapter with a real Control API client once auth/session and workspace endpoints are available.

## 10. Milestone 1 Website Readiness Follow-ups

These bounded follow-ups start after contract/ADR review; they do not claim implementation exists.

| Follow-up                    | Required output                                                                                                      | Boundary                                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| A2 fixture kernel            | `packages/website-readiness` static fixture tests for per-gate verdicts and binary eligibility                       | Implemented and checkpointed as private fixture evidence; it is not product support.                                       |
| API/enum/ID decision         | Approved ADR-005 migration packet and compatibility inventory                                                        | No YAML/source/API change until owner approval.                                                                            |
| Browser evidence             | Named pinned fixture evidence for Playwright engines and Chromium-only Lighthouse                                    | No browser support or Lighthouse-100 claim before evidence.                                                                |
| Metadata upload/redaction    | Visible consent, strict allowlist enforcement, local rejection evidence, redaction tests                             | No raw-source fallback or operational privacy claim.                                                                       |
| License activation           | Ownership/legal review plus `LICENSE`, `NOTICE`, trademark, contributor, third-party, proprietary-boundary artifacts | No Apache repository claim before activation.                                                                              |
| Local assessment/module work | Namespaced profile/assessment/evidence model and local analysis implementation                                       | Preserve existing website/workflow states.                                                                                 |
| Customer-agent handoff work  | Bounded human/machine diagnosis, discovery instructions, desired end state, and rerun verification criteria          | Customer-controlled AI agent owns repository changes; Khanect does not patch/apply, execute remediation, merge, or deploy. |

Out of this milestone: crawler, database/provider selection, OAuth/provider integration, source migration, Website Readiness remote PR implementation, hosted action runtime, repository mutation, merge, deploy, and production mutation. Existing SaaS Action Readiness patch behavior remains separate current/history material. See [Website Readiness contracts](website-readiness/glossary.md) and [ADR register](adr/ADR-005-api-version-and-id-grammar-reconciliation.md).

## Milestone 2 fixture kernel status

`packages/website-readiness` contains checkpointed deterministic `fixture-audit-v1` fixture-kernel code/tests plus internal in-memory and synchronous local filesystem metadata-vault contract tests; all remain private, non-product, and `not_supported`. The filesystem contract requires a trusted caller-supplied pre-existing canonical root, exact owner/mode checks, a single writer, platform refusal when required primitives are unavailable, digest-only filenames, bounded regular-file quarantine, and append-only logical records with no delete API. This is not a public capability, durability, tenancy, authentication, authorization, anonymity, storage, encryption, or security claim. `public-web-v1-local` and any product storage integration remain later work. Existing SaaS Action Readiness backlog/status remains unchanged.

## Milestone 3 source-analysis status

Milestone 3 Slice A adds private `@khanect/source-analysis`, eight minimal offline framework/source fixtures, bounded owner-controlled no-follow filesystem traversal, syntax-only TypeScript AST evidence, generic unknown-JS fallback, path/secret controls, and a separate closed source-analysis report schema version. Milestone 2 schema version 1, fixture goldens, and digests remain unchanged. Source analysis never installs dependencies, loads project plugins/configuration, evaluates source, resolves imports, launches project processes, fetches network content, or verifies runtime behavior. Slice B adds private signed adapter manifests, immutable bootstrap plus explicitly supplied signed local registry updates, exact approval/checksum/capability bindings, injected sandbox execution contracts for approved Node/Python adapters, closed evidence output, and deterministic conformance. Native/OCI execution remains unsupported. Slice C adds deterministic non-applying Postgres/Supabase/Convex persistence proposals, a compatibility-preserving `@khanect/analyzers` bridge, and standalone internal `readiness detect/analyze` CLI previews. None of these surfaces changes public support status or existing SaaS Action Readiness semantics. This evidence is non-product and `not_supported`; it does not prove indexing, ranking, browser behavior, accessibility, security, compliance, or production readiness.

## Milestone 4 diagnosis program

M4 keeps complete free diagnosis outcome inside one gated program: selected-target static evidence only after ADR-020 under ADR-016, broad SEO/AEO/LLM/framework/e-commerce diagnostics, human and customer-agent handoff, and repeatable CLI/MCP/skills. [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) controls boundary: Khanect emits diagnosis; customer-controlled AI agent owns every repository change. Future paid dashboard/monitoring is separate later work, not M4 proof.

1. **M4.0 — Contract alignment:** diagnosis-only contracts, roadmap, and ADR provenance. Documentation only.
2. **M4.1 — Closed evidence contracts:** M4.1b private in-memory machine-record, opaque-reference, rejection, redaction, canonical-digest, and adversarial-test evidence exists. M4.1c adds private internal English-only six-template `human_summary` projection-preview evidence under [ADR-019](adr/ADR-019-m4-1c-trusted-template-projection.md), not complete handoff wording, root exports, or consumer distribution. No handoff enum, arbitrary text/raw target, filesystem temp/export, upload, external-agent call, or live network. M4.1 itself does not persist/manage retention; downstream retention/deletion is outside M4.1.
3. **M4.2 — Static verifier:** selected-target static HTTPS transport/TLS/DNS/redirect/robots/header/HTML metadata and closed evidence under [ADR-020](adr/ADR-020-m4-2-static-verifier-security-profile.md). Exact immutable `validated_runtime_profiles` evidence is required before DNS. No crawler, browser, hosted execution, secure-temp guarantee, arbitrary CI internet, or revision correlation.
4. **M4.3 — Browser-egress proof:** named-platform, browser-wide and Lighthouse-wide deny-by-default evidence. Playwright routing alone does not pass.
5. **M4.4 — Chromium tools:** isolated Chromium, pinned axe-core, and only conditionally Lighthouse. Chromium-only evidence remains partial/non-passing under existing three-engine target.
6. **M4.5 — Diagnostic catalog:** qualified SEO/search, AEO/LLM readability, accessibility, performance, TLS/security-header, framework/platform, and e-commerce observations. No causal outcome or exact-source-file claim.
7. **M4.6 — Customer-agent handoff:** same human/machine findings, with external-agent discovery instructions and rerun criteria; no patches, shell remediation, merge, deploy, or repository write.
8. **M4.7 — Free distribution:** repeatable Website Readiness CLI, read-only MCP, and skills. Preserve existing `detect/analyze` and SaaS behavior; no upload, mutation, or universal-agent claim.
9. **M4.8 — Conditional branches:** crawler remains blocked by proposed/deferred ADR-017; revision correlation remains blocked by deferred ADR-006. Candidate crawler limit of 25 pages/depth 2 is not authority.
10. **M4.9 — Final validation:** adversarial, package, CLI/MCP/skill, and root validation; capability docs remain `not_supported` until later release proof.

M4 implementation gates cannot waive ADR-020 runtime-profile evidence and parser dependency review, unresolved ADR-016 secure-temp/browser/Lighthouse/hosted proof, crawler ADR acceptance, or ADR-006 revision-marker acceptance.
