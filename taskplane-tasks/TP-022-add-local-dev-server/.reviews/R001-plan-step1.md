# Plan Review: Step 1 — Plan dev-server approach

Verdict: APPROVE

## Findings

None blocking.

## Notes

- Minimal `node:http` + existing `tsx` fit repo. Existing package tests already use `tsx`; no new dependency needed.
- Localhost-only default + public-host rejection satisfy safety requirement.
- Root/package command split (`pnpm dev`, `pnpm dev:api`, `pnpm dev:web`) matches mission.
- API/web route plan uses existing descriptors/view models and mock data. Good.
- Test plan covers routes, host/port defaults, public-host rejection, mock-only/no external services.
- Docs/full-suite/smoke validation included.

## Implementation nits to carry forward

- Pick and document exact default ports before code/docs, e.g. API/Web distinct, env overrides named consistently.
- Host validation should allow only loopback (`127.0.0.1`, `localhost`, maybe `::1`) and reject `0.0.0.0`/public IPs.
- `scripts/dev.mjs` should propagate child failures and cleanly stop both children on SIGINT/SIGTERM.
