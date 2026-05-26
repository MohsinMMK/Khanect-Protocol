# TP-021: Finish Patch Packaging And Local Apply Safety — Status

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
- [x] Dependencies satisfied or documented: TP-016 was skipped, TP-021 supersedes it
- [x] Current `packages/patches`, `apps/cli`, and relevant docs inspected

---

### Step 1: Plan concrete implementation
**Status:** 🟨 In Progress

- [ ] Compare TP-016 plan against current code and docs
- [ ] Record concrete implementation plan in STATUS.md, including exact package/CLI files to modify
- [ ] Define deferred scope explicitly: no cloud artifact download, no real third-party services, no deploy/infra, no real secrets

---

### Step 2: Implement patch package safety library
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand based on current `packages/patches` public API and tests.

- [ ] Implement patch bundle/manifest model with validation, canonical path normalization, checksums, preview summaries, rollback guidance, and safe write planning
- [ ] Block absolute paths, traversal, protected/destructive paths, unsafe payloads, and out-of-root writes
- [ ] Implement dry-run/apply helpers with no-write dry-run and explicit confirmation requirement
- [ ] Add patch library safety tests

---

### Step 3: Wire CLI patch preview/apply commands
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand based on current CLI command parser and fixture patterns.

- [ ] Add local fixture patch-bundle loading
- [ ] Implement `khanect patch preview <artifact_id>` and `khanect patch apply <artifact_id>`
- [ ] Ensure safe defaults for unconfirmed apply and dry-run behavior
- [ ] Add CLI command tests

---

### Step 4: Testing & Verification
**Status:** ⬜ Not Started

- [ ] Targeted patch/CLI tests passing
- [ ] FULL suite passing: `pnpm lint && pnpm test && pnpm build`
- [ ] All failures fixed or documented with evidence
- [ ] No real secrets, external services, deploy, or destructive writes used

---

### Step 5: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] CLI docs updated
- [ ] Security docs updated
- [ ] Backlog/context release blocker updated if resolved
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
| 2026-05-26 18:44 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 18:44 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

TP-021 supersedes skipped TP-016. Goal: close release blocker with concrete tests and docs.
