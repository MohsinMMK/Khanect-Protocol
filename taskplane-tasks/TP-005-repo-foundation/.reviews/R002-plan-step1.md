REVISE

Findings:

1. Test script order still unsafe. Plan says per-workspace `test` = `node --test dist/**/*.test.js`, but Step 3 required full gate is `pnpm lint && pnpm test && pnpm build`. Fresh checkout has no `dist`, so `pnpm test` can fail or use stale output before `pnpm build`. Fix before Step 2: make tests source-based with allowed dev dep, or make root/per-workspace `test` build first, or change full gate/status plan so build runs before tests with explicit reason.

Good:
- R001 path ambiguity resolved: canonical `apps/web`, no `apps/dashboard` alias.
- File manifest now concrete enough for apps/packages/root files.
- Mock-first/security posture clear; real auth, secrets, providers, deploys deferred.
- Dependency/lockfile policy clear enough for foundation.
- Docs guardrail narrow enough: align path/tooling/foundation only, defer runtime/provider specifics.

Required before implementation:
- Update STATUS Step 1 plan with test/build ordering that works on clean tree and prevents stale `dist` tests.
