# R012 Plan Review — Step 3: Testing & Verification

Verdict: REVISE

Blocker:
- Secret-safety smoke plan still underspecified. STATUS says verify no raw token/API URL query secrets, but listed smoke commands do not state any command will pass API URL query secrets or known sentinel token-like values. Cannot prove Step 2 security fixes for `--api-url` sanitization and persisted project/session files.

Required fix:
- Add explicit smoke fixture values and checks, e.g. run `login --json --api-url 'https://api.example.test?token=raw-api-secret&client_secret=raw-client-secret'` and `project link --json --api-url 'https://api.example.test?token=raw-link-secret'` under temp `KHANECT_CONFIG_HOME` and temp `--cwd`; then assert stdout/stderr plus persisted session/project files contain none of `raw-api-secret`, `raw-client-secret`, `raw-link-secret`, or mock raw token values.

Already addressed from R011:
- Full gate command now exact: `pnpm lint && pnpm test && pnpm build`.
- Built CLI smoke command coverage now names required commands and auth-required path.
- Evidence/failure handling now clear enough.

