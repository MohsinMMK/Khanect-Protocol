# TP-018: Hosted MCP Control Mock, Usage, And Billing Mocks — Status

**Current Step:** Step 1: Plan concrete implementation
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-26
**Review Level:** 2
**Review Counter:** 1
**Iteration:** 1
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
**Status:** 🟨 In Progress

- [x] Inspect current code/doc state and identify exact files to create or modify
- [x] Record concise implementation plan in STATUS.md
- [x] Defer ambiguous features with explicit blocker notes instead of guessing
- [ ] R001: Add exact usage/billing route matrix, response contracts, and tests to plan
- [ ] R001: Add concrete hosted publish gates, tenant isolation, and state transition behavior to plan
- [ ] R001: Add deterministic storage/source-of-truth approach for MCP servers, usage events, billing mocks

---

### Step 2: Implement deliverables
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [ ] Implement hosted MCP control-plane mock endpoints and UI states without deploy/infra
- [ ] Implement usage metering and billing-plan mock models with deterministic fixtures
- [ ] Add tests for publish/pause/status mocks, usage events, limits, and billing UI
- [ ] Run targeted tests for changed packages/apps

---

### Step 3: Testing & Verification
**Status:** ⬜ Not Started

- [ ] FULL test suite passing
- [ ] Integration/smoke checks complete where applicable
- [ ] All failures fixed or documented with evidence
- [ ] Build passes

---

### Step 4: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] "Must Update" docs modified
- [ ] "Check If Affected" docs reviewed
- [ ] Discoveries/deferred work logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 17:08 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 17:08 | Step 0 started | Preflight |

---

## Blockers

*None*

## Deferred Scope

- Production hosted MCP runtime deployment, real endpoint provisioning, secret storage, OAuth client registration, Stripe/paid checkout integration, and real metering persistence are deferred; TP-018 implements deterministic in-memory mocks only per prompt constraints.

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 1 plan (2026-05-26):
- Modify `packages/billing/src/index.ts` and `packages/billing/src/index.test.ts` to expose deterministic plan, usage event, invoice, limit, and dashboard-summary mock models. No new dependencies.
- Add API hosted MCP mock routing in `apps/api/src/resources.ts` with tests in `apps/api/src/resources.test.ts`: `GET/POST /mcp-servers`, `GET /mcp-servers/{id}`, `POST /mcp-servers/{id}/publish`, `POST /mcp-servers/{id}/pause`, plus usage/billing reads. Keep tenant checks via source artifacts/scans/projects; no deploy/infra/runtime calls.
- Extend `apps/web/src/index.ts` and `apps/web/src/index.test.ts` with framework-neutral hosted MCP and billing dashboard view models showing publish/pause/status/usage-limit states.
- Update `docs/05-api-auth-openapi.md` and `docs/11-gtm-monetization.md` to mark implemented mock behavior and remaining production deferrals.
| 2026-05-26 17:11 | Review R001 | plan Step 1: REVISE |
