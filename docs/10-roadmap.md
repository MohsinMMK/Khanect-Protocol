# Roadmap

## 1. Roadmap Summary

The Khanect Protocol roadmap moves from a CLI-first full SaaS beta to hosted production MCP infrastructure, then into IDE-agent integrations and enterprise hardening.

The first release should prove that a founder can connect an authenticated SaaS app, scan one workflow, generate usable artifacts, run MCP locally, and publish a hosted MCP endpoint.

## 2. Phase 0: Documentation And Foundation

Deliverables:

- PRD, TRD, architecture, root `DESIGN.md`, design system, API contracts, data model, security posture, GTM, and backlog.
- Initial repo structure decision.
- Implementation plan derived from docs.

Exit criteria:

- docs are internally consistent,
- build sequence is clear,
- no major product ambiguity remains for beta.

## 3. Phase 1: Core SaaS Shell

Deliverables:

- FastAPI API skeleton,
- Supabase/Postgres schema,
- auth with email/GitHub/Google,
- Vite+ (`vp`) setup for JavaScript/TypeScript workspaces,
- React dashboard shell,
- shadcn `base-luma` frontend foundation from root `DESIGN.md`,
- website portfolio,
- website connection,
- billing account placeholder,
- audit log foundation.

Exit criteria:

- user can sign in,
- connect a website URL,
- see website status,
- JS/TS install, check, test, build, shadcn, and package tasks use `vp`,
- FastAPI and Python worker tasks keep native Python tooling,
- dashboard shell follows root `DESIGN.md` tokens, fonts, icons, and component base,
- API docs are available,
- RLS/ownership checks exist.

## 4. Phase 2: CLI And Project Linking

Deliverables:

- CLI login,
- project link,
- website connect/status,
- local project metadata,
- repo fingerprinting,
- basic stack detection.

Exit criteria:

- user can link a local repo to a Khanect website,
- CLI can authenticate and show website/project status,
- no secrets are written into project config.

## 5. Phase 3: Workflow Scan MVP

Deliverables:

- workflow creation,
- guided hints,
- scan job lifecycle,
- Firecrawl integration,
- repo route/API/auth/form analysis,
- progress events,
- scan report skeleton.

Exit criteria:

- user can scan one CRM-style workflow,
- scan stages are visible,
- extracted URL and repo signals are stored,
- failures produce actionable states.

## 6. Phase 4: Artifact Generation

Deliverables:

- OpenAPI generation,
- OpenAPI validation,
- MCP tool generation,
- CLI patch packaging,
- artifact registry,
- artifact preview.

Exit criteria:

- scan produces OpenAPI, MCP, and patch artifacts,
- artifacts are versioned,
- invalid schemas trigger repair or clear failure,
- CLI can preview generated patch.

## 7. Phase 5: Safe Verification

Deliverables:

- browser-use integration,
- non-destructive verification steps,
- retry engine,
- confidence scoring,
- executive + technical reports.

Exit criteria:

- readiness requires validation evidence,
- browser verification avoids mutation,
- report explains confidence and next action,
- auto-retry handles common transient failures.

## 8. Phase 6: Local MCP Runtime

Deliverables:

- CLI patch apply,
- local MCP run,
- generated tool listing,
- local runtime logs,
- sample CRM workflow tool.

Exit criteria:

- user can apply generated files,
- run local MCP,
- call generated tools in a local client,
- inspect tool schemas and responses.

## 9. Phase 7: Hosted MCP And Billing

Deliverables:

- hosted MCP runtime,
- publish/pause/rollback,
- scoped secret access,
- agent traffic metering,
- Stripe checkout/portal,
- usage dashboard.

Exit criteria:

- verified workflow can be published hosted,
- hosted calls are metered,
- billing plan controls hosted access,
- user can pause and roll back runtime.

## 10. Phase 8: Beta Launch

Deliverables:

- onboarding docs,
- example CRM workflow,
- support workflow,
- analytics instrumentation,
- security review,
- beta feedback loop.

Exit criteria:

- first external users can connect apps,
- time to first local MCP is measured,
- active connected websites are tracked,
- high-risk failure modes have user-facing recovery paths.

## 11. Post-Beta Expansion

Future:

- IDE-agent integrations,
- team workspaces,
- enterprise SSO,
- sandbox mutation verification,
- broader workflow autodiscovery,
- MCP marketplace/distribution,
- compliance evidence exports,
- advanced agent outcome analytics.

## 12. Launch Gates

Do not launch beta until:

- generated artifacts are versioned,
- secrets are encrypted,
- logs are redacted,
- scan failures are explainable,
- CLI apply has confirmation,
- hosted runtime can be paused,
- billing usage is visible,
- support can trace request ids.
