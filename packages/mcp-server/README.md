# @khanect/mcp-server

SDK-backed local MCP server facade for generated Khanect MCP bundles.

## Scope

Local stdio server only. Tool execution delegates to `@khanect/mcp-runtime` so bundle validation, mock policy gates, and redaction stay centralized. No external services, secrets, deploys, network calls, or hosted product behavior live here.

## Exports

- `createLocalMcpServer(options)` — creates an official SDK `Server` with `tools/list` and `tools/call` handlers wired to a runtime bundle.
- `runLocalMcpServer(options)` — creates the server and connects it to `StdioServerTransport`. Use as the entry point for `khanect mcp run --bundle <file>`.
- `listLocalMcpServerTools(bundle)` — maps Khanect bundle tools to MCP `Tool` descriptors with annotations and `khanect/*` metadata.
- `callLocalMcpServerTool(bundle, call)` — invokes a bundle tool via the runtime policy gates and wraps the envelope as an MCP `CallToolResult`.

## Usage

```ts
import { runLocalMcpServer } from "@khanect/mcp-server";

const { server, tools } = await runLocalMcpServer({
  bundlePath: ".khanect/generated/mcp-bundle.json",
});
```

See [modelcontextprotocol.io](https://modelcontextprotocol.io/) for the SDK transport and protocol contract.
