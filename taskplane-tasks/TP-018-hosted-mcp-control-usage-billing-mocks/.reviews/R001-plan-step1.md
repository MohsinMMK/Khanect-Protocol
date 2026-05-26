REVISE

Blocking issues:

1. Usage/billing API route plan too vague. Prompt requires usage events, limits, billing UI. Docs specify `GET /usage/summary`, `GET /usage/events`, `GET /mcp-servers/{mcp_id}/usage`, `GET /billing/subscription` (and checkout/portal/webhook as future/production). Current plan says only “usage/billing reads”. Add exact mock route list, response contracts, and tests.

2. Hosted publish gate/security behavior underspecified. Docs require hosted MCP publish behind readiness/scopes/plan/policy/audit/usage/billing gates. Mock can be deterministic, but plan must state concrete gate: e.g. create draft from same-tenant MCP artifact, publish only if artifact/scan/readiness qualifies `ready_hosted` or explicitly returns blocked mock error; no external runtime; pause state transition; tenant isolation for every path.

3. Data ownership/source of truth unclear. Plan says “tenant checks via source artifacts/scans/projects” but not how `mcp_` servers, usage events, and billing account mocks are stored/generated. Add deterministic storage/model approach: in-memory API state vs package fixtures, IDs, project/website/artifact linkage, same-tenant filters, no cross-user reads.

Required plan update in `STATUS.md`:
- Exact files remain fine: `packages/billing/src/index.ts`, `apps/api/src/resources.ts`, `apps/web/src/index.ts`, tests, docs.
- Add concrete route matrix for MCP, usage, billing.
- Add expected test coverage: publish/pause/status success + blocked publish + tenant isolation + usage event summary/limits + billing dashboard view model.
- Add explicit deferral list for real Stripe, checkout/portal/webhook, hosted runtime deployment, persistent metering, secrets, OAuth/client registration.

After this, plan likely approvable.
