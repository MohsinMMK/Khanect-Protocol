# Plan Review: Step 2 — Implement API dev server

Verdict: APPROVE

## Findings

None blocking.

## Notes

- Node `node:http` + existing `tsx` remains right fit. No new dependency needed.
- Planned API split is sound: pure route responder/config helpers plus `startApiDevServer` entrypoint enables route/default/host tests without long-lived server flake.
- Routes match task: `GET /health`, `GET /api/descriptor`, `GET /api/demo`; JSON-only mock surface, no external services/secrets.
- Test scope covers required risks: route responses, default host/port, public-host rejection, mock-only behavior.
- Package/root scripts for `pnpm dev:api` satisfy Step 2; root `pnpm dev` can wait for Step 3 orchestration.

## Carry-forward requirements

- Pick exact API default port and env names before code. Keep docs/tests aligned.
- Host validation must allow loopback only: `127.0.0.1`, `localhost`, optionally `::1`; reject `0.0.0.0` and public/private LAN addresses.
- Export pure helpers from `apps/api/src/dev-server.ts` for tests; avoid auto-listen on import. Use `if (import.meta.url === pathToFileURL(process.argv[1]).href)` or equivalent CLI guard.
- Ensure HTTP responses include stable `content-type: application/json` and non-GET/unknown routes return deterministic 404/405 JSON.
