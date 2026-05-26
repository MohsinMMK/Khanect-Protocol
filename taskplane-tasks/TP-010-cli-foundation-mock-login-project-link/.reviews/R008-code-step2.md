REVISE

Blocker:
- `packages/cli-core/src/index.ts:115-120` corrupts inline `--flag=value` values containing `=`. `split('=', 2)` drops everything after second segment, so common URL args like `--api-url=https://api.example.test?token=abc123&safe=ok` become `https://api.example.test?token`. Same for `--website=...`. This breaks command grammar/config persistence and can derive wrong project/website IDs. Fix by splitting at first `=` with `indexOf('=')`/slice, preserving full value. Add tests for inline `--api-url=...` and `--website=...` with query params.
  - Evidence: built CLI wrote `api_url: "https://api.example.test/?token=%5Bredacted%5D"` and `default_url: "https://app.example.test/path?token=%5Bredacted%5D"`, losing `abc123&safe=ok` from inline args.

Validation run:
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli build` ✅
- `node apps/cli/dist/index.js version` ✅
- Manual inline URL flag smoke ❌ value truncation above

Good:
- R004-R007 blockers fixed: TS build, package exports, entrypoint guard, auth exit code/next action, persisted `default_url` redaction, and persisted `--api-url` redaction for space-separated args.
- Command surface covers required mock login/logout/whoami and project link/unlink.
- Tests cover config isolation, JSON/errors, built entrypoint, auth-required behavior, and secret persistence for primary space-separated flag form.
