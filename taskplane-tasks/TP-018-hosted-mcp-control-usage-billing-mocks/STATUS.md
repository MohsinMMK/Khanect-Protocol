# TP-018: Hosted MCP Control Mock, Usage, And Billing Mocks — Status

**Current Step:** Step 4: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 2
**Review Counter:** 8
**Iteration:** 8
**Size:** M

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied
- [x] Relevant docs reviewed and current repo state inspected

---

### Step 1: Plan concrete implementation
**Status:** ✅ Complete

- [x] Inspect current code/doc state and identify exact files to create or modify
- [x] Record concise implementation plan in STATUS.md
- [x] Defer ambiguous features with explicit blocker notes instead of guessing
- [x] R001: Add exact usage/billing route matrix, response contracts, and tests to plan
- [x] R001: Add concrete hosted publish gates, tenant isolation, and state transition behavior to plan
- [x] R001: Add deterministic storage/source-of-truth approach for MCP servers, usage events, billing mocks

---

### Step 2: Implement deliverables
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [x] Implement billing fixture/model helpers for plans, usage events, limits, subscriptions, invoices, and summaries
- [x] Implement API hosted MCP server mock endpoints, usage routes, billing route, gates, state transitions, and tenant isolation
- [x] Implement framework-neutral web hosted MCP and billing dashboard view models
- [x] Add tests for publish/pause/status mocks, blocked gates, tenant isolation, usage events/limits, billing subscription, and billing UI
- [x] Run targeted tests for changed packages/apps

---

### Step 3: Testing & Verification
**Status:** ✅ Complete

- [x] FULL test suite passing
- [x] Integration/smoke checks complete where applicable
- [x] All failures fixed or documented with evidence
- [x] Build passes
- [x] R004: Ensure usage event IDs are unique across multiple MCP servers and cursor pagination returns every event once

---

### Step 4: Documentation & Delivery
**Status:** ✅ Complete

- [x] "Must Update" docs modified
- [x] "Check If Affected" docs reviewed
- [x] Discoveries/deferred work logged
- [x] R006: Align API docs publish and usage summary samples with implemented deterministic mock response contracts
- [x] R006: Keep Step 4 delivery status consistent while revisions remain open
- [x] R007: Align blocked publish docs with actual error envelope details and remove nonexistent publish policy gate

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Hosted MCP production runtime, rollback execution, Stripe checkout/portal/webhooks, real metering persistence, OAuth registration, and secret storage remain beyond mock scope. | Deferred to future production hosted MCP/billing work; docs updated to distinguish current deterministic mocks from future integrations. | `docs/05-api-auth-openapi.md`, `docs/11-gtm-monetization.md`, Deferred Scope |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 17:08 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 17:08 | Step 0 started | Preflight |
| 2026-05-26 17:20 | Worker iter 1 | done in 723s, tools: 113 |
| 2026-05-26 17:20 | Step 3 started | Testing & Verification |
| 2026-05-26 17:20 | Worker iter 2 | done in 10s, tools: 0 |
| 2026-05-26 17:20 | Soft progress | Iteration 2: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:21 | Worker iter 3 | done in 10s, tools: 0 |
| 2026-05-26 17:21 | Soft progress | Iteration 3: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:21 | Worker iter 4 | done in 10s, tools: 0 |
| 2026-05-26 17:21 | Soft progress | Iteration 4: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:21 | Worker iter 5 | done in 10s, tools: 0 |
| 2026-05-26 17:21 | Soft progress | Iteration 5: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:21 | Worker iter 6 | done in 10s, tools: 0 |
| 2026-05-26 17:21 | Soft progress | Iteration 6: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:21 | Worker iter 7 | done in 10s, tools: 0 |
| 2026-05-26 17:21 | Soft progress | Iteration 7: 0 new checkboxes but uncommitted source changes detected — not counting as stall |
| 2026-05-26 17:48 | Worker iter 8 | done in 1591s, tools: 108 |
| 2026-05-26 17:48 | Task complete | .DONE created |

---

## Blockers

*None*

## Deferred Scope

- Production hosted MCP runtime deployment, real endpoint provisioning, secret storage, OAuth client registration, Stripe/paid checkout integration, and real metering persistence are deferred; TP-018 implements deterministic in-memory mocks only per prompt constraints.

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 4 doc review (2026-05-26): Reviewed Check If Affected docs `docs/01-prd.md`, `docs/02-trd.md`, `docs/03-architecture.md`, `docs/10-roadmap.md`, and `docs/12-implementation-backlog.md` for hosted MCP, usage, billing, and `ready_hosted` language. No source-scope changes required: those docs remain higher-level/future-facing and still align with mock-first implementation plus explicit production deferrals captured in `docs/05-api-auth-openapi.md` and `docs/11-gtm-monetization.md`.

Step 1 plan (2026-05-26):
- Modify `packages/billing/src/index.ts` and `packages/billing/src/index.test.ts` to expose deterministic plan, usage event, invoice, limit, and dashboard-summary mock models. No new dependencies.
- Add API hosted MCP mock routing in `apps/api/src/resources.ts` with tests in `apps/api/src/resources.test.ts`: `GET /mcp-servers`, `POST /mcp-servers`, `GET /mcp-servers/{id}`, `POST /mcp-servers/{id}/publish`, `POST /mcp-servers/{id}/pause`, `GET /mcp-servers/{id}/usage`, `GET /usage/summary`, `GET /usage/events`, and `GET /billing/subscription`. Response envelopes keep existing `{data, request_id}` / list pagination shape. Usage summary includes plan id/name, included calls, used billable calls, remaining calls, overage risk, and limit status. Usage event lists include deterministic `use_` events with outcome, billable flag, policy status, tool/server/project attribution. Billing subscription returns mock subscription/account, plan limits, billing period, invoice summary, and hosted publish entitlement. Tests cover route status, response contracts, pagination where relevant, usage limits, and billing dashboard inputs.
- Hosted publish gate: `POST /mcp-servers` accepts same-tenant `mcp_bundle` artifact id, scopes, and optional label; draft derives project/website/workflow/readiness/version from artifact/scan. `POST /publish` stays mock-only, never provisions endpoint, and succeeds only when same-tenant server has readiness `ready_hosted`, non-empty scopes, plan allows hosted publish, and package policy marks publish allowed; otherwise returns deterministic 403 `HOSTED_MCP_NOT_ALLOWED`-style validation via existing error envelope. `POST /pause` changes active/publishing server to `paused` with `paused_at`; `GET`/list enforce tenant isolation from linked artifact/scan/project for every path.
- Extend `apps/web/src/index.ts` and `apps/web/src/index.test.ts` with framework-neutral hosted MCP and billing dashboard view models showing publish/pause/status/usage-limit states.
- Store/source of truth: `packages/billing` owns deterministic fixtures/helpers and pure usage aggregation/limit evaluation; `KhanectResourceApi` owns per-instance in-memory hosted MCP server map plus generated usage events tied to `project_id`, `website_id`, `workflow_id`, `artifact_id`, and `mcp_server_id`. IDs use existing `createMockId`/sequence patterns. No global mutable state. List/read paths filter by same-tenant projects accessible through source artifacts/scans; cross-user reads return 404. Billing subscription mock is generated per owner/project from package fixtures, not persisted external state.
- Update `docs/05-api-auth-openapi.md` and `docs/11-gtm-monetization.md` to mark implemented mock behavior and remaining production deferrals. Tests required: publish/pause/status success, blocked publish gates, tenant isolation for server/usage, usage event summary/limits, billing subscription contract, and billing/hosted dashboard view model.
| 2026-05-26 17:11 | Review R001 | plan Step 1: REVISE |
| 2026-05-26 17:12 | Review R002 | plan Step 1: APPROVE |
| 2026-05-26 17:13 | Review R003 | plan Step 2: APPROVE |
| 2026-05-26 17:27 | Review R004 | code Step 3: REVISE |
| 2026-05-26 17:32 | Review R005 | code Step 3: APPROVE |
| 2026-05-26 17:40 | Review R006 | code Step 4: REVISE |
| 2026-05-26 17:43 | Review R007 | code Step 4: REVISE |
| 2026-05-26 17:45 | Review R008 | code Step 4: APPROVE |
| 2026-05-26 17:25 | Review R004 | code Step 3: REVISE |
| 2026-05-26 17:39 | Review R005 | code Step 3: APPROVE |
| 2026-05-26 17:42 | Review R006 | code Step 4: REVISE |
| 2026-05-26 17:45 | Review R007 | code Step 4: REVISE |
| 2026-05-26 17:47 | Review R008 | code Step 4: APPROVE |
