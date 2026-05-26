REVISE

Blockers:
1. Plan omits required dependency manifest changes. `@khanect/api` will need `@khanect/readiness` in `apps/api/package.json` if report endpoints import readiness helpers. `@khanect/readiness` likely needs `@khanect/shared` and maybe `@khanect/artifacts` in `packages/readiness/package.json` if scoring uses shared scan/artifact types. Add exact package.json files to plan or explicitly state no new workspace deps needed.
2. Plan says exact files identified, but only lists broad source files. Add concrete test files: `packages/readiness/src/index.test.ts`, `packages/artifacts/src/index.test.ts`, `apps/api/src/resources.test.ts`, `apps/web/src/index.test.ts`. Add doc files required by prompt: `docs/01-prd.md`, `docs/07-design-system.md`, `docs/10-roadmap.md`; note check-only docs reviewed unless behavior changes.
3. API plan lacks concrete route contract. Add planned endpoints and response shape names before implementation, e.g. `GET /scans/:id/readiness` and/or `GET /scans/:id/report`, tenant auth via existing `requireScan`/artifact ownership checks, report generated only from scan/events/artifacts in same tenant.

Non-blocking guidance:
- Keep preview summaries metadata-only. Do not include raw artifact content in preview responses/view models.
- Readiness scoring should be deterministic, documented in tests, and map missing/failed evidence to blockers/warnings/next actions.
- Keep hosted publish, durable persistence, and real external verification deferred in STATUS/CONTEXT, per task.
