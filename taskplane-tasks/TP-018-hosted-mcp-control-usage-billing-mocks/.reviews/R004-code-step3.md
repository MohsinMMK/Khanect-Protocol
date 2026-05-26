REVISE

Blocking finding:
- Duplicate usage event IDs across MCP servers. `usageEventsForServer()` passes `sequence: index + 1` for every server (`apps/api/src/resources.ts:702-706`), and `createMockUsageEvent()` derives `id` only from sequence (`packages/billing/src/index.ts:139-140`). Project-level `/usage/events` flattens all servers (`apps/api/src/resources.ts:696-699`), so two active servers emit same `use_mock_1`, `use_mock_2`, etc. Pagination sorts/cursors by `id` (`apps/api/src/resources.ts:724-732`), so duplicate IDs make cursor paging unstable/skipping-prone and violate deterministic unique resource contracts. Fix: include server id or project/server ordinal in usage event id/sequence, then add test with two servers + `limit=1`/cursor proving all events return once.

Verification run:
- `pnpm lint && pnpm test && pnpm build` passed.
