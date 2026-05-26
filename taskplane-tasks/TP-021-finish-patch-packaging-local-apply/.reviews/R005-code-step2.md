# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:230-269` — write plan misses ancestor/descendant target conflicts. Bundle with `create` entries for `a/b.txt` then `a` passes `planPatchWrites`; apply creates `a/b.txt`, then fails writing `a` over directory. Rollback removes file but leaves created directory `a`, so unsafe bundle causes filesystem write despite two-phase preflight promise. Fix by rejecting path-prefix collisions during validation/planning (`a` conflicts with `a/b.txt`, any op mix) and/or tracking/removing created dirs; add test proving zero filesystem changes for this case.

## Findings

- R004 symlink escape blocker fixed for existing symlink ancestors and symlink targets; tests added.
- Core Step 2 library coverage otherwise matches task: schema/checksum/path validation, protected paths, payload cap, dry-run no-write, confirmation gate, create/modify preflight, README safety docs.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read changed files plus task PROMPT/STATUS.
- Ran `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint` — pass.
- Reproduced blocker with temp root: bundle `a/b.txt` then `a` returns `PatchSafetyError APPLY_FAILED` and leaves directory `a` behind.
