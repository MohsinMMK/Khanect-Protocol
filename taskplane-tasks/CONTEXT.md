# General — Context

**Last Updated:** 2026-05-26
**Status:** Active
**Next Task ID:** TP-021

---

## Current State

This is the default task area for khanect Protocol. Tasks that don't belong
to a specific domain area are created here.

Taskplane is configured and ready for task execution. Use `/orch all` for
parallel batch execution or `/orch <path/to/PROMPT.md>` for a single task.

---

## Key Files

| Category | Path |
|----------|------|
| Tasks | `taskplane-tasks/` |
| Config | `.pi/taskplane-config.json` |

---

## Technical Debt / Future Work

_Items discovered during task execution are logged here by agents._

- [ ] **Workspace membership authorization** — TP-006 mock storage preserves `workspace_id` fields but does not implement `workspaces`/`workspace_members` or role-based membership checks; later auth/data task should add this before multi-user workspace support.
- [ ] **Real persistence adapters** — TP-006 implements in-memory mock storage only; later data task should add Postgres/RLS migrations and secret-manager-backed storage while keeping shared schema contracts aligned.
- [ ] **Browser web framework integration** — TP-009 implements framework-neutral `apps/web` shell/dashboard/onboarding contracts only; later frontend task should select and wire React/Vite/Next routing, runtime styling, and browser-rendered smoke/e2e coverage.
- [ ] **Real MCP transport integration** — TP-017 implements in-process local mock runtime and CLI invocation/listing only; later runtime task should add stdio/HTTP MCP protocol server integration and client compatibility tests before hosted/client claims.
- [ ] **Patch packaging/local apply safety release blocker** — TP-016 was supervisor-skipped during TP-020 recovery; `packages/patches` remains descriptor-only. Rerun/fix TP-016 before claiming patch preview/apply safety, release readiness, or external beta launch.
- [ ] **Hosted runtime production controls** — TP-020 final audit confirms hosted controls are mock/control-plane only. Add runtime isolation, secret manager/KMS wiring, policy enforcement, rollback/kill switch drills, and public support/security contact before hosted launch.

## Planning Notes

- 2026-05-26: Created autonomous full-roadmap Taskplane wave plan in `docs/13-taskplane-autonomous-roadmap.md` and `docs/14-taskplane-waves.mmd`.
- 2026-05-26: Staged TP-005 through TP-020 for balanced wave execution from repo foundation through final security/release audit.
