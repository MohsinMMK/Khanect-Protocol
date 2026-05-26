# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:233-243,311-315,346-350` — out-of-root write guard still misses hardlink escapes. Existing hardlink inside target root to file outside root is regular file, not symlink; `realpath()`/`stat().isFile()` pass, `modify` checksum preflight passes, and `writeFile()` mutates outside file inode. This violates Step 2 “block writes outside target root.” Fix: reject modify targets with `nlink > 1` (or prove all links stay under root via scan, likely overkill), add temp-dir hardlink test proving outside file unchanged.

## Findings

- R004 symlink blocker fixed.
- R005 ancestor/descendant collision blocker fixed.
- R006 protected-path blocker fixed.
- Core schema/checksum/path validation, dry-run no-write, confirmation gate, create/modify preflight, rollback guidance, README, and tests otherwise match Step 2.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read task PROMPT/STATUS, changed package files, prior reviews.
- Ran `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint` — pass.
- Reproduced hardlink escape with temp root/outside dirs: `applyPatchBundle(... confirmed: true)` changed outside `secret.txt` from `before` to `after` through root `alias.txt` hardlink.
