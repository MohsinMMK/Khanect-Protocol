# Task: TP-013 - OpenAPI Artifact Generation And Registry

**Created:** 2026-05-26
**Size:** M

## Review Level: 3 (Full)

**Assessment:** Full-roadmap implementation task generated from autonomous wave plan. Review level reflects scope, novelty, security, and reversibility.
**Score:** 6/8 — Blast radius: 2, Pattern novelty: 1, Security: 1, Reversibility: 2

## Canonical Task Folder

```
taskplane-tasks/TP-013-openapi-artifact-generation-registry/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Implement openapi artifact generation and registry for Khanect Protocol using mock-first, docs-aligned, release-ready behavior. Build concrete code/tests/docs; if a feature is ambiguous, defer it explicitly in STATUS.md and area CONTEXT.md instead of inventing product scope.

## Dependencies

- **Task:** TP-011 (TP-011 must be complete)
- **Task:** TP-012 (TP-012 must be complete)

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `docs/05-api-auth-openapi.md` — required source specification.
- `docs/02-trd.md` — required source specification.
- `docs/08-data-model.md` — required source specification.
- `docs/13-taskplane-autonomous-roadmap.md` — wave rules and operator decisions.

## Environment

- **Workspace:** repository root
- **Services required:** None. Use local mocks/fixtures only.

## File Scope

- `packages/generators/openapi/*`
- `packages/artifacts/*`
- `apps/api/*`
- `taskplane-tasks/TP-013-openapi-artifact-generation-registry/STATUS.md`
- `taskplane-tasks/CONTEXT.md` (discoveries only if needed)

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it. Use latest official docs for package/API uncertainty, then match installed versions.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied
- [ ] Relevant docs reviewed and current repo state inspected

### Step 1: Plan concrete implementation

**Plan-review checkpoint** — Ask reviewer to validate approach, file scope, security posture, tests, and docs before implementation.

- [ ] Inspect current code/doc state and identify exact files to create or modify
- [ ] Record concise implementation plan in STATUS.md
- [ ] Defer ambiguous features with explicit blocker notes instead of guessing

**Artifacts:**
- `taskplane-tasks/TP-013-openapi-artifact-generation-registry/STATUS.md` (modified)

### Step 2: Implement deliverables

- [ ] Implement artifact registry for immutable generated outputs and preview/download metadata
- [ ] Implement OpenAPI generator with x-khanect metadata from workflow/analyzer evidence
- [ ] Add validation tests for OpenAPI schema, metadata, registry immutability, and API retrieval
- [ ] Run targeted tests for changed packages/apps

**Artifacts:**
- `packages/generators/openapi/` (new | modified)
- `packages/artifacts/` (new | modified)
- `apps/api/` (new | modified)

### Step 3: Testing & Verification

> ZERO test failures allowed. This step runs the FULL test suite as a quality gate.

- [ ] Run FULL suite: `pnpm lint && pnpm test && pnpm build`
- [ ] Run integration/smoke checks for affected CLI/API/UI/runtime behavior where applicable
- [ ] Fix all failures or record pre-existing/blocking failures with evidence
- [ ] Build passes

### Step 4: Documentation & Delivery

**Code review checkpoint** — Ask reviewer to validate implementation, tests, docs, and release-risk notes.

- [ ] "Must Update" docs modified
- [ ] "Check If Affected" docs reviewed
- [ ] Discoveries/deferred work logged in STATUS.md or `taskplane-tasks/CONTEXT.md`

## Documentation Requirements

**Must Update:**
- `docs/05-api-auth-openapi.md` — align with implemented behavior.
- `docs/08-data-model.md` — align with implemented behavior.

**Check If Affected:**
- `docs/01-prd.md` — update if behavior, scope, or acceptance criteria changed.
- `docs/02-trd.md` — update if behavior, scope, or acceptance criteria changed.
- `docs/03-architecture.md` — update if behavior, scope, or acceptance criteria changed.
- `docs/10-roadmap.md` — update if behavior, scope, or acceptance criteria changed.
- `docs/12-implementation-backlog.md` — update if behavior, scope, or acceptance criteria changed.

## Completion Criteria

- [ ] All steps complete
- [ ] All tests/build/lint passing per available scripts
- [ ] Documentation updated
- [ ] No real external secrets, deploys, or destructive external actions
- [ ] Ambiguous/unimplemented features explicitly deferred with rationale

## Git Commit Convention

Commits happen at **step boundaries**. All commits for this task MUST include the task ID:

- **Step completion:** `feat(TP-013): complete Step N — description`
- **Bug fixes:** `fix(TP-013): description`
- **Tests:** `test(TP-013): description`
- **Hydration:** `hydrate: TP-013 expand Step N checkboxes`

## Do NOT

- Ask user questions; defer ambiguity instead
- Use real secrets, real third-party accounts, deploys, or infrastructure changes
- Skip tests
- Load docs not listed in "Context to Read First"
- Modify protected strategy/docs beyond listed docs unless required by this task
- Commit without `TP-013` in commit message

---

## Amendments (Added During Execution)

- 2026-05-26 / R001: Existing repo has workspace package `packages/generators` with `src/**/*.ts` build/test includes; no `packages/generators/openapi` workspace exists. TP-013 OpenAPI generator implementation may live in `packages/generators/src/openapi.ts` and exported from `packages/generators/src/index.ts`, with tests in `packages/generators/src/openapi.test.ts`, to preserve current workspace conventions. This is treated as satisfying `packages/generators/openapi/*` intent without creating nested non-workspace package drift.
