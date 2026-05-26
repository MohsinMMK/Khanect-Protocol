# TP-008: Core API Resources For Projects, Websites, Repositories, And Workflows — Status

**Current Step:** Step 1: Plan concrete implementation
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-26
**Review Level:** 3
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
- [ ] R001: sharpen plan with exact endpoint coverage, relationship authorization, idempotency semantics, error envelope mapping, and docs/deferred scope
- [x] Defer ambiguous features with explicit blocker notes instead of guessing

---

### Step 2: Implement deliverables
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [ ] Implement project, website, repository, and workflow API routes/services
- [ ] Add request validation, error envelopes, pagination/idempotency where applicable
- [ ] Add API tests covering happy paths, validation, authz, and tenant isolation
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
| 2026-05-26 13:32 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 13:32 | Step 0 started | Preflight |

---

## Blockers

*None*

Deferred/ambiguous: real HTTP server/router adapter, database-backed idempotency TTL, workspace membership RBAC, target website reachability checks, and production auth provider integration remain out of TP-008 scope; implement mock-first in-process API contracts only.

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 1 plan: implement framework-neutral in-process control API in `apps/api/src/resources.ts` with request/response envelopes, mock bearer auth via TP-007 helpers, tenant isolation via `InMemoryKhanectStore`, cursor pagination, mutation idempotency, validation helpers, and services/routes for projects, websites, repositories, workflows. Export from `apps/api/src/index.ts`; add `apps/api/src/resources.test.ts` for happy paths, validation, authz/tenant isolation, pagination, idempotency conflict; add `@khanect/storage` dependency to API package; update `docs/05-api-auth-openapi.md` and `docs/08-data-model.md` for implemented mock behavior.
| 2026-05-26 13:34 | Review R001 | plan Step 1: REVISE |
