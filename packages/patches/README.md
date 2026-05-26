# @khanect/patches

Mock-first local patch bundle safety helpers.

## Scope

- Local JSON patch bundles only.
- No network, cloud artifact download, deploy, real secrets, or third-party service calls.
- Supported operations: `create` and `modify` UTF-8 text files.
- Rejected: deletes, absolute paths, `..` traversal, protected paths, binary/NUL payloads, and payloads over 256 KiB per file.

## Bundle shape

```json
{
  "schema_version": "2026-05",
  "artifact_id": "art_patch_123",
  "summary": "Generate local MCP files",
  "files": [
    {
      "path": ".khanect/generated/mcp/server.ts",
      "operation": "create",
      "content": "export {};\n",
      "checksum": "sha256:<payload-sha256>"
    },
    {
      "path": "src/existing.ts",
      "operation": "modify",
      "content": "export const value = 2;\n",
      "checksum": "sha256:<new-payload-sha256>",
      "expected_existing_checksum": "sha256:<current-file-sha256>"
    }
  ],
  "commands_after_apply": ["pnpm test"]
}
```

`checksum` always covers patch payload content. `modify` entries must also include `expected_existing_checksum`; apply blocks when target file content no longer matches.

## Safety model

1. Validate full bundle schema, operations, paths, payloads, and payload checksums.
2. Canonicalize each target to safe relative POSIX path.
3. Build complete write plan under caller target root.
4. Preflight every touched file before any write:
   - `create` requires target missing.
   - `modify` requires target present and SHA-256 matching `expected_existing_checksum`.
5. `dryRun` returns preview/write plan and performs no writes.
6. Non-dry-run apply requires `confirmed: true`; confirmation never bypasses safety gates.

Rollback guidance is returned with previews/results. Actual VCS rollback orchestration remains deferred to callers.
