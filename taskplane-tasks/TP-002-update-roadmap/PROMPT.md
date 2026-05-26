# Task: TP-002 - Update Roadmap

**Created:** 2026-05-26
**Size:** M

## Review Level: 1 (Plan Only)

**Assessment:** Single primary documentation file, but roadmap coordinates many product, technical, security, MCP, data, and launch workstreams. Plan review is useful before changing sequencing and gates.
**Score:** 2/8 — Blast radius: 1, Pattern novelty: 1, Security: 0, Reversibility: 0

## Canonical Task Folder

```
taskplane-tasks/TP-002-update-roadmap/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Refine `docs/10-roadmap.md` into a full, execution-ready roadmap aligned with the updated docs set (`01` through `09`). The roadmap should balance product delivery, technical implementation, security/compliance gates, MCP/runtime readiness, CLI/local install path, hosted launch, GTM/billing readiness, dependencies, risks, metrics, and acceptance gates. Keep it as a roadmap document, not a duplicate backlog; it should guide sequencing and launch decisions.

## Dependencies

- **None**

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `docs/10-roadmap.md` — primary file to update.
- `docs/01-prd.md` — product scope, journeys, functional requirements, launch success.
- `docs/02-trd.md` — technical delivery phases and implementation constraints.
- `docs/03-architecture.md` — system boundaries and sequencing dependencies.
- `docs/04-cli-and-installation.md` — CLI/local MCP installation path.
- `docs/05-api-auth-openapi.md` — API/auth/OpenAPI readiness gates.
- `docs/06-mcp-generative-ui.md` — MCP/generative UI runtime milestones.
- `docs/07-design-system.md` — dashboard/report/UI deliverables and status vocabulary.
- `docs/08-data-model.md` — schema/RLS/artifact/runtime data milestones.
- `docs/09-security-compliance.md` — security controls, launch gates, compliance readiness.
- `docs/12-implementation-backlog.md` — backlog bridge; update only if roadmap uncovers clear mismatch.

## Environment

- **Workspace:** repository root
- **Services required:** None

## File Scope

- `docs/10-roadmap.md`
- `docs/12-implementation-backlog.md` (check only; modify only if clearly affected)
- `taskplane-tasks/TP-002-update-roadmap/STATUS.md`
- `taskplane-tasks/CONTEXT.md` (discoveries only if needed)

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it. See task-worker agent for rules.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied
- [ ] Current roadmap structure and gaps identified

### Step 1: Align roadmap scope and sequencing

**Plan-review checkpoint** — Ask reviewer to validate proposed roadmap structure, phase boundaries, dependencies, and launch gates before rewriting.

- [ ] Review `docs/10-roadmap.md` and updated docs `01`–`09` for roadmap-relevant requirements
- [ ] Identify stale/missing phases, dependencies, gates, metrics, and risks
- [ ] Decide revised phase model without duplicating implementation backlog
- [ ] Record concise plan in STATUS.md before editing

**Artifacts:**
- `taskplane-tasks/TP-002-update-roadmap/STATUS.md` (modified)

### Step 2: Refine roadmap document

- [ ] Rewrite/refine `docs/10-roadmap.md` as a full roadmap with phases, goals, deliverables, dependencies, owners/areas, exit criteria, risks, metrics, and launch gates
- [ ] Include explicit roadmap coverage for SaaS shell, data/security foundation, CLI/project linking, workflow scans, artifacts, MCP/generative UI, browser verification, local MCP, hosted MCP, billing/usage, beta launch, and post-beta expansion
- [ ] Align canonical readiness statuses: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`
- [ ] Add dependency and gate tables so sequencing is actionable
- [ ] Keep roadmap distinct from `docs/12-implementation-backlog.md`; reference backlog rather than duplicating every story

**Artifacts:**
- `docs/10-roadmap.md` (modified)

### Step 3: Consistency check against backlog and docs

- [ ] Check `docs/12-implementation-backlog.md` for conflicts with roadmap phases
- [ ] Update `docs/12-implementation-backlog.md` only if roadmap creates an obvious mismatch or missing cross-reference
- [ ] Verify roadmap terminology matches updated API/MCP/data/security/design docs
- [ ] Verify launch gates include security, artifacts, hosted runtime, billing/usage, support traceability, and docs readiness

**Artifacts:**
- `docs/10-roadmap.md` (modified)
- `docs/12-implementation-backlog.md` (modified only if needed)

### Step 4: Testing & Verification

> ZERO test failures allowed. This step runs verification appropriate for docs-only work.

- [ ] Run docs verification: count headings/tables and required roadmap terms with a script or equivalent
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
- `docs/10-roadmap.md` — refine into full roadmap aligned with docs `01`–`09`.

**Check If Affected:**
- `docs/12-implementation-backlog.md` — update only if roadmap/backlog sequencing conflicts.
- `taskplane-tasks/CONTEXT.md` — log durable discoveries only if future tasks need them.

## Completion Criteria

- [ ] `docs/10-roadmap.md` is refined into full roadmap with phase-by-phase execution plan
- [ ] Roadmap includes deliverables, dependencies, exit gates, risks, metrics, launch gates, and post-beta path
- [ ] Roadmap aligns with updated docs `01`–`09`
- [ ] Backlog checked for conflicts
- [ ] Verification commands pass
- [ ] Documentation updated

## Git Commit Convention

Commits happen at **step boundaries** (not after every checkbox). All commits for this task MUST include the task ID for traceability:

- **Step completion:** `feat(TP-002): complete Step N — description`
- **Bug fixes:** `fix(TP-002): description`
- **Tests:** `test(TP-002): description`
- **Hydration:** `hydrate: TP-002 expand Step N checkboxes`

## Do NOT

- Modify docs outside File Scope unless explicit need is logged in STATUS.md
- Duplicate every backlog story inside roadmap
- Skip verification
- Change product scope beyond updated docs without recording open question
- Add unapproved certification claims such as SOC2/HIPAA/PCI compliance
- Claim hosted MCP production readiness without required security gates
- Load docs not listed in "Context to Read First"
- Commit without the task ID prefix in the commit message

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution.
     Format:
     ### Amendment N — YYYY-MM-DD HH:MM
     **Issue:** [what was wrong]
     **Resolution:** [what was changed] -->
