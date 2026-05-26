REVISE

Findings:
- Blocking: `docs/05-api-auth-openapi.md:1308-1317` usage summary sample not match implemented API. Code returns `UsageSummary` from `summarizeUsage()` with `attempted_calls`, `remaining_included_calls`, `overage_calls`, full `plan`, no `total_calls`, `included_calls`, `remaining_calls`, or `usage_ratio` (`packages/billing/src/index.ts:42-55`, `apps/api/src/resources.ts:563-566`). Must Update doc still misstates response contract.
- Blocking: `docs/05-api-auth-openapi.md:1262-1263` publish sample not match implementation. API ignores request `version`, keeps `active_version` from artifact, and returns endpoint `https://mcp.khanect.mock/s/{id}` (`apps/api/src/resources.ts:542-545`), not `https://mcp.khanect.dev/...` nor request version `v3`. Align doc with deterministic mock behavior or implement documented contract.
- Blocking: `taskplane-tasks/TP-018-hosted-mcp-control-usage-billing-mocks/STATUS.md:60` says Step 4 status `Not Started` while all Step 4 checkboxes are done. Delivery state inconsistent; Taskplane/dashboard can misread step progress.

Checks:
- Ran `git diff 2275b8d..HEAD --name-only`.
- Ran `git diff 2275b8d..HEAD`.
- Read PROMPT, STATUS, changed docs, and relevant API/billing implementation for doc-contract alignment.

Validation:
- Not run. Step 4 changes are docs/status only; blockers are doc/status correctness issues.
