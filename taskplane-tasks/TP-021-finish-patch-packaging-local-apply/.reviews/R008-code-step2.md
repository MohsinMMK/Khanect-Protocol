# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:289-294,359-371` — trailing-slash paths stay normalized as `a/`, so ancestor/descendant collision check misses `a/` vs `a/b.txt`. Bundle `[create "a/b.txt", create "a/"]` passes `validatePatchBundle`, then `applyPatchBundle(... confirmed: true)` writes `a/b.txt`, fails opening `a` as file, rolls back file only, and leaves created directory `a`. Violates Step 2 two-phase preflight / zero filesystem changes on unsafe later entry. Fix: canonicalize file paths without trailing slash or reject any normalized path ending `/`; update prefix-collision logic/tests for `a/` with `a/b.txt` and prove no leftover dirs.

## Findings

- R004/R005/R006/R007 fixes present: symlink escape, basic ancestor collision, protected exact/nested paths, hardlink target guard.
- Targeted package tests/lint pass, but missing trailing-slash collision case above.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read task PROMPT/STATUS, changed package files, prior reviews.
- Ran `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint` — pass.
- Reproduced blocker with temp root: bundle `a/b.txt` then `a/` returns `PatchSafetyError APPLY_FAILED`; `a` directory remains after rollback.
