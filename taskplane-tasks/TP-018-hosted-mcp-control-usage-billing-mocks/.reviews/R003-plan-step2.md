APPROVE

Plan OK for Step 2. Covers required hosted MCP mock routes, usage/billing fixtures, tenant isolation, deterministic in-memory source of truth, UI view models, targeted tests, and docs alignment.

Notes for implementation:
- If `apps/api` imports `@khanect/billing`, update `apps/api/package.json` dependency/devDependency. Current package lacks it.
- Keep error code contract consistent. Existing `ApiErrorCode` lacks `HOSTED_MCP_NOT_ALLOWED`; docs also show `READINESS_GATE_FAILED` sample. Either extend typed code deliberately and doc it, or map to existing `FORBIDDEN`/`VALIDATION_FAILED` with stable details. Tests should pin chosen contract.
- Preserve no global mutable state. `KhanectResourceApi` per-instance maps only.
- Cross-tenant MCP server, usage, artifact-linked reads must return 404, not 403.
- Targeted tests should include publish success, blocked publish gates, pause transition, list/detail status, usage summary/events pagination/filters where implemented, billing subscription contract, and web view models.
