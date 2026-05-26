# Task: TP-022 - Add Local Dev Server

**Created:** 2026-05-26
**Size:** M

## Review Level: 2 (Plan and Code)

**Assessment:** Adds runnable local development entrypoints and scripts across API/web packages. Moderate blast radius, low security if mock-only and localhost-bound; requires plan and code review.
**Score:** 5/8 — Blast radius: 2, Pattern novelty: 1, Security: 1, Reversibility: 1

## Canonical Task Folder

```
taskplane-tasks/TP-022-add-local-dev-server/
├── PROMPT.md
├── STATUS.md
├── .reviews/
└── .DONE
```

## Mission

Make repo ready to start local development server(s). Add mock-first localhost-only dev entrypoints and root scripts so operator can run a documented command like `pnpm dev` and open working API/web demo surfaces without external services, real secrets, deploy, or infrastructure.

## Dependencies

- **Task:** TP-005 (workspace and test harness exist)
- **Task:** TP-008 (API contracts exist)
- **Task:** TP-009 (web view models exist)
- **Task:** TP-021 (patch safety blocker closed)

## Context to Read First

**Tier 2 (area context):**
- `taskplane-tasks/CONTEXT.md`

**Tier 3 (load only if needed):**
- `README.md` — user-facing run instructions.
- `docs/02-trd.md` — stack/dev command expectations.
- `docs/03-architecture.md` — local app boundaries.
- `docs/07-design-system.md` — web shell expectations.
- `docs/10-roadmap.md` — local readiness gates.
- `apps/api/src/index.ts` — API exports/contracts.
- `apps/web/src/index.ts` — web shell/view-model exports.

## Environment

- **Workspace:** repository root
- **Services required:** None. Localhost-only mock/dev server.

## File Scope

- `package.json`
- `apps/api/*`
- `apps/web/*`
- `scripts/*`
- `README.md`
- `docs/02-trd.md`
- `docs/03-architecture.md`
- `docs/10-roadmap.md`
- `taskplane-tasks/TP-022-add-local-dev-server/STATUS.md`
- `taskplane-tasks/CONTEXT.md` (discoveries only if needed)

## Steps

### Step 0: Preflight

- [ ] Required files and paths exist
- [ ] Dependencies satisfied
- [ ] Current scripts and app entrypoints inspected

### Step 1: Plan dev-server approach

**Plan-review checkpoint** — Ask reviewer to validate minimal localhost-only approach, scripts, tests, and docs before implementation.

- [ ] Decide whether to use Node built-in HTTP server, Vite, or existing tsx/TypeScript tooling; prefer minimal dependency if adequate
- [ ] Define root commands: `pnpm dev`, optional `pnpm dev:api`, `pnpm dev:web`
- [ ] Record exact implementation plan in STATUS.md

### Step 2: Implement API dev server

- [ ] Add API dev entrypoint that binds to localhost by default, uses mock data/contracts only, and exposes health/descriptor/demo JSON routes
- [ ] Add package/root scripts to run API dev server
- [ ] Add tests for route responses, host/port config defaults, and no external-service requirements

**Artifacts:**
- `apps/api/src/*` (new/modified)
- `apps/api/package.json` (modified)
- `package.json` (modified)

### Step 3: Implement web dev surface

- [ ] Add web dev entrypoint that serves a simple local HTML page or static mock dashboard using existing web view models
- [ ] Add package/root scripts to run web dev surface, preferably alongside API if root `pnpm dev` is used
- [ ] Add tests for generated HTML/content and documented routes

**Artifacts:**
- `apps/web/src/*` (new/modified)
- `apps/web/package.json` (modified)
- `scripts/*` (new/modified if orchestration helper needed)

### Step 4: Testing & Verification

- [ ] Run targeted API/web dev-server tests
- [ ] Run FULL suite: `pnpm lint && pnpm test && pnpm build`
- [ ] Smoke-test documented dev command enough to prove server starts and responds, then stop it cleanly
- [ ] Fix all failures

### Step 5: Documentation & Delivery

**Code review checkpoint** — Ask reviewer to validate scripts, tests, docs, and local-dev safety.

- [ ] Update README with install and dev-server commands, ports, expected URLs, stop instructions
- [ ] Update relevant docs if local readiness/dev command changed
- [ ] Log discoveries/deferred follow-ups in STATUS.md or CONTEXT.md

## Documentation Requirements

**Must Update:**
- `README.md` — how to install and run dev server.
- `docs/02-trd.md` — command matrix/local dev details if changed.
- `docs/10-roadmap.md` — local readiness state if changed.

**Check If Affected:**
- `docs/03-architecture.md` — local control-plane flow.
- `docs/07-design-system.md` — web shell demo surface.

## Completion Criteria

- [ ] `pnpm dev` or documented equivalent starts local dev surface(s)
- [ ] Health/demo endpoint/page responds on localhost
- [ ] No external services, deploy, real secrets, or destructive actions required
- [ ] `pnpm lint && pnpm test && pnpm build` passes
- [ ] README clearly tells operator how to start/stop dev server

## Git Commit Convention

- **Step completion:** `feat(TP-022): complete Step N — description`
- **Bug fixes:** `fix(TP-022): description`
- **Tests:** `test(TP-022): description`
- **Hydration:** `hydrate: TP-022 expand Step N checkboxes`

## Do NOT

- Ask user questions; choose reasonable mock-first defaults
- Add deploy/infrastructure or real external service dependencies
- Bind publicly by default; use localhost
- Skip tests
- Commit without `TP-022` in commit message

---

## Amendments (Added During Execution)
