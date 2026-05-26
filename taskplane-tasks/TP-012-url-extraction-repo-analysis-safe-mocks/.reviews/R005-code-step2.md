# Code Review: TP-012 Step 2

Verdict: REVISE

## Findings

1. `packages/analyzers/src/index.ts:416-420` — SSRF IPv6 ULA check treats any hostname starting `fc`/`fd` as private. `https://fc.example.com/app` returns `start_url_private_host`, so valid public customer domains can be rejected. Limit ULA logic to IPv6 literals, e.g. require `:` / parsed IP form before `fc`/`fd` checks, and add regression tests for `fc.example.com` plus `[fc00::1]`.

2. `packages/analyzers/src/index.ts:116-126,312-315` — default `.env*` ignore only works at repo root. Nested `config/.env.local` is analyzed, and content like `Authorization=Bearer secret` emits `auth_guard` evidence for `config/.env.local`. Step plan requires default `.env*` filtering and no secret-path analysis. Match `(^|/)\.env[^/]*$` before content heuristics and add nested `.env.local` test.

## Verification

Ran:

- `git diff 5e853a7..HEAD --name-only`
- `git diff 5e853a7..HEAD`
- `pnpm --filter @khanect/analyzers test`
- `pnpm --filter @khanect/workers test`
- `pnpm --filter @khanect/analyzers build`
- `pnpm --filter @khanect/workers build`
- ad hoc `tsx` checks for `https://fc.example.com/app` and `config/.env.local`

Targeted tests/builds pass. Safety/filtering gaps remain.
