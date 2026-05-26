REVISE

Findings:

1. Step 1 claims exact files identified, but plan omits required files.
   - STATUS plan names `packages/ui/src/index.ts`, `apps/web/src/index.ts`, `docs/07-design-system.md`, `docs/01-prd.md`.
   - It also says tests verify UI/web behavior, and web will use shared UI helpers.
   - Current repo has `packages/ui/src/index.test.ts`, `apps/web/src/index.test.ts`, and `apps/web/package.json` lacks `@khanect/ui` dependency.
   - If implementation imports UI helpers from web, `apps/web/package.json` must change. If tests change, exact test files must be listed.
   - Fix STATUS plan: list exact create/modify set, including test files and package manifest if needed.

2. Plan should make scope reduction explicit against task mission.
   - Task asks for web shell/navigation/routes/dashboard layout/onboarding dashboard.
   - Plan defers real browser framework and implements typed render/model contracts.
   - This may be valid given no React/Vite/Next dependency, but STATUS should state acceptance boundary: framework-neutral contract is deliverable for TP-009, browser-rendered app deferred. Add concrete blocker/deferred note with future task boundary.

Required changes:
- Update STATUS Step 1 notes/discoveries with exact files expected for Step 2, likely:
  - `packages/ui/src/index.ts`
  - `packages/ui/src/index.test.ts`
  - `apps/web/src/index.ts`
  - `apps/web/src/index.test.ts`
  - `apps/web/package.json` if importing `@khanect/ui`
  - `docs/07-design-system.md`
  - `docs/01-prd.md`
  - `taskplane-tasks/CONTEXT.md` only if discovery/deferred work needs area logging
- Add explicit deferred/browser-framework boundary.

No source-code blockers beyond planning artifact. Re-review after STATUS update.
