# Task: TP-021 - Finish Patch Packaging And Local Apply Safety

**Created:** 2026-05-26
**Size:** M

## Review Level: 3 (Full)

**Assessment:** Release-blocking retry of skipped TP-016. Touches CLI file writes, path safety, checksums, docs, and final release-readiness blocker removal; requires plan, code, and test review.
**Score:** 6/8 — Blast radius: 1, Pattern novelty: 1, Security: 2, Reversibility: 2

## Canonical Task Folder

```
taskplane-tasks/TP-021-finish-patch-packaging-local-apply/
├── PROMPT.md   ← This file (immutable above --- divider)
├── STATUS.md   ← Execution state (worker updates this)
├── .reviews/   ← Reviewer output (created by the orchestrator runtime)
└── .DONE       ← Created when complete
```

## Mission

Complete the skipped TP-016 work so Khanect has concrete mock-first patch packaging and local apply safety. Implement patch bundle validation, preview, checksums, dry-run/apply safety, and CLI `patch preview/apply` behavior using local fixtures only. Remove or update release-blocker documentation only after tests prove safety semantics.

## Dependencies

- **Task:** TP-010 (CLI foundation exists)
- **Task:** TP-013 (artifact registry/OpenAPI generation exists)
- **Task:** TP-020 (final audit identified TP-016 as release blocker)

## Context to Read First

> Only list docs the worker actually needs. Less is better.

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `taskplane-tasks/TP-016-patch-packaging-local-apply-safety/STATUS.md` — failed/skipped plan and exact unfinished checklist.
- `docs/04-cli-and-installation.md` — CLI patch command contract.
- `docs/09-security-compliance.md` — destructive-action, path, and secret-safety controls.
- `docs/03-architecture.md` — local patch apply architecture.
- `docs/12-implementation-backlog.md` — backlog/release blocker state.

## Environment

- **Workspace:** repository root
- **Services required:** None. Use local mocks/fixtures only.

## File Scope

- `packages/patches/*`
- `apps/cli/*`
- `packages/cli-core/*` (only if needed for command routing)
- `docs/04-cli-and-installation.md`
- `docs/09-security-compliance.md`
- `docs/12-implementation-backlog.md`
- `taskplane-tasks/CONTEXT.md`
- `taskplane-tasks/TP-021-finish-patch-packaging-local-apply/STATUS.md`

## Steps

> **Hydration:** STATUS.md tracks outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it. Use latest official docs for package/API uncertainty, then match installed versions.

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied or documented: TP-016 was skipped, TP-021 supersedes it
- [ ] Current `packages/patches`, `apps/cli`, and relevant docs inspected

### Step 1: Plan concrete implementation

**Plan-review checkpoint** — Ask reviewer to validate patch safety model, CLI UX, file scope, tests, and release-blocker handling before implementation.

- [ ] Compare TP-016 plan against current code and docs
- [ ] Record concrete implementation plan in STATUS.md, including exact package/CLI files to modify
- [ ] Define deferred scope explicitly: no cloud artifact download, no real third-party services, no deploy/infra, no real secrets

**Artifacts:**
- `taskplane-tasks/TP-021-finish-patch-packaging-local-apply/STATUS.md` (modified)

### Step 2: Implement patch package safety library

- [ ] Implement patch bundle/manifest model in `packages/patches` with validation, canonical relative path normalization, checksums, preview summaries, rollback guidance, and safe write planning
- [ ] Block absolute paths, `..` traversal, protected/destructive paths, binary/oversized unsafe payloads where applicable, and writes outside target root
- [ ] Implement dry-run and apply helpers where dry-run performs no writes and apply requires explicit confirmation option
- [ ] Add `packages/patches` tests for traversal, destructive path blocks, checksum mismatch, preview output, dry-run no-write behavior, apply success, and apply failure safety

**Artifacts:**
- `packages/patches/src/index.ts` (modified)
- `packages/patches/src/index.test.ts` (modified)
- `packages/patches/README.md` (modified if public API changes)

### Step 3: Wire CLI patch preview/apply commands

- [ ] Add local fixture patch-bundle loading for `.khanect/generated/patches/<artifact_id>.json` or documented equivalent
- [ ] Implement `khanect patch preview <artifact_id>` and `khanect patch apply <artifact_id>` using patch safety library
- [ ] Ensure apply defaults to non-destructive blocked mode unless `--yes` and/or `--dry-run` semantics are explicit and tested
- [ ] Add CLI tests for preview/apply success, missing fixture, unsafe bundle, JSON/human output, dry-run, and blocked unconfirmed apply

**Artifacts:**
- `apps/cli/src/index.ts` (modified)
- `apps/cli/src/index.test.ts` (modified)
- `apps/cli/src/fixtures/*` (new/modified as needed)
- `apps/cli/package.json` (modified if dependency needed)

### Step 4: Testing & Verification

> ZERO test failures allowed. This step runs targeted checks and the FULL suite as a quality gate.

- [ ] Run targeted tests for patches and CLI packages
- [ ] Run FULL suite: `pnpm lint && pnpm test && pnpm build`
- [ ] Fix all failures or document pre-existing failures with evidence
- [ ] Confirm no real secrets, external services, deploy, or destructive writes are used in tests

### Step 5: Documentation & Delivery

**Code review checkpoint** — Ask reviewer to validate implementation, safety semantics, tests, docs, and release-blocker closure.

- [ ] Update CLI docs with local fixture format, preview/apply commands, `--dry-run`, confirmation, errors, and rollback guidance
- [ ] Update security docs with path traversal/destructive-write controls and mock-first constraints
- [ ] Update backlog/context to mark TP-016 blocker superseded by TP-021 if implementation passes
- [ ] Discoveries/deferred work logged in STATUS.md or `taskplane-tasks/CONTEXT.md`

## Documentation Requirements

**Must Update:**
- `docs/04-cli-and-installation.md` — patch preview/apply behavior and local fixture contract.
- `docs/09-security-compliance.md` — patch safety controls.
- `docs/12-implementation-backlog.md` — release blocker status if resolved.
- `taskplane-tasks/CONTEXT.md` — remove/replace TP-016 blocker only after tests pass.

**Check If Affected:**
- `docs/03-architecture.md` — local patch flow changes.
- `docs/10-roadmap.md` — release readiness impact.
- `README.md` — command or setup changes.

## Completion Criteria

- [ ] TP-016 skipped work superseded by TP-021 and no longer a release blocker
- [ ] Patch library prevents traversal/destructive/out-of-root writes
- [ ] CLI preview/apply works against local fixture bundles with safe defaults
- [ ] `pnpm lint && pnpm test && pnpm build` passes
- [ ] Docs updated and deferred scope explicit

## Git Commit Convention

Commits happen at **step boundaries**. All commits for this task MUST include the task ID:

- **Step completion:** `feat(TP-021): complete Step N — description`
- **Bug fixes:** `fix(TP-021): description`
- **Tests:** `test(TP-021): description`
- **Hydration:** `hydrate: TP-021 expand Step N checkboxes`

## Do NOT

- Ask user questions; defer ambiguity instead
- Use real secrets, real third-party accounts, deploys, or infrastructure changes
- Perform destructive writes outside temp test directories
- Skip tests
- Load docs not listed in "Context to Read First"
- Claim release blocker closed unless tests pass
- Commit without `TP-021` in commit message

---

## Amendments (Added During Execution)

<!-- Workers add amendments here if issues discovered during execution. -->
