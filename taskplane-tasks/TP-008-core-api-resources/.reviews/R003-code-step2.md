# Code Review R003 — Step 2

Verdict: REVISE

## Blockers

1. `apps/api/src/resources.ts:358-366` pagination cursor skips records. `next_cursor` returns first record after current page (`sorted[start + limit]`), but next request treats cursor as last-seen record (`findIndex(cursor) + 1`). Client using returned cursor skips that record. Test masks bug by asserting `next_cursor === 'proj_mock_3'` then manually using `cursor: 'proj_mock_2'` (`apps/api/src/resources.test.ts:75-82`). Fix: return last item id when more records exist, or change cursor semantics and tests to use returned cursor.

2. `apps/api/src/resources.ts:163-167` `PATCH /projects/{id}` accepts `default_website_id` without verifying website exists, belongs to same owner, and belongs to project. This can persist arbitrary/cross-project website IDs, violating parent-child authorization/tenant relationship checks required by Step 2. Fix: when `default_website_id` present and non-null, `requireWebsite`, then assert `website.project_id === project.id` before update.

## Validation

- Ran `pnpm --filter @khanect/api test` — pass.
- Ran `pnpm --filter @khanect/api build` — pass.
