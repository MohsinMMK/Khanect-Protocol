REVISE

Blockers:
- `packages/cli-core/src/index.ts:288` breaks TypeScript build. `CommandOutcome.data` requires `JsonValue`, but `ProjectLinkState` lacks index signature, so `pnpm --filter @khanect/cli-core build` and `pnpm --filter @khanect/cli build` fail with TS2322. Fix by making stored state JSON-compatible type or serializing/casting safely without weakening useful checks.
- `packages/cli-core/package.json:8-12` exports source `.ts` as runtime default. Built `@khanect/cli` imports `@khanect/cli-core`; Node will resolve to `./src/index.ts` instead of `./dist/index.js`, likely failing installed CLI runtime. Point `exports.default`/`import` to built JS and `types` to built `.d.ts`.

Validation run:
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli-core build` ❌ TS2322 at `src/index.ts:288`
- `pnpm --filter @khanect/cli build` ❌ same upstream TS2322

Good:
- Command surface covers required mock login/logout/whoami and project link/unlink.
- Tests cover persistence isolation, JSON/error output, unsupported commands, and secret redaction.
- Session file permission handling uses best-effort `0600`.
