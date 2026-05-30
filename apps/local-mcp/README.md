# @khanect/local-mcp

local MCP runtime.

Kind: app.

Current implementation is a mock-first local facade over `@khanect/mcp-runtime` and `@khanect/mcp-server`. It can list/invoke generated bundle tools directly and create the SDK-backed stdio MCP server used by `khanect mcp run --bundle <file>`. No external services, secrets, deploys, network calls, or hosted product behavior live here yet.
