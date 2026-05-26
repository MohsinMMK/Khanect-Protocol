# TP-015: Reports, Readiness Scoring, And Artifact Previews — Status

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
- [ ] R001: Add exact dependency manifest changes or no-new-dependency statement to plan
- [ ] R001: Add concrete source/test/doc file list to plan
- [ ] R001: Add concrete API route contract and tenant-scope behavior to plan

---

### Step 2: Implement deliverables
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [ ] Implement readiness scoring model and report API from scan/artifact evidence
- [ ] Implement artifact preview UI for OpenAPI, MCP, generative UI, and reports
- [ ] Add tests for scoring rules, report rendering, and preview fallbacks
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
| R001 | Plan | 1 | REVISE | `.reviews/R001-plan-step1.md` |

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Hosted publish/readiness and real persistence remain future-scope; TP-015 implements mock-first local readiness reports/previews only. | Deferred per task guardrails; no blocker for local mock implementation. | Step 1 plan |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 16:31 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 16:31 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

R001 suggestions: keep previews metadata-only; deterministic scoring with blockers/warnings/next actions; hosted publish, durable persistence, real external verification deferred.

Step 1 plan:
- Modify `packages/readiness/src/index.ts` and tests to compute evidence-based readiness reports from scan, artifact, validation, event, and verification inputs; expose score, status, gates, blockers, warnings, next actions, and report artifact content.
- Modify `packages/artifacts/src/index.ts` and tests to enrich previews for `openapi_spec`, `mcp_bundle`, `generative_ui_examples`, `readiness_report`, and fallback artifact types without leaking raw content.
- Modify `apps/api/src/resources.ts` and tests to add authenticated tenant-scoped scan readiness/report endpoints backed by artifact registry/readiness helpers.
- Modify `apps/web/src/index.ts` and tests to add framework-neutral report and artifact preview view models matching design-system language and fallback states.
- Update required docs: `docs/01-prd.md`, `docs/07-design-system.md`, `docs/10-roadmap.md`; review listed check-if-affected docs.
| 2026-05-26 16:34 | Review R001 | plan Step 1: REVISE |
