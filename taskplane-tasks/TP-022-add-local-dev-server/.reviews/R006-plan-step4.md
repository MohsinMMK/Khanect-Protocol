# Plan Review: Step 4 — Testing & Verification

Verdict: APPROVE

## Findings

None blocking.

## Notes

- Step 4 plan covers required gates: targeted API/web tests, full `pnpm lint && pnpm test && pnpm build`, root dev-command smoke, clean shutdown, fix failures.
- Prior Step 3 code review already smoke-tested `pnpm dev` health endpoints once, but Step 4 still must run fresh final verification after any fixes.
- Smoke should use loopback only and prove both surfaces respond: API `GET /health` on `127.0.0.1:4310`, web `GET /health` on `127.0.0.1:4320`; stop process with `SIGTERM`/`SIGINT` and confirm no orphan servers.
- If default ports busy, rerun with allowed loopback env overrides (`KHANECT_API_PORT`, `KHANECT_WEB_PORT`) and record exact commands/results in STATUS.
- Capture failures and fixes in STATUS execution log before Step 5 docs/delivery.

## Required validation for step completion

- `pnpm --dir apps/api test`
- `pnpm --dir apps/web test`
- `pnpm lint && pnpm test && pnpm build`
- `pnpm dev` smoke with HTTP checks for API/web health routes and clean shutdown

## Validation

- Read `PROMPT.md`
- Read `STATUS.md`
- Inspected root/package dev scripts and API/web dev-server config defaults
- Reviewed prior Step 3 code review result
