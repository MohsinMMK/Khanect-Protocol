REVISE

Findings:

1. File scope mismatch blocks plan. `STATUS.md` Step 1 plan proposes edits to `packages/cli-core/src/index.ts` and tests in `packages/cli-core`, but PROMPT File Scope omits `packages/cli-core/*`. Current CLI command logic lives there, so planned implementation needs out-of-scope writes. Fix before Step 2: add approved amendment/scope note for `packages/cli-core/*` or keep implementation inside listed `apps/cli/*` scope.

2. Docs scope incomplete. Plan says update `docs/06-mcp-generative-ui.md` and `docs/04-cli-and-installation.md`; PROMPT requires same, but File Scope omits `docs/04-cli-and-installation.md` and `docs/06-mcp-generative-ui.md`. Add amendment/scope note so lane affinity/review knows docs will change.

3. Step state inconsistent. Step 1 checkboxes all complete, but Step 1 status remains `🟨 In Progress`. If plan ready for review, set Step 1 complete or record review pending explicitly in execution log. Not blocker alone, but fix with scope amendment.

Good:
- Dependencies TP-010 and TP-014 are complete.
- Deferred ambiguities align with mock-first/no-secrets scope.
- Security posture includes confirmation gates, destructive/billing block, redacted errors, no secret persistence.
