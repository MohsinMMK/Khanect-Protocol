# TP-009: Web Shell, Design System, And Onboarding Dashboard — Status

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
- [ ] R001: Add exact Step 2 file set and explicit browser-framework deferral boundary to plan

---

### Step 2: Implement deliverables
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [ ] Create web app shell, navigation, routes, and dashboard layout
- [ ] Implement design tokens and core UI components from design system
- [ ] Add onboarding/demo screens wired to mock API contracts and UI tests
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
| No React/Vite/Next dependency exists in current web package; TP-009 will implement typed shell/dashboard render contracts instead of inventing framework setup. | Deferred concrete browser framework selection to future app framework task; tests cover shell data and UI contracts. | `apps/web/package.json`, `apps/web/src/index.ts` |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 12:04 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 12:04 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 1 implementation plan:
- `packages/ui/src/index.ts` becomes framework-neutral design-system module: semantic tokens, status tone mappings, button/card/badge/component view-model helpers; tests verify token use and accessibility metadata.
- `apps/web/src/index.ts` becomes mock-first web shell/dashboard/onboarding model using shared statuses and UI helpers; routes include dashboard, websites, workflows, scans, artifacts, settings; tests verify navigation, dashboard metrics/actions, onboarding demo contract, no secrets/external calls.
- Docs update later: `docs/07-design-system.md` with implemented package helpers and `docs/01-prd.md` with mock-first beta dashboard scope.
- Keep no runtime framework dependency in this task; current repo packages are TypeScript libraries, so shell is represented as typed render/model contracts until app framework task exists.
| 2026-05-26 12:06 | Review R001 | code Step 1: REVISE |
