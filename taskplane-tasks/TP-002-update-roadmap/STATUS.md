# TP-002: Update Roadmap — Status

**Current Step:** Step 3: Consistency check against backlog and docs
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-26
**Review Level:** 1
**Review Counter:** 3
**Iteration:** 1
**Size:** M

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it — aim for 2-5 outcome-level items per step, not exhaustive implementation scripts.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied
- [x] Current roadmap structure and gaps identified

---

### Step 1: Align roadmap scope and sequencing
**Status:** ✅ Complete

**Plan-review checkpoint**

- [x] Review `docs/10-roadmap.md` and updated docs `01`–`09` for roadmap-relevant requirements
- [x] Identify stale/missing phases, dependencies, gates, metrics, and risks
- [x] Decide revised phase model without duplicating implementation backlog
- [x] Record concise plan in STATUS.md before editing

---

### Step 2: Refine roadmap document
**Status:** ✅ Complete

- [x] Rewrite/refine `docs/10-roadmap.md` as a full roadmap with phases, goals, deliverables, dependencies, owners/areas, exit criteria, risks, metrics, and launch gates
- [x] Include SaaS shell, data/security foundation, CLI/project linking, workflow scans, artifacts, MCP/generative UI, browser verification, local MCP, hosted MCP, billing/usage, beta launch, and post-beta expansion
- [x] Align canonical readiness statuses: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`
- [x] Add dependency and gate tables so sequencing is actionable
- [x] Keep roadmap distinct from `docs/12-implementation-backlog.md`

---

### Step 3: Consistency check against backlog and docs
**Status:** 🟨 In Progress

- [ ] Check `docs/12-implementation-backlog.md` for conflicts with roadmap phases
- [ ] Update `docs/12-implementation-backlog.md` only if roadmap creates an obvious mismatch or missing cross-reference
- [ ] Verify roadmap terminology matches updated API/MCP/data/security/design docs
- [ ] Verify launch gates include security, artifacts, hosted runtime, billing/usage, support traceability, and docs readiness
- [ ] R003: Map backlog epics/sequence against roadmap phases and confirm no reorder conflict
- [ ] R003: Reconcile `needs_input` vs canonical readiness statuses and decide whether backlog needs narrow update
- [ ] R003: Scan roadmap for non-canonical readiness/status words and clarify setup statuses versus readiness statuses
- [ ] R003: Cross-check API/MCP/data/security/design terms for auth scopes, policy gates, artifact ACL/versioning, usage/billing/audit, status vocabulary, RLS, and secret refs
- [ ] R003: Record launch gate checklist outcome in STATUS with source doc references

---

### Step 4: Testing & Verification
**Status:** ⬜ Not Started

- [ ] Docs verification completed
- [ ] Local doc references checked
- [ ] `git diff --check` passes
- [ ] All verification failures fixed

---

### Step 5: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] "Must Update" docs modified
- [ ] "Check If Affected" docs reviewed
- [ ] Discoveries logged
- [ ] Final summary added to execution log

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|
| 1 | plan | 1 | APPROVE | review_step inline |
| 2 | plan | 2 | APPROVE | review_step inline |
| 3 | plan | 3 | REVISE | .reviews/R003-plan-step3.md |

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Current roadmap is phase-based but lacks owner/area columns, dependency/gate tables, explicit metrics, canonical readiness statuses, and full launch gate coverage. | Address in Steps 1-3 roadmap rewrite. | docs/10-roadmap.md |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 00:31 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 00:31 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

- Step 1 source review: docs 01-09 confirm roadmap must center one safe CRM-like vertical slice, canonical readiness statuses, OpenAPI/MCP/artifact lineage, CLI local-first path, browser verification, hosted MCP policy gates, billing/usage/audit, support traceability, and security launch gates.
- Step 1 gaps: current roadmap misses explicit owner/area assignments, dependency matrix, readiness gate matrix, beta launch/security gate tables, metrics by phase, risk register, local-vs-hosted sequencing detail, support/docs gates, and status vocabulary alignment.
- Revised phase model: keep 0-8 + post-beta, but make Phase 1 foundation include SaaS shell/data/security baseline; Phase 2 CLI/project link; Phase 3 workflow scan/evidence; Phase 4 artifact generation/reporting; Phase 5 browser verification/readiness; Phase 6 local MCP/patch apply; Phase 7 hosted MCP/billing/usage/audit; Phase 8 beta launch/support/docs/GTM. Use tables for phases, dependencies, gates, metrics, and risks; reference backlog for task detail instead of duplicating stories.
- Step 2 edit plan: rewrite `docs/10-roadmap.md` into execution roadmap with summary, principles, phase table, phase details, dependency/gate tables, readiness gates, beta launch gates, metrics, risk register, post-beta path, and backlog relationship. Keep implementation tasks in `docs/12-implementation-backlog.md`, not roadmap.
- Step 3 revised plan after R003: compare backlog epics 1-16 and sequence against roadmap phases; explicitly reconcile `needs_input` as scan job state versus readiness terms; scan roadmap for status vocabulary; cross-check API/MCP/data/security/design terms; record launch gate checklist with source docs. Modify backlog only if mismatch needs cross-reference.
| 2026-05-26 00:37 | Review R001 | plan Step 1: APPROVE |
| 2026-05-26 00:37 | Review R002 | plan Step 2: APPROVE |
| 2026-05-26 00:40 | Review R003 | plan Step 3: REVISE |
