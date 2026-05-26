REVISE

Findings:

- Blocker: Step 3 plan cannot proceed from current state. Prior Step 2 code review `R004-code-step2.md` is REVISE, but STATUS marks Step 2 complete and does not include fixes. Step 3 plan must explicitly resolve R004 blockers before full-suite gate.
- Blocker: Current web build still fails. Evidence: `pnpm --filter @khanect/web build` fails with `TS2322` at `apps/web/src/index.ts:141` because `badge: undefined` violates `exactOptionalPropertyTypes` for `ShellRoute.badge?: BadgeViewModel`.
- Blocker: Runtime workspace imports remain under `apps/web/package.json` `devDependencies`. `@khanect/web` imports runtime values from `@khanect/ui`; Step 3 plan should include moving runtime deps to `dependencies` or documenting why runtime packaging model differs.

Required plan changes:

- Add first Step 3 action: fix/verify all open R004 findings, then update STATUS review log accurately.
- Keep required quality gate: `pnpm lint && pnpm test && pnpm build` from repo root.
- Add targeted verification after fixes: `pnpm --filter @khanect/web build` and `pnpm --filter @khanect/web lint` before full suite, so exact optional property regression is caught fast.
- Record any remaining failures as pre-existing only with command output evidence and clear ownership.
