# TP-016: Patch Packaging And Local Apply Safety — Status

**Current Step:** Step 1: Plan concrete implementation
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-26
**Review Level:** 3
**Review Counter:** 0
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

**Implementation Plan:**
- Expand `packages/patches/src/index.ts` from descriptor-only into mock-safe patch artifact helpers: manifest schema, canonical path validation, checksum calculation, preview generation, destructive/protected path blocks, dry-run/apply writer with rollback guidance.
- Update `packages/patches/src/index.test.ts` for traversal, absolute paths, protected destructive operations, checksums, preview summaries, dry-run/no-write behavior, and apply failure safety.
- Wire `apps/cli` to depend on `@khanect/patches` and expose `khanect patch preview/apply <artifact_id>` through existing `runCli`/`cli-core` path; use local `.khanect/generated/patches/<artifact_id>.json` fixtures only, require login + project link, default apply blocks without `--yes`, support `--dry-run`, stable JSON, rollback guidance.
- Update CLI tests for preview/apply command behavior using isolated temp repos and fixture patch bundles.
- Update docs `04` and `09` to match implemented local fixture bundle, checksum, dry-run, confirmation, and safety-block semantics.
- [x] Defer ambiguous features with explicit blocker notes instead of guessing

**Deferred Ambiguities:** Cloud artifact download/audit events, interactive stdin confirmation, real diff patch formats, and VCS rollback orchestration stay deferred. TP-016 implements local mock fixture patch bundles plus non-destructive apply safety because docs/wave rules require mock-first no external services.

---

### Step 2: Implement deliverables
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [ ] Implement patch package model, preview, checksum, and dry-run apply safety
- [ ] Add CLI patch preview/apply commands with non-destructive defaults and rollback guidance
- [ ] Add tests for path traversal, destructive-operation blocks, previews, and apply failures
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
| 2026-05-26 15:47 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 15:47 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.
