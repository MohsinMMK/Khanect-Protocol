# @khanect/local-mcp

Local MCP runtime app facade over `@khanect/mcp-runtime` and `@khanect/mcp-server`.

## Scope

Mock-first local app. Can list and invoke generated bundle tools directly, and can create the SDK-backed stdio MCP server used by `khanect mcp run --bundle <file>`. No external services, secrets, deploys, network calls, or hosted product behavior live here.

## Exports

- `listLocalMcpTools(options)` — loads a runtime bundle and returns its tool summaries.
- `runLocalMcpTool(loadOptions, invocation)` — loads a bundle and invokes one tool through the runtime policy gates.
- Re-exports `createLocalMcpServer`, `runLocalMcpServer`, `listLocalMcpServerTools`, `callLocalMcpServerTool` from `@khanect/mcp-server` for callers that want a single import path.
- `describeWorkspace()` — returns the mock-safe descriptor for the workspace registry.

## Usage

```ts
import { listLocalMcpTools, runLocalMcpTool } from "@khanect/local-mcp";

const tools = await listLocalMcpTools({ bundlePath: ".khanect/generated/mcp-bundle.json" });
const envelope = await runLocalMcpTool(
  { bundlePath: ".khanect/generated/mcp-bundle.json" },
  { toolName: "crm_lookup_contact", input: { email: "a@example.com" } },
);
```
