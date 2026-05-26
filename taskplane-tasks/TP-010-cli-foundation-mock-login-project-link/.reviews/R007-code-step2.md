REVISE

Blocker:
- `packages/cli-core/src/index.ts:204-220` and `:277` persist raw `--api-url` values into `session.json` / `.khanect/project.json`. Previous fix sanitized `--website` URL, but API URL can still carry sensitive query params (`?token=abc123`). Violates task safe-secret handling and docs rule: config files never store raw secrets. Fix by sanitizing/rejecting secret-bearing API URLs before persistence/output, and add tests for both login session file and project link file.
  - Evidence: `KHANECT_CONFIG_HOME=$tmp/config node apps/cli/dist/index.js login --api-url 'https://api.example.test?token=abc123'` wrote raw token to `$tmp/config/session.json`.
  - Evidence: `khanect project link --website web_123 --api-url 'https://api.example.test?token=abc123' --cwd "$tmp"` wrote raw token to `$tmp/.khanect/project.json`.

Non-blocking:
- JSON output redacts `token_storage` because key matches `token`. Field is storage backend metadata, not secret; docs expect it visible. Consider redacting only token values/hints, not `token_storage`.

Validation run:
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli build` ✅
- `node apps/cli/dist/index.js version` ✅
- Manual `--api-url '?token=abc123'` persistence checks ❌ raw token stored in session/project files

Good:
- R004/R005/R006 blockers fixed for TS build, package exports, entrypoint guard, auth exit code, auth next action, and persisted `default_url` redaction.
- Core command surface and targeted tests cover main Step 2 flows.
