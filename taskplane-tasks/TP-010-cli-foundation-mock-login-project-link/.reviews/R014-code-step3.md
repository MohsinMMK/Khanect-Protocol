# R014 Code Review — Step 3: Testing & Verification

Verdict: REVISE

Blocker:
- Step 3 STATUS records impossible smoke evidence. Listed command `project link --json --api-url 'https://api.example.test?token=raw-link-secret'` omits required `--website`; exact built CLI invocation exits 2 with `INVALID_ARGS: Missing required --website <web_id|url> flag.` Therefore STATUS claim "Built CLI commands passed" is inaccurate, and secret-leak verification for persisted project file is not proven by recorded command.

Evidence checked:
- `git diff aa639f6..HEAD --name-only` changes only Step 3 review files plus `STATUS.md`.
- `pnpm lint && pnpm test && pnpm build` passes locally with zero failures.
- Exact recorded smoke sequence fails at project link when run against `node apps/cli/dist/index.js` with temp `KHANECT_CONFIG_HOME` and temp `--cwd`.

Required fix:
- Re-run smoke with valid project link input, e.g. include `--website 'https://app.example.test?token=raw-link-secret'` or `--website web_...` plus separate URL sentinel if needed.
- Update STATUS with exact built CLI invocation(s), including required `--website`, exit codes, and leak-check evidence for stdout/stderr/session/project files.
- Do not mark Step 3 complete until recorded smoke commands are runnable and pass.
