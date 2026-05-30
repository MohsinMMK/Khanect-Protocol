# @khanect/mcp-server

SDK-backed local MCP server facade for generated Khanect MCP bundles.

Current scope is local stdio server support. Tool execution delegates to `@khanect/mcp-runtime` so bundle validation, mock policy gates, and redaction stay centralized.

Exports:

- `createLocalMcpServer` creates an official SDK `Server` with `tools/list` and `tools/call`.
- `runLocalMcpServer` connects that server to stdio.
- `listLocalMcpServerTools` maps Khanect bundle tools to MCP tool descriptors.
- `callLocalMcpServerTool` wraps runtime envelopes as MCP tool results.
