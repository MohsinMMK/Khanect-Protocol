APPROVE

Plan now covers R001 blockers:
- Dependency manifests named: `apps/api/package.json`; `packages/readiness/package.json` conditional on actual imports.
- Concrete source/test/doc files listed.
- API routes named: `GET /scans/:id/readiness`, `GET /scans/:id/report`.
- Tenant scope tied to existing `requireScan` and same-tenant scan/events/artifacts.

Follow-up during implementation:
- Prefer exact workspace deps once imports chosen. If readiness imports shared/artifact types, add deps explicitly; if local DTOs used, leave manifest unchanged and keep tests proving boundary.
- Keep previews metadata-only; no raw artifact content in preview summaries/view models.
- Tests must pin deterministic scoring: blockers, warnings, next actions, report artifact output.
