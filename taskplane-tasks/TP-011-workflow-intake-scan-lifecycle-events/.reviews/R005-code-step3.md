REVISE

Findings:

1. Step 3 status accepts rejected gates. `STATUS.md:111-112` records R003/R004 as `APPROVE`, but `.reviews/R003-code-step2.md` and `.reviews/R004-plan-step3.md` are both `REVISE`. `STATUS.md:49-52` marks Step 3 checks complete despite unresolved review blockers. Fix STATUS to reflect real verdicts, reopen Step 2/Step 3 as needed, and do not complete Step 3 until revised Step 2 code review and Step 3 plan review pass.

2. Prior Step 2 blockers remain unfixed; HEAD since baseline only changes task metadata/review file. Code still permits scan repository from other workflow project/website (`apps/api/src/resources.ts:354-383` only calls `requireRepository`), worker event IDs still collide across worker instances (`packages/workers/src/index.ts:60`, `164-168`), and expired leases still cannot be reclaimed by another worker (`packages/workers/src/index.ts:70-88`). Passing full suite does not cover these cases. Add/fix negative tests for all three, rerun targeted suites plus full gate.

Checks run:
- `git diff 0ed3a64634bfb08af09eda017a5ee25c70a880e5..HEAD --name-only`
- `git diff 0ed3a64634bfb08af09eda017a5ee25c70a880e5..HEAD`
- Read `PROMPT.md`, `STATUS.md`, `.reviews/R003-code-step2.md`, `.reviews/R004-plan-step3.md`
- Inspected `apps/api/src/resources.ts` and `packages/workers/src/index.ts`
- `pnpm lint && pnpm test && pnpm build` (passes)
