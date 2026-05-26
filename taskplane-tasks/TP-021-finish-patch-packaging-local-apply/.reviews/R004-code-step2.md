# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:230-238,330-332` — out-of-root protection is lexical only. Existing symlink inside target root can redirect create/modify writes outside root: `link -> /tmp/outside`, bundle path `link/escaped.txt`, `applyPatchBundle(... confirmed: true)` writes `/tmp/outside/escaped.txt`. This violates Step 2 requirement to block writes outside target root and R003 follow-up for symlink escape protection. Fix by resolving/validating real parent paths with symlink-aware checks before writes, rejecting symlink ancestors/targets or proving realpath stays under real target root; add temp-dir symlink escape tests for create and modify.

## Findings

- Core schema/checksum/path validation, dry-run, confirmation gate, create/modify preflight, duplicate target rejection, rollback guidance, and README scope mostly match Step 2.
- Targeted tests pass: `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint`.
- Test gap: no oversize payload test despite 256 KiB policy. Add explicit boundary/over-limit test while fixing blocker.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read changed files and task PROMPT/STATUS.
- Ran package tests/lint above.
- Reproduced symlink escape with temp root/outside dirs and current `applyPatchBundle`.
