REVISE

Findings:

1. `packages/cli-core/src/index.ts:327` drops runtime error codes from `invokeRuntimeTool`.
   - `loadCliBundle` maps `McpRuntimeError` to `CliError`, but invocation path does not.
   - Unknown tool / unsafe input become `INTERNAL_ERROR` exit 1 instead of deterministic domain code (`TOOL_NOT_FOUND`, `UNSAFE_INPUT`, likely exit 4/2).
   - Repro: `khanect mcp run missing_tool --bundle <valid-bundle> --json` returns:
     `{"code":"INTERNAL_ERROR","message":"Tool missing_tool not found."}`
   - Fix: wrap `invokeRuntimeTool` in same `McpRuntimeError` mapping as bundle load; add CLI tests for unknown tool and unsafe input.

Validation run:
- `pnpm --filter @khanect/mcp-runtime test` ✅
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/local-mcp test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli-core lint` ✅
- `pnpm --filter @khanect/mcp-runtime lint` ✅
