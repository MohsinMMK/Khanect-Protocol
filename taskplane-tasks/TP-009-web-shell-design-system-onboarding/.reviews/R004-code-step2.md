REVISE

Findings:

- Blocker: `apps/web` build fails under repo TypeScript settings. `createShellRoutes` always emits `badge`, sometimes as `undefined`; `exactOptionalPropertyTypes` rejects this for `ShellRoute.badge?: BadgeViewModel`. Fix by omitting `badge` for inactive routes or widening type intentionally. Evidence: `pnpm --filter @khanect/web build` fails at `apps/web/src/index.ts:141` with `TS2322`.
- Blocker: `apps/web/package.json` puts runtime imports `@khanect/shared` and `@khanect/ui` in `devDependencies`. `apps/web/src/index.ts` imports values from `@khanect/ui` at runtime. Existing package pattern uses `dependencies` for runtime workspace imports (`packages/storage/package.json`). Move runtime deps to `dependencies`.

Validation run:

- `pnpm --filter @khanect/ui test` ✅
- `pnpm --filter @khanect/web test` ✅
- `pnpm --filter @khanect/ui build` ✅
- `pnpm --filter @khanect/web build` ❌ `TS2322` at `apps/web/src/index.ts:141`

Good:

- Mock-first shell/dashboard/onboarding contracts match approved scope.
- Tests cover routes, dashboard metrics/actions, onboarding gates, mock API contracts, and secret/external-call posture.
- Shared status types reused in web models, reducing vocabulary drift.
