# Task: TP-004 - Update Implementation Backlog

**Created:** 2026-05-26
**Size:** M

## Review Level: 1 (Plan Only)

**Assessment:** Single primary documentation file, but it turns the entire refined docs suite into execution backlog. Plan review should validate epic/task structure, dependency ordering, acceptance criteria, and roadmap alignment before editing.
**Score:** 3/8 — Blast radius: 1, Pattern novelty: 1, Security: 1, Reversibility: 0

## Canonical Task Folder

```
taskplane-tasks/TP-004-update-implementation-backlog/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Refine `docs/12-implementation-backlog.md` into a full implementation backlog that translates the updated product, technical, architecture, API/auth, MCP/generative UI, design, data, security, roadmap, and GTM docs into actionable epics and implementation work. The backlog should be detailed enough to seed future Taskplane tasks while staying roadmap-aligned and not pretending implementation is already complete.

## Dependencies

- **None**

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `docs/12-implementation-backlog.md` — primary file to update.
- `docs/01-prd.md` — product requirements and user journeys.
- `docs/02-trd.md` — technical requirements and system design.
- `docs/03-architecture.md` — service boundaries and implementation sequencing.
- `docs/04-cli-and-installation.md` — CLI/local install work items.
- `docs/05-api-auth-openapi.md` — API/auth/OpenAPI work items.
- `docs/06-mcp-generative-ui.md` — MCP/generative UI work items.
- `docs/07-design-system.md` — dashboard/UI component work items.
- `docs/08-data-model.md` — schema/RLS/migration work items.
- `docs/09-security-compliance.md` — security control work items and launch gates.
- `docs/10-roadmap.md` — phase ordering and milestones.
- `docs/11-gtm-monetization.md` — billing/usage/GTM work items.

## Environment

- **Workspace:** repository root
- **Services required:** None

## File Scope

- `docs/12-implementation-backlog.md`
- `taskplane-tasks/TP-004-update-implementation-backlog/STATUS.md`
- `taskplane-tasks/CONTEXT.md` (discoveries only if needed)

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it. See task-worker agent for rules.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied
- [ ] Current backlog structure and gaps identified

### Step 1: Align backlog structure to docs and roadmap

**Plan-review checkpoint** — Ask reviewer to validate proposed backlog structure, epic boundaries, dependencies, and task granularity before rewriting.

- [ ] Review `docs/12-implementation-backlog.md` and context docs `01`–`11`
- [ ] Identify missing epics, stale sequencing, vague acceptance criteria, and roadmap mismatches
- [ ] Decide backlog model: epics, tasks, dependencies, phases, priority, acceptance criteria, test gates
- [ ] Record concise backlog plan in STATUS.md before editing

**Artifacts:**
- `taskplane-tasks/TP-004-update-implementation-backlog/STATUS.md` (modified)

### Step 2: Refine implementation backlog document

- [ ] Rewrite/refine `docs/12-implementation-backlog.md` into full backlog with epics, task candidates, dependencies, acceptance criteria, verification gates, and phase mapping
- [ ] Cover SaaS shell, data/RLS/security foundation, auth, website/repo linking, workflow intake, scan lifecycle, URL extraction, repo analysis, OpenAPI generation, MCP/generative UI, patch packaging, browser verification, reports, local MCP runtime, hosted MCP runtime, billing/usage, audit, GTM/beta hardening
- [ ] Include implementation-ready task slices with clear inputs, outputs, and done criteria suitable for future Taskplane packets
- [ ] Include security/compliance controls from `docs/09` as explicit backlog work, not vague notes
- [ ] Align backlog with roadmap phases and readiness statuses

**Artifacts:**
- `docs/12-implementation-backlog.md` (modified)

### Step 3: Consistency and completeness pass

- [ ] Verify every major roadmap phase has corresponding backlog epics/tasks
- [ ] Verify every major security/data/API/MCP/design/CLI requirement has implementation coverage or explicit deferred status
- [ ] Add open questions and out-of-scope notes where docs still leave decisions unresolved
- [ ] Ensure backlog does not claim completed implementation

**Artifacts:**
- `docs/12-implementation-backlog.md` (modified)

### Step 4: Testing & Verification

> ZERO test failures allowed. This step runs verification appropriate for docs-only work.

- [ ] Run docs verification: count headings/tables and required backlog terms with a script or equivalent
- [ ] Verify no broken local doc references introduced
- [ ] Run `git diff --check`
- [ ] Fix all verification failures

### Step 5: Documentation & Delivery

- [ ] "Must Update" docs modified
- [ ] "Check If Affected" docs reviewed
- [ ] Discoveries logged in STATUS.md
- [ ] Final summary added to STATUS.md execution log

## Documentation Requirements

**Must Update:**
- `docs/12-implementation-backlog.md` — refine into full implementation backlog aligned with docs `01`–`11`.

**Check If Affected:**
- `taskplane-tasks/CONTEXT.md` — log durable discoveries only if future tasks need them.

## Completion Criteria

- [ ] `docs/12-implementation-backlog.md` is refined into full implementation backlog
- [ ] Backlog includes epics, tasks, dependencies, acceptance criteria, verification gates, and phase mapping
- [ ] Major requirements from docs `01`–`11` are represented or explicitly deferred
- [ ] Security/compliance work is represented concretely
- [ ] Future Taskplane task candidates are clear and actionable
- [ ] Verification commands pass
- [ ] Documentation updated

## Git Commit Convention

Commits happen at **step boundaries** (not after every checkbox). All commits for this task MUST include the task ID for traceability:

- **Step completion:** `feat(TP-004): complete Step N — description`
- **Bug fixes:** `fix(TP-004): description`
- **Tests:** `test(TP-004): description`
- **Hydration:** `hydrate: TP-004 expand Step N checkboxes`

## Do NOT

- Modify docs outside File Scope unless explicit need is logged in STATUS.md
- Claim implementation is complete; this is backlog planning
- Create actual implementation files
- Over-split into hundreds of microtasks without priority/phase structure
- Skip verification
- Load docs not listed in "Context to Read First"
- Commit without the task ID prefix in the commit message

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
