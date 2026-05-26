# Plan Review: Step 3 — Implement web dev surface

Verdict: APPROVE

## Findings

None blocking.

## Notes

- Step 3 plan matches task: localhost-only web config, HTML dashboard from existing `createWebShell` view models, `GET /`, `GET /dashboard`, `GET /dev-shell.json`, `GET /health`, package/root scripts, orchestration helper, route/default/host tests.
- Reuse Node `node:http` + existing `tsx`; no Vite/framework dependency needed for current framework-neutral web contracts.
- Keep pure helpers exported from `apps/web/src/dev-server.ts` for tests: config resolver, route handler, HTML renderer, server creator/start function. No auto-listen on import.
- Pick exact web defaults before code/docs. Recommended consistent shape: `KHANECT_WEB_HOST` / `WEB_HOST`, `KHANECT_WEB_PORT` / `WEB_PORT`, host default `127.0.0.1`, port distinct from API `4310`.
- HTML renderer must escape dynamic text and safely serialize JSON for embedded state, even if current mock data is static.
- `scripts/dev.mjs` must propagate child startup/failure exit codes and cleanly stop both API/web children on `SIGINT`/`SIGTERM`; avoid orphan processes.
- Root scripts should include `dev`, `dev:api`, `dev:web`; web package should include `dev`.
- Tests should assert HTML content, JSON shell route, health route, 404/405 behavior, default host/port, public host rejection, and mock/local safety flags.

## Validation

- Read `PROMPT.md`
- Read `STATUS.md`
- Inspected `package.json`, `apps/web/package.json`, `apps/web/src/index.ts`, API Step 2 dev server/tests, existing scripts, prior reviews
