APPROVE

Step 1 plan OK. Diff only updates `STATUS.md` with concrete implementation plan and explicit deferrals.

Checks:
- Ran `git diff 0956162..HEAD --name-only` and full diff.
- Read task prompt/status.
- Spot-checked planned files exist: API resources/tests, shared entities/statuses/validation, workers index/tests, web index/tests.
- Docs support planned endpoints/status/events/worker lease concepts.

No blockers.

Non-blocking notes for Step 2:
- If `packages/shared/src/*` changes, update shared tests too, not only API/worker/web tests.
- Consider whether `GET /workflows/{workflow_id}/scans` belongs in scope; docs list it, but prompt minimum focuses create/status/events/rerun.
- Keep deferred SSE/real queue/durable persistence documented in final delivery notes.
