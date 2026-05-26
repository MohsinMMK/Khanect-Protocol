REVISE

Findings:

1. API permits cross-website/project repository binding. `createScan` sets scan project/website from workflow, but only calls `requireRepository` for `repository_id`; no check repo belongs to same workflow website/project (`apps/api/src/resources.ts:354-383`). Same user can attach repo from another project to scan, producing inconsistent scan lineage and weak parent-child authorization. Fix: load repo, require `repo.project_id === workflow.project_id` and `repo.website_id === workflow.website_id`; add negative test.

2. Worker event IDs collide across worker instances. `#eventSequence` is per `MockScanWorker`, so two workers sharing store both create `ev_worker_1`; store `create` overwrites by ID (`packages/workers/src/index.ts:164-182`, `packages/storage/src/memory-store.ts:56-60`). Event stream loses lifecycle events. Fix: generate store-wide unique event IDs, e.g. include workerId + scanId + monotonic suffix or inject ID generator; add multi-worker event test.

3. Lease expiry/reclaim missing. `leaseNextScan` writes `lease_expires_at`, but excludes scans owned by other workers forever (`packages/workers/src/index.ts:70-88`). Dead worker leaves scan stuck running; heartbeat/reclaim contract from approved plan unmet. Fix: if running scan lease expired, allow new worker to reclaim and append reclaim event; add expiry/reclaim test.

Checks run:
- `git diff 4269c3ef91f9699edba69f0a7c41cce55b5eacdb..HEAD --name-only`
- `git diff 4269c3ef91f9699edba69f0a7c41cce55b5eacdb..HEAD`
- `pnpm --filter @khanect/api test`
- `pnpm --filter @khanect/workers test`
- `pnpm --filter @khanect/web test`
- `pnpm --filter @khanect/api typecheck`
- `pnpm --filter @khanect/workers typecheck`
- `pnpm --filter @khanect/web typecheck`

Existing targeted tests/typechecks pass, but blockers above need fix before Step 2 approve.
