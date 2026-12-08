# Roadmap

## 1. Roadmap Summary

Khanect Protocol ships by proving one trustworthy, evidence-backed workflow end to end before expanding breadth. The beta path is:

1. build SaaS shell, auth, data, and security baseline,
2. connect a website and local repo through CLI,
3. scan one CRM-like workflow,
4. generate OpenAPI, MCP, generative UI, patch, report, and evidence artifacts,
5. verify safely in browser and assign readiness,
6. run locally through CLI,
7. publish hosted MCP only after security, billing, usage, audit, and policy gates pass,
8. launch beta with support, docs, metrics, and recovery paths.

The roadmap guides sequencing and launch decisions. Detailed story/task breakdown stays in `docs/12-implementation-backlog.md`.

## 2. Roadmap Principles

| Principle                       | Roadmap impact                                                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| One safe vertical slice first   | Optimize for one credible CRM-style workflow from scan to local MCP before broad framework coverage.                                   |
| Local before hosted             | Users must preview artifacts, apply patches, and run MCP locally before hosted publish.                                                |
| Evidence before readiness       | Readiness depends on schemas, source evidence, verification, confidence, and clear blocked reasons.                                    |
| Hosted equals higher bar        | Hosted MCP requires auth scopes, policy gates, audit, usage metering, pause/rollback, and billing controls.                            |
| Security gates are launch gates | No beta launch without tenant isolation, secret redaction, non-destructive verification, support traceability, and incident readiness. |
| Roadmap, not backlog            | Phases define goals, gates, dependencies, metrics, and risks; backlog owns task-level implementation.                                  |

## 3. Canonical Readiness Model

Roadmap phases must use these readiness statuses consistently across dashboard, CLI, API, data model, reports, MCP manifests, and hosted publish gates.

| Status         | Meaning                                                                    | User-facing next action                                       |
| -------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `needs_setup`  | Required repo, auth, safe inputs, or workflow hints are missing.           | Complete setup step shown in dashboard/CLI.                   |
| `blocked`      | Non-retryable issue prevents progress until user/system changes something. | Fix explicit blocker with request ID and recovery path.       |
| `partial`      | Some artifacts or evidence exist, but readiness gates are incomplete.      | Review missing evidence, rerun scan, or add auth/safe inputs. |
| `ready_local`  | Valid artifacts can be inspected, patched, and run locally.                | Preview/apply patch and run local MCP.                        |
| `ready_hosted` | Hosted publish gates pass.                                                 | Publish, monitor, pause, or roll back hosted MCP.             |

## 4. Phase Overview

| Phase | Name                                  | Primary owner/areas                     | Goal                                                                                                          | Exit gate                                                                                                 |
| ----- | ------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 0     | Documentation and foundation          | Product, Eng, Security, Design, GTM     | Align product, architecture, API, data, security, design, GTM, and backlog.                                   | Docs agree on beta story, readiness model, launch gates, and implementation sequence.                     |
| 1     | SaaS shell and data/security baseline | Frontend, Backend, Data, Security       | Authenticated dashboard, API skeleton, data model, ownership, audit foundation.                               | User can sign in, create/connect website, see status, and authorization/RLS checks exist.                 |
| 2     | CLI and project linking               | CLI, Backend, Security                  | Install/login/link repo and expose website/project status without leaking secrets.                            | CLI can authenticate, link local repo, show status, and store safe project metadata.                      |
| 3     | Workflow scan and evidence MVP        | Product, Worker, Backend, Frontend      | Guided workflow intake, scan lifecycle, events, URL/repo evidence, failure states.                            | One CRM-like workflow produces visible scan progress and actionable report skeleton.                      |
| 4     | Artifact generation and reports       | Worker, API, CLI, Design                | Generate validated OpenAPI, MCP bundle, generative UI metadata, patch package, artifact previews, and report. | Artifacts are versioned, downloadable with authz, previewable, and schema-valid or clearly failed.        |
| 5     | Browser verification and readiness    | Worker, Security, Frontend              | Run non-destructive browser verification and compute readiness/confidence.                                    | Reports distinguish `needs_setup`, `blocked`, `partial`, `ready_local`, and `ready_hosted` with evidence. |
| 6     | Local MCP and patch apply             | CLI, Runtime, Developer Experience      | Preview/apply generated patch, run local MCP, inspect tools/logs.                                             | User can run generated tools locally and understand schemas, responses, and logs.                         |
| 7     | Hosted MCP, billing, usage, audit     | Runtime, Backend, Security, Billing/Ops | Publish/pause/rollback hosted MCP with scopes, policy gates, metering, billing, and audit.                    | Hosted calls are gated, metered, auditable, rate-limited, pausable, and plan-controlled.                  |
| 8     | Beta launch readiness                 | Product, Eng, Security, Support, GTM    | Prepare external beta with docs, onboarding, analytics, support, security review, and feedback loop.          | Launch gates pass and beta story repeats in staging/production-like conditions.                           |
| 9     | Post-beta expansion                   | Product, Platform, Sales/CS             | Expand integrations, teams, enterprise controls, marketplace, and compliance evidence.                        | Expansion decisions are driven by beta metrics and support patterns.                                      |

### 4.1 Official MCP And CLI Implementation Track

This track refines the roadmap for standards-aligned MCP and CLI work. It is based on the current official MCP specification and SDK docs, OpenCLI specification, CLI Guidelines, npm package `bin` behavior, and Node process I/O guidance. The track does not replace the product roadmap phases above; it defines the implementation spine needed for Khanect to move from mock-first local behavior to official local and hosted MCP/CLI behavior.

| Track phase | Name                                      | Why it exists                                                                                                                                | Exit gate                                                                                                                                        |
| ----------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1           | Contract reconciliation                   | Current docs, CLI copy, generated MCP schemas, and runtime envelopes need one source of truth before protocol work.                          | CLI commands, readiness vocabulary, MCP envelope statuses, and local/hosted scope are consistent across code, docs, tests, and UI copy.          |
| 2           | Machine-readable CLI contract             | OpenCLI describes command/options/arguments/exit codes for humans, scripts, and agents.                                                      | `khanect opencli` emits a valid root OpenCLI description for implemented commands, and docs distinguish implemented commands from future ones.   |
| 3           | Production-grade CLI foundation           | The CLI must move beyond mock auth/linking before remote project, scan, and hosted operations are trustworthy.                               | CLI has real auth/session storage, remote project/website linking, improved `doctor`, stable JSON output, documented exit codes, and redaction.  |
| 4           | MCP bundle contract hardening             | Generated bundles must map cleanly onto MCP tools/resources/prompts and avoid schema drift between generator/runtime/docs.                   | Bundle schema includes canonical tool output, side-effect annotations, resources, prompts where useful, scopes, readiness, lineage, and policy.  |
| 5           | Official local MCP server                 | Local MCP should be a spec-compatible server, not only an internal bundle invoker.                                                           | `khanect mcp run` starts an SDK-backed stdio MCP server, supports tools/list and tools/call, and works with MCP Inspector.                       |
| 6           | MCP resources, prompts, and validation    | Khanect artifacts and reports are valuable agent context and should be exposed as MCP resources/prompts, not only tools.                     | OpenAPI, MCP bundle metadata, readiness reports, evidence summaries, and workflow prompt templates are available through official MCP surfaces.  |
| 7           | Hosted MCP runtime and authorization      | Hosted MCP requires HTTP transport, OAuth resource-server behavior, audience validation, tenant isolation, scopes, policy, usage, and audit. | Hosted runtime uses Streamable HTTP, validates audience-bound tokens, blocks token passthrough, enforces policies, and emits audit/usage events. |
| 8           | Release hardening and compatibility gates | Official behavior needs repeatable validation before launch claims.                                                                          | MCP Inspector smoke, CLI contract tests, local-to-hosted E2E tests, security review, docs, runbooks, and launch gates pass.                      |

**Official reference anchors**

- MCP protocol/schema source of truth: `https://modelcontextprotocol.io/specification/2025-11-25/basic` and `https://modelcontextprotocol.io/specification/2025-11-25/schema`.
- MCP authorization for hosted HTTP servers: `https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization`.
- MCP debugging/Inspector: `https://modelcontextprotocol.io/docs/tools/debugging`.
- MCP TypeScript SDK and transports: `https://ts.sdk.modelcontextprotocol.io/`.
- OpenCLI command contract format: `https://opencli.org/`.
- CLI behavior guidance: `https://clig.dev/`.
- npm executable package wiring: `https://docs.npmjs.com/files/package.json/`.
- Node CLI process I/O and exit behavior: `https://nodejs.org/api/process.html`.

**Current implementation note**

- Phase 2 has started locally: `@khanect/cli-core` exposes `khanect opencli` as a raw OpenCLI JSON description for implemented mock-first commands. This is a contract seed, not a claim that the broader CLI matrix is implemented.
- Phase 5 has started locally: `@khanect/mcp-server` wraps the official TypeScript MCP SDK, exposes `tools/list` and `tools/call` over stdio, and `khanect mcp run --bundle <file>` starts that local server. MCP Inspector validation and broader client compatibility remain follow-up work.
- Phase 7 has not started: hosted MCP remains a control-plane mock with placeholder endpoint behavior, not a production Streamable HTTP MCP runtime.

## 5. Phase Details

### Phase 0: Documentation And Foundation

**Goal:** Make implementation unambiguous enough to start without product or security drift.

**Deliverables**

- PRD, TRD, architecture, CLI, API/auth/OpenAPI, MCP/generative UI, design system, data model, security/compliance, GTM, and backlog docs.
- Agreed readiness vocabulary and launch definition.
- Initial repo/tooling decision, including JavaScript/TypeScript Vite+ (`vp`) usage and native Python tooling where applicable.
- Implemented Vite+ JavaScript/TypeScript workspace foundation with mock-first app/package scaffolds, Vite+/Vitest smoke tests, root `vp install`/`vp check`/`vp test`/`vp build` gates, `vp dev apps/web` route smoke for `/`, `/health`, and `/dev-shell.json`, and a Vite React web dashboard preview.
- Beta story definition: website connection → workflow scan → artifacts → local MCP → optional hosted MCP.

**Dependencies**

- Product scope and non-goals agreed.
- Security posture reviewed for prohibited certification claims and hosted MCP risk.

**Exit criteria**

- Docs `01`-`12` align on phase sequence, readiness statuses, beta assumptions, and launch gates.
- Open questions are known and do not block first vertical slice.
- Backlog references roadmap phases without replacing roadmap judgment.

**Metrics**

- Docs reviewed and internally cross-linked.
- Zero known contradictions across readiness, launch gates, and implementation sequence.

**Risks**

- Over-planning delays vertical slice. Mitigate by starting Phase 1 once core gates are explicit.

### Phase 1: Core SaaS Shell And Data/Security Baseline

**Goal:** Establish authenticated control plane and safe persistence before scans or runtimes depend on it.

**Deliverables**

- FastAPI/control API skeleton and React dashboard shell using design system patterns.
- Supabase/Postgres schema baseline for users, projects, websites, repositories, workflows, scans, artifacts, MCP servers, usage events, billing accounts, and audit logs.
- User auth with email/GitHub/Google or selected provider.
- Website/project CRUD, website connection status, readiness summary shell.
- RLS/object-level authorization checks, audit log foundation, request IDs, redaction rules.
- API docs/OpenAPI for control-plane resources.

**Dependencies**

- Phase 0 data model, API, design, and security decisions.
- Auth provider and database/RLS provider selected.

**Exit criteria**

- User can sign in, create/connect website, and see `needs_setup`, `connected`, `scan_ready`, or `blocked` setup state.
- API rejects cross-tenant access in tests.
- Audit logs record auth and website/project actions.
- Dashboard shell follows design tokens and status language.

**Metrics**

- Time to first connected website.
- API authz test pass rate.
- Dashboard error rate.

**Risks**

- Auth/RLS provider uncertainty blocks later work. Mitigate with thin provider abstraction and explicit beta choice.
- Dashboard may overbuild. Keep UI focused on website, workflow, scan, report, artifact, and MCP paths.

### Phase 2: CLI And Project Linking

**Goal:** Let users connect local repo context safely and prepare local-first developer workflow.

**Deliverables**

- CLI install, `khanect version`, `doctor`, `login`, `logout`, `whoami`.
- `khanect project link`, `.khanect/project.json`, unlink behavior, and repo fingerprinting.
- `khanect website connect/status` and machine-readable JSON output.
- Basic stack detection and local metadata capture without storing source code or secrets.
- CLI audit/telemetry events and redacted errors with request IDs.

**Dependencies**

- Phase 1 auth/session/device flow and website/project resources.
- CLI security rules for config, token storage, and non-interactive flags.

**Exit criteria**

- User can authenticate CLI and link local repo to Khanect website.
- CLI can show website/project/readiness status.
- No raw secrets are written to project config or logs.
- Mutating commands require confirmation or documented CI flag.

**Metrics**

- Time to CLI login.
- Project link success rate.
- CLI error recovery rate.

**Risks**

- Local environment variance causes failed installs. Mitigate with `doctor`, clear exit codes, and troubleshooting docs.

### Phase 3: Workflow Scan And Evidence MVP

**Goal:** Capture one workflow, run scan lifecycle, and collect enough evidence for artifact generation.

**Deliverables**

- Workflow intake for goal, safe test inputs, forbidden actions, auth requirements, and success signal.
- Scan create/status/log/report commands and dashboard screens.
- Worker job lifecycle, leasing/retry basics, scan events, stage progress.
- Firecrawl or selected URL extraction, route/API/auth/form analysis, repo analysis, and evidence references.
- Failure taxonomy for auth blocked, unsupported stack, extraction failed, repo missing, transient errors.

**Dependencies**

- Phase 1 persisted workflow/scan/event resources.
- Phase 2 linked repo metadata.
- Safe crawling/SSRF controls and consent UX.

**Exit criteria**

- User can scan one CRM-style workflow.
- Scan stages are visible in dashboard and CLI.
- Evidence refs are stored and linked to report shell.
- Failures show actionable `needs_setup` or `blocked` states, not generic errors.

**Metrics**

- Time to first workflow scan.
- Scan completion rate.
- Stage failure distribution.
- Failure recovery rate.

**Risks**

- Framework/repo coverage too broad. Mitigate by declaring narrow beta stack and returning unsupported-stack guidance.
- Target auth gaps block evidence. Mitigate with explicit auth wrapper requirements and setup states.

### Phase 4: Artifact Generation And Reports

**Goal:** Convert evidence into reviewable, versioned artifacts without requiring hosted runtime.

**Deliverables**

- OpenAPI generation with validation and `x-khanect` metadata.
- MCP bundle/tool manifest with side-effect model, strict schemas, output envelopes, and generative UI metadata.
- Patch package with preview, generated file boundaries, and reversibility metadata.
- Artifact registry, immutable versions, authorized downloads, preview UI, CLI artifact commands.
- Executive and technical report sections with evidence, confidence, blockers, and next actions.

**Dependencies**

- Phase 3 scan evidence and workflow mapping.
- API/auth/OpenAPI contracts and MCP/generative UI schemas.
- Artifact storage and authorization checks from data/security baseline.

**Exit criteria**

- Scan produces OpenAPI, MCP, generative UI, patch, and report artifacts or clear failure artifacts.
- OpenAPI and MCP validate before any `ready_local` claim.
- Artifact downloads require ownership and short-lived access where needed.
- CLI can list and preview artifacts.

**Current implementation note**

- Mock-first packages now expose readiness report artifact payloads and metadata-only previews for OpenAPI specs, MCP bundles, generative UI examples, readiness reports, and fallback artifact types.
- Control API mock routes expose same-tenant `GET /scans/:id/readiness`, `GET /scans/:id/report`, and artifact preview/download behavior; durable report persistence and signed download URLs remain future storage work.

**Metrics**

- Schema validation pass rate.
- Artifact generation success rate.
- Patch preview-to-apply rate.
- Report usefulness/support deflection signals.

**Risks**

- Plausible but wrong artifacts reduce trust. Mitigate with evidence links, validation, confidence, and human preview.
- Tool bloat harms agent use. Mitigate with workflow-level tools and excluded-candidate reporting.

### Phase 5: Browser Verification And Readiness

**Goal:** Use safe browser verification to prove or explain readiness before local/hosted runtime decisions.

**Deliverables**

- Browser-use or selected verification engine integration.
- Non-destructive verification scripts, safe synthetic inputs, forbidden action enforcement.
- Retry engine for transient failures and confidence scoring.
- Readiness computation using canonical statuses.
- Verification transcript, screenshot/DOM evidence where safe, report updates, and next-action guidance.

**Dependencies**

- Phase 4 generated artifacts and report shell.
- Security controls for non-destructive verification, SSRF prevention, secrets, consent, and redaction.

**Exit criteria**

- `ready_local` requires valid OpenAPI/MCP, evidence, and patch preview where applicable.
- `ready_hosted` requires safe verification pass or explicit approved exception plus auth scopes, policy, audit, and hosted config gates.
- `blocked` and `partial` include clear reason and user/system action.
- Verification evidence is sanitized and traceable.

**Current implementation note**

- Deterministic readiness scoring exists for local mock evidence and uses scan completion, OpenAPI validation, MCP validation, generative UI validation, and verification-transcript/event evidence gates.
- Reports redact raw scan event messages and include confidence labels, blockers, warnings, next actions, artifact refs, and generated local commands; real browser verification and hosted readiness enforcement remain later-phase work.

**Metrics**

- Verification pass rate.
- Readiness distribution by status.
- Retry success rate.
- False-ready/false-blocked issues from support review.

**Risks**

- Verification mutates production data. Mitigate by blocking destructive actions, requiring safe inputs, and preserving local-first path.
- Model uncertainty confused with deterministic failure. Mitigate with report taxonomy and confidence labels.

### Phase 6: Local MCP Runtime And Patch Apply

**Goal:** Let developers safely install, inspect, and run generated MCP locally before hosted publish.

**Deliverables**

- `khanect patch preview/apply` with confirmation and conflict detection.
- `khanect mcp call` and `khanect mcp tools` for generated bundle.
- Local runtime logs, schemas, responses, and sample CRM workflow tool.
- Agent-native CLI output for local clients.
- Recovery guidance for patch conflicts and local MCP errors.

**Dependencies**

- Phase 4 patch/MCP artifacts.
- Phase 5 `ready_local` status or explicit partial warning path.
- CLI command surface and local config from Phase 2.

**Exit criteria**

- User can preview generated patch, apply with confirmation, run local MCP, list tools, and call generated tool in local client.
- Local logs and reports do not expose secrets.
- Patch conflict states are actionable and reversible.

**Metrics**

- Time to first local MCP run.
- Local tool call success rate.
- Patch apply failure/recovery rate.
- Developer activation rate.

**Risks**

- Local file changes conflict with generated patches. Mitigate with preview hashes, conflict detection, and rerun guidance.
- Local MCP client compatibility varies. Mitigate with strict manifests and documented examples.

### Phase 7: Hosted MCP, Billing, Usage, And Audit

**Goal:** Offer hosted runtime only when safety, policy, billing, and observability can support it.

**Deliverables**

- Hosted MCP runtime and control API for publish, status, pause, rollback, revoke/archive.
- Runtime isolation, scoped target auth wrapper, policy gate, confirmation rules, rate limits, and redacted logs.
- Usage events for hosted calls, latency, success/failure, rate limits, billing units.
- Stripe checkout/portal/webhooks or selected billing path; plan controls for hosted access, scans, artifacts, retention, and support.
- Usage dashboard, audit page, support traceability with request IDs.

**Dependencies**

- Phase 5 `ready_hosted` gate.
- Phase 6 validated local runtime path.
- Security controls for scopes, secrets, audit, target auth rotation/revocation, and runtime isolation.
- Billing plan/rate-limit decisions.

**Exit criteria**

- Verified workflow can publish hosted MCP only when hosted gates pass.
- Hosted tool calls enforce tenant, scopes, readiness, input schema, side-effect policy, confirmation, and rate limits before target access.
- Calls emit usage and audit events without raw sensitive inputs.
- User can pause and roll back hosted runtime.
- Billing plan controls hosted access and usage visibility.

**Metrics**

- Hosted publish conversion.
- Hosted MCP call volume, latency, success/failure rate.
- Agent action failure rate.
- Billing usage accuracy and webhook processing success.

**Risks**

- Hosted runtime expands operational/security blast radius. Mitigate with separate runtime plane, kill switches, policy gates, and local-only fallback.
- Billing introduces trust issues. Mitigate with transparent usage dashboard and idempotent webhooks.

### Phase 8: Beta Launch Readiness

**Goal:** Launch external beta only when product, security, support, docs, analytics, and GTM gates pass.

**Deliverables**

- Onboarding docs, CLI install docs, example CRM workflow, troubleshooting, and support workflows.
- Analytics instrumentation for activation, readiness, local MCP, hosted publish, usage, and failure recovery.
- Security review, acceptance tests, incident runbook, vendor/data inventory, contact path.
- Beta feedback loop, support triage process, request ID search, known-limitations page.
- GTM launch materials aligned with local-first and hosted-gated claims.

**Current implementation note**

- Mock-first control API exposes same-tenant activation analytics, funnel summaries, and redacted audit event listing from scan events, hosted usage mocks, and audit sink records. Dashboard view-model contracts render activation metrics, readiness distribution, request-ID support traces, audit filters, and a beta launch checklist without raw sensitive payloads.
- TP-020 adds a typed final release audit model in `@khanect/readiness`; TP-021 supersedes skipped TP-016 with tested mock-first patch packaging/local apply safety. The `patch_apply_safety` gate in the final release audit now reports `passed` (see `packages/readiness/src/index.ts` `defaultReleaseAuditGates()`). Current launch decision remains `not_release_ready` because hosted production controls, browser/SSRF sandboxing, support/contact readiness, and owner sign-off remain incomplete.
- Production analytics warehouse, real support contact/rota, immutable audit storage, public beta demo app selection, hosted runtime production isolation, and browser/SSRF sandboxing remain deferred launch-readiness decisions.

**Dependencies**

- Phases 1-7 exit gates.
- Security launch gates and docs readiness.
- Support and billing operations ready for external users.

**Exit criteria**

- First external users can connect apps, scan supported workflow, run local MCP, and optionally publish hosted MCP safely.
- Time to first local MCP and active connected workflows are measured.
- High-risk failure modes have user-facing recovery paths.
- Security, artifacts, hosted runtime, billing/usage, support traceability, and docs readiness gates pass.

**Metrics**

- Active connected workflows (`ready_local` or `ready_hosted` with successful local/hosted call).
- Time to first connected website, scan, readiness report, and local MCP run.
- Free-to-Pro or hosted publish conversion where enabled.
- Support tickets by failure taxonomy.

**Risks**

- Launch claims exceed readiness. Mitigate by avoiding unapproved certification claims and stating beta constraints.
- Support cannot diagnose failures. Mitigate with request IDs, audit logs, and support runbooks.

## 6. Dependency Map

| Dependency                           | Unblocks                              | Gate                                                       |
| ------------------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| Product scope and beta story         | All phases                            | Docs agree one CRM-like vertical slice is beta proof.      |
| Auth/provider and RLS baseline       | CLI, scans, artifacts, hosted runtime | Cross-tenant tests pass; ownership checks enforced.        |
| Website/project resources            | CLI linking and workflow intake       | Website state visible and actionable.                      |
| CLI auth and project link            | Repo analysis, local MCP, patch apply | No secrets in project config; CLI status works.            |
| Scan evidence and events             | Artifact generation and reports       | Evidence refs persisted with stage/failure taxonomy.       |
| OpenAPI/MCP validation               | Readiness and local MCP               | Invalid schemas cannot become `ready_local`.               |
| Non-destructive browser verification | `ready_hosted` and beta trust         | Verification evidence recorded and unsafe actions blocked. |
| `ready_local` artifacts              | Local MCP runtime                     | Patch preview/apply and local run work.                    |
| Policy/audit/usage/billing controls  | Hosted MCP                            | Hosted publish blocked until controls pass.                |
| Support docs and request IDs         | Beta launch                           | Support can trace and recover user failures.               |

## 7. Readiness Gate Matrix

| Gate                          | `needs_setup`      | `blocked`            | `partial`       | `ready_local`                                         | `ready_hosted`                                               |
| ----------------------------- | ------------------ | -------------------- | --------------- | ----------------------------------------------------- | ------------------------------------------------------------ |
| Required setup present        | No                 | Maybe                | Yes             | Yes                                                   | Yes                                                          |
| Valid OpenAPI                 | No                 | Maybe                | Maybe           | Required                                              | Required                                                     |
| Valid MCP bundle              | No                 | Maybe                | Maybe           | Required                                              | Required                                                     |
| Evidence refs                 | Missing/incomplete | Blocker evidence     | Partial         | Required                                              | Required                                                     |
| Patch preview if patch exists | Not available      | Maybe blocked        | Maybe           | Required; local TP-021 preview/apply safety available | Required before hosted claims; local TP-021 safety available |
| Safe verification             | Not run            | Failed/blocked       | Partial         | Preferred                                             | Required or approved exception                               |
| Auth scope model              | Missing if needed  | Failed if unsafe     | Partial         | Required if auth needed                               | Required                                                     |
| Policy gate                   | Not ready          | Blocks unsafe action | Partial warning | Local warning acceptable                              | Required                                                     |
| Audit logging                 | Basic setup        | Block reason logged  | Partial         | Warning acceptable                                    | Required                                                     |
| Hosted runtime config         | Not needed         | Not allowed          | Not complete    | Not required                                          | Required                                                     |
| Usage/billing controls        | Not needed         | Not allowed          | Not complete    | Not required                                          | Required when hosted/billing enabled                         |

## 8. Beta Launch Gates

| Gate area             | Required before beta                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Product path          | User can repeat website → workflow scan → artifacts → local MCP → optional hosted MCP story.                                 |
| Security              | Auth works with revocation; RLS/ownership tests pass; secrets encrypted/redacted; consent captured; incident runbook exists. |
| Artifacts             | OpenAPI/MCP/patch/report artifacts are versioned, validated, authorized, and evidence-linked.                                |
| Verification          | Browser verification is non-destructive by default and explains blocked/partial states.                                      |
| Hosted runtime        | Publish requires `ready_hosted`; pause/rollback/revoke work; policy gate blocks unsafe actions.                              |
| Billing/usage         | Hosted access is plan-controlled; usage is visible; Stripe/webhooks or selected billing path process idempotently.           |
| Observability/support | Request IDs, logs, audit events, and support workflow can trace user failures without exposing secrets.                      |
| Docs/onboarding       | CLI install, local MCP, artifact preview, hosted publish, troubleshooting, and known limits are documented.                  |
| GTM claims            | Marketing avoids SOC2/HIPAA/PCI/ISO claims until certified and presents beta constraints clearly.                            |

## 9. Metrics By Stage

| Metric                               | Used by         | Target meaning                                                                                   |
| ------------------------------------ | --------------- | ------------------------------------------------------------------------------------------------ |
| Active connected workflows           | Product/GTM     | North-star: workflows at `ready_local`/`ready_hosted` with successful local or hosted tool call. |
| Time to first connected website      | Product/Design  | Onboarding friction.                                                                             |
| Time to first workflow scan          | Product/Worker  | Whether next action is clear.                                                                    |
| Time to first readiness report       | Worker/Product  | Core product time-to-value.                                                                      |
| Time to first local MCP run          | CLI/DevEx       | Developer activation.                                                                            |
| Workflow scan completion rate        | Worker/Product  | Pipeline reliability and setup quality.                                                          |
| Schema validation pass rate          | Worker/API      | OpenAPI/MCP generation quality.                                                                  |
| Verification pass rate               | Worker/Security | Safety and evidence quality.                                                                     |
| Readiness distribution               | Product/Support | Where users get stuck: setup, blocked, partial, local, hosted.                                   |
| Patch preview-to-apply rate          | CLI/DevEx       | Trust in generated changes.                                                                      |
| Hosted publish conversion            | Billing/GTM     | Local-to-paid conversion.                                                                        |
| Hosted MCP call success/failure rate | Runtime/Ops     | Runtime reliability.                                                                             |
| Usage expansion per website          | GTM/Billing     | Retention and monetization.                                                                      |
| Support tickets by failure taxonomy  | Support/Product | Recovery gaps and docs gaps.                                                                     |

## 10. Roadmap Risk Register

| Risk                                        | Impact                          | Mitigation                                                                            | Watch metric/gate                                    |
| ------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Generated artifacts are plausible but wrong | Trust loss and unsafe tools     | Validation, evidence refs, browser verification, human preview, confidence labels.    | Schema validation pass rate; verification pass rate. |
| Tool bloat makes agents unreliable          | Poor agent outcomes             | Generate workflow-level tools and suppress unrelated endpoints.                       | Tool selection quality; support feedback.            |
| Verification mutates production data        | High safety/security incident   | Safe inputs, forbidden action intake, non-destructive defaults, policy gates.         | Security tests; unsafe action blocks.                |
| Repo/framework coverage too broad           | Delays and noisy failures       | Start narrow, detect unsupported stacks, document beta limits.                        | Unsupported stack rate.                              |
| Hosted runtime ships before controls        | Security, billing, ops risk     | Block hosted behind `ready_hosted`, policy, audit, usage, pause/rollback.             | Hosted launch gates.                                 |
| Billing usage inaccurate                    | Customer trust and revenue risk | Idempotent usage events/webhooks, visible usage dashboard, audit trail.               | Usage reconciliation and webhook success.            |
| Setup too complex                           | Activation drop-off             | Guided templates, CLI doctor, clear `needs_setup`, local-first path.                  | Time to first scan/local MCP; setup blockers.        |
| Support lacks traceability                  | Slow beta recovery              | Request IDs, audit logs, support runbook, failure taxonomy.                           | Support ticket resolution time.                      |
| Claims exceed readiness                     | Compliance/trust risk           | Avoid certification claims and hosted production promises before gates/certification. | GTM review gate.                                     |

## 11. Backlog Relationship

`docs/12-implementation-backlog.md` owns specific implementation epics and tasks. This roadmap owns sequencing, dependencies, acceptance gates, risk management, and launch decisions.

Use backlog items to execute each phase, but do not treat backlog completion alone as launch readiness. A phase exits only when its roadmap gates pass.

## 12. Post-Beta Expansion

Post-beta work should be metric-driven and start only after beta data shows where trust, activation, and usage concentrate.

| Expansion area                  | Trigger                                                                 | Examples                                                             |
| ------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| IDE-agent integrations          | Local MCP usage is healthy and support load is manageable.              | Cursor/Claude/other client setup, IDE workflow templates.            |
| Team workspaces                 | Multiple users/accounts request shared governance.                      | Roles, workspace members, team audit views.                          |
| Enterprise controls             | Larger customers require governance.                                    | SSO, SCIM, advanced RBAC, longer retention, security questionnaires. |
| Sandboxed mutation verification | Non-destructive beta path proves insufficient for high-value workflows. | Isolated test envs, synthetic data fixtures, approval workflows.     |
| Broader workflow autodiscovery  | CRM-like vertical slice metrics are strong.                             | More frameworks, more workflow templates, route clustering.          |
| MCP marketplace/distribution    | Hosted runtimes show repeatable value.                                  | Public/private tool catalogs, version channels.                      |
| Compliance evidence exports     | Sales/support repeatedly need artifacts.                                | SOC2-ready evidence exports without claiming certification.          |
| Advanced analytics              | Customers need outcome reporting.                                       | Agent outcome analytics, ROI reporting, workflow health scores.      |

## 13. Open Sequencing Questions

1. Which exact CRM-like workflow is canonical for beta proof?
2. Which auth provider, database/RLS provider, queue, object storage, and observability stack ship first?
3. Which minimum evidence threshold qualifies `ready_local` versus `ready_hosted`?
4. Which hosted MCP transport and scoped auth mechanism ship in beta?
5. Which plan limits apply to scans, artifacts, hosted calls, retention, and support?
6. Which side effects are fully blocked in beta even with confirmation?
7. Which support contact and incident response path is public at beta launch?

## 14. Milestone 1 — Website Readiness Contract Overlay

**Naming disambiguation:** This **Milestone 1 / contract overlay** precedes implementation of Website Readiness. It is distinct from existing product-roadmap **Phase 1 / SaaS shell** history and does not relabel that work. `public-web-v1` is contract-only target, not public/shipped release. Full lifecycle launch gate remains controlling.

### Deliverables and gate

Before Website Readiness implementation, complete and review five target contracts:

- [Glossary](website-readiness/glossary.md)
- [Claims policy](website-readiness/claims-policy.md)
- [Public web v1](website-readiness/public-web-v1.md)
- [Capability matrix](website-readiness/capability-matrix.md)
- [Validation contract](website-readiness/validation-contract.md)

Then use these ADRs as decision authority:

1. [ADR-001](adr/ADR-001-open-core-license-and-proprietary-boundary.md)
2. [ADR-002](adr/ADR-002-module-namespace-and-action-readiness-compatibility.md)
3. [ADR-003](adr/ADR-003-score-and-mandatory-gate-semantics.md)
4. [ADR-004](adr/ADR-004-full-versus-local-readiness-profiles.md)
5. [ADR-005](adr/ADR-005-api-version-and-id-grammar-reconciliation.md)
6. [ADR-006](adr/ADR-006-source-and-deployment-revision-marker.md)
7. [ADR-007](adr/ADR-007-mixed-runtime-adapter-manifest-and-signing.md)
8. [ADR-008](adr/ADR-008-browser-adapter-reference-engine.md)
9. [ADR-009](adr/ADR-009-customer-persistence-proposal-boundary.md)
10. [ADR-010](adr/ADR-010-local-branch-patch-and-remote-pr-states.md)
11. [ADR-011](adr/ADR-011-provider-credential-locality-and-broker.md)
12. [ADR-012](adr/ADR-012-log-retention-and-redaction.md)
13. [ADR-013](adr/ADR-013-control-plane-storage-ports-and-decision-trigger.md)
14. [ADR-014](adr/ADR-014-agent-skill-adapter-support-matrix.md)
15. [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md)
16. [ADR-016](adr/ADR-016-bounded-public-deployment-verifier-security.md) — remaining secure-temp/browser/Lighthouse/hosted/expansion scope proposed/deferred; ADR-020 controls M4.2 static scope
17. [ADR-017](adr/ADR-017-bounded-public-crawl-scope.md) — proposed/deferred
18. [ADR-018](adr/ADR-018-m4-1-private-handoff-record-boundary.md)
19. [ADR-019](adr/ADR-019-m4-1c-trusted-template-projection.md)
20. [ADR-020](adr/ADR-020-m4-2-static-verifier-security-profile.md) — accepted M4.2 static-policy boundary

Exit gate: no contradiction with current mock-first history; Website Readiness remains separate from SaaS Action Readiness; accepted boundaries and deferred decisions are explicit; no public/release claim without later full lifecycle proof. This overlay does not authorize crawler, database/provider selection, OAuth, source migration, remote PR, hosted action runtime, or deployment.

## 15. Milestone 4 — Website Readiness diagnosis program

Milestone 4 is one sequential program, not an implementation claim. [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) controls its product boundary: Khanect diagnoses and emits human/machine customer-agent handoffs; customer-controlled AI agent owns repository changes. Existing SaaS Action Readiness patch/MCP behavior remains separate historical/current product material.

| Gate | Planned outcome                                                                                                                                                 | Hard boundary                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M4.0 | Align diagnosis-only contracts, roadmap, ADR provenance, and deferred decisions.                                                                                | Documentation only; no runtime implementation.                                                                                                                                                                                                                                                                                                                                                                                                          |
| M4.1 | Closed private in-memory machine records, redaction, rejection, and base projection-preview evidence.                                                           | M4.1b private machine-record and M4.1c private internal English-only six-template `human_summary` projection-preview evidence exist. This is not complete handoff wording, root export, consumer API, or delivery. No handoff enum, arbitrary text/raw target, filesystem temp/export, upload, external-agent call, live network, or repository mutation. M4.1 itself does not persist/manage retention; downstream retention/deletion is outside M4.1. |
| M4.2 | Selected-target static verifier: bounded HTTPS transport/TLS/DNS/redirect/robots/header/HTML metadata and closed static evidence.                               | ADR-020 controls M4.2 implementation and deterministic validation. Static evidence only; no crawler, arbitrary CI internet, browser, hosted execution, secure-temp guarantee, or revision correlation. ADR-016 remaining scope stays deferred. Runtime rejects before DNS unless immutable `validated_runtime_profiles` exact evidence authorizes its tuple.                                                                                            |
| M4.3 | Named-platform browser and Lighthouse egress proof.                                                                                                             | Browser-wide deny-by-default architecture must be proven; route interception alone is insufficient.                                                                                                                                                                                                                                                                                                                                                     |
| M4.4 | Isolated Chromium with pinned axe-core and, only if same egress proof holds, Lighthouse.                                                                        | Chromium-only evidence remains partial; affected current three-engine gates stay `unknown`/non-passing.                                                                                                                                                                                                                                                                                                                                                 |
| M4.5 | Qualified diagnostic catalog: SEO/search, AEO/LLM readability, accessibility, performance, TLS/security headers, framework/platform, and e-commerce indicators. | Observations and likely impact only; no exact source-file, ranking, citation, traffic, conversion, WCAG, security, or compliance claim.                                                                                                                                                                                                                                                                                                                 |
| M4.6 | Same canonical human report and machine-readable customer-agent handoff.                                                                                        | No patch, shell remediation, merge, deploy, or customer-repository write.                                                                                                                                                                                                                                                                                                                                                                               |
| M4.7 | Free repeatable Website Readiness CLI, read-only MCP tools, and skills.                                                                                         | No account requirement is planned; no mutation, upload, paid-monitoring start, or universal-client claim.                                                                                                                                                                                                                                                                                                                                               |
| M4.8 | Conditional crawler and revision branches.                                                                                                                      | Crawler blocked pending ADR-017; revision matching blocked pending ADR-006. No dormant flags/interfaces.                                                                                                                                                                                                                                                                                                                                                |
| M4.9 | Adversarial/package/root validation and truthful evidence documentation.                                                                                        | `not_supported` persists until later executable release gate.                                                                                                                                                                                                                                                                                                                                                                                           |

Future paid dashboard/monitoring may reuse only approved redacted diagnostic contracts. Its authorization, ownership/consent, hosted egress, storage, retention/deletion, scheduling, alerts, billing, tenant isolation, and release decisions are later work; M4 does not implement or prove them.
