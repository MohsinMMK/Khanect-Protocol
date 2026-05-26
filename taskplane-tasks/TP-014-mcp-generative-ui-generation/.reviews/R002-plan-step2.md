REVISE

Blocker:
- Step 2 plan touches `packages/generators/src/mcp.ts`, but task File Scope lists `packages/generators/mcp/*`. Existing package compiles/tests only `packages/generators/src/**/*.ts`; creating code under `packages/generators/mcp/*` would not build/export, but editing `src/` exceeds declared scope. Fix plan/status before implementation: explicitly note scope discrepancy and chosen resolution, or add implementation path under existing package pattern with reviewer/orchestrator acceptance. Include `packages/generators/src/index.ts` export and `packages/generators/src/mcp.test.ts` in exact file list.

Required plan fixes:
- Name exact files to change/create for all packages: `packages/generative-ui/src/index.ts`, `packages/generative-ui/src/index.test.ts`, `packages/artifacts/src/index.ts`, `packages/artifacts/src/index.test.ts`/`registry.test.ts`, generator MCP module/test/export.
- Define MCP generator input/output contracts before coding: consumes `OpenApiDocument`; emits manifest + bundle with hosted/local manifests, tool map, schemas, policy config, artifact lineage.
- Specify validation rules from docs: snake_case <=64 unique tool names; required fields; side_effect enum; confirmation defaults; readiness; required scopes; `x_khanect` lineage; output envelope shape.
- Specify no new external schema validator unless package deps updated intentionally. Current packages use only workspace deps; prefer deterministic local validators unless dependency added with tests.
- Include targeted test commands, e.g. `pnpm --filter @khanect/generators test`, `pnpm --filter @khanect/generative-ui test`, `pnpm --filter @khanect/artifacts test`, plus lint/typecheck as available.

Good:
- Plan aligns with mock-first/no external services.
- Covers required test themes: tool naming, side-effect envelopes, UI validation, content types, policy metadata.
- Defers docs to delivery step, acceptable.

Next: revise STATUS Step 2 plan with exact files and scope resolution, then implement.
