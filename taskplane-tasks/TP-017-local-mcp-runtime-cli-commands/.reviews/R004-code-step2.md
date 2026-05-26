REVISE

Findings:

1. `packages/mcp-runtime/src/index.ts:34-41,99-113` defines/validates reduced MCP bundle, not TP-014 generated bundle contract.
   - TP-014 `McpBundle` requires `tool_map`, `schemas`, `hosted_manifest`, `local_manifest`, plus complete lineage (`openapi_artifact_id`, `mcp_artifact_id`) and policy config shape.
   - New fixture `apps/cli/src/fixtures/mock-mcp-bundle.json:1-58` omits those fields and still passes runtime validation.
   - Step mission says loader for generated bundles; prior plan review explicitly required TP-014 shape, no alternate fixture schema.
   - Risk: CLI/runtime can approve non-generated or malformed artifacts, hiding integration breakage with generator output and weakening release-ready validation.
   - Fix: align `RuntimeBundle` with TP-014 `McpBundle` (or import shared generator type/validator if dependency direction acceptable), require core generated fields, require complete `x_khanect` lineage, and update fixtures/tests to full generated-bundle shape.

Validation run:
- `pnpm --filter @khanect/mcp-runtime test` ✅
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/local-mcp test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/mcp-runtime lint` ✅
- `pnpm --filter @khanect/cli-core lint` ✅
- `pnpm --filter @khanect/local-mcp lint` ✅
- `pnpm --filter @khanect/cli lint` ✅
