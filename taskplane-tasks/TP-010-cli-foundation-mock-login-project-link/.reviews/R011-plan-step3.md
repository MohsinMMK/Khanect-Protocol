# R011 Plan Review — Step 3: Testing & Verification

Verdict: REVISE

Blocker:
- Step 3 plan too thin. STATUS only lists generic outcomes. Need concrete verification plan before running gate, especially because Step 2 fixes touched built CLI entrypoint, package exports, JSON/error behavior, config paths, and secret redaction.

Required fixes:
- Add exact full-gate command from PROMPT: `pnpm lint && pnpm test && pnpm build`.
- Add CLI smoke checks using built output or package bin after build, with temp `KHANECT_CONFIG_HOME` and temp `--cwd`. Cover at least: `version --json`, `doctor --json`, `login --json`, `whoami --json`, `project link --json`, `project unlink --json`, and one auth-required/error path.
- State evidence capture plan: command output summary, failing command if any, and whether failure is fixed or documented as pre-existing/blocking.
- State secret-safety check during smoke: no raw token/API URL query secrets in stdout/stderr or persisted files.

Notes:
- Full suite command exists in root `package.json`.
- CLI/core package scripts exist and support build/test/lint.
- No need for real services; keep all checks local/mock-only.
