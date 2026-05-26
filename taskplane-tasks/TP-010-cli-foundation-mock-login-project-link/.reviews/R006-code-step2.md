REVISE

Blocker:
- `packages/cli-core/src/index.ts:269-276` redacts sensitive URL query params in CLI output only, but writes raw `--website` URL into `.khanect/project.json`. This violates safe-secret requirement and doc contract that project link writes non-secret metadata. Example persisted `default_url`: `https://app.example.test/path?token=abc123&safe=ok`.
  - Fix: sanitize `default_url` before persistence, or reject website URLs containing sensitive query params. Add test that project file omits `token=abc123` for URL input.

Validation run:
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli build` ✅
- `node apps/cli/dist/index.js version` ✅
- Manual persistence check with `--website 'https://app.example.test/path?token=abc123&safe=ok'` ❌ raw token query stored in `.khanect/project.json`

Good:
- Prior R004/R005 blockers fixed: package exports, TS build, entrypoint guard, auth exit code, auth next action, output redaction.
- Command surface and targeted tests cover core Step 2 flows.
