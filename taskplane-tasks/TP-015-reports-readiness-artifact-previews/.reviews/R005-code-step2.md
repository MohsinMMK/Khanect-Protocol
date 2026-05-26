APPROVE

No blockers.

Checks:
- R004 raw event leak fixed: `createReadinessReport` now redacts event messages via `safeEventMessage`; regression covers bearer/mock token absence.
- R004 report schema gap fixed: report includes `confidence`, artifact refs with `href`/`preview_href`, and generated commands; API test covers response.
- Tenant scope preserved through `requireScan`, project-scoped artifact listing, and scan event store context.
- Artifact previews remain metadata-only for OpenAPI/MCP/UI/report summaries; tests assert no raw paths/event text leak.

Commands run:
- `git diff 09b2311f3764d72e6f59db3e0d8c910140e509e2..HEAD --name-only`
- `git diff 09b2311f3764d72e6f59db3e0d8c910140e509e2..HEAD`
- `pnpm --filter @khanect/readiness test && pnpm --filter @khanect/artifacts test && pnpm --filter @khanect/api test && pnpm --filter @khanect/web test` — pass
- `pnpm --filter @khanect/readiness lint && pnpm --filter @khanect/api lint && pnpm --filter @khanect/web lint && pnpm --filter @khanect/artifacts lint` — pass
