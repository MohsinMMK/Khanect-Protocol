REVISE

Findings:

- [BLOCKER] `packages/generators/src/mcp.ts:189` emits output envelope schema with `required: ['ok']` and `ok/data/error/ui/audit` shape. Spec requires MCP tool output envelope with `required: ['status', 'meta']`, status enum `success|error|needs_confirmation|partial`, and `meta` fields (`docs/06-mcp-generative-ui.md:425`). Generated MCP tools now advertise wrong response contract, so clients/runtime built against docs fail validation. Fix `outputEnvelopeSchema()` to match docs/06 envelope, and update tests to assert `status`/`meta` contract instead of `ok`.

Validation run:

- `pnpm --filter @khanect/generators test` PASS
- `pnpm --filter @khanect/generative-ui test` PASS
- `pnpm --filter @khanect/artifacts test` PASS
- `pnpm --filter @khanect/generators lint` PASS
- `pnpm --filter @khanect/generative-ui lint` PASS
- `pnpm --filter @khanect/artifacts lint` PASS
