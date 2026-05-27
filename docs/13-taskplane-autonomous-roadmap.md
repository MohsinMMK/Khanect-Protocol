# Taskplane Autonomous Roadmap

**Created:** 2026-05-26
**Mode:** Full roadmap autonomous execution

## Operator Decisions

- End state: full roadmap to release-ready beta/product foundation.
- Authority: hybrid — existing docs plus current repo; docs win for intent, repo wins for implementation reality.
- Parallelism: balanced waves; Taskplane may auto-choose lanes from dependencies and file scope.
- Execution: create packets, run `/orch all`, integrate, push `main` when successful.
- Approval boundary: no asks; ambiguous or underspecified features are deferred into STATUS/CONTEXT, not guessed.
- Testing: strict gate. TP-005 establishes Vite+ `vp install`/`vp check`/`vp test`/`vp build` gates plus package-local wrappers only where needed; all later tasks run targeted checks plus full Vite+ gate set.
- Docs: update affected docs in every task.
- Infra/secrets: no deploy/infra; mock external services first; no real secrets.
- Security: early baseline, per-feature controls, final release audit.
- External uncertainty: use latest official docs, then match installed versions.

## Wave Plan

| Wave | Tasks                  | Purpose                                                  | Parallel Notes                                    |
| ---- | ---------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| 0    | TP-005                 | Repo foundation, workspace, tooling, tests               | Serial root task; creates codebase skeleton.      |
| 1    | TP-006, TP-009, TP-010 | Shared schemas/storage, web shell, CLI foundation        | Independent package/app scopes after foundation.  |
| 2    | TP-007, TP-008         | Auth/security baseline and core API resources            | TP-008 waits for auth/schema.                     |
| 3    | TP-011, TP-012         | Scan lifecycle and analyzers                             | Analyzer task can run after scan contracts exist. |
| 4    | TP-013, TP-014         | OpenAPI artifacts, MCP/generative UI artifacts           | MCP depends OpenAPI.                              |
| 5    | TP-015, TP-016, TP-017 | Reports/readiness, patch safety, local MCP runtime       | Mostly separate scopes.                           |
| 6    | TP-018, TP-019         | Hosted mock controls, usage/billing, analytics/audit/GTM | Mock only, no infra.                              |
| 7    | TP-020                 | Final security/compliance/release audit                  | Whole-repo gate.                                  |

## Task Inventory

| Task   | Title                                            | Deps                   | Scope                                                         | Review |
| ------ | ------------------------------------------------ | ---------------------- | ------------------------------------------------------------- | ------ |
| TP-005 | Repo foundation, workspace, test harness         | None                   | root config, `apps/**`, `packages/**`                         | L3     |
| TP-006 | Shared domain model, schemas, mock persistence   | TP-005                 | `packages/shared/**`, `packages/storage/**`                   | L3     |
| TP-007 | Auth, tenant isolation, audit/security baseline  | TP-005, TP-006         | `packages/auth/**`, `apps/api/**`                             | L3     |
| TP-008 | Core API resources                               | TP-006, TP-007         | `apps/api/**`, `packages/shared/**`                           | L3     |
| TP-009 | Web shell, design system, onboarding dashboard   | TP-005                 | `apps/web/**`, `packages/ui/**`                               | L2     |
| TP-010 | CLI foundation, mock login, project link         | TP-005                 | `apps/cli/**`, `packages/cli-core/**`                         | L2     |
| TP-011 | Workflow intake, scan lifecycle, event stream    | TP-008                 | `apps/api/**`, `packages/workers/**`                          | L3     |
| TP-012 | URL extraction and repo analysis with safe mocks | TP-011                 | `packages/analyzers/**`, `packages/workers/**`                | L3     |
| TP-013 | OpenAPI artifact generation and registry         | TP-011, TP-012         | `packages/generators/openapi/**`, `packages/artifacts/**`     | L3     |
| TP-014 | MCP and generative UI artifact generation        | TP-013                 | `packages/generators/mcp/**`, `packages/generative-ui/**`     | L3     |
| TP-015 | Reports, readiness scoring, artifact previews    | TP-013, TP-014         | `apps/web/**`, `apps/api/**`, `packages/readiness/**`         | L2     |
| TP-016 | Patch packaging and local apply safety           | TP-010, TP-013         | `packages/patches/**`, `apps/cli/**`                          | L3     |
| TP-017 | Local MCP runtime and CLI commands               | TP-010, TP-014         | `apps/local-mcp/**`, `packages/mcp-runtime/**`, `apps/cli/**` | L3     |
| TP-018 | Hosted MCP control mock plus usage/billing mock  | TP-014, TP-015         | `apps/api/**`, `apps/web/**`, `packages/billing/**`           | L2     |
| TP-019 | Analytics, audit UI, beta launch docs            | TP-015, TP-018         | `apps/web/**`, `apps/api/**`, `docs/**`                       | L2     |
| TP-020 | Final security, compliance, release audit        | TP-016, TP-017, TP-019 | whole repo                                                    | L3     |

## Release Gates

- `vp install` passes.
- `vp check` passes.
- `vp test` passes.
- `vp build` passes.
- `vp dev apps/web` and `vp preview apps/web` route smoke covers `/`, `/health`, and `/dev-shell.json`.
- Docs `01`–`12` remain aligned with implemented behavior.
- No real external secrets or deploy actions.
- Ambiguous/unimplemented features logged as deferred, not silently skipped.
- Final audit marks repo release-ready or records concrete blockers.
