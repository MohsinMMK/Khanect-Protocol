# Plan Review: TP-019 Step 2

Verdict: APPROVE

## Findings

No blockers. Step 2 plan matches PROMPT: API analytics/audit endpoints, web view models, required docs, targeted tests.

## Requirements checked

- File scope OK: `apps/api/`, `apps/web/`, required `docs/` only.
- Mock-first OK: uses existing scan events, hosted usage events, `apiAuditSink`; no external services/secrets/deploys.
- Security posture OK: project-scoped auth, tenant isolation, redacted audit metadata, cursor/filter support planned.
- Test plan OK: analytics aggregation, audit filtering/redaction, UI models, launch checklist completeness, targeted package tests.

## Implementation notes

- `GET /audit/events` will create auth audit event before listing. Tests should clear `apiAuditSink` and assert expected self-event behavior or filter by action/severity.
- Existing audit events often have `project_id: null`; enforce same-tenant primarily by `actor_user_id`, and only apply `project_id` filter when field present unless implementation also starts writing project IDs.
- Keep analytics deterministic from in-memory `scan_events` plus hosted usage mocks; avoid inventing warehouse/vendor retention/export behavior.
- Targeted commands should include `pnpm --filter @khanect/api test` and `pnpm --filter @khanect/web test` (plus lint/typecheck if touched types require).
