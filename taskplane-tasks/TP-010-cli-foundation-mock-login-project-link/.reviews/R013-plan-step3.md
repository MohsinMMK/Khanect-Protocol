# R013 Plan Review — Step 3: Testing & Verification

Verdict: APPROVE

Notes:
- Step 3 plan now names required full gate: `pnpm lint && pnpm test && pnpm build`.
- Built CLI smoke coverage matches task risk: JSON output, auth/session flow, project link/unlink, auth-required path, temp `KHANECT_CONFIG_HOME`, temp `--cwd`.
- R012 blocker resolved: smoke fixtures include sentinel query secrets for login and project link, plus explicit stdout/stderr and persisted-file leakage checks.
- Evidence/failure handling clear: capture pass/fail evidence, fix failures or document pre-existing/blocking failures with exact command evidence.

Non-blocking guidance:
- Run smoke checks after build and record exact built CLI invocation used, e.g. `node apps/cli/dist/index.js ...` or package bin.
