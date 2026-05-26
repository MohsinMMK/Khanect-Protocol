# R005 Plan Review — Step 3: Testing & Verification

Verdict: REVISE

Blocker: Step 3 has no concrete execution plan beyond generic checkboxes. PROMPT requires full quality gate: `pnpm lint && pnpm test && pnpm build`, plus integration/smoke checks where applicable, zero failures, evidence for any pre-existing/blocking failures.

Required plan updates:

1. List exact commands in order:
   - `pnpm lint`
   - `pnpm test`
   - `pnpm build`
   - optional diagnostic reruns only after failures, not replacement for full suite.

2. Define affected-resource smoke check. Since implementation is in-process API, acceptable smoke = `apps/api/src/resources.test.ts` coverage or explicit `pnpm --dir apps/api run test` rerun after fixes. If no extra CLI/UI/runtime smoke applies, state why.

3. Specify failure handling:
   - Fix all failures caused by TP-008.
   - If failure is pre-existing/blocking, capture command, failing workspace/test, error excerpt, and rationale in STATUS.md.
   - Do not mark Step 3 complete with unexplained failures.

4. Specify status evidence:
   - Update Step 3 checkboxes with pass/fail evidence for lint, test, build, smoke.
   - Keep docs work for Step 4; no doc-only completion hiding test gaps.

After plan includes exact commands, smoke applicability, failure evidence rules, and STATUS update criteria, Step 3 plan can proceed.
