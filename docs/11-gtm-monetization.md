# GTM And Monetization

## 1. Purpose And Source Alignment

This document defines Khanect Protocol's go-to-market and monetization specification for beta and post-beta growth. It aligns with:

- PRD promise: turn existing SaaS workflows into safe, testable, agent-usable OpenAPI and MCP infrastructure.
- CLI path: install, authenticate, connect website, link repo, scan, preview artifacts, run local MCP, publish hosted MCP only after gates pass.
- API/MCP model: separate control API, generated customer OpenAPI, local/hosted MCP runtimes, usage events, audit logs, and billing records.
- Security posture: local-first validation, consent, non-destructive verification, tenant isolation, scoped hosted calls, policy gates, audit, usage metering, and no unearned compliance claims.
- Roadmap sequence: prove one CRM-like workflow locally before paid hosted MCP and external beta scale.

GTM must sell credible agent readiness, not generic automation.

## 2. Positioning

**Positioning statement:** For SaaS founders and small product engineering teams that want AI agents to use real product workflows safely, Khanect is an agent-readiness platform that discovers one workflow at a time, generates OpenAPI/MCP/Generative UI/patch artifacts, verifies them with evidence, and provides a local-to-hosted deployment path.

**Short version:** Make your SaaS workflow agent-ready from your live app and repo.

**Category:** Developer infrastructure for agent-ready SaaS workflows.

**Not:** no-code RPA, generic API documentation, broad endpoint dumping, or guaranteed whole-app automation.

## 3. ICP, Personas, And Segments

### 3.1 Primary ICP

Early customers should have:

- authenticated B2B SaaS app with real business workflows,
- technical founder or small engineering team,
- repository access and willingness to run CLI locally,
- one high-value workflow that customers may ask AI agents to perform,
- concern about safely exposing workflows to agent traffic,
- need for generated artifacts that can be inspected before hosting.

Best beta categories:

- CRM-like apps,
- internal tools,
- booking/scheduling platforms,
- customer success/admin dashboards,
- vertical SaaS workflows with create/update/read/report actions.

### 3.2 Personas

| Persona                       | Job                                       | Pain                                                        | Khanect value                                                            | Buying trigger                                   |
| ----------------------------- | ----------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ |
| Technical SaaS founder        | Launch agent-ready workflow quickly       | No time to hand-build OpenAPI, MCP, auth wrapper, analytics | Local-first generated artifacts and readiness evidence                   | Customer asks for AI-agent access or MCP support |
| Product engineer              | Inspect and integrate generated artifacts | Generated code may be unsafe or incompatible                | CLI preview/apply, schemas, logs, report evidence                        | Needs fast prototype without losing repo control |
| GTM/customer success operator | Explain readiness and value               | Cannot show which workflows work or fail                    | Readiness states, usage/outcome analytics, support traceability          | Beta users need onboarding/support proof         |
| Security-conscious buyer      | Approve hosted agent access               | External agents can trigger risky actions                   | Scopes, policy gate, non-destructive verification, audit, pause/rollback | Hosted MCP or enterprise pilot request           |

## 4. Use Cases And Jobs To Be Done

1. **Connect product surface:** connect website and repo so Khanect can map real UI and source signals.
2. **Describe workflow:** provide goal, safe inputs, forbidden actions, auth hints, entities, and success signals.
3. **Generate artifacts:** produce workflow-level OpenAPI, MCP bundle, Generative UI metadata, patch package, and report.
4. **Verify readiness:** see evidence, confidence, blockers, validation status, and next action.
5. **Run locally:** preview/apply patch and invoke a local tool with `khanect mcp call` before paying for hosted runtime.
6. **Publish hosted MCP:** expose qualified workflow through scoped hosted endpoint with metering, audit, rollback, and billing.
7. **Measure adoption:** track agent calls, success/failure, outcomes, readiness distribution, and expansion opportunities.

## 5. Packaging And Pricing Hypotheses

Prices and limits below are beta hypotheses, not final commercial commitments. Pricing should remain adjustable until hosted usage, support cost, scan cost, and conversion data exist.

### 5.1 Plan Principles

- Free should prove local value without production hosted access.
- Pro should monetize active founders once they need hosted MCP, higher scan limits, analytics, or repeat workflows.
- Growth/Enterprise should monetize governance, volume, support, retention, security review, and future team controls.
- Hosted MCP should carry usage-based monetization because runtime calls create ongoing cost, risk, and customer value.
- Plans must enforce security/readiness gates, not bypass them.

### 5.2 Plan Matrix

| Capability                         | Free Developer                            | Pro                                                                                 | Growth / Enterprise                                                    |
| ---------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Ideal user                         | Evaluating one workflow                   | Active founder shipping beta workflow                                               | Team or higher-volume SaaS                                             |
| Connected websites                 | 1                                         | Multiple                                                                            | Higher/custom                                                          |
| Workflow scans                     | Low monthly cap                           | Higher monthly cap                                                                  | Custom/high volume                                                     |
| Generated OpenAPI/MCP/patch/report | Included with caps                        | Included with higher caps                                                           | Included with priority options                                         |
| Local MCP                          | Included                                  | Included                                                                            | Included                                                               |
| Hosted MCP publish                 | Not included; current mock blocks publish | Included after `ready_hosted` gates; current mock allows deterministic publish only | Included with higher controls; current mock uses same gate model       |
| Hosted usage                       | None                                      | Included calls + overage; current mock uses 1,000 included calls                    | Committed volume/custom terms; current mock uses 10,000 included calls |
| Usage analytics                    | Basic local/report analytics              | Hosted usage and outcome analytics                                                  | Advanced exports/retention                                             |
| Audit/support                      | Basic request IDs                         | Standard support and audit views                                                    | Priority support/security review                                       |
| Team/workspace controls            | Not included                              | Limited/future                                                                      | Roles, SSO/SCIM future                                                 |

### 5.3 Usage-Based Hosted MCP Monetization

Primary usage unit: hosted MCP tool call, counted after runtime authentication and policy evaluation. Billing and analytics should separate:

- attempted calls,
- blocked calls,
- successful target calls,
- failed target calls,
- mutating/sensitive calls,
- latency bands,
- workflow/server/project attribution.

Recommended billable basis for beta: successful or policy-allowed hosted tool executions, with blocked abuse/rate-limit events excluded or treated separately. Usage dashboard must show current plan limit, included usage, overage risk, call success/failure, rate-limit events, and recent audit trail.

Current implementation is mock-first: `free_developer` has no hosted publish entitlement, `pro` allows up to 5 hosted servers and 1,000 included hosted calls, and `growth_enterprise` allows up to 50 hosted servers and 10,000 included hosted calls. Mock usage counts one successful hosted call as billable, keeps failed and policy-blocked calls visible but non-billable, and produces deterministic event IDs/request IDs for support traces. Stripe checkout, billing portal, paid invoice collection, real metering persistence, and external runtime costs remain deferred until production hosted MCP work.

Usage controls:

- per-plan monthly included hosted calls,
- per-server/project/tool rate limits,
- hard cap and alert threshold options,
- pause/revoke/rollback controls,
- transparent event-level request IDs for support.

### 5.4 Expansion Levers

- More websites and workflows.
- More hosted MCP calls.
- Longer artifact/report/audit retention.
- Additional seats and roles.
- Priority scan/generation queues.
- Security review package and compliance evidence exports without certification claims.
- Advanced analytics for agent outcomes and ROI.

## 6. Acquisition Strategy

### 6.1 Founder-Led Demos

Canonical demo should use one CRM-like workflow:

1. connect website,
2. link repo through CLI,
3. describe "Create contact" workflow with safe inputs,
4. scan UI/repo evidence,
5. review OpenAPI/MCP/Generative UI/patch/report artifacts,
6. preview/apply patch,
7. run local MCP,
8. publish hosted only after gates pass,
9. show usage/outcome analytics.

Demo claim: one workflow becomes reviewable agent infrastructure with evidence. Do not claim arbitrary app automation.

### 6.2 Content And Community

Target channels:

- SaaS founder communities,
- AI builder and MCP communities,
- developer tool audiences,
- Cursor/Claude Code/pair-programming users,
- API and platform engineering communities.

Content themes:

- "Turn a CRM workflow into an MCP tool safely."
- "Why endpoint dumps are bad agent tools."
- "Local-first MCP before hosted agent traffic."
- "Readiness evidence beats agent-ready claims."
- "How to meter and audit hosted MCP usage."

### 6.3 Open Source And Developer Proof

Credibility assets may include:

- generated MCP server template,
- Generative UI response examples,
- local runtime sample,
- OpenAPI validation helper,
- example readiness report.

Open-source examples should prove interoperability without exposing proprietary scan/generation logic prematurely.

## 7. Activation Funnel

Activation path must match product and CLI docs.

| Funnel stage    | User action                       | Product signal                                           | Success metric                         | Main drop-off risk                    |
| --------------- | --------------------------------- | -------------------------------------------------------- | -------------------------------------- | ------------------------------------- |
| Website connect | Connect target SaaS URL           | Website record created                                   | Time to first connected website        | Unclear consent or auth setup         |
| Project link    | Run CLI login/link                | Repo metadata linked without secrets                     | Project link success rate              | Install/auth friction                 |
| Workflow scan   | Provide workflow goal/safe inputs | Scan starts and stage events appear                      | Time to first scan                     | Too much setup detail                 |
| Artifact review | Review report/artifacts           | OpenAPI/MCP/patch/report generated or actionable failure | Artifact generation success rate       | Plausible but untrusted output        |
| Patch/local MCP | Preview/apply and run local MCP   | `ready_local` workflow runs locally                      | Time to first local MCP run            | Patch conflicts or runtime env issues |
| Hosted publish  | Publish qualified workflow        | `ready_hosted` hosted MCP active                         | Hosted publish conversion              | Security/billing gates incomplete     |
| Usage analytics | Agents call hosted MCP            | Usage/outcome events visible                             | Hosted call success/failure, expansion | Low value visibility                  |

Primary activation event: first successful local MCP run for one workflow.

Secondary activation event: first hosted MCP publish with usage visible.

North-star metric: active connected workflows at `ready_local` or `ready_hosted` with successful local or hosted tool call.

## 8. Retention And Expansion Motion

Retention comes from repeated evidence-backed workflow improvement and hosted usage value.

Product should drive:

- scan another workflow,
- improve `needs_setup`, `blocked`, or `partial` workflows,
- rerun scan after app changes,
- move from `ready_local` to `ready_hosted` only when controls pass,
- inspect hosted usage, failures, and business outcomes,
- pause/rollback/revoke with confidence when needed.

Expansion triggers:

- users add second website or workflow,
- hosted calls approach included usage,
- team asks for roles/audit retention,
- security review needed for larger customer,
- support requests cluster around advanced analytics or governance.

## 9. Sales, Success, And Support Motion

Beta motion should be founder-led and high-touch for first design partners.

### 9.1 Qualification Questions

- What one workflow would customers ask agents to perform?
- Does workflow have safe test inputs and clear success signal?
- Can customer link repo locally through CLI?
- Is workflow destructive, sensitive, or high-risk?
- Is local MCP enough for first value, or is hosted required?
- Which compliance/security claims will buyer require?

### 9.2 Sales Assets

- CRM workflow demo video.
- Sample readiness report.
- Security guardrails one-pager.
- Local-first onboarding guide.
- Hosted MCP usage/billing explanation.
- Known beta limits page.

### 9.3 Support Requirements

Support must be able to trace:

- request IDs,
- scan IDs,
- artifact IDs,
- MCP server IDs,
- usage event IDs,
- audit events,
- readiness status and blocker reason.

Current mock support UI contracts show redacted audit events, request IDs, failure/policy-block counts, and beta checklist gates. Public support contact, incident rota, and support drill evidence remain launch blockers before external beta.

Support posture: diagnose evidence and next action, not promise black-box automation.

## 10. Messaging Guardrails

Use:

- "workflow-level agent readiness",
- "evidence-backed readiness",
- "OpenAPI and MCP artifacts generated from website and repo signals",
- "local-first validation before hosted publish",
- "hosted MCP gated by readiness, scopes, audit, usage, billing, and policy controls",
- "beta constraints and supported workflow types."

Avoid:

- "automate any website",
- "fully agent-ready in minutes" without qualifiers,
- "production-safe mutations" during beta,
- "SOC2 compliant", "HIPAA compliant", "PCI compliant", "ISO certified" before formal certification,
- "hosted MCP available for all scans" before `ready_hosted` gates,
- claims that generated code requires no human review.

Security/compliance language may say Khanect is designed for SOC2-readiness evidence and beta security controls. It must not imply certification.

## 11. Readiness, Launch Gates, And Roadmap Alignment

### 11.1 Readiness Statuses

| Status         | GTM meaning                                                        | Allowed claim                             |
| -------------- | ------------------------------------------------------------------ | ----------------------------------------- |
| `needs_setup`  | Customer has not provided required repo/auth/safe input/hints.     | "Setup required before scan/runtime."     |
| `blocked`      | Non-retryable issue prevents progress.                             | "Khanect found blocker with next action." |
| `partial`      | Evidence/artifacts exist but gates are incomplete.                 | "Partially ready; review missing gates."  |
| `ready_local`  | Valid artifacts can be inspected and run locally.                  | "Ready for local MCP validation."         |
| `ready_hosted` | Hosted policy, auth, audit, usage, billing, and safety gates pass. | "Ready for hosted MCP publish."           |

### 11.2 Roadmap Phase Alignment

| Phase                                  | GTM posture                             | Monetization posture                                   |
| -------------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| Phase 0 Documentation/foundation       | Internal alignment only                 | No pricing commitment                                  |
| Phase 1 SaaS shell/data/security       | Private demos of dashboard shell        | No paid usage                                          |
| Phase 2 CLI/project linking            | Developer onboarding proof              | Free Developer path validated                          |
| Phase 3 Workflow scan/evidence         | Show scan progress and report skeleton  | No hosted claims                                       |
| Phase 4 Artifact generation/reports    | Demo artifact value and report evidence | Validate Pro willingness, no hosted revenue dependency |
| Phase 5 Verification/readiness         | Market trust/readiness model            | Package around verified local value                    |
| Phase 6 Local MCP/patch apply          | External beta activation target         | Free-to-Pro conversion hypothesis begins               |
| Phase 7 Hosted MCP/billing/usage/audit | Paid hosted MCP available behind gates  | Pro/Growth monetization begins                         |
| Phase 8 Beta launch readiness          | Public beta GTM with constraints        | Plan limits and hosted usage tested                    |
| Phase 9 Post-beta expansion            | Segment expansion by metrics            | Enterprise/team/advanced analytics expansion           |

### 11.3 Beta Launch Gates For GTM

GTM can launch external beta only when:

- website → workflow scan → artifacts → local MCP story repeats in staging/production-like conditions,
- security launch gates pass,
- readiness statuses and next actions are visible,
- CLI install/onboarding/troubleshooting docs exist,
- support can trace request IDs and failure taxonomy,
- hosted MCP, if offered, has plan controls, usage visibility, audit, pause/rollback, and `ready_hosted` gate enforcement,
- marketing copy states beta limits and avoids certification claims.

## 12. Metrics Model

Current mock implementation exposes activation analytics and funnel summaries for connected websites, linked repositories, workflow scans, artifact review, local MCP readiness, hosted publish, usage visibility, readiness distribution, failed scans, policy-blocked calls, and support request IDs. These metrics are in-memory/control-plane derived for beta validation; warehouse instrumentation, export format, retention windows, and attribution vendor are deferred until production analytics decisions.

| Metric                              | Stage         | Owner           | Why it matters                          |
| ----------------------------------- | ------------- | --------------- | --------------------------------------- |
| Time to first connected website     | Activation    | Product/GTM     | Measures website onboarding friction    |
| Project link success rate           | Activation    | DevEx           | Measures CLI onboarding viability       |
| Time to first workflow scan         | Activation    | Product/Worker  | Measures setup clarity                  |
| Scan completion rate                | Core value    | Worker/Product  | Measures pipeline reliability           |
| Artifact generation success rate    | Core value    | Worker/API      | Measures generated artifact usefulness  |
| Schema validation pass rate         | Trust         | API/MCP         | Measures OpenAPI/MCP quality            |
| Readiness distribution              | Trust/support | Product/Support | Shows where customers get stuck         |
| Time to first local MCP run         | Activation    | CLI/GTM         | Primary activation event                |
| Patch preview-to-apply rate         | Trust         | DevEx           | Measures generated patch confidence     |
| Hosted publish conversion           | Monetization  | GTM/Billing     | Measures local-to-paid conversion       |
| Hosted MCP call success/failure     | Runtime       | Ops/GTM         | Measures paid runtime value/reliability |
| Usage expansion per website         | Monetization  | GTM/Billing     | Measures retention and expansion        |
| Support tickets by failure taxonomy | Support       | Success/Product | Finds docs/product gaps                 |

## 13. Experiments

| Experiment                         | Hypothesis                                           | Success signal                                     | Guardrail                                    |
| ---------------------------------- | ---------------------------------------------------- | -------------------------------------------------- | -------------------------------------------- |
| CRM workflow design partner cohort | Narrow CRM-like workflow beats broad app positioning | More users reach local MCP                         | Do not generalize beyond supported workflows |
| Free Developer local-first offer   | Free local MCP increases trust and Pro conversion    | Local MCP activation, later hosted publish         | Free caps protect scan/runtime costs         |
| Hosted MCP usage dashboard         | Visible usage/outcomes justify paid Pro              | Hosted publish and retention                       | Usage must be accurate and explainable       |
| Security guardrails copy test      | Evidence/gates messaging increases buyer trust       | Demo-to-beta conversion, fewer security objections | No compliance overclaims                     |
| Open-source MCP sample             | Developer proof reduces skepticism                   | CLI installs, repo stars, qualified signups        | Avoid exposing proprietary generation logic  |
| Blocker-first report UX            | Actionable blocked states reduce churn               | Higher rerun/fix rate                              | Do not hide risk to improve conversion       |

## 14. Objections And Responses

| Objection                                   | Response                                                                                                                                                                            |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Can agents safely mutate production data?" | Beta defaults to non-destructive verification, safe inputs, forbidden actions, scopes, policy gates, confirmations, and audit. Risky hosted calls require gates and may be blocked. |
| "Do you replace our API team?"              | No. Khanect generates reviewable workflow-level artifacts and patches; developers inspect, validate, and choose what to apply or host.                                              |
| "Can you support our whole app?"            | Beta focuses on one high-value workflow at a time, starting with CRM-like patterns. Broader coverage follows evidence and metrics.                                                  |
| "Are you SOC2/HIPAA/PCI compliant?"         | Not certified yet. Khanect is designed with beta security controls and SOC2-readiness evidence, but makes no certification claim until audited/certified.                           |
| "Why pay if local MCP works?"               | Local MCP proves value. Paid plans add hosted runtime, managed auth wrapper, usage analytics, higher limits, support, audit, and expansion controls.                                |
| "Will generated artifacts be wrong?"        | Khanect uses validation, evidence links, confidence, browser verification, and human preview to avoid hidden false-ready claims.                                                    |
| "Is hosted usage billing transparent?"      | Usage dashboard should show included usage, overage risk, event IDs, success/failure, rate limits, and audit trail.                                                                 |

## 15. Risks And Mitigations

| Risk                                  | GTM impact                     | Mitigation                                                          |
| ------------------------------------- | ------------------------------ | ------------------------------------------------------------------- |
| Claims outrun readiness               | Trust and compliance risk      | Use gated readiness/status language and beta constraints            |
| Hosted runtime ships before controls  | Security/billing/support risk  | Block hosted behind Phase 7 gates and `ready_hosted`                |
| Setup friction kills activation       | Low conversion                 | Invest in CLI doctor, guided workflow intake, clear next actions    |
| Generated artifacts feel untrusted    | Low patch/local MCP activation | Evidence links, validation, preview, confidence, reversible patches |
| Free plan cost too high               | Cost leakage                   | Cap scans, artifacts, retention, and hosted access                  |
| Usage billing disputes                | Revenue/trust risk             | Idempotent usage events, transparent dashboard, audit IDs           |
| Support cannot diagnose beta failures | Churn                          | Request IDs, failure taxonomy, support runbook, known limits        |
| ICP too broad                         | Weak messaging                 | Start with technical SaaS founders and CRM-like workflows           |

## 16. Acceptance Criteria For This GTM Spec

- Defines positioning, ICP, personas, use cases, packaging, pricing logic, acquisition, activation, retention, expansion, sales/support motion, objections, metrics, experiments, launch gates, and risks.
- Covers Free Developer, Pro, Growth/Enterprise, and hosted MCP usage-based monetization.
- Describes funnel from website connect to hosted MCP usage analytics.
- Uses security/compliance guardrails without claiming certifications.
- Aligns monetization and launch readiness with roadmap phases and readiness statuses.

## 17. Milestone 1 Website Readiness Claims Boundary

Website Readiness is first **target** module. `public-web-v1` is contract-only target, not a public offer, shipped product, or production-ready service. SaaS Action Readiness remains separate/additive. All launch copy must trace normative capability claims to [capability matrix](website-readiness/capability-matrix.md) and follow [claims policy](website-readiness/claims-policy.md).

Permitted target wording is bounded: local-first target assessment, diagnostic score plus mandatory gates, explicit strict-metadata upload request, and diagnosis plus customer-agent handoff. Under [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), customer-controlled AI agent owns repository changes; Website Readiness does not generate/apply patches, execute remediation, merge, or deploy. Copy must name profile/version, implementation evidence, evidence environment/freshness, limitation, and current support status.

Do not claim crawling, authenticated browsing, browser support, hosted operation, production safety, automatic remediation/deployment, certification, security/compliance/WCAG conformance, ranking, indexing, traffic, citation, answer inclusion, universal agent/model/client behavior, or arbitrary-site/unqualified Lighthouse 100. Playwright three-engine and Lighthouse Chromium-only descriptions remain target contracts pending executable evidence. Repository Apache licensing remains inactive; do not market Apache-2.0 licensing. Full lifecycle launch proof controls any future public release claim.
