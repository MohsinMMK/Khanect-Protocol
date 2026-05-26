# Code Review — Step 2

Verdict: REVISE

## Findings

1. **Generative UI contract diverges from required spec.**  
   `packages/generative-ui/src/index.ts:13,103-152` defines/emits `summary_card`, `record_preview`, `action_result`, `error_panel`, `confirmation_prompt` with props lacking `fallback_text`, accessibility hints, and spec fields. Required doc lists stable component types `record_card`, `records_table`, `form_error`, `confirmation`, `status_panel`, `metric_grid`, `timeline`, `artifact_preview`, `fallback_text`, and rules require fallback text/accessibility hints (`docs/06-mcp-generative-ui.md:504-530`). Task mission says docs-aligned release-ready behavior and Step 2 asks UI metadata schemas/examples. Current implementation would publish incompatible UI artifact metadata. Fix by aligning component enum, schemas, examples, and tests to doc component names/required fields, or explicitly defer mismatch in STATUS if scope too large.

## Validation

- `git diff 7541174..HEAD --name-only` run.
- `git diff 7541174..HEAD` captured.
- Targeted tests passed:
  - `pnpm --filter @khanect/generators test`
  - `pnpm --filter @khanect/generative-ui test`
  - `pnpm --filter @khanect/artifacts test`
- Targeted lint passed:
  - `pnpm --filter @khanect/generators lint`
  - `pnpm --filter @khanect/generative-ui lint`
  - `pnpm --filter @khanect/artifacts lint`
