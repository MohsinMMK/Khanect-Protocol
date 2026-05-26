REVISE

Blocking issues:

1. File scope conflict. PROMPT File Scope excludes `docs/09-security-compliance.md`, but Documentation Requirements mark it Must Update and Step 1 plan says update it. Resolve before implementation: add explicit amendment/discovery in STATUS (or task amendment if allowed) noting required edit outside declared scope, or adjust plan to avoid violating scope. Current plan can make worker edit outside lane-affinity scope.

2. Exact file list incomplete. Plan mentions `apps/cli/package.json` "if needed" but wrapper likely needs `@khanect/cli-core` workspace dependency plus `bin` entry. Make this explicit. Also list exact test files: `apps/cli/src/index.test.ts`, `packages/cli-core/src/index.test.ts`.

3. Security posture needs one sharper constraint. Mock login may persist mock session, but plan must state no real token format/secret is stored or printed; persisted state should contain only mock/redacted token metadata or deterministic fake token acceptable for tests, with redaction coverage. Also state fallback file permissions if writing session files where feasible.

Non-blocking suggestions:
- Define config location/env override used by tests (example: `KHANECT_CONFIG_HOME` or `--cwd`-scoped `.khanect/`). This prevents test flake and scope creep.
- Include unsupported-command behavior in tests if grammar intentionally covers only `version`, `doctor`, auth, and project link/unlink.

Need revised STATUS plan before Step 2.
