REVISE

Blockers:
- Plan changes `packages/cli-core/src/index.ts`, but PROMPT File Scope lacks `packages/cli-core/*`. Current `apps/cli` delegates all command behavior to `@khanect/cli-core`, so either implement commands inside allowed `apps/cli/*` scope or record approved/amended scope before touching `packages/cli-core`.
- Plan likely needs package manifest updates for workspace deps (`@khanect/cli-core` -> `@khanect/mcp-runtime`, `@khanect/local-mcp` -> `@khanect/mcp-runtime`, maybe fixtures). PROMPT File Scope lacks relevant `package.json` files. Add scoped plan for dependency wiring or avoid new cross-package imports.

Required plan fixes:
- Name exact files for Step 2 after scope decision: runtime source/test/fixtures, CLI command source/test, local-mcp facade/test, package manifests if needed.
- Specify bundle contract source: use TP-014 `McpBundle`/`validateMcpBundle` shape; do not invent alternate fixture schema.
- Specify policy outcomes and exit codes: confirmation-required recoverable error, destructive blocked non-recoverable error, unknown tool/input parse errors, redacted stderr.

Good:
- Mock-first local-only approach matches task.
- Confirmation/destructive policy focus matches docs.
- Test categories cover core deliverables.
