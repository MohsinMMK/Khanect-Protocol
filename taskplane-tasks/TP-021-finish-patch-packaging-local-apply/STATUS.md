# TP-021: Finish Patch Packaging And Local Apply Safety — Status

**Current Step:** Step 5: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 3
**Review Counter:** 14
**Iteration:** 2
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
**Status:** ✅ Complete

- [x] Compare TP-016 plan against current code and docs
- [x] Record concrete implementation plan in STATUS.md, including exact package/CLI files to modify

**Implementation Plan:**
- Expand `packages/patches/src/index.ts` into local patch bundle helpers: typed manifest/file entries, `sha256:` payload checksum validation, expected existing `sha256:` target checksum or create-only preflight, canonical relative path normalization, protected path rules, preview summary, rollback guidance, dry-run planning, and confirmed apply writes.
- Update `packages/patches/src/index.test.ts` with safety coverage for traversal/absolute paths, protected files, checksum mismatch, unsafe payload size/type, preview data, dry-run no-write, confirmed apply success, dirty/mismatched target conflicts, and failure before partial writes.
- Wire CLI command routing in `packages/cli-core/src/index.ts` for `khanect patch preview <artifact_id>` and `khanect patch apply <artifact_id>`; load bundles from `.khanect/generated/patches/<artifact_id>.json`, keep `--json`, require project link, keep apply blocked without `--yes`, support `--dry-run`, and surface patch safety errors as stable CLI errors. `--yes` only satisfies confirmation; it never bypasses checksum, create-only, expected-existing-checksum, path, payload, protected-file, or out-of-root checks.
- Implement two-phase apply in library: validate full bundle, canonicalize all paths, build complete write plan, run all safety/conflict checks for every touched file, then write only after preflight passes. Tests must prove unsafe later entries cause zero writes.
- Add `@khanect/patches` workspace dependency to `packages/cli-core/package.json`, run `pnpm install --lockfile-only` if needed so `pnpm-lock.yaml` reflects the workspace dependency, and treat both files as in-scope implementation artifacts; leave `apps/cli/src/index.ts` delegation intact unless tests prove entrypoint changes needed.
- Update `packages/cli-core/src/index.test.ts` and `apps/cli/src/index.test.ts`; add `apps/cli/src/fixtures/mock-patch-bundle.json` only if fixture reuse is needed for app-level tests.
- Later docs: update `docs/04-cli-and-installation.md`, `docs/09-security-compliance.md`, `docs/12-implementation-backlog.md`, and `taskplane-tasks/CONTEXT.md` only after tests pass.
- [x] Define deferred scope explicitly: no cloud artifact download, no real third-party services, no deploy/infra, no real secrets

**Deferred Scope:** Cloud artifact download, signed URLs, remote audit events, real third-party services, deploy/infra, real secrets, interactive stdin confirmation, VCS rollback orchestration, binary patch formats, and destructive deletes stay out of TP-021. Local JSON fixtures and temp test directories only.
- [x] R001: Add explicit target-file conflict model with expected existing SHA-256/create-only preflight and `--yes` non-bypass guarantee
- [x] R001: Add two-phase apply/atomicity plan and zero-partial-write test requirement
- [x] R001: Resolve new workspace dependency plan with `pnpm-lock.yaml` scope/update or dependency-free design

---

### Step 2: Implement patch package safety library
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand based on current `packages/patches` public API and tests.

- [x] Implement patch bundle/manifest model with validation, canonical path normalization, checksums, preview summaries, rollback guidance, and safe write planning
- [x] Block absolute paths, traversal, protected/destructive paths, unsafe payloads, and out-of-root writes
- [x] Implement dry-run/apply helpers with no-write dry-run and explicit confirmation requirement
- [x] Add patch library safety tests
- [x] Define exported patch bundle types, safety error codes, and payload policy (`create`/`modify` text writes only; deletes/binary/oversize rejected)
- [x] Implement target conflict preflight with create-only and expected existing checksum semantics before any write
- [x] Update `packages/patches/README.md` for public API and local-only safety contract
- [x] R004: Block symlink ancestor/target escapes with realpath-aware parent/root checks for create and modify writes
- [x] R004: Add symlink escape tests plus explicit oversize payload policy test
- [x] R005: Reject ancestor/descendant target path collisions before any write and test zero filesystem changes
- [x] R006: Block exact protected directories and nested `.env*` basenames with tests
- [x] R007: Reject hardlinked modify targets and test outside hardlink target remains unchanged
- [x] R008: Reject trailing-slash file paths and test `a/` descendant collision leaves no dirs
- [x] R009: Reject case-folded duplicate/descendant target paths and test zero writes

---

### Step 3: Wire CLI patch preview/apply commands
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand based on current CLI command parser and fixture patterns.

- [x] Add local fixture patch-bundle loading
- [x] Implement `khanect patch preview <artifact_id>` and `khanect patch apply <artifact_id>`
- [x] Ensure safe defaults for unconfirmed apply and dry-run behavior
- [x] Add CLI command tests
- [x] Add `@khanect/patches` dependency to `packages/cli-core` and update lockfile if needed
- [x] Include patch commands in help output and stable JSON/human error mapping
- [x] Add fixture coverage for safe create/modify, missing artifact, unsafe bundle, blocked unconfirmed apply, and dry-run no-write
- [x] R011: Validate artifact IDs, confine fixture resolution to linked `artifact_dir/patches`, and require bundle/requested ID match

**Step 3 CLI Plan Notes:**
- `patch preview/apply <artifact_id>` first resolves CLI paths, reads `.khanect/project.json`, and uses linked repo root/current `commandCwd` plus project `artifact_dir` (default `.khanect/generated`) for both bundle lookup and patch target root; missing project link returns stable project-link error.
- Artifact IDs must be opaque IDs only: non-empty `[A-Za-z0-9_-]+`, no `.json` suffix, no slash/backslash, no `..`, no path-looking values. Resolve `${artifact_id}.json` under `<artifact_dir>/patches` and assert resolved path remains inside that directory before reading.
- Loaded bundle must pass `@khanect/patches` validation and `bundle.artifact_id` must equal requested ID. `--yes` only satisfies confirmation; it cannot bypass ID/path/bundle/safety validation.

---

### Step 4: Testing & Verification
**Status:** ✅ Complete

- [x] Targeted patch/CLI tests passing
- [x] FULL suite passing: `pnpm lint && pnpm test && pnpm build`
- [x] All failures fixed or documented with evidence
- [x] No real secrets, external services, deploy, or destructive writes used

---

### Step 5: Documentation & Delivery
**Status:** ✅ Complete

- [x] CLI docs updated
- [x] Security docs updated
- [x] Backlog/context release blocker updated if resolved
- [x] Discoveries/deferred work logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|
| R001 | plan | 1 | REVISE → APPROVE | `.reviews/R001-plan-step1.md` |
| R003 | plan | 2 | APPROVE | `.reviews/R003-plan-step2.md` |
| R004 | code | 2 | REVISE | `.reviews/R004-code-step2.md` |
| R005 | code | 2 | REVISE | `.reviews/R005-code-step2.md` |
| R006 | code | 2 | REVISE | `.reviews/R006-code-step2.md` |
| R007 | code | 2 | REVISE | `.reviews/R007-code-step2.md` |
| R008 | code | 2 | REVISE | `.reviews/R008-code-step2.md` |
| R009 | code | 2 | REVISE | `.reviews/R009-code-step2.md` |
| R010 | code | 2 | APPROVE | `.reviews/R010-code-step2.md` |
| R011 | plan | 3 | REVISE | `.reviews/R011-plan-step3.md` |
| R012 | plan | 3 | APPROVE | `.reviews/R012-plan-step3.md` |
| R013 | code | 3 | APPROVE | `.reviews/R013-code-step3.md` |

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| TP-016 plan remains valid: current `packages/patches` is descriptor-only, CLI routing lives in `packages/cli-core`, `apps/cli` delegates to core, and docs already require conservative local patch preview/apply. | Carry forward TP-016 plan, but implement CLI in `packages/cli-core` with `@khanect/patches` dependency plus `apps/cli` tests/fixtures. | Step 1 pre-implementation comparison |
| Root `pnpm lint` failed from clean worktree because workspace packages type-checked before dependency `dist` outputs existed. | Fixed root lint/build helper to build workspaces in dependency order before lint; `pnpm lint && pnpm test && pnpm build` passed. | Step 4 verification |
| Patch apply remains local mock-first: no cloud artifact download, remote audit event, interactive stdin confirmation, VCS rollback orchestration, binary payloads, or deletes. | Deferred in docs/status; local JSON artifact cache and tested text create/modify safety are the TP-021 boundary. | Step 5 documentation |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 18:44 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 18:44 | Step 0 started | Preflight |
| 2026-05-26 19:25 | Worker iter 1 | done in 2483s, tools: 209 |
| 2026-05-26 19:34 | Worker iter 2 | done in 527s, tools: 78 |
| 2026-05-26 19:34 | Task complete | .DONE created |

---

## Blockers

*None*

---

## Notes

TP-021 supersedes skipped TP-016. Goal: close release blocker with concrete tests and docs.
R001 suggestions: define exact payload size/binary policy; decide apply-log implementation or explicit deferral/doc update; include help coverage for patch commands.
R011 suggestions: add project-link resolution checkbox/error semantics; consider `patch preview --check` or document deferral.
| 2026-05-26 18:48 | Review R001 | plan Step 1: REVISE |
| 2026-05-26 18:50 | Review R002 | plan Step 1: APPROVE |
| 2026-05-26 18:51 | Review R003 | plan Step 2: APPROVE |
| 2026-05-26 18:56 | Review R004 | code Step 2: REVISE |
| 2026-05-26 18:59 | Review R005 | code Step 2: REVISE |
| 2026-05-26 19:02 | Review R006 | code Step 2: REVISE |
| 2026-05-26 19:05 | Review R007 | code Step 2: REVISE |
| 2026-05-26 19:08 | Review R008 | code Step 2: REVISE |
| 2026-05-26 19:14 | Review R009 | code Step 2: REVISE |
| 2026-05-26 19:16 | Review R010 | code Step 2: APPROVE |
| 2026-05-26 19:17 | Review R011 | plan Step 3: REVISE |
| 2026-05-26 19:18 | Review R012 | plan Step 3: APPROVE |
| 2026-05-26 19:24 | Review R013 | code Step 3: APPROVE |
| 2026-05-26 19:31 | Review R014 | code Step 4: APPROVE |
