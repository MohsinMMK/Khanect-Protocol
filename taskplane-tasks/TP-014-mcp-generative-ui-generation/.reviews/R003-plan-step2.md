APPROVE

R002 blockers fixed:
- Scope discrepancy now explicit: implementation under `packages/generators/src/` because package builds/tests `src/**/*.ts`; rejected dead `packages/generators/mcp/*` path documented.
- Exact files named for generator, generative-ui, artifacts, exports, tests.
- MCP input/output contract defined: `OpenApiDocument` in; manifest/tools/tool_map/schemas/policy_config/hosted/local manifests/lineage out.
- Validation rules captured from docs: snake_case <=64 unique names, side_effect enum, confirmation defaults, readiness, scopes, `x_khanect`, envelope shape.
- No new schema-validator dependency planned; local deterministic validators preferred.
- Targeted test commands listed for affected packages.

No plan blockers.

Implementation guardrails:
- Keep generator export wired through `packages/generators/src/index.ts` so tests/build consume it.
- Preserve mock-first/no external services/no secrets.
- If docs require behavior beyond current package scope, defer explicitly in STATUS instead of inventing runtime.
- Run listed targeted tests before Step 3 full suite.
