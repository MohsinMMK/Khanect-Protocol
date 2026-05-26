# TP-011: Workflow Intake, Scan Lifecycle, And Event Stream — Status

**Current Step:** Step 4: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 3
**Review Counter:** 5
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
**Status:** ✅ Complete

- [x] Inspect current code/doc state and identify exact files to create or modify
- [x] Record concise implementation plan in STATUS.md
- [x] Defer ambiguous features with explicit blocker notes instead of guessing

---

### Step 2: Implement deliverables
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [x] Implement API scan lifecycle contracts in `apps/api/src/resources.ts` with existing auth, tenancy, validation, idempotency, and event-listing patterns
- [x] Implement mock worker job leasing and deterministic scan state transitions in `packages/workers/src/index.ts`
- [x] Implement framework-neutral UI/API consumption contracts for scan intake/progress in `apps/web/src/index.ts`
- [x] Add tests for API scan lifecycle/retries/events, worker leasing/transitions, and web consumption contracts
- [x] Run targeted tests for changed packages/apps

---

### Step 3: Testing & Verification
**Status:** ✅ Complete

- [x] FULL test suite passing
- [x] Integration/smoke checks complete where applicable
- [x] All failures fixed or documented with evidence
- [x] Build passes

---

### Step 4: Documentation & Delivery
**Status:** ✅ Complete

- [x] "Must Update" docs modified
- [x] "Check If Affected" docs reviewed
- [x] Discoveries/deferred work logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Check-if-affected docs (`docs/01-prd.md`, `docs/10-roadmap.md`, `docs/12-implementation-backlog.md`) remain directionally aligned with mock-first scan lifecycle; must-update docs captured implementation specifics. | Reviewed only; no additional behavior/scope changes required. | Step 4 review |
| Production queue adapter, real HTTP/SSE transport, scan cancel/log/report endpoints, durable persistence, external analyzer/generator effects, and hosted auth remain deferred beyond TP-011. | Logged in Blockers/Notes as deferred non-blockers; later tasks own expansion. | STATUS Blockers/Notes; `docs/03-architecture.md`, `docs/05-api-auth-openapi.md` |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 13:55 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 13:55 | Step 0 started | Preflight |
| 2026-05-26 14:20 | Worker iter 1 | done in 1462s, tools: 151 |
| 2026-05-26 14:20 | Task complete | .DONE created |

---

## Blockers

*None*

Deferred by plan (not blockers): production queue, real HTTP/SSE server adapter, durable persistence, scan cancel endpoint, external URL extraction/repo analysis/browser verification, and hosted auth integration remain out of TP-011 mock-first scope.

---

## Notes

Implementation plan (Step 1):
- Modify `packages/shared/src/entities.ts`, `statuses.ts`, and `validation.ts` only as needed to support scan lifecycle vocabulary already present, preserving mock-safe entity contracts.
- Modify `apps/api/src/resources.ts` and `apps/api/src/resources.test.ts` to add `POST /workflows/{workflow_id}/scans`, `POST /scans/{scan_id}/rerun`, `GET /scans/{scan_id}`, and `GET /scans/{scan_id}/events`; validate workflow intake hints through existing workflow create/patch schemas and keep auth/tenant/idempotency behavior consistent with TP-008 resources.
- Modify `packages/workers/src/index.ts` and tests to add deterministic mock job lease/heartbeat/complete/fail helpers that transition scans through documented stages and append `scan_events` without external services.
- Modify `apps/web/src/index.ts` and tests to expose scan lifecycle/progress view-model contracts for UI/API consumption without browser framework assumptions.
- Update docs `docs/02-trd.md`, `docs/03-architecture.md`, and `docs/05-api-auth-openapi.md` to reflect implemented mock-first lifecycle endpoints/events and worker leasing behavior; review check-if-affected docs for no-op notes.

Ambiguity policy: production queue, real HTTP server adapter, SSE transport, cancel endpoint, durable persistence, external URL extraction/repo analysis/browser verification, and hosted auth remain deferred unless existing code clearly supports mock-safe contracts.

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.
| 2026-05-26 14:04 | Review R001 | code Step 1: APPROVE |
| 2026-05-26 14:05 | Review R002 | plan Step 2: APPROVE |
| 2026-05-26 14:13 | Review R003 | code Step 2: APPROVE |
| 2026-05-26 14:14 | Review R004 | plan Step 3: APPROVE |
| 2026-05-26 14:17 | Review R005 | code Step 3: APPROVE |
