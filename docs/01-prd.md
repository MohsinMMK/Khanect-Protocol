# Product Requirements Document

## 1. Product Summary

**Product name:** Khanect  
**Category:** AI-agent readiness platform for SaaS products  
**Primary customer:** SaaS founders and small product engineering teams  
**Primary promise:** Turn existing SaaS workflows into safe, testable, agent-usable OpenAPI and MCP tool infrastructure without forcing the team to manually redesign every workflow.

Khanect helps SaaS teams make their products usable by AI agents. It connects to a SaaS website and repository, scans one workflow at a time, infers the relevant UI/API/auth/data patterns, generates agent-facing artifacts, verifies them safely, and reports readiness with concrete evidence.

The beta product focuses on one high-value loop:

1. connect a SaaS app,
2. describe one business workflow,
3. scan website and repo evidence,
4. generate OpenAPI + MCP + installable patch artifacts,
5. verify the workflow safely,
6. run the MCP server locally,
7. optionally publish hosted MCP with analytics and billing.

Khanect is not a chatbot builder. It is infrastructure for making existing SaaS actions discoverable, permissioned, observable, and safe for external AI agents.

## 2. Product Vision

AI agents are becoming a new customer interface for SaaS. For agents to use a SaaS product reliably, they need more than browser access. They need:

- clear machine-readable actions,
- safe authentication and authorization boundaries,
- small tool surfaces with meaningful names,
- predictable input/output schemas,
- readiness evidence,
- non-destructive verification,
- domain-specific UI hints for human review,
- usage and outcome analytics.

Khanect should become the fastest path from "our app works for humans" to "our app is safe and useful for agents."

The long-term product direction is an agent-readiness control plane:

- discovery of workflows hidden in UI and source code,
- generation of API and MCP contracts,
- local-first developer validation,
- hosted agent runtime,
- governance, scopes, audit, and billing,
- continuous readiness checks as the app changes.

## 3. Primary Personas

### 3.1 SaaS Founder / Technical Founder

**Profile**

- Runs a B2B SaaS product with real workflows behind logged-in UI.
- Wants AI agents to create, update, retrieve, or summarize business records.
- Has limited time to hand-build OpenAPI, MCP, auth wrappers, and analytics.
- Needs confidence before exposing customer workflows to agent traffic.

**Goals**

- Launch an agent-ready version of core workflows quickly.
- Avoid risky manual API/MCP work.
- Understand which workflows are ready and which are blocked.
- Show customers that the product can work with modern AI tools.

**Pain points**

- Public API coverage is incomplete or stale.
- Authentication is session-oriented, not delegation-oriented.
- Important workflows live behind UI state, modals, forms, and validation logic.
- Existing documentation does not reflect real frontend behavior.
- Manual MCP servers are easy to demo but hard to trust in production.

### 3.2 Product Engineer

**Profile**

- Owns implementation and integration details.
- Works with frontend routes, backend handlers, schemas, auth guards, and deployment.
- Needs generated changes to be reviewable, testable, and reversible.

**Goals**

- Preview generated patches before applying.
- Run local MCP safely.
- Inspect OpenAPI and MCP definitions.
- Verify generated artifacts against source code and browser behavior.

**Pain points**

- Raw endpoint-to-tool conversion creates tool bloat.
- AI-generated patches can be hard to review.
- Agent actions need permission and audit boundaries.
- Verification needs safe inputs and forbidden-action guards.

### 3.3 GTM / Customer Success Operator

**Profile**

- Wants proof that agent integration drives business outcomes.
- Needs customer-facing readiness reports and usage analytics.

**Goals**

- See which workflows are connected and active.
- Measure agent-driven actions and success/failure rates.
- Communicate readiness and limits clearly to customers.

**Pain points**

- "AI-ready" claims are vague.
- Customers need evidence, not marketing language.
- Support teams need audit trails when agent actions fail.

## 4. Target Customer Problem

Most SaaS applications are not agent-ready even when they are web-accessible. The missing pieces are distributed across product, engineering, security, and operations.

### 4.1 Functional gaps

- Public API docs are incomplete, missing, or not mapped to user workflows.
- Core actions exist only as UI flows.
- Form validation, business rules, and auth checks are scattered across code.
- API responses are not shaped for LLM tool use.
- No MCP server exposes business actions as agent tools.
- Domain-specific UI is unavailable when agents need human confirmation.

### 4.2 Trust gaps

- Teams cannot tell whether generated agent tools are safe.
- Destructive actions need explicit guardrails.
- Authentication and scopes must reflect delegated agent use, not just human sessions.
- Generated contracts need evidence from code and browser verification.
- Customers need audit logs and usage visibility.

### 4.3 Adoption gaps

- Developers want local validation before hosted runtime.
- Founders need fast time-to-first-value.
- Teams need generated artifacts that fit their repo, not generic samples.
- Users need a clear readiness state, not a binary success/failure message.

Khanect solves this by scanning one workflow at a time, producing narrow agent-ready contracts, and verifying generated artifacts before teams expose them to production traffic.

## 5. Positioning

**Positioning statement:**  
For SaaS teams that want AI agents to use their product safely, Khanect is an agent-readiness platform that discovers workflows, generates OpenAPI/MCP infrastructure, verifies behavior, and provides local-to-hosted deployment. Unlike raw OpenAPI converters or manual MCP templates, Khanect uses website, repository, auth, and browser evidence to produce small, safe, workflow-focused agent tools.

### 5.1 Core value proposition

- **Agent readiness faster:** Generate OpenAPI, MCP, patch, and runtime artifacts from existing app structure.
- **Trust through evidence:** Readiness reports show schema checks, browser verification, logs, confidence, and failure reasons.
- **Small tool surfaces:** Generate workflow-focused tools instead of exposing every endpoint.
- **Local first:** Developers can run and inspect generated MCP before publishing.
- **Hosted when ready:** Production hosted MCP adds auth wrapper, analytics, rollback, and billing.
- **Business outcome analytics:** Track agent-driven outcomes, not just raw API traffic.

### 5.2 Differentiation

Khanect should avoid the common failure mode of "convert every endpoint into an agent tool." The product must favor:

- workflow-level actions over endpoint dumps,
- explicit scopes over hidden permissions,
- evidence-based readiness over optimistic generation,
- reversible patches over opaque automation,
- safe browser verification over destructive live tests,
- domain-specific generative UI over plain JSON where humans need review.

## 6. Product Principles

1. **Workflow-first, not endpoint-first.** A useful agent action represents a customer goal, not necessarily one REST endpoint.
2. **Narrow tools beat broad tools.** Fewer, clearer tools are safer and easier for LLM agents to choose correctly.
3. **Evidence over claims.** Every readiness state should link to concrete evidence: code paths, schemas, browser steps, validation output, and logs.
4. **Local before hosted.** Users should be able to inspect and run generated MCP locally before paying for or trusting hosted runtime.
5. **Consent before mutation.** Patches, hosted publishing, destructive test steps, and production agent actions require explicit user consent.
6. **Safe by default.** Scans use safe test inputs, honor forbidden actions, avoid destructive operations, and isolate secrets.
7. **Progressive disclosure.** New users should reach first readiness report quickly, then learn advanced scopes, hosting, billing, and analytics.
8. **Living PRD for probabilistic systems.** AI-assisted discovery and generation require thresholds, retries, failure modes, and review surfaces rather than only deterministic pass/fail.

## 7. Beta Product Scope

### 7.1 In scope

The beta should support:

- account creation and sign-in,
- connected website management,
- optional repository connection or local project linking,
- guided workflow intake,
- URL extraction,
- repository analysis,
- workflow mapping,
- OpenAPI generation,
- MCP generation,
- generative UI metadata generation,
- installable patch packaging,
- safe browser verification,
- retryable scan pipeline,
- readiness report,
- artifact preview/download,
- CLI login and project linking,
- CLI patch preview/apply,
- local MCP run,
- hosted MCP publish for qualified artifacts,
- usage and billing foundation,
- dashboard for websites, workflows, scans, artifacts, and MCP servers.

Current implementation note: the repository now includes a Vite React dashboard preview in `apps/web` backed by the shadcn monorepo UI package in `packages/ui`. The app remains mock-first, uses semantic design tokens, exposes Vite-served `/health` and `/dev-shell.json` preview routes, and includes metadata-only artifact preview and readiness report view models for OpenAPI, MCP bundle, generative UI examples, readiness reports, and unknown/fallback artifacts.

### 7.2 Out of scope for first beta

The beta should not attempt:

- fully automatic end-to-end app refactors,
- arbitrary multi-workflow orchestration,
- destructive production write tests,
- unsupported framework deep customization,
- complete SOC 2 compliance,
- enterprise SSO,
- marketplace distribution,
- universal agent memory,
- custom model training,
- replacing a product team's API design process.

### 7.3 Explicit beta assumptions

- One workflow scan is the core unit of value.
- Initial vertical can use CRM-like workflows such as create contact, update record, or lookup customer.
- Users can provide safe test inputs and forbidden actions.
- Repo analysis may start with common modern web stacks and expand over time.
- Generated artifacts are advisory until user applies or publishes them.
- Hosted MCP should be gated by readiness and user confirmation.

## 8. Jobs To Be Done

### JTBD 1: Connect my SaaS app

When I want to make my SaaS agent-ready, I want to connect my website and optionally my repo, so Khanect can understand real product structure instead of relying only on manual descriptions.

### JTBD 2: Describe one workflow

When I choose a workflow, I want to provide the target user goal, safe inputs, auth hints, entities, and forbidden actions, so the scan can focus on one meaningful business action.

### JTBD 3: Generate agent infrastructure

When Khanect understands the workflow, I want it to generate OpenAPI, MCP tools, server scaffold, generative UI metadata, and patches, so I can expose the workflow to agents without hand-writing every piece.

### JTBD 4: Verify readiness

When artifacts are generated, I want Khanect to validate schemas and run safe browser verification, so I can trust the readiness status and know what remains blocked.

### JTBD 5: Install and run locally

When I review artifacts, I want to preview and apply patches through the CLI and run MCP locally, so I can test before hosting.

### JTBD 6: Publish hosted MCP

When local validation passes, I want to publish a hosted MCP endpoint with scopes, auth wrapper, rollback, and analytics, so external agents can use my SaaS in production.

### JTBD 7: Understand business impact

When agents use the generated workflow, I want to see usage, success, failures, and outcomes, so I can decide whether to expand agent access.

## 9. User Journeys

### Journey A: First website connection

1. User signs up or logs in.
2. User creates or selects a project.
3. User enters website URL.
4. Khanect validates URL reachability.
5. User optionally connects repository or receives CLI link instructions.
6. User sees website status: `needs_setup`, `connected`, `scan_ready`, or `blocked`.
7. Dashboard suggests next best action: create first workflow scan.

**Success condition:** User reaches a connected website record and understands what is needed for first scan.

### Journey B: Workflow scan

1. User selects **New workflow scan**.
2. User names the workflow, such as "Create CRM contact".
3. User provides start URL, target goal, entity names, safe inputs, auth hints, forbidden actions, and success signals.
4. Khanect creates a workflow and scan record.
5. Worker pipeline runs URL extraction.
6. Worker pipeline analyzes repository routes, handlers, auth guards, schemas, and form components.
7. Worker maps workflow steps to UI, API, and data entities.
8. Worker generates OpenAPI operation set.
9. Worker generates MCP tools and server scaffold.
10. Worker generates generative UI metadata where useful.
11. Worker packages previewable patches.
12. Worker runs safe browser verification.
13. Retryable failures auto-retry within limits.
14. User receives readiness report with artifacts and next steps.

**Success condition:** User receives a `ready_local`, `ready_hosted`, or actionable blocked report with evidence.

### Journey C: CLI project link and patch apply

1. User installs CLI.
2. User runs `khanect login`.
3. User links local repo with `khanect project link`.
4. User previews artifact patch with `khanect patch preview <artifact_id>`.
5. User applies patch with `khanect patch apply <artifact_id>`.
6. CLI writes generated runtime files and records local metadata.
7. User runs project tests.
8. User invokes a generated local MCP tool with `khanect mcp call`.
9. User lists generated tools with `khanect mcp tools`.

**Success condition:** User can run generated MCP locally and inspect agent tools.

### Journey D: Hosted MCP publish

1. User opens a verified artifact.
2. User sees hosted readiness requirements.
3. User confirms scopes, auth wrapper, environment config, and billing plan.
4. User publishes with dashboard or `khanect mcp publish`.
5. Khanect deploys hosted MCP runtime.
6. User receives endpoint, status, version, and rollback options.
7. Usage events begin tracking agent calls.

**Success condition:** Hosted MCP is active, scoped, observable, and rollback-capable.

### Journey E: Failure recovery

1. A scan fails during repo analysis, generation, or browser verification.
2. Khanect classifies failure as retryable, user-fixable, or unsupported.
3. Retryable failures auto-retry with bounded attempts.
4. User-fixable failures show specific next steps.
5. Unsupported cases explain limits and capture feedback.
6. User can rerun scan after fixing missing hints, auth, repo access, or safe inputs.

**Success condition:** User understands the failure and can take a concrete next action.

## 10. Functional Requirements

Priority key:

- **P0:** required for beta launch.
- **P1:** important for credible beta but can degrade gracefully.
- **P2:** post-beta or expansion.

### 10.1 Account and project management

| ID    | Priority | Requirement                                                                      |
| ----- | -------- | -------------------------------------------------------------------------------- |
| ACC-1 | P0       | Users can sign up, sign in, sign out, and view current identity.                 |
| ACC-2 | P0       | Users can create and manage projects.                                            |
| ACC-3 | P0       | Users can connect one or more websites to a project.                             |
| ACC-4 | P0       | System stores website URL, status, owner, timestamps, and repo linkage.          |
| ACC-5 | P1       | Users can invite collaborators when workspace model is enabled.                  |
| ACC-6 | P1       | Dashboard shows website health, latest scan status, and next recommended action. |

### 10.2 Website and repository connection

| ID    | Priority | Requirement                                                                      |
| ----- | -------- | -------------------------------------------------------------------------------- |
| CON-1 | P0       | User can submit website URL and Khanect validates reachability.                  |
| CON-2 | P0       | User can link local repo through CLI project linking.                            |
| CON-3 | P0       | User can optionally connect repository metadata for scan context.                |
| CON-4 | P0       | Connection flow records auth requirements and access limitations.                |
| CON-5 | P1       | System can produce a repo fingerprint for supported frameworks.                  |
| CON-6 | P1       | System flags unsupported stack patterns with clear reason and fallback guidance. |

### 10.3 Guided workflow intake

| ID   | Priority | Requirement                                                                                                                                      |
| ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| WF-1 | P0       | User can create one workflow at a time for a website.                                                                                            |
| WF-2 | P0       | Intake captures workflow name, start URL, target user goal, entity names, safe inputs, login/auth hints, forbidden actions, and success signals. |
| WF-3 | P0       | Intake supports optional hints where discovery can infer values.                                                                                 |
| WF-4 | P0       | Intake blocks or warns when safe inputs or forbidden actions are missing for risky workflows.                                                    |
| WF-5 | P1       | Intake provides templates for common SaaS workflows such as create record, update status, lookup record, send invite, or generate report.        |
| WF-6 | P1       | Intake saves reusable safe test profiles per website.                                                                                            |

### 10.4 Scan lifecycle

| ID     | Priority | Requirement                                                                                                                                                                                      |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SCAN-1 | P0       | User can start scan from dashboard or CLI.                                                                                                                                                       |
| SCAN-2 | P0       | Scan status moves through deterministic states: queued, extracting, repo_analyzing, workflow_mapping, openapi_generating, mcp_generating, patch_packaging, browser_verifying, completed, failed. |
| SCAN-3 | P0       | Scan events stream or refresh in dashboard.                                                                                                                                                      |
| SCAN-4 | P0       | Scan logs are accessible through dashboard and CLI.                                                                                                                                              |
| SCAN-5 | P0       | Scan failures include stage, cause, retryability, and user next step.                                                                                                                            |
| SCAN-6 | P1       | User can cancel active scan.                                                                                                                                                                     |
| SCAN-7 | P1       | User can rerun scan with changed hints.                                                                                                                                                          |

### 10.5 URL extraction

| ID    | Priority | Requirement                                                                                |
| ----- | -------- | ------------------------------------------------------------------------------------------ |
| URL-1 | P0       | System extracts page structure, forms, links, labels, and relevant content from start URL. |
| URL-2 | P0       | Extraction respects safe crawling boundaries and rate limits.                              |
| URL-3 | P0       | Extraction does not perform destructive actions.                                           |
| URL-4 | P1       | Extraction records visual or DOM evidence for report references.                           |
| URL-5 | P1       | Extraction handles authenticated sessions through approved auth wrapper where configured.  |

### 10.6 Repository analysis

| ID     | Priority | Requirement                                                                                                                       |
| ------ | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| REPO-1 | P0       | System identifies routes, API handlers, schemas, auth guards, form components, and data access patterns relevant to the workflow. |
| REPO-2 | P0       | System links candidate UI actions to backend operations where possible.                                                           |
| REPO-3 | P0       | System captures confidence and evidence for inferred mappings.                                                                    |
| REPO-4 | P1       | System supports common modern TypeScript web app patterns.                                                                        |
| REPO-5 | P1       | System identifies missing server-side API coverage when workflow is UI-only.                                                      |
| REPO-6 | P1       | System recommends patch changes when source code needs exported handlers, schemas, or runtime adapters.                           |

### 10.7 Workflow mapping

| ID    | Priority | Requirement                                                                               |
| ----- | -------- | ----------------------------------------------------------------------------------------- |
| MAP-1 | P0       | System converts discovered UI/API behavior into workflow-level actions.                   |
| MAP-2 | P0       | System avoids exposing unrelated endpoints as tools.                                      |
| MAP-3 | P0       | System labels inputs, outputs, auth scopes, success signals, and forbidden paths.         |
| MAP-4 | P0       | System calculates confidence per mapped action.                                           |
| MAP-5 | P1       | System groups low-level API calls into one high-level tool when agent usability improves. |

### 10.8 OpenAPI generation

| ID     | Priority | Requirement                                                                                                                              |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| OAPI-1 | P0       | System generates valid OpenAPI 3.x operation definitions for mapped actions.                                                             |
| OAPI-2 | P0       | OpenAPI includes operation IDs, descriptions, request schemas, response schemas, error responses, auth requirements, examples, and tags. |
| OAPI-3 | P0       | Generated spec validates before artifact can be marked ready.                                                                            |
| OAPI-4 | P0       | Generated operation names are stable and human-reviewable.                                                                               |
| OAPI-5 | P1       | Generated spec includes x-khanect metadata for evidence, confidence, source mappings, and readiness.                                     |
| OAPI-6 | P1       | System can diff generated spec versions between scans.                                                                                   |

### 10.9 MCP generation

| ID    | Priority | Requirement                                                                                             |
| ----- | -------- | ------------------------------------------------------------------------------------------------------- |
| MCP-1 | P0       | System generates MCP tool definitions for workflow-level actions.                                       |
| MCP-2 | P0       | Tool names are clear, compact, namespaced, and stable.                                                  |
| MCP-3 | P0       | Tool descriptions explain when to use the tool, required inputs, outputs, side effects, and auth scope. |
| MCP-4 | P0       | Tool schemas are strict enough for LLM use and validation.                                              |
| MCP-5 | P0       | MCP output envelope supports data, UI metadata, warnings, audit references, and fallback text.          |
| MCP-6 | P0       | Generated server scaffold can run locally through CLI.                                                  |
| MCP-7 | P1       | Generated MCP avoids tool bloat by default and flags candidates excluded from beta tool surface.        |
| MCP-8 | P1       | MCP runtime supports versioning and rollback once hosted.                                               |

### 10.10 Generative UI metadata

| ID    | Priority | Requirement                                                                                          |
| ----- | -------- | ---------------------------------------------------------------------------------------------------- |
| GUI-1 | P0       | System can emit UI metadata for common response shapes such as record card, table, and confirmation. |
| GUI-2 | P0       | UI metadata includes fallback text for clients that cannot render custom UI.                         |
| GUI-3 | P0       | UI metadata never becomes the only source of truth; structured data remains accessible.              |
| GUI-4 | P1       | UI metadata follows a stable protocol compatible with generated MCP output envelope.                 |
| GUI-5 | P1       | Dashboard previews generated UI examples in the report.                                              |

### 10.11 Patch packaging

| ID      | Priority | Requirement                                                                      |
| ------- | -------- | -------------------------------------------------------------------------------- |
| PATCH-1 | P0       | System packages generated runtime files and code changes as previewable patches. |
| PATCH-2 | P0       | CLI can preview patch before apply.                                              |
| PATCH-3 | P0       | CLI requires explicit confirmation before applying changes.                      |
| PATCH-4 | P0       | Generated files are placed under predictable project paths.                      |
| PATCH-5 | P1       | Patches include comments explaining generated code boundaries.                   |
| PATCH-6 | P1       | Patch apply can detect conflicts and stop safely.                                |

### 10.12 Browser verification and readiness

| ID    | Priority | Requirement                                                                                |
| ----- | -------- | ------------------------------------------------------------------------------------------ |
| VER-1 | P0       | System runs safe browser verification for workflows with sufficient safe inputs.           |
| VER-2 | P0       | Verification must not execute forbidden actions.                                           |
| VER-3 | P0       | Verification records transcript, status, and evidence.                                     |
| VER-4 | P0       | Readiness can be `needs_setup`, `blocked`, `partial`, `ready_local`, or `ready_hosted`.    |
| VER-5 | P0       | Hosted publish is blocked unless readiness meets hosted threshold.                         |
| VER-6 | P1       | Verification can retry transient failures with bounded attempts.                           |
| VER-7 | P1       | Verification report distinguishes model uncertainty from deterministic validation failure. |

### 10.13 Reports

| ID    | Priority | Requirement                                                                                                     |
| ----- | -------- | --------------------------------------------------------------------------------------------------------------- |
| REP-1 | P0       | Every completed scan produces a readiness report.                                                               |
| REP-2 | P0       | Report includes summary, status, confidence, artifacts, evidence, failures, next steps, and generated commands. |
| REP-3 | P0       | Report links to OpenAPI, MCP bundle, patch, logs, and verification transcript.                                  |
| REP-4 | P0       | Report explains why readiness is not higher when blocked or partial.                                            |
| REP-5 | P1       | Report includes business impact estimate and recommended next workflow.                                         |
| REP-6 | P1       | Report can be exported or shared.                                                                               |

### 10.14 CLI

| ID    | Priority | Requirement                                                                |
| ----- | -------- | -------------------------------------------------------------------------- |
| CLI-1 | P0       | CLI supports `khanect login`, `logout`, `whoami`, `doctor`, and `version`. |
| CLI-2 | P0       | CLI supports `khanect project link`.                                       |
| CLI-3 | P0       | CLI supports website status and scan commands.                             |
| CLI-4 | P0       | CLI supports artifact preview and OpenAPI/MCP export.                      |
| CLI-5 | P0       | CLI supports `khanect patch preview` and `khanect patch apply`.            |
| CLI-6 | P0       | CLI supports `khanect mcp call` and `khanect mcp tools`.                   |
| CLI-7 | P1       | CLI supports hosted publish, status, pause, and rollback.                  |
| CLI-8 | P1       | CLI outputs JSON for automation and human-readable output by default.      |

### 10.15 Hosted MCP runtime

| ID     | Priority | Requirement                                                   |
| ------ | -------- | ------------------------------------------------------------- |
| HOST-1 | P1       | User can publish qualified artifact to hosted MCP.            |
| HOST-2 | P1       | Hosted runtime enforces scopes and auth wrapper.              |
| HOST-3 | P1       | Hosted runtime records usage events and audit logs.           |
| HOST-4 | P1       | Hosted runtime exposes status and version.                    |
| HOST-5 | P1       | User can pause or rollback hosted MCP.                        |
| HOST-6 | P2       | Hosted runtime supports custom domains or enterprise routing. |

### 10.16 Analytics and billing

| ID    | Priority | Requirement                                                                        |
| ----- | -------- | ---------------------------------------------------------------------------------- |
| ANA-1 | P0       | System records scan usage and artifact generation events.                          |
| ANA-2 | P1       | System records MCP tool calls, success/failure, latency, and outcome metadata.     |
| ANA-3 | P1       | Dashboard shows workflow readiness, agent actions, failure rate, and hosted usage. |
| ANA-4 | P1       | Billing account tracks plan, limits, usage, and hosted availability.               |
| ANA-5 | P2       | Analytics supports customer-level business outcome reporting.                      |

## 11. AI, Evaluation, and Generation Requirements

Because Khanect uses AI-assisted discovery and generation, requirements must include thresholds and failure handling rather than assuming deterministic output.

### 11.1 AI output requirements

- Generated artifacts must be schema-validated before surfacing as ready.
- Generated tool names must be deterministic or stable across reruns when source evidence is unchanged.
- Generated descriptions must include side effects and permission requirements.
- Low-confidence mappings must be labeled and should not silently become hosted-ready tools.
- Hallucinated routes, fields, or endpoints must be caught by repo evidence checks or validation.
- Reports must distinguish inferred, verified, and user-provided facts.

### 11.2 Evaluation dimensions

Each scan should evaluate:

| Dimension       | Meaning                                              | Minimum beta expectation                                  |
| --------------- | ---------------------------------------------------- | --------------------------------------------------------- |
| Source evidence | Is there code/UI proof for mapped workflow?          | Evidence exists for every ready action.                   |
| Schema validity | Do OpenAPI/MCP schemas validate?                     | Required for `ready_local`.                               |
| Tool usability  | Can an LLM understand when/how to call tool?         | Clear name, description, strict input schema.             |
| Safety          | Are forbidden actions and destructive paths avoided? | Required for any ready status.                            |
| Auth fit        | Are scopes and auth wrapper requirements identified? | Required for `ready_hosted`.                              |
| Browser proof   | Did safe verification pass or explain why not?       | Required for `ready_hosted`; preferred for `ready_local`. |
| Patch quality   | Are changes previewable and reversible?              | Required before patch apply.                              |

Current implementation note: `packages/readiness` computes deterministic mock-first readiness from scan status, validated artifacts, verification evidence, and redacted scan event metadata. `GET /scans/:id/readiness` returns score/status/gates/blockers/warnings/next actions; `GET /scans/:id/report` returns a report artifact payload with confidence, artifact refs, generated commands, summary counts, and redacted latest events. Hosted publish gates, durable report persistence, and real browser verification adapters remain later-phase work.

### 11.3 Failure taxonomy

Failures should be classified as:

- `missing_setup`: user needs to connect repo, auth, or safe inputs.
- `unsupported_stack`: framework or repo pattern is not supported yet.
- `insufficient_evidence`: scan cannot prove mapping safely.
- `schema_invalid`: generated OpenAPI/MCP fails validation.
- `verification_failed`: browser verification did not reach success signal.
- `forbidden_action_risk`: workflow may perform destructive action.
- `auth_blocked`: authentication/session handling missing or invalid.
- `transient_error`: network, worker, rate limit, or temporary service failure.

### 11.4 Retry rules

- Retry transient extraction, repo analysis, generation, and browser verification failures within bounded limits.
- Do not retry forbidden-action, missing-consent, or destructive-risk failures automatically.
- After retries are exhausted, report exact stage and next action.
- Retries must preserve audit trail and not hide failed attempts.

## 12. Non-Functional Requirements

### 12.1 Performance

- Dashboard initial load should feel fast for normal beta projects.
- Scan progress should update without manual page refresh where practical.
- CLI commands should return actionable progress or status quickly.
- Large scans may run asynchronously with clear status and logs.
- Local MCP startup should be fast enough for developer iteration.

### 12.2 Reliability

- Scan stages should be resumable or safely restartable where possible.
- Failed scans should not corrupt previous artifacts.
- Patch apply should stop safely on conflicts.
- Hosted MCP publish should be versioned and rollback-capable.
- Worker failures should produce user-readable diagnostics.

### 12.3 Security

- Tenant data must be isolated.
- Secrets must never be exposed in generated reports, logs, artifacts, or prompts.
- Target-site credentials and sessions must use approved auth wrapper behavior.
- Safe crawling boundaries must be enforced.
- Destructive verification requires explicit opt-in and is out of beta scope by default.
- Hosted runtime must enforce scopes and audit all agent actions.

### 12.4 Privacy and compliance readiness

- Store only necessary scan evidence.
- Provide retention policy hooks for scan logs and artifacts.
- Keep audit logs for security-sensitive actions.
- Prepare for SOC 2-style controls without claiming compliance in beta.
- Support user deletion/export requirements where feasible.

### 12.5 Accessibility and UX quality

- Dashboard follows the design system in `docs/07-design-system.md`.
- Core flows must be keyboard-accessible.
- Status language must be clear, direct, and non-alarming.
- Empty states should guide users to the next action.
- Reports should be readable by both founders and engineers.

## 13. Data Requirements

Khanect should persist and relate the following entities as defined in `docs/08-data-model.md`:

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

### 13.1 Artifact types

Each scan may produce:

- OpenAPI spec,
- MCP bundle,
- server scaffold,
- CLI patch,
- readiness report,
- verification transcript,
- generative UI examples,
- logs and evidence references.

### 13.2 Audit events

Audit logs should record:

- website connection,
- repository linkage,
- scan start/cancel/rerun,
- artifact generation,
- patch apply intent where known,
- hosted publish/pause/rollback,
- auth wrapper changes,
- MCP tool calls,
- billing plan changes.

## 14. Pricing and Packaging

Primary billing unit: agent traffic, with plan limits for connected websites, scan volume, hosted MCP, retention, and support.

### 14.1 Free Developer

Best for evaluation and local validation.

- 1 connected website,
- limited workflow scans,
- local MCP only,
- OpenAPI/MCP/patch generation,
- basic readiness reports,
- no production hosted endpoint.

### 14.2 Pro

Best for active SaaS founders.

- multiple websites,
- higher scan limits,
- hosted MCP,
- managed auth wrapper,
- usage analytics,
- traffic-based billing,
- rollback and status controls.

### 14.3 Growth / Enterprise

Best for teams with higher usage or governance needs.

- higher limits,
- multiple environments,
- team roles,
- longer retention,
- custom compliance support,
- priority support,
- advanced audit and analytics.

## 15. Success Metrics

### 15.1 North-star metric

**Active connected workflows:** number of workflows that reach `ready_local` or `ready_hosted` and receive at least one successful local or hosted MCP tool call.

This is stronger than connected websites alone because it measures real agent-ready value.

### 15.2 Activation metrics

| Metric                          | Target meaning                               |
| ------------------------------- | -------------------------------------------- |
| Time to first connected website | Onboarding friction.                         |
| Time to first workflow scan     | Whether users understand next step.          |
| Time to first readiness report  | Core product time-to-value.                  |
| Time to first local MCP run     | Developer activation.                        |
| Workflow scan completion rate   | Pipeline reliability and user setup quality. |
| Patch preview-to-apply rate     | Trust in generated changes.                  |

### 15.3 Quality metrics

| Metric                      | Target meaning                                          |
| --------------------------- | ------------------------------------------------------- |
| Workflow readiness rate     | Percentage of scans reaching `ready_local` or better.   |
| Hosted readiness rate       | Percentage of scans eligible for hosted publish.        |
| Verification pass rate      | Safety and generation quality.                          |
| Failure recovery rate       | Whether retries and guidance unblock users.             |
| Schema validation pass rate | OpenAPI/MCP generation quality.                         |
| Tool selection quality      | Whether generated tool set is small and understandable. |

### 15.4 Business metrics

| Metric                      | Target meaning                 |
| --------------------------- | ------------------------------ |
| Hosted publish conversion   | Local-to-paid conversion.      |
| Successful agent actions    | Real usage and business value. |
| Agent action failure rate   | Runtime reliability.           |
| Usage expansion per website | Retention and expansion.       |
| Free-to-Pro conversion      | Monetization effectiveness.    |

## 16. Acceptance Criteria

The beta is acceptable when:

1. A user can sign up, connect a website, and create a workflow scan.
2. Workflow intake captures required hints, safe inputs, and forbidden actions.
3. Worker pipeline can process at least one supported SaaS workflow end-to-end.
4. System generates valid OpenAPI and MCP artifacts for a supported workflow.
5. Generated MCP can run locally through CLI.
6. Generated patch can be previewed before apply.
7. Browser verification runs safely and records evidence.
8. Readiness report clearly shows status, confidence, artifacts, evidence, failures, and next steps.
9. Hosted MCP publish is possible only when readiness gates pass.
10. Usage events and audit logs are recorded for critical actions.
11. Security rules prevent secret leakage and destructive default verification.
12. Docs and dashboard make the happy path understandable without founder hand-holding.
13. Failure states are actionable, not generic.
14. Product can demonstrate one credible CRM-like workflow from scan to local MCP.

## 17. Product Risks

### 17.1 Generation quality risk

**Risk:** Generated OpenAPI/MCP artifacts may be plausible but wrong.  
**Mitigation:** Require schema validation, source evidence, browser verification, confidence labels, and human preview before apply/publish.

### 17.2 Tool bloat risk

**Risk:** Exposing too many low-level endpoints makes agents unreliable.  
**Mitigation:** Generate workflow-level tools, suppress unrelated endpoints, and report excluded candidates.

### 17.3 Safety risk

**Risk:** Agent workflows can mutate production data or trigger forbidden actions.  
**Mitigation:** Safe test inputs, forbidden action intake, non-destructive verification, explicit consent, scopes, auth wrapper, and audit logs.

### 17.4 Framework coverage risk

**Risk:** Repo analysis may fail on unsupported architectures.  
**Mitigation:** Start with narrow supported patterns, detect unsupported stacks early, provide fallback guidance, and expand coverage based on beta demand.

### 17.5 Trust risk

**Risk:** Developers may not trust generated patches.  
**Mitigation:** Preview-first CLI, reversible patches, clear generated file boundaries, evidence-linked reports, and local MCP before hosted.

### 17.6 Activation risk

**Risk:** Setup may be too complex for founders.  
**Mitigation:** Guided workflow templates, progressive onboarding, default local path, clear missing-setup states, and fast first report.

### 17.7 Hosted runtime risk

**Risk:** Hosted MCP introduces operational, security, and billing complexity.  
**Mitigation:** Gate hosted publish behind readiness, version hosted deployments, support pause/rollback, and keep local-only beta path usable.

## 18. Roadmap Alignment

This PRD aligns with roadmap phases in `docs/10-roadmap.md`:

1. **Foundation:** documentation, architecture, data model, security model.
2. **SaaS shell:** auth, dashboard, website/project management.
3. **CLI and linking:** install, login, project link, patch and MCP commands.
4. **Workflow scan MVP:** guided intake, scan lifecycle, URL extraction, repo analysis.
5. **Artifact generation:** OpenAPI, MCP, generative UI, patches.
6. **Safe verification:** browser verification, readiness gates, failure taxonomy.
7. **Local MCP runtime:** local run, tool listing, developer validation.
8. **Hosted MCP and billing:** publish, scopes, auth wrapper, analytics, rollback.
9. **Beta launch:** polish, docs, reliability, GTM, metrics.

## 19. Open Questions

1. Which frameworks are officially supported in beta v1?
2. What exact CRM-like workflow should be the canonical demo?
3. What minimum evidence is required for `ready_local` versus `ready_hosted`?
4. Which auth wrapper paths are allowed for target websites in beta?
5. What artifact retention period should each plan include?
6. How should users safely provide test credentials or sessions?
7. What hosted MCP rate limits apply to Free, Pro, and Growth?
8. What exact usage event fields are needed for billing accuracy?
9. Which generative UI clients should be validated first?
10. How should Khanect handle workflows that require human approval before mutation?

## 20. Launch Definition

Khanect beta launch is ready when the product can repeatedly demonstrate this story:

> A SaaS founder connects a website, describes one workflow, receives evidence-backed OpenAPI/MCP/patch artifacts, applies and runs local MCP, verifies safe behavior, and optionally publishes hosted MCP with scopes, audit, and usage visibility.

The launch should be judged by working artifacts, readiness evidence, local developer success, and safe hosted operation — not by the number of generated endpoints.

## 21. Milestone 1 Website Readiness Target Overlay

This section summarizes and links Website Readiness target contracts. Earlier workflow-first SaaS Action Readiness material records existing/planned product history; it must not be read as current Website Readiness implementation or public support.

### Positioning and target scope

Website Readiness is Khanect's first **target** module. It evaluates profile-applicable website properties with local-first analysis, evidence, diagnostic score, and mandatory gates. SaaS Action Readiness remains separate and additive: its workflow/OpenAPI/MCP roadmap and existing mock behavior are neither renamed nor used as Website Readiness proof.

`public-web-v1` is a normative contract-only target, not a shipped release, public offer, production-ready feature, or incremental launch. `public-web-v1-local` is defined target profile; `public-web-v1-full` is reserved without provider, cloud, or pass rules. See [glossary](website-readiness/glossary.md), [public-web-v1](website-readiness/public-web-v1.md), and [ADR-004](adr/ADR-004-full-versus-local-readiness-profiles.md).

### Target jobs and journey

1. User selects website and bounded local assessment scope.
2. Local process presents check evidence, freshness, diagnostic score, mandatory-gate verdicts, limitations, and unknown conditions.
3. Khanect emits bounded human and machine-readable diagnosis for a customer-controlled AI agent: observed evidence, likely impact, limitations, unknown source location where unavailable, discovery instructions, desired end state, and rerun verification criteria.
4. Customer-controlled AI agent owns any repository change; Website Readiness does not generate/apply patches, execute remediation, merge, or deploy.
5. User may select visible **Upload metadata** action, inspect exact strict-metadata payload, and give fresh confirmation for that upload.
6. Unknown fields, redaction uncertainty, or absent confirmation block upload and create local rejection evidence.

No current target includes crawler operation, authenticated browsing, provider OAuth, remote PR creation, merge, deploy, database choice, hosted runtime, or automatic remediation.

### Target requirements and success criteria

- Every applicable mandatory gate must pass before aggregate assessment eligibility is `pass`; score never authorizes or rescues eligibility.
- Missing, stale, unknown, blocked, or error evidence is non-passing. Profile-authorized `not_applicable` requires reason and evidence.
- Local analysis/source-derived evidence stays local by default. Strict metadata upload is explicit and fail-closed; no raw-source fallback or background upload.
- Claims must follow [claims policy](website-readiness/claims-policy.md) and [capability matrix](website-readiness/capability-matrix.md). No ranking, indexing, traffic, citation, answer inclusion, universal-client, security/compliance/WCAG, production-safety, automatic deployment, browser-support, or unqualified Lighthouse-100 claim.
- Browser coverage is target-only: Playwright Chromium/Firefox/WebKit; Lighthouse Chromium-only. Exact Lighthouse 100 needs named pinned fixture plus pinned tool/browser/config/environment/date evidence.

Target success is truthful contract coherence and later executable evidence, not a score, website connection, workflow status, or existing mock artifact. Normative fixtures in [validation contract](website-readiness/validation-contract.md) are design fixtures, not runtime proof.

### Target non-goals

No public launch claim, source/API migration, Control API change, generated customer OpenAPI change, repository licensing activation, remote mutation, or runtime support is created by this overlay. Open-core architecture intent remains inactive for repository licensing under [ADR-001](adr/ADR-001-open-core-license-and-proprietary-boundary.md).
