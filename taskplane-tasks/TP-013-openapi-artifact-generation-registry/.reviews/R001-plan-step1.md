REVISE

Blocking issues:

1. File scope drift. Plan modifies `packages/generators/src/index.ts` and `packages/generators/src/openapi.test.ts`, but PROMPT file scope says `packages/generators/openapi/*`. STATUS notes rationale, but plan must make scope explicit and likely add amendment/clear justification before implementation.

2. Missing dependency/package plan. API will import artifact/generator packages, so `apps/api/package.json` needs `@khanect/artifacts` and likely `@khanect/generators`. If artifact/generator packages import shared types/helpers, their `package.json` files need `@khanect/shared`. Plan names only `apps/api/package.json`.

3. Tenant isolation under-specified. Artifact endpoints must authorize by artifact lineage: artifact → scan → workflow/website/project/owner. Plan says preserve mock bearer isolation, but must state concrete route checks: `GET /artifacts/{id}*` must not return artifact until API verifies caller can access artifact scan; list must filter by authorized scan. Avoid module-global registry leaking across API instances/tenants.

4. Registry lifecycle unclear. Current `KhanectResourceApi` owns in-memory store per instance. Plan must state registry injection/ownership (`artifactRegistry?: ...`) and seed/generation path for tests. Otherwise endpoints may have no artifacts or cross-test shared state.

Fix plan in STATUS.md, then resubmit.
