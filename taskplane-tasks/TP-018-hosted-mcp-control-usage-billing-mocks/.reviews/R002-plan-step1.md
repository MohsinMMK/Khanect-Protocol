APPROVE

Plan now satisfies Step 1 checkpoint.

Good:
- Exact files identified within prompt scope: `packages/billing`, `apps/api`, `apps/web`, required docs, STATUS.
- Route matrix covers required mock surfaces from docs/task: MCP list/create/detail/publish/pause/usage, usage summary/events, billing subscription.
- Security posture concrete enough: same-tenant artifact linkage, cross-user 404, publish gate on `ready_hosted`, scopes, plan entitlement, policy allow, no external deploy/secrets.
- Source-of-truth clear: pure billing fixtures/helpers in package; per-api-instance in-memory MCP server state; deterministic IDs/events; no global mutable state.
- Test plan covers prior blockers: publish/pause/status, blocked publish, tenant isolation, usage limits/events, billing/dashboard view models.
- Deferrals explicit: real hosted runtime, persistent metering, Stripe/checkout/portal/webhook, secrets, OAuth registration.

Non-blocking implementation notes:
- Keep `POST /mcp-servers` request field names aligned with docs (`artifact_id`, optional `website_id`, `name`, `scopes`) even if artifact type is `mcp_bundle`.
- If docs mention rollback/audit, either defer explicitly in STATUS/docs or implement only if already cheap/in-scope. Do not expand beyond prompt without need.
- Use existing error envelope codes if `HOSTED_MCP_NOT_ALLOWED` is not allowed by current `ApiErrorCode`; avoid type widening unless tests/docs require it.
