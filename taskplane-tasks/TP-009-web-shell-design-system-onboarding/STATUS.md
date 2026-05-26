# TP-009: Web Shell, Design System, And Onboarding Dashboard — Status

**Current Step:** Step 4: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 2
**Review Counter:** 8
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
- [x] R001: Add exact Step 2 file set and explicit browser-framework deferral boundary to plan

---

### Step 2: Implement deliverables
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [x] Implement `@khanect/ui` framework-neutral design tokens, component helpers, and tests
- [x] Implement `@khanect/web` shell/navigation/dashboard/onboarding contracts with UI/shared package wiring and tests
- [x] Run targeted tests for changed packages/apps
- [x] R004: Fix web build exact optional `badge` issue and move runtime workspace imports to dependencies

---

### Step 3: Testing & Verification
**Status:** ✅ Complete

- [x] Verify R004 fixes with targeted web build/lint/test before full suite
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
| No React/Vite/Next dependency exists in current web package; TP-009 will implement typed shell/dashboard render contracts instead of inventing framework setup. | Browser-rendered app, routing library, hydration/runtime styling, and screenshots are deferred to future app-framework task; tests cover shell data and UI contracts. | `apps/web/package.json`, `apps/web/src/index.ts` |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 12:04 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 12:04 | Step 0 started | Preflight |
| 2026-05-26 12:38 | Worker iter 1 | done in 2091s, tools: 139 |
| 2026-05-26 12:38 | Task complete | .DONE created |

---

## Blockers

*None*

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 1 implementation plan:
- Exact Step 2 file set: `packages/ui/src/index.ts`, `packages/ui/src/index.test.ts`, `apps/web/src/index.ts`, `apps/web/src/index.test.ts`, `apps/web/package.json`, `docs/07-design-system.md`, `docs/01-prd.md`; touch `taskplane-tasks/CONTEXT.md` only if new deferred work must persist beyond this task.
- `packages/ui/src/index.ts` becomes framework-neutral design-system module: semantic tokens, status tone mappings, button/card/badge/component view-model helpers; `packages/ui/src/index.test.ts` verifies token use and accessibility metadata.
- `apps/web/package.json` adds `@khanect/ui` workspace dependency; `apps/web/src/index.ts` becomes mock-first web shell/dashboard/onboarding model using shared statuses and UI helpers; routes include dashboard, websites, workflows, scans, artifacts, settings; `apps/web/src/index.test.ts` verifies navigation, dashboard metrics/actions, onboarding demo contract, no secrets/external calls.
- Docs update later: `docs/07-design-system.md` with implemented package helpers and `docs/01-prd.md` with mock-first beta dashboard scope.
- Acceptance boundary: TP-009 deliverable is typed, framework-neutral shell/design/onboarding contract because current repo has no browser framework dependency. Browser-rendered app, routing library, hydration/runtime styling, and visual screenshots are explicitly deferred to future app-framework work; do not invent React/Vite/Next setup here.
| 2026-05-26 12:06 | Review R001 | code Step 1: REVISE |
| 2026-05-26 12:12 | Review R002 | code Step 1: APPROVE |
| 2026-05-26 12:13 | Review R003 | plan Step 2: APPROVE |
| 2026-05-26 12:17 | Review R004 | code Step 2: APPROVE |
| 2026-05-26 12:18 | Review R005 | plan Step 3: REVISE |
| 2026-05-26 12:35 | Review R007 | plan Step 3: APPROVE |
| 2026-05-26 12:37 | Review R008 | code Step 3: APPROVE |
