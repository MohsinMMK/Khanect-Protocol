# Code Review: Step 2

Verdict: REVISE

## Blockers

1. `packages/patches/src/index.ts:372-376` — protected-path filter misses exact protected directories/files and nested `.env.*` files. Current code blocks prefixes only with trailing slash for `.git/`, `node_modules/`, `.ssh/`, `.khanect/config/`, so bundle paths `.git`, `.ssh`, `node_modules`, `.khanect/config`, and `nested/.env.secret` pass validation. Step 2 requires protected/destructive paths blocked. Fix by checking every path segment plus exact protected roots (`.git`, `node_modules`, `.ssh`, `.khanect/config`) and any basename matching `.env` / `.env.*`; add tests.

## Findings

- R004 symlink escape fix present; tests cover symlink ancestor and target escape.
- R005 ancestor/descendant collision fix present; validation now rejects `a` plus `a/b.txt` before writes.
- Core validation, checksum, dry-run no-write, confirmation gate, apply preflight, rollback guidance, and README match Step 2 once protected-path gap fixed.

## Verification

- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD --name-only`.
- Ran `git diff 88c25ad5cd53dc5ac5861b6c6117cf09cd4f4765..HEAD`.
- Read task PROMPT/STATUS and changed package files.
- Ran `pnpm --filter @khanect/patches test && pnpm --filter @khanect/patches lint` — pass.
- Reproduced blocker with `validatePatchBundle`: `.git`, `.ssh`, `node_modules`, `.khanect/config`, `nested/.env.secret` return allowed.
