# R005 Code Review — Step 2

Verdict: REVISE

## Blockers

1. CLI binary no-ops from current repo path with space. `apps/cli/src/index.ts:29` compares `import.meta.url` with raw `file://${process.argv[1]}`; `import.meta.url` URL-encodes spaces (`khanect%20Protocol`) while `process.argv[1]` does not. Built executable exits 0 with no output.
   - Evidence: `pnpm --filter @khanect/cli build >/dev/null && node apps/cli/dist/index.js version; echo exit:$?` produced only `exit:0`.
   - Fix: compare via `pathToFileURL(process.argv[1]).href` or equivalent, and add smoke test for built entrypoint.

2. Auth-required exit code conflicts with required CLI spec. `packages/cli-core/src/index.ts:242` and `:261` throw `AUTH_REQUIRED` with exit code `1`, but `docs/04-cli-and-installation.md:1157-1160` reserves `1` for general failure and `3` for auth required/expired. Existing tests encode wrong behavior.
   - Fix: use exit code `3` for `AUTH_REQUIRED`; update tests.

## Non-blocking

- JSON error envelope missing `next_action` for `AUTH_REQUIRED`, despite docs requiring errors include next action (`docs/04-cli-and-installation.md:1147-1149`). Add details on auth errors if cheap.
- URL query secret redaction not covered. `docs/09-security-compliance.md:233-235` requires token-like query params redacted; `redactText()` will leak `https://x.test?token=abc123` today. Add URL query redaction or defer explicitly if outside Step 2.

## Validation run

- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli build` ✅
- Built CLI smoke `node apps/cli/dist/index.js version` ❌ no output due entrypoint guard.
