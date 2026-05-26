# TP-010: CLI Foundation, Mock Login, And Project Link — Status

**Current Step:** Step 4: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 2
**Review Counter:** 15
**Iteration:** 1
**Size:** M

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied
- [x] Relevant docs reviewed and current repo state inspected

---

### Step 1: Plan concrete implementation
**Status:** ✅ Complete

- [x] Inspect current code/doc state and identify exact files to create or modify
- [x] Record concise implementation plan in STATUS.md
- [x] Defer ambiguous features with explicit blocker notes instead of guessing
- [x] R001: Resolve review plan issues: doc scope note, exact package/test file list, and sharper mock token/file-permission security constraints

---

### Step 2: Implement deliverables
**Status:** ✅ Complete

> ⚠️ Hydrate: Expand checkboxes when entering this step based on discovered files, chosen package versions, and existing patterns.

- [x] Implement `packages/cli-core/src/index.ts` with parser, result formatting, config/project paths, redaction, mock auth, and project link/unlink operations
- [x] Implement `apps/cli/src/index.ts` wrapper and `apps/cli/package.json` bin/dependency wiring
- [x] Replace CLI/core tests for command behavior, config persistence, JSON/error output, unsupported commands, and safe secret handling
- [x] Run targeted tests for `@khanect/cli-core` and `@khanect/cli`
- [x] R004: Fix JSON-compatible project-link result typing and package exports so built CLI resolves compiled JS
- [x] R005: Fix built CLI entrypoint guard, AUTH_REQUIRED exit code, auth next actions, and URL query secret redaction coverage
- [x] R006: Sanitize persisted project-link default URLs so sensitive query params never enter `.khanect/project.json`
- [x] R007: Sanitize persisted `--api-url` values in session and project-link files
- [x] R008: Preserve inline `--flag=value` values containing `=` and cover inline URL flags
- [x] R009: Apply global `--cwd` consistently to project-link repo metadata and path handling

---

### Step 3: Testing & Verification
**Status:** ✅ Complete

- [x] Run full gate `pnpm lint && pnpm test && pnpm build` and capture pass/fail evidence
- [x] Run built CLI smoke checks with temp `KHANECT_CONFIG_HOME` and temp `--cwd`: `version --json`, `doctor --json`, `login --json --api-url 'https://api.example.test?token=raw-api-secret&client_secret=raw-client-secret'`, `whoami --json`, `project link --json --website 'https://app.example.test?token=raw-link-secret' --api-url 'https://api.example.test?token=raw-link-secret'`, `project unlink --json`, and auth-required error path
- [x] Verify smoke stdout/stderr and persisted session/project files do not contain `raw-api-secret`, `raw-client-secret`, `raw-link-secret`, or mock raw token values
- [x] Fix all failures or document pre-existing/blocking failures with exact command evidence
- [x] R014: Re-run and record valid built CLI smoke commands with required `project link --website` input and leak-check evidence

---

### Step 4: Documentation & Delivery
**Status:** ✅ Complete

- [x] "Must Update" docs modified
- [x] "Check If Affected" docs reviewed
- [x] Discoveries/deferred work logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|
| R001 | plan | 1 | REVISE → APPROVE | `.reviews/R001-plan-step1.md` |
| R003 | plan | 2 | APPROVE | `.reviews/R003-plan-step2.md` |
| R004-R009 | code | 2 | REVISE → APPROVE | `.reviews/R004-code-step2.md` ... `.reviews/R009-code-step2.md` |
| R011-R013 | plan | 3 | REVISE → APPROVE | `.reviews/R011-plan-step3.md` ... `.reviews/R013-plan-step3.md` |
| R014 | code | 3 | REVISE → APPROVE | `.reviews/R014-code-step3.md` |

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Production PKCE/device auth, OS keychain integration, and remote project-link API are specified but unavailable in current mock-first local scope. | Implement deterministic local mock session/link flows only; document production auth/keychain/API work as deferred. | Step 1 plan |
| Plan review flagged possible `docs/09-security-compliance.md` file-scope conflict. | Verified PROMPT File Scope and Documentation Requirements both include `docs/09-security-compliance.md`; safe to update alongside `docs/04-cli-and-installation.md`. | R001 plan review |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 12:38 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 12:38 | Step 0 started | Preflight |
| 2026-05-26 | Step 3 full gate | `pnpm lint && pnpm test && pnpm build` passed with zero failures. |
| 2026-05-26 | Step 3 CLI smoke | Valid built CLI smoke passed: `version --json`, `doctor --json --cwd $TMP/project`, auth-required `whoami --json --cwd $TMP/project` exited 3, `login --json --api-url 'https://api.example.test?token=raw-api-secret&client_secret=raw-client-secret' --cwd $TMP/project`, `whoami --json --cwd $TMP/project`, `project link --json --website 'https://app.example.test/path?token=raw-link-secret' --api-url 'https://api.example.test?token=raw-link-secret' --cwd $TMP/project`, and `project unlink --json --cwd $TMP/project`; project file existed before unlink; grep found no raw sentinel/mock token/Bearer values in stdout/stderr/session/project files. |
| 2026-05-26 13:11 | Worker iter 1 | done in 1976s, tools: 200 |
| 2026-05-26 13:11 | Task complete | .DONE created |

---

## Blockers

*None*

---

## Notes

Autonomy rules: no asks; mock external services; skip deploy/infra; strict tests; update docs per task.

Step 4 doc review: `docs/01-prd.md`, `docs/02-trd.md`, `docs/03-architecture.md`, `docs/10-roadmap.md`, and `docs/12-implementation-backlog.md` reviewed for affected behavior; no edits needed because TP-010 implements existing mock-first CLI/auth/link scope without changing product acceptance, architecture, roadmap, or backlog intent.

Step 1 plan:
- Modify `packages/cli-core/src/index.ts` into dependency-free CLI core: argument parser, global flags, `KHANECT_CONFIG_HOME` and `--cwd` config/project path helpers, secret redaction, mock session/project state operations, JSON/human result formatting, and unsupported-command errors.
- Modify `apps/cli/src/index.ts` into executable-facing wrapper exporting `main/runCli` and preserving descriptor; modify `apps/cli/package.json` with explicit `bin` entry and `@khanect/cli-core` workspace dependency.
- Replace scaffold tests in exact files `packages/cli-core/src/index.test.ts` and `apps/cli/src/index.test.ts` with behavior tests covering `version`, `doctor`, `login`, `logout`, `whoami`, `project link`, `project unlink`, config persistence under isolated temp dirs, `--json`, unsupported commands, error exit codes, and no raw token leakage.
- Persist no real token format or secret: mock login writes only deterministic mock metadata/redacted token marker, never prints raw token-like values, redacts sensitive keys in output, and attempts `0600` permissions for session files where host FS supports it.
- Update in-scope must-update docs `docs/04-cli-and-installation.md` and `docs/09-security-compliance.md` with implemented mock-first behavior and production auth/keychain/API limitations.
| 2026-05-26 12:41 | Review R001 | plan Step 1: REVISE |
| 2026-05-26 12:43 | Review R002 | plan Step 1: APPROVE |
| 2026-05-26 12:43 | Review R003 | plan Step 2: APPROVE |
| 2026-05-26 12:47 | Review R004 | code Step 2: REVISE |
| 2026-05-26 12:50 | Review R005 | code Step 2: REVISE |
| 2026-05-26 12:52 | Review R006 | code Step 2: REVISE |
| 2026-05-26 12:54 | Review R007 | code Step 2: REVISE |
| 2026-05-26 12:55 | Review R008 | code Step 2: REVISE |
| 2026-05-26 12:58 | Review R009 | code Step 2: REVISE |
| 2026-05-26 13:00 | Review R010 | code Step 2: APPROVE |
| 2026-05-26 13:00 | Review R011 | plan Step 3: REVISE |
| 2026-05-26 13:01 | Review R012 | plan Step 3: REVISE |
| 2026-05-26 13:04 | Review R013 | plan Step 3: APPROVE |
| 2026-05-26 13:07 | Review R014 | code Step 3: REVISE |
| 2026-05-26 13:10 | Review R015 | code Step 3: APPROVE |
