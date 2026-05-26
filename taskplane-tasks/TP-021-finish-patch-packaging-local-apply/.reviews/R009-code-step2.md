# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:147-157,233-255` — duplicate/preflight checks are case-sensitive, but target FS here is case-insensitive. Bundle with `create` entries `A.txt` and `a.txt` passes validation and planning; apply writes first file, then second path overwrites same target. Result says both wrote, final content is second payload. Violates duplicate target rejection and two-phase create-only safety on default macOS volumes. Fix by detecting filesystem path equivalence for plan targets (or conservatively rejecting case-folded duplicate normalized paths); add test for `A.txt` + `a.txt` proving `DUPLICATE_PATH`/zero writes on case-insensitive FS.

## Findings

- R004/R005/R006/R007/R008 fixes present: symlink escape, ancestor/descendant collisions, protected exact/nested paths, hardlink target guard, trailing slash rejection.
- Package tests/lint pass, but current tests miss case-insensitive target aliasing.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read task PROMPT/STATUS, changed package files, prior review context.
- Ran `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint` — pass.
- Reproduced blocker on current worktree FS: `applyPatchBundle` with `A.txt` and `a.txt` create entries returns `wrote: ['A.txt', 'a.txt']`; both reads show second payload.
