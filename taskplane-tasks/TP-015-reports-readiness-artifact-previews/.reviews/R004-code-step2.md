REVISE

Blockers:

1. `packages/readiness/src/index.ts:48,124` leaks raw scan event messages into readiness report. PRD security says secrets never exposed in generated reports/logs/artifacts/prompts. `ScanEvent.message` can contain captured runtime/error text; report serializes it unchanged. Fix: redact message before inclusion or omit raw message and expose safe event metadata only. Add test with secret-like message proving report output excludes secret.

2. `packages/readiness/src/index.ts:39-49,110-126` report schema misses required REP-2/REP-3 fields called out by task plan/R003: confidence, artifact links/list, generated commands. Current report has counts only; consumers cannot open OpenAPI/MCP/patch/log/transcript artifacts or see run commands. Fix: add deterministic `confidence` (or explicit alias beyond score), `artifacts` refs for known artifact types, and `generated_commands` / local next-command list. Cover in readiness/API tests.

Checks run:
- `git diff 09b2311f3764d72e6f59db3e0d8c910140e509e2..HEAD --name-only`
- `git diff 09b2311f3764d72e6f59db3e0d8c910140e509e2..HEAD`
- `pnpm --filter @khanect/readiness test && pnpm --filter @khanect/artifacts test && pnpm --filter @khanect/api test && pnpm --filter @khanect/web test` — pass
- `pnpm --filter @khanect/readiness lint && pnpm --filter @khanect/api lint && pnpm --filter @khanect/web lint && pnpm --filter @khanect/artifacts lint` — pass
