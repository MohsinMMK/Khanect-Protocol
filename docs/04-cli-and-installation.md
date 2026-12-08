# CLI And Installation

## 1. Purpose

The Khanect CLI is the local developer bridge for Khanect's agent-readiness workflow. The dashboard helps users connect websites and review readiness; the CLI handles local authentication, project linking, scan commands, artifact inspection, patch preview/apply, local MCP runtime, and hosted MCP control.

The CLI must support this beta path:

1. install CLI,
2. authenticate,
3. link local repository to Khanect project/website,
4. create or monitor workflow scan,
5. inspect generated artifacts,
6. preview and apply generated patch,
7. run generated MCP locally,
8. publish hosted MCP only when readiness gates pass.

The CLI is also designed for agent-native use: predictable subcommands, stable `--json` output, clear exit codes, composable primitives, and safe non-interactive behavior.

## 2. Source Alignment

This file must stay aligned with:

- `docs/01-prd.md` — CLI user journeys, readiness statuses, product scope.
- `docs/02-trd.md` — CLI technical requirements, auth, patch safety, local MCP.
- `docs/03-architecture.md` — CLI architecture and control/runtime separation.
- `docs/05-api-auth-openapi.md` — API resource IDs, auth, artifacts, MCP servers.
- `docs/06-mcp-generative-ui.md` — MCP bundle and tool schema expectations.
- `docs/08-data-model.md` — websites, repositories, workflows, scans, artifacts, MCP servers.
- `docs/09-security-compliance.md` — token storage, redaction, consent, audit.
- `docs/12-implementation-backlog.md` — implementation sequence.

CLI behavior should favor exactness over magic. Any command that mutates local files, publishes runtime, changes credentials, or affects billing must require explicit confirmation unless a documented non-interactive flag is provided.

## 3. CLI Design Principles

1. **Install fast.** Users should reach `khanect doctor` and `khanect login` quickly.
2. **Local first.** Users can inspect artifacts, preview patches, and run MCP locally before hosted publish.
3. **Preview before mutation.** Patch apply, hosted publish, rollback, and pause are explicit actions.
4. **Human and machine output.** Default output is readable; `--json` is stable for scripts and AI agents.
5. **Composable commands.** Prefer small commands like `scan status`, `artifacts preview`, `mcp tools` over one opaque mega-command.
6. **Safe secrets.** Tokens use OS keychain where possible; config files never store raw secrets.
7. **Clear failures.** Errors include code, message, next action, request ID, and exit code.
8. **Agent-native predictability.** Commands, flags, output fields, and exit codes remain stable.
9. **No destructive defaults.** No generated code execution during preview; no destructive target-site tests in beta.
10. **Docs as contract.** Examples in this file are part of the implementation contract unless marked future.

## 4. Distribution And Installation

### 4.1 Supported installation channels

Beta should support at least one primary install path and keep future paths documented.

| Channel           | Command                  | Status                 | Notes                                                                 |
| ----------------- | ------------------------ | ---------------------- | --------------------------------------------------------------------- |
| npm               | `npm install -g khanect` | Primary beta candidate | Fast for JS/TS developers.                                            |
| pnpm              | `pnpm add -g khanect`    | Optional               | Same package, alternate manager.                                      |
| Homebrew          | `brew install khanect`   | Future                 | Good macOS developer UX.                                              |
| Standalone binary | Download from releases   | Future                 | Good CI/headless UX.                                                  |
| npx               | `npx khanect ...`        | Optional trial         | Useful for install-free commands, limited for auth/token persistence. |

### 4.2 Installation examples

```bash
npm install -g khanect
khanect version
khanect doctor
```

Alternative trial:

```bash
npx khanect version
npx khanect doctor --json
```

Future Homebrew:

```bash
brew install khanect
khanect completion zsh >> ~/.zshrc
```

### 4.3 Version requirements

CLI should verify and report:

- CLI version,
- update channel,
- Node/runtime version where applicable,
- OS and architecture,
- API compatibility version,
- local project schema version,
- generated runtime schema version.

Example:

```bash
khanect version
```

```text
Khanect CLI 0.1.0-beta
API compatibility: 2026-05
Runtime: node v22.0.0
Platform: darwin-arm64
Update channel: beta
```

JSON:

```bash
khanect version --json
```

```json
{
  "cli_version": "0.1.0-beta",
  "api_compatibility": "2026-05",
  "runtime": "node v22.0.0",
  "platform": "darwin-arm64",
  "update_channel": "beta"
}
```

## 5. Command Grammar

### 5.1 Base grammar

```text
khanect <resource> <action> [args] [flags]
khanect <utility> [args] [flags]
```

Examples:

```bash
khanect login
khanect project link --website web_123
khanect scan create --workflow wf_123
khanect artifacts preview art_123
khanect patch apply art_123
khanect mcp call crm_lookup_contact --bundle .khanect/generated/mcp-bundle.json --input '{"email":"ava@example.com"}'
```

### 5.2 Global flags

| Flag               | Purpose                                                         |
| ------------------ | --------------------------------------------------------------- |
| `--json`           | Emit stable JSON output.                                        |
| `--api-url <url>`  | Override API base URL for command.                              |
| `--profile <name>` | Use named local profile.                                        |
| `--project <id>`   | Override linked project ID.                                     |
| `--website <id>`   | Override linked website ID.                                     |
| `--cwd <path>`     | Use another project directory.                                  |
| `--no-color`       | Disable ANSI colors.                                            |
| `--verbose`        | Print additional diagnostic details.                            |
| `--quiet`          | Print only essential output.                                    |
| `--yes` / `-y`     | Accept safe prompts where allowed. Never bypass security gates. |
| `--help`           | Show help.                                                      |

### 5.3 Naming conventions

- Use noun groups: `website`, `scan`, `artifacts`, `patch`, `mcp`.
- Use action verbs consistently: `connect`, `status`, `create`, `logs`, `report`, `preview`, `apply`, `run`, `tools`, `publish`, `pause`, `rollback`.
- Resource IDs are opaque and prefixed: `web_`, `wf_`, `scan_`, `art_`, `mcp_`.
- Commands should not require users to paste raw tokens.
- Flags should be long and explicit; short aliases only for common safe flags like `-y`.

## 6. Command Matrix

| Command                                   | Purpose                                                                      | Mutates local files | Mutates cloud state |
| ----------------------------------------- | ---------------------------------------------------------------------------- | ------------------: | ------------------: |
| `khanect version`                         | Print CLI version.                                                           |                  no |                  no |
| `khanect update`                          | Update CLI when supported.                                                   |                 yes |                  no |
| `khanect doctor`                          | Check environment, auth, project link, runtime prerequisites.                |                  no |                  no |
| `khanect completion <shell>`              | Print shell completion script.                                               |                  no |                  no |
| `khanect config get <key>`                | Read local config.                                                           |                  no |                  no |
| `khanect config set <key> <value>`        | Write non-secret config.                                                     |                 yes |                  no |
| `khanect config list`                     | Print active config.                                                         |                  no |                  no |
| `khanect login`                           | Start browser/device login.                                                  |                 yes |               maybe |
| `khanect logout`                          | Delete/revoke local session.                                                 |                 yes |               maybe |
| `khanect whoami`                          | Print authenticated account.                                                 |                  no |                  no |
| `khanect project link`                    | Link local repo to project/website.                                          |                 yes |                 yes |
| `khanect website connect`                 | Create/update website.                                                       |                  no |                 yes |
| `khanect website status`                  | Show website state.                                                          |                  no |                  no |
| `khanect scan create`                     | Start workflow scan.                                                         |                  no |                 yes |
| `khanect scan status <scan_id>`           | Show scan stage and readiness.                                               |                  no |                  no |
| `khanect scan logs <scan_id>`             | Stream sanitized scan events.                                                |                  no |                  no |
| `khanect scan report <scan_id>`           | Show readiness report summary.                                               |                  no |                  no |
| `khanect artifacts list`                  | List artifacts.                                                              |                  no |                  no |
| `khanect artifacts preview <artifact_id>` | Preview artifact metadata/content.                                           |                  no |                  no |
| `khanect artifacts openapi <artifact_id>` | Print/download OpenAPI.                                                      |               maybe |                  no |
| `khanect artifacts mcp <artifact_id>`     | Print/download MCP bundle metadata.                                          |               maybe |                  no |
| `khanect patch preview <artifact_id>`     | Show patch effects without writes.                                           |                  no |                  no |
| `khanect patch apply <artifact_id>`       | Apply generated files after confirmation.                                    |                 yes |          audit only |
| `khanect mcp call <tool>`                 | Invoke one generated MCP bundle tool locally.                                |                  no |                  no |
| `khanect mcp tools`                       | List generated tools.                                                        |                  no |                  no |
| `khanect mcp run`                         | Start the official SDK-backed local MCP stdio server for a generated bundle. |                  no |                  no |
| `khanect mcp publish`                     | Publish hosted MCP.                                                          |                  no |                 yes |
| `khanect mcp status`                      | Show hosted runtime state.                                                   |                  no |                  no |
| `khanect mcp pause`                       | Pause hosted runtime.                                                        |                  no |                 yes |
| `khanect mcp rollback <version>`          | Roll back hosted runtime.                                                    |                  no |                 yes |

## 7. First-Run Happy Path

### 7.1 New user with local repo

```bash
npm install -g khanect
khanect doctor
khanect login
khanect website connect https://app.example-crm.com
khanect project link --website web_123
khanect scan create \
  --name "Create CRM contact" \
  --start-url https://app.example-crm.com/contacts/new \
  --goal "Create a contact with safe test data" \
  --safe-inputs ./khanect-safe-inputs.json \
  --forbid "send email" \
  --forbid "delete record"
khanect scan status scan_123 --watch
khanect scan report scan_123
khanect artifacts list --scan scan_123
khanect patch preview art_patch_123
khanect patch apply art_patch_123
khanect mcp call crm_lookup_contact --bundle .khanect/generated/mcp-bundle.json --input '{"email":"ava@example.com"}'
khanect mcp tools --bundle .khanect/generated/mcp-bundle.json
```

### 7.2 Expected first success

User should reach:

- connected website,
- linked local repo,
- completed scan or actionable blocker,
- readiness report,
- OpenAPI artifact,
- MCP artifact,
- patch preview,
- local MCP tool listing.

Hosted publish is not required for first success.

## 8. Utility Commands

### 8.1 `khanect version`

Purpose: print CLI version and compatibility.

```bash
khanect version
khanect version --json
```

Required fields:

- CLI version,
- API compatibility,
- runtime version,
- platform,
- update channel.

### 8.2 `khanect update`

Purpose: update CLI when installed through a supported channel.

```bash
khanect update
khanect update --check
khanect update --channel beta
```

Rules:

- If install channel cannot self-update, print exact user command.
- Never silently switch major channels.
- `--json` includes `current_version`, `latest_version`, `update_available`, `instructions`.

### 8.3 `khanect doctor`

Purpose: diagnose local and remote readiness.

```bash
khanect doctor
khanect doctor --json
khanect doctor --include-network
khanect doctor --cwd ../my-saas
```

Checks:

- CLI version,
- API reachability,
- auth status,
- token storage backend,
- current directory is git repo,
- `.khanect/project.json` exists and validates,
- linked project/website exists,
- package manager detection,
- generated artifact cache,
- local MCP runtime prerequisites,
- patch safety prerequisites,
- redaction config,
- hosted MCP eligibility if linked.

Example output:

```text
Khanect doctor
✓ CLI version 0.1.0-beta
✓ API reachable https://api.khanect.dev
✓ Authenticated as founder@example.com
✓ Project linked proj_123
✓ Website linked web_123
✓ Git repo clean
✓ Local MCP prerequisites found
! No generated MCP bundle found. Run a scan first.
```

JSON status values: `ok`, `warn`, `fail`, `skipped`.

### 8.4 `khanect completion <shell>`

```bash
khanect completion zsh
khanect completion bash
khanect completion fish
```

Prints completion script to stdout. Does not modify shell files automatically unless future `--install` flag exists.

### 8.5 `khanect config get|set|list`

```bash
khanect config list
khanect config get api_url
khanect config set api_url https://api.khanect.dev
khanect config set output json
```

Rules:

- Config stores non-secret values only.
- Secret-like keys are rejected.
- Values may live in user config or project config.
- `config list` must show source: default/user/project/env.

Common keys:

| Key            | Purpose                    |
| -------------- | -------------------------- |
| `api_url`      | Khanect API base URL.      |
| `profile`      | Active profile.            |
| `output`       | `text` or `json`.          |
| `color`        | `auto`, `always`, `never`. |
| `artifact_dir` | Local artifact cache path. |
| `mcp_port`     | Default local MCP port.    |

## 9. Authentication Commands

### 9.1 Auth strategy

Current implementation note (TP-010): `apps/cli` and `packages/cli-core` provide a mock-first local auth foundation for beta development. `khanect login` writes a local mock session under `KHANECT_CONFIG_HOME` or `~/.khanect/session.json` with best-effort `0600` permissions, stores only redacted mock token metadata, and never stores real access/refresh tokens. Production PKCE/device auth, OS keychain storage, refresh rotation, and remote revocation remain deferred to backend/auth integration.

Preferred auth model:

- browser authorization-code + PKCE for desktop/dev machines,
- device code fallback for headless/SSH/CI,
- OS keychain for token storage where available,
- file storage fallback with strict permissions only when keychain unavailable,
- refresh token rotation when supported,
- `logout` revokes remote token where possible and deletes local token.

### 9.2 `khanect login`

```bash
khanect login
khanect login --device
khanect login --no-browser
khanect login --api-url https://api.khanect.dev
```

Default behavior:

1. CLI opens browser to login URL.
2. User completes auth.
3. CLI receives callback or device confirmation.
4. Token stored securely.
5. CLI prints account and API URL.

Example:

```text
Opening browser for Khanect login...
Authenticated as founder@example.com
Token stored in macOS Keychain
```

Device flow example:

```text
Open https://app.khanect.dev/device and enter code: QK7D-P9LM
Waiting for confirmation...
Authenticated as founder@example.com
```

JSON:

```json
{
  "status": "authenticated",
  "user": {
    "id": "usr_123",
    "email": "founder@example.com"
  },
  "api_url": "https://api.khanect.dev",
  "token_storage": "keychain"
}
```

### 9.3 `khanect logout`

```bash
khanect logout
khanect logout --all-profiles
khanect logout --local-only
```

Rules:

- Delete local token.
- Revoke remote token when possible unless `--local-only`.
- Do not delete project link metadata.

### 9.4 `khanect whoami`

```bash
khanect whoami
khanect whoami --json
```

Shows:

- user ID/email,
- API URL,
- profile,
- token storage backend,
- default project/website if linked.

## 10. Project Linking

### 10.1 `khanect project link`

Links local repository to Khanect project/website.

Current implementation note (TP-010): project linking is local/mock-only. The CLI supports `--cwd`, `--repo-root`, `--project`, `--website`, `--framework`, `--api-url`, and `--json`; it writes `.khanect/project.json`, derives deterministic mock IDs for URL inputs, and sanitizes secret-like URL query parameters before output or persistence. No remote project-link API call is made yet.

```bash
khanect project link --website web_123
khanect project link --website https://app.example-crm.com
khanect project link --project proj_123 --website web_123
khanect project link --repo-root . --framework vite-react
```

Inputs:

- website ID or URL,
- optional project ID,
- repository root,
- framework override,
- API URL/profile.

Process:

1. Detect git repo root.
2. Detect package manager/framework.
3. Read safe metadata only.
4. Call API to create/update repository linkage.
5. Write `.khanect/project.json`.
6. Print next actions.

Example output:

```text
Linked local repository to Khanect
Project: proj_123
Website: web_123 https://app.example-crm.com
Repo: /Users/me/example-crm
Framework: vite-react
Wrote .khanect/project.json
Next: khanect scan create --name "Create contact" ...
```

### 10.2 `.khanect/project.json`

Example:

```json
{
  "schema_version": "2026-05",
  "project_id": "proj_123",
  "website_id": "web_123",
  "default_url": "https://app.example-crm.com",
  "api_url": "https://api.khanect.dev",
  "repo_root": ".",
  "repo_fingerprint": "sha256:abc123",
  "framework": "vite-react",
  "artifact_dir": ".khanect/generated",
  "created_at": "2026-05-25T00:00:00Z",
  "updated_at": "2026-05-25T00:00:00Z"
}
```

Rules:

- No secrets.
- Safe to commit only if project policy allows; default recommendation: commit only generated runtime intentionally, not tokens/logs.
- CLI must validate schema version.
- `doctor` reports stale/missing linkage.

### 10.3 Project unlink

Future optional command:

```bash
khanect project unlink
```

If implemented, it removes local linkage only unless explicit remote unlink exists.

## 11. Website Commands

### 11.1 `khanect website connect`

Creates or updates connected website.

```bash
khanect website connect https://app.example-crm.com
khanect website connect https://app.example-crm.com --name "Example CRM"
khanect website connect https://app.example-crm.com --project proj_123
```

Output:

```text
Website connected
ID: web_123
URL: https://app.example-crm.com
Status: needs_setup
Next: khanect project link --website web_123
```

JSON:

```json
{
  "website": {
    "id": "web_123",
    "url": "https://app.example-crm.com",
    "status": "needs_setup"
  },
  "next_action": "khanect project link --website web_123"
}
```

### 11.2 `khanect website status`

```bash
khanect website status
khanect website status web_123
khanect website status --json
```

Shows:

- URL,
- connection status,
- repo link status,
- latest workflow scan,
- readiness summary,
- hosted MCP status,
- usage summary,
- next action.

Status values should align with PRD/architecture: `needs_setup`, `connected`, `scan_ready`, `blocked`.

## 12. Workflow Scan Commands

### 12.1 `khanect scan create`

Creates workflow scan. Supports both guided prompts and explicit flags.

Interactive:

```bash
khanect scan create
```

Non-interactive:

```bash
khanect scan create \
  --name "Create CRM contact" \
  --start-url https://app.example-crm.com/contacts/new \
  --goal "Create a contact with safe test data" \
  --entity contact \
  --safe-inputs ./safe-inputs.json \
  --forbid "send email" \
  --forbid "delete contact" \
  --success "contact appears in contacts table"
```

Required inputs for risky workflows:

- workflow name,
- start URL,
- target goal,
- safe inputs,
- forbidden actions,
- success signal.

Optional hints:

- entity names,
- auth hints,
- expected fields,
- framework override,
- scan mode.

Example `safe-inputs.json`:

```json
{
  "first_name": "Test",
  "last_name": "Contact",
  "email": "test-contact+scan@example.com",
  "company": "Khanect Test Account",
  "notes": "Safe synthetic scan input."
}
```

Create output:

```text
Scan created: scan_123
Workflow: Create CRM contact
Status: queued
Next: khanect scan status scan_123 --watch
```

JSON:

```json
{
  "scan": {
    "id": "scan_123",
    "workflow_id": "wf_123",
    "status": "queued"
  },
  "next_action": "khanect scan status scan_123 --watch"
}
```

### 12.2 `khanect scan status <scan_id>`

```bash
khanect scan status scan_123
khanect scan status scan_123 --watch
khanect scan status scan_123 --json
```

Shows:

- scan ID,
- workflow,
- current stage,
- progress,
- retry count,
- readiness status if available,
- latest event,
- next action.

Stages:

- `queued`,
- `url_extracting`,
- `repo_analyzing`,
- `workflow_mapping`,
- `openapi_generating`,
- `mcp_generating`,
- `patch_packaging`,
- `browser_verifying`,
- `report_generating`,
- `completed`,
- `failed`.

Example:

```text
Scan scan_123 — Create CRM contact
Stage: browser_verifying
Progress: 8/10
Retries: 1
Latest: safe verification reached contact form
```

### 12.3 `khanect scan logs <scan_id>`

```bash
khanect scan logs scan_123
khanect scan logs scan_123 --follow
khanect scan logs scan_123 --stage browser_verifying
khanect scan logs scan_123 --json
```

Rules:

- Logs are sanitized.
- Secrets/cookies/auth headers never printed.
- `--json` emits event objects line-by-line or array with stable schema.

Example JSON line:

```json
{
  "timestamp": "2026-05-25T00:00:00Z",
  "scan_id": "scan_123",
  "stage": "mcp_generating",
  "level": "info",
  "message": "Generated 1 workflow-level tool",
  "request_id": "req_123"
}
```

### 12.4 `khanect scan report <scan_id>`

```bash
khanect scan report scan_123
khanect scan report scan_123 --open
khanect scan report scan_123 --json
```

Shows:

- readiness status,
- confidence,
- artifacts,
- validation results,
- browser verification result,
- blockers,
- next actions,
- useful commands.

Example:

```text
Readiness: ready_local
Confidence: 0.82
Artifacts:
  OpenAPI: art_openapi_123
  MCP bundle: art_mcp_123
  Patch: art_patch_123
Next:
  khanect patch preview art_patch_123
  khanect mcp call crm_lookup_contact --bundle .khanect/generated/mcp-bundle.json --input '{"email":"ava@example.com"}'
```

## 13. Artifact Commands

### 13.1 `khanect artifacts list`

```bash
khanect artifacts list
khanect artifacts list --scan scan_123
khanect artifacts list --type openapi_spec
khanect artifacts list --json
```

Artifact types:

- `openapi_spec`,
- `mcp_bundle`,
- `cli_patch`,
- `verification_transcript`,
- `readiness_report`,
- `generative_ui_examples`.

### 13.2 `khanect artifacts preview <artifact_id>`

```bash
khanect artifacts preview art_123
khanect artifacts preview art_123 --summary
khanect artifacts preview art_123 --json
```

Preview shows metadata without writing files:

- type,
- version,
- scan/workflow IDs,
- validation status,
- readiness status,
- checksum,
- size,
- evidence refs,
- download/export commands.

### 13.3 `khanect artifacts openapi <artifact_id>`

```bash
khanect artifacts openapi art_openapi_123
khanect artifacts openapi art_openapi_123 --out .khanect/generated/openapi.json
khanect artifacts openapi art_openapi_123 --format yaml
```

Rules:

- Print to stdout by default unless large; then ask for `--out` or print summary.
- `--out` writes file with confirmation if target exists.
- Validate checksum after download.

### 13.4 `khanect artifacts mcp <artifact_id>`

```bash
khanect artifacts mcp art_mcp_123
khanect artifacts mcp art_mcp_123 --out .khanect/generated/mcp
khanect artifacts mcp art_mcp_123 --metadata
```

Shows or downloads MCP bundle metadata:

- tool names,
- schemas,
- scopes,
- side effects,
- readiness,
- runtime requirements.

## 14. Patch Apply Flow

Patch commands are high-risk because they modify user repo. They must be conservative.

### 14.1 Patch safety rules

- `preview` validates local bundle metadata and never writes.
- `apply` requires `--yes` or `--confirm`; current mock-first CLI has no interactive stdin prompt.
- `--yes` only confirms intent. It cannot bypass artifact ID, checksum, path, payload, protected-file, symlink, hardlink, create-only, or expected-existing-checksum safety checks.
- `--dry-run` performs the same validation/preflight as apply and writes nothing.
- Apply is two-phase: validate complete bundle, normalize paths, preflight every target, then write only after all entries pass.
- Apply supports text `create` and `modify` entries only. Deletes, binary payloads, oversized payloads, traversal, absolute paths, protected paths, and out-of-root writes are blocked.
- Patch preview/apply must not execute generated code.
- Cloud artifact download, remote audit events, interactive confirmation, VCS rollback orchestration, and destructive deletes remain deferred.

### 14.2 Local patch bundle contract

Mock-first CLI loads patch bundles from linked project artifact cache:

```text
<repo>/.khanect/generated/patches/<artifact_id>.json
```

`artifact_id` is opaque `[A-Za-z0-9_-]+`; path-like IDs, `.json` suffixes, slashes, and `..` are rejected. Bundle `artifact_id` must match requested ID.

Minimal bundle shape:

```json
{
  "schema_version": "2026-05",
  "artifact_id": "art_patch_123",
  "summary": "Add generated local MCP files",
  "files": [
    {
      "path": "generated/mcp/server.ts",
      "operation": "create",
      "content": "export const ready = true;\n",
      "checksum": "sha256:<64 lowercase hex>"
    },
    {
      "path": "package.json",
      "operation": "modify",
      "content": "{\n  \"scripts\": {}\n}\n",
      "checksum": "sha256:<64 lowercase hex>",
      "expected_existing_checksum": "sha256:<64 lowercase hex>"
    }
  ],
  "commands_after_apply": ["<detected package-manager> install"],
  "rollback": ["Review git diff and revert generated files if needed."]
}
```

`checksum` is SHA-256 of `content`. `modify` entries require `expected_existing_checksum`; `create` entries are create-only and fail if target already exists. `commands_after_apply` applies to the generated target project and should use the detected target package manager; Khanect repo validation remains `vp install`, `vp check`, `vp test`, and `vp build`.

### 14.3 `khanect patch preview <artifact_id>`

```bash
khanect patch preview art_patch_123
khanect patch preview art_patch_123 --json
```

Shows:

- created and modified file counts and paths,
- total payload bytes,
- bundle summary,
- commands to run after apply,
- rollback guidance,
- next apply command.

Example:

```text
Patch preview art_patch_123
Add generated local MCP files
Creates: 1
  generated/mcp/server.ts
Modifies: 1
  package.json
Bytes: 2480
Rollback:
  Review git diff and revert generated files if needed.
Next: khanect patch apply art_patch_123 --yes
```

### 14.4 `khanect patch apply <artifact_id>`

```bash
khanect patch apply art_patch_123
khanect patch apply art_patch_123 --yes
khanect patch apply art_patch_123 --dry-run
```

Apply flow:

1. Validate project link and artifact cache path.
2. Validate opaque artifact ID and bundle/requested ID match.
3. Validate bundle schema, text payload checksums, operations, and protected path rules.
4. Normalize every relative path and reject traversal, absolute paths, duplicate/case-folded collisions, ancestor/descendant collisions, symlink escapes, hardlink targets, and out-of-root writes.
5. Preflight create-only or expected-existing-checksum target state for every file.
6. Block without confirmation unless `--dry-run` or `--yes`/`--confirm` is provided.
7. Write files only after full preflight passes.
8. Print written paths and rollback guidance.

Unconfirmed output:

```text
Confirmation is required before applying patch bundle.
Next: Run khanect patch preview art_patch_123 before applying.
```

Conflict output:

```text
Expected existing checksum mismatch for package.json.
Next: Run khanect patch preview art_patch_123 before applying.
```

## 15. Local MCP Commands

### 15.1 `khanect mcp call`

Invokes one generated MCP tool through the local mock runtime. This is the canonical one-shot path for scripts and smoke tests. `khanect mcp run <tool_name>` remains a backward-compatible alias for this one-shot path, but new docs and generated commands should use `mcp call`.

```bash
khanect mcp call <tool_name> --bundle .khanect/generated/mcp-bundle.json --input '{"email":"ava@example.com"}'
khanect mcp call crm_send_message --artifact .khanect/generated/mcp-bundle.json --input '{"body":"hello"}' --confirm
khanect mcp call crm_send_message --bundle .khanect/generated/mcp-bundle.json --input '{"body":"hello"}' --json
```

Responsibilities:

- load and validate generated MCP bundle JSON,
- reject missing tools and unsafe secret-like input keys with deterministic error codes,
- enforce local policy gates before mock invocation,
- require `--confirm`/`-y` for risky side effects such as `send_message`,
- block destructive beta side effects such as `delete_record` and `billing_action`,
- return sanitized mock tool-output envelopes with request ID, lineage, side effect, confirmation state, and stable `--json` output.

Example:

```text
MCP tool completed: crm_lookup_contact
Request: req_123
Side effect: read_only
Mock invocation complete
```

Confirmation example:

```text
MCP tool needs_confirmation: crm_send_message
Request: req_123
Side effect: send_message
Policy: CONFIRMATION_REQUIRED — Tool crm_send_message requires explicit confirmation.
Next: Re-run with --confirm or -y after reviewing side effects.
```

### 15.2 `khanect mcp tools`

```bash
khanect mcp tools --bundle .khanect/generated/mcp-bundle.json
khanect mcp tools --artifact .khanect/generated/mcp-bundle.json
khanect mcp tools --bundle .khanect/generated/mcp-bundle.json --json
```

### 15.3 `khanect mcp run`

Starts the official SDK-backed local MCP stdio server for a generated bundle.
The server exposes `tools/list` and `tools/call` through `@modelcontextprotocol/sdk`
and delegates tool execution to the same mock-safe runtime used by `mcp call`.

```bash
khanect mcp run --bundle .khanect/generated/mcp-bundle.json
```

Compatibility:

- `khanect mcp run <tool_name> --bundle <file>` is still accepted as a legacy
  alias for `khanect mcp call <tool_name> --bundle <file>`.
- Do not write human logs to stdout while stdio transport is active; stdout is
  reserved for MCP protocol messages.

Shows:

- tool name,
- description/title,
- scopes,
- side-effect level,
- confirmation requirement,
- readiness.

Example:

```text
Local MCP tools
crm_lookup_contact — read_only
crm_send_message — send_message (confirmation required)
```

JSON:

```json
{
  "ok": true,
  "message": "Loaded 2 local MCP tools",
  "data": {
    "tools": [
      {
        "name": "crm_send_message",
        "required_scopes": ["messages.send"],
        "side_effect": "send_message",
        "confirmation_required": true,
        "readiness": "ready_local"
      }
    ]
  }
}
```

## 16. Hosted MCP Commands

Hosted commands mutate cloud state and must enforce readiness gates.

### 16.1 `khanect mcp publish`

```bash
khanect mcp publish --artifact art_mcp_123
khanect mcp publish --artifact art_mcp_123 --website web_123
khanect mcp publish --artifact art_mcp_123 --yes
```

Publish gates:

- artifact exists and belongs to user/project,
- OpenAPI and MCP validation passed,
- readiness is `ready_hosted`,
- scopes defined,
- target auth wrapper configured where needed,
- policy gate enabled,
- audit logging enabled,
- plan permits hosted MCP.

Example blocked output:

```text
Hosted publish blocked
Reason: browser verification has not passed
Readiness: ready_local
Next: rerun scan after fixing verification blocker
```

Example success:

```text
Hosted MCP published
Server: mcp_123
Version: v3
Status: active
Endpoint: https://mcp.khanect.dev/s/mcp_123
Next: khanect mcp status mcp_123
```

### 16.2 `khanect mcp status`

```bash
khanect mcp status
khanect mcp status mcp_123
khanect mcp status --json
```

Shows:

- server ID,
- endpoint,
- status,
- active version,
- source artifact,
- scopes,
- last deploy time,
- recent usage,
- recent errors.

### 16.3 `khanect mcp pause`

```bash
khanect mcp pause mcp_123
khanect mcp pause mcp_123 --reason "Rotate target credentials"
```

Rules:

- Requires confirmation.
- Writes audit event.
- Stops new tool calls.
- Does not delete artifacts or usage history.

### 16.4 `khanect mcp rollback <version>`

```bash
khanect mcp rollback v2 --server mcp_123
khanect mcp rollback v2 --server mcp_123 --yes
```

Rules:

- Target version must exist and be compatible.
- Requires confirmation.
- Writes audit event.
- Prints active version after rollback.

## 17. Output Modes

### 17.1 Human output

Default output should be concise, scannable, and actionable.

Rules:

- Use checkmarks/warnings only in TTY unless `--no-color`.
- Show next action for incomplete flows.
- Do not print stack traces unless `--verbose`.
- Do not print secrets.

### 17.2 JSON output

`--json` output must be stable and machine-readable.

Rules:

- No ANSI colors.
- No prose outside JSON.
- Include `request_id` for remote commands.
- Include `next_action` where useful.
- Use snake_case keys.
- Use consistent status enums.

Generic success shape:

```json
{
  "ok": true,
  "data": {},
  "request_id": "req_123",
  "next_action": "khanect scan status scan_123 --watch"
}
```

Generic error shape:

```json
{
  "ok": false,
  "error": {
    "code": "AUTH_REQUIRED",
    "message": "Run khanect login before this command.",
    "retryable": false,
    "next_action": "khanect login"
  },
  "request_id": "req_123"
}
```

### 17.3 Agent-native output

Current implementation note (TP-010): implemented mock commands emit `{ ok, message, data }` JSON on success and `{ ok: false, error }` JSON on failure. `AUTH_REQUIRED` exits with code `3`; unsupported commands and missing flags exit with code `2`. Human output and JSON output redact token/secret/password/cookie/key query values and mock token markers.

For AI agents and scripts:

- `--json` must contain all data needed for next command.
- IDs must be explicit, not only embedded in prose.
- Errors must include next action.
- Commands must be safe to repeat where possible.
- Mutating commands should support `--dry-run` or preview equivalent where practical.

## 18. Exit Codes

| Code | Meaning                                   | Examples                                               |
| ---- | ----------------------------------------- | ------------------------------------------------------ |
| `0`  | Success.                                  | Command completed.                                     |
| `1`  | General failure.                          | Unexpected internal error.                             |
| `2`  | Invalid arguments or unsupported command. | Missing required flag.                                 |
| `3`  | Authentication required or expired.       | Need `khanect login`.                                  |
| `4`  | Permission denied or plan blocked.        | Hosted MCP not available.                              |
| `5`  | Network/API unavailable after retry.      | API unreachable.                                       |
| `6`  | Local project state blocks command.       | Not linked, dirty working tree, missing files.         |
| `7`  | Validation failed.                        | Schema invalid, patch conflict, readiness gate failed. |
| `8`  | User cancelled.                           | Confirmation declined.                                 |
| `9`  | Unsafe operation blocked.                 | Forbidden action, secret leak risk.                    |
| `10` | Partial success.                          | Some files written; follow-up required.                |

Exit codes must remain stable across beta unless major version changes.

## 19. Error Behavior

### 19.1 Error requirements

Every error should include:

- code,
- message,
- cause when safe,
- next action,
- request ID for remote errors,
- exit code,
- retryability.

Example:

```text
Error READINESS_GATE_FAILED
Hosted publish requires ready_hosted, current status is ready_local.
Next: khanect scan report scan_123
Request ID: req_123
```

### 19.2 Common error codes

| Code                       | Meaning                            | Next action                       |
| -------------------------- | ---------------------------------- | --------------------------------- |
| `AUTH_REQUIRED`            | No valid session.                  | `khanect login`                   |
| `PROJECT_NOT_LINKED`       | Missing `.khanect/project.json`.   | `khanect project link`            |
| `WEBSITE_UNREACHABLE`      | Website cannot be reached.         | Check URL/auth.                   |
| `SCAN_NOT_FOUND`           | Scan ID invalid/inaccessible.      | Check `scan status` or dashboard. |
| `ARTIFACT_NOT_FOUND`       | Artifact invalid/inaccessible.     | `artifacts list`                  |
| `PATCH_CONFLICT`           | Patch cannot apply cleanly.        | Commit/stash or regenerate.       |
| `READINESS_GATE_FAILED`    | Hosted/local gate failed.          | Review report.                    |
| `UNSAFE_OPERATION_BLOCKED` | Forbidden/destructive action risk. | Adjust workflow/safe inputs.      |
| `TOKEN_STORAGE_FAILED`     | Keychain/file token write failed.  | Run doctor or choose profile.     |
| `RATE_LIMITED`             | API/runtime rate limit hit.        | Wait or upgrade plan.             |

## 20. Local Files And Directories

### 20.1 Project directory

```text
.khanect/
  project.json              non-secret project linkage
  generated/
    openapi.json            generated OpenAPI export
    mcp/                    generated MCP bundle/server files
    patches/                downloaded patch bundles/manifests
  logs/                     local sanitized CLI/runtime logs
```

### 20.2 User config directory

Platform-specific user config should hold non-secret settings and profile metadata.

Examples:

```text
~/.config/khanect/config.json
~/Library/Application Support/khanect/config.json
%APPDATA%/khanect/config.json
```

Tokens should use OS keychain. If file fallback is used:

- directory permissions `0700`,
- file permissions `0600`,
- explicit warning from `doctor`,
- never committed to repo.

### 20.3 Git ignore recommendations

Recommended `.gitignore` entries:

```gitignore
.khanect/logs/
.khanect/cache/
.khanect/generated/patches/*.tmp
```

Generated runtime files may be committed only after user review. The CLI should not auto-edit `.gitignore` without confirmation.

## 21. Security Requirements

CLI security rules:

- Never store API tokens in `.khanect/project.json`.
- Never print tokens, cookies, auth headers, or secrets.
- Redact secret-like values in `doctor`, logs, and errors.
- Use OS keychain when possible.
- Patch preview must not execute code.
- Patch apply requires confirmation.
- Hosted publish requires readiness and policy gates.
- `--yes` does not bypass auth, scope, readiness, or safety checks.
- Local MCP warns about missing env but must not print env values.
- Device flow codes expire and are not logged after use.

## 22. Audit And Telemetry

Commands that should create audit events when authenticated:

- website connect/update,
- project link,
- scan create/rerun/cancel,
- artifact download/export where tracked,
- patch apply intent/result,
- hosted MCP publish/pause/rollback,
- target auth changes,
- billing changes.

CLI telemetry, if added, must be transparent and configurable. It must not include source code, secrets, artifact contents, or target-site credentials.

## 23. Non-Interactive And CI Usage

CI/headless usage should prefer:

```bash
khanect login --device
khanect doctor --json
khanect scan status scan_123 --json
khanect artifacts openapi art_123 --out ./openapi.json
```

Non-interactive flags:

| Flag           | Use                                 |
| -------------- | ----------------------------------- |
| `--json`       | Machine output.                     |
| `--yes`        | Confirm safe prompts where allowed. |
| `--no-browser` | Avoid opening local browser.        |
| `--device`     | Device auth flow.                   |
| `--quiet`      | Reduce output.                      |
| `--out <path>` | Write artifact to explicit path.    |
| `--dry-run`    | Validate without mutation.          |

CI limitations:

- Avoid patch apply unless repo state is clean and reviewed.
- Hosted publish in CI requires explicit token/scopes and should be gated by readiness.
- CI tokens should be scoped and revocable.

## 24. Installation Troubleshooting

### 24.1 CLI not found

```bash
npm bin -g
npm install -g khanect
khanect version
```

Next actions:

- verify global npm bin is on PATH,
- use `npx khanect version` as temporary check,
- reinstall with supported channel.

### 24.2 Login fails

Try:

```bash
khanect login --device
khanect doctor --include-network
khanect logout --local-only
khanect login
```

Common causes:

- browser callback blocked,
- enterprise SSO policy,
- expired device code,
- API URL mismatch,
- token storage failure.

### 24.3 Project link fails

Check:

```bash
git rev-parse --show-toplevel
khanect whoami
khanect website status web_123
khanect project link --website web_123 --verbose
```

Common causes:

- not in git repo,
- website ID inaccessible,
- unsupported framework detection,
- `.khanect/project.json` invalid,
- permission denied.

### 24.4 Patch apply fails

Check:

```bash
git status --short
khanect patch preview art_patch_123 --check
khanect doctor
```

Common causes:

- dirty working tree,
- file conflict,
- stale artifact,
- unsupported patch format,
- protected file change.

### 24.5 Local MCP fails

Check:

```bash
khanect mcp tools --bundle .khanect/generated/mcp-bundle.json
khanect mcp call crm_lookup_contact --bundle .khanect/generated/mcp-bundle.json --input '{}' --json
khanect doctor
```

Common causes:

- missing generated MCP bundle,
- missing env var,
- dependency not installed,
- port in use,
- artifact not `ready_local`.

## 25. Future IDE-Agent Integration

IDE integrations and AI coding agents should call the CLI instead of reimplementing Khanect behavior.

Future integrations may:

- read command schemas,
- run `doctor --json`,
- launch scan status/report commands,
- preview artifacts,
- apply patches through CLI confirmation flow,
- run local MCP.

The CLI remains canonical so editor-specific integrations do not fragment auth, patch safety, output schemas, or hosted publish gates.

## 26. Implementation Acceptance Criteria

CLI implementation is beta-ready when:

1. Install path works and `khanect version` succeeds.
2. `doctor` detects auth, API, repo, project link, local MCP prerequisites.
3. `login`, `logout`, and `whoami` work with secure token storage.
4. `project link` writes valid non-secret `.khanect/project.json`.
5. `website connect/status` works against API.
6. `scan create/status/logs/report` supports first vertical slice.
7. `artifacts list/preview/openapi/mcp` supports generated artifacts.
8. `patch preview` shows exact changes without writing.
9. `patch apply` confirms, checks conflicts, writes safely, and reports next steps.
10. `mcp call/tools` works with generated local bundle.
11. Hosted `mcp publish/status/pause/rollback` enforce readiness and auth gates.
12. `--json` output is valid and stable for core commands.
13. Exit codes match this document.
14. Secrets are redacted from all output.
15. One CRM-like workflow can go from scan report to local MCP through CLI.

## 27. Open CLI Questions

1. Is npm the only beta distribution channel or should standalone binaries ship too?
2. Should default login use localhost PKCE callback or device flow first?
3. Which OS keychain library is selected?
4. What exact artifact patch format is canonical?
5. Should `patch apply` require clean git tree always, or allow dirty tree with explicit flag?
6. Should `.khanect/generated/` be recommended for commit or ignored by default?
7. Does `scan create` need fully interactive wizard in beta or dashboard-first creation?
8. Should `mcp run` use stdio, HTTP, or both for local MCP?
9. What hosted MCP endpoint format is final?
10. Should CLI include command schema introspection for agent-native use?
11. Which telemetry is allowed, if any?
12. What commands are required before beta launch versus post-beta?

## 28. Milestone 1 Website Readiness Target CLI Boundary

This section is target-only. Existing CLI mock behavior and SaaS Action Readiness command plans remain current/history; examples above do not establish Website Readiness runtime, remote, hosted, or license support.

Future local Website Readiness CLI/MCP may select a bounded local assessment profile and emit human plus machine-readable diagnosis: evidence freshness, diagnostic score, mandatory gates, limitations, local rejection evidence, observed deployed facts, likely impact, unknown source location where unavailable, customer-agent discovery instructions, desired end state, and rerun verification criteria. Under [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), Website Readiness CLI/MCP/skills do not edit customer repositories, generate/apply patches, execute remediation shell commands, merge, deploy, or create remote PRs. Customer-controlled AI agent owns every repository change. Existing CLI patch commands above remain SaaS Action Readiness/current-history material and do not establish Website Readiness mutation behavior.

M4 retains free repeatable Website Readiness CLI/MCP/skill distribution as a later sequential gate, not current implementation. [ADR-020](adr/ADR-020-m4-2-static-verifier-security-profile.md) defines selected-target static-policy authority only; no CLI/MCP exposure, runtime implementation, or authorized profile exists yet. [ADR-016](adr/ADR-016-bounded-public-deployment-verifier-security.md) remains deferred for browser/Lighthouse, hosted, secure-temp, and expansion scope; crawler stays deferred under [ADR-017](adr/ADR-017-bounded-public-crawl-scope.md); revision correlation stays deferred under [ADR-006](adr/ADR-006-source-and-deployment-revision-marker.md).

A future visible **Upload metadata** action may upload strict allowlisted metadata only after fresh per-upload confirmation and exact payload summary. It must fail closed on unknown fields, redaction uncertainty, or absent consent. It cannot send raw source, URL, path, HTML, snippets, screenshots, headers, cookies, tokens, secrets, or direct personal data. See [public-web-v1](website-readiness/public-web-v1.md) and [validation contract](website-readiness/validation-contract.md).

No active Apache-2.0 repository license claim follows from local CLI/MCP target architecture. License activation remains deferred under [ADR-001](adr/ADR-001-open-core-license-and-proprietary-boundary.md). No universal client/model, browser support, security/compliance, production-safety, or outcome guarantee is allowed; [claims policy](website-readiness/claims-policy.md) controls public wording.

## 29. Milestone 3 Internal Readiness Preview

Private implementation exposes two standalone local preview commands:

```sh
khanect readiness detect [--root <path>] [--json]
khanect readiness analyze [--root <path>] [--provider postgres|supabase|convex] [--json]
```

These commands require no login, linked project, API, or network. Root defaults to command cwd and is resolved to a trusted canonical local directory. `detect` emits bounded repository capability and unsupported-enrichment evidence. `analyze` emits syntax-only evidence and may include a deterministic static persistence proposal. Human output and closed JSON both say `not_supported`; normalized relative paths only are emitted.

Commands do not install dependencies, load project plugins/configuration, evaluate source, resolve imports, execute scripts/hooks, launch adapters, connect to databases, write proposal files, apply migrations, or mutate project state. Exit code `2` covers invalid arguments/root/provider; safety/limit refusal uses `4`; sanitized internal failure uses `1`. This preview is implementation evidence, not release or support approval.
