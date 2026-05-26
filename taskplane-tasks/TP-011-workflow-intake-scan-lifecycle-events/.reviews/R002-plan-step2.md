APPROVE

Step 2 plan sufficient. Scope matches prompt: API scan lifecycle, mock worker leasing/transitions, web consumption contracts, tests.

Checks:
- Read `PROMPT.md`, `STATUS.md`, prior `R001-code-step1.md`.
- Spot-checked current files: `apps/api/src/resources.ts`, `packages/shared/src/*`, `packages/workers/src/index.ts`, `apps/web/src/index.ts`, package scripts.
- Confirmed docs list scan create/status/events/rerun, worker leasing, stage events, polling/SSE future path.

Implementation constraints for Step 2:
- Scan create should return immediately and be docs-aligned (`202 Accepted` if keeping current docs; otherwise update docs in Step 4 with rationale).
- Consider adding `GET /workflows/{workflow_id}/scans`; docs list it. If omitted, record deferral explicitly.
- Preserve tenant checks by deriving scan access through workflow/website; never trust caller-supplied owner/project IDs.
- Validate and redact all `safe_inputs`, `auth_hints`, scan overrides, event metadata, and failures with existing secret-safe helpers.
- Event listing must be deterministic, paginated/cursor-safe, tenant-isolated, and include stage/level/message/retry/request metadata.
- Worker lease helpers must prevent double-claim while lease active, support heartbeat/reclaim, and append events on claim/transition/fail/retry/complete.
- If shared contracts change, update `packages/shared` tests too.

Targeted tests expected before leaving Step 2:
- `pnpm --filter @khanect/api test`
- `pnpm --filter @khanect/workers test`
- `pnpm --filter @khanect/web test`
- `pnpm --filter @khanect/shared test` if shared changes
