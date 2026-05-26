REVISE

Blocker: Step 3 plan too generic for known consistency risks.

Required fixes before implementation:
- Add explicit backlog/roadmap phase mapping check: backlog sequence/epics 1-16 vs roadmap phases 1-8/9. Confirm no reorder conflict.
- Add explicit terminology reconciliation: backlog still uses `needs_input`; roadmap canonical set uses `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`. Decide whether backlog should be updated or note as non-roadmap scan state. Do not leave unexplained mismatch.
- Add explicit scan of roadmap for non-canonical readiness/status words, especially Phase 1 `connected`/`scan_ready`. If setup state distinct from readiness, label it clearly; otherwise align.
- Add explicit docs cross-check list for API/MCP/data/security/design: auth scopes, policy gates, artifact ACL/versioning, usage/billing/audit, design status vocabulary, RLS/secret refs.
- Add explicit launch gate checklist outcome in STATUS: security, artifacts, hosted runtime, billing/usage, support traceability, docs readiness all present with source doc references.

Keep backlog edits narrow. Update `docs/12-implementation-backlog.md` only for clear mismatch/cross-reference, per prompt.
