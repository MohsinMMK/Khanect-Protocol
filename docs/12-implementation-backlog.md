# Implementation Backlog

## 1. Build Strategy

Build Khanect Protocol in vertical slices. Each slice should produce a working capability that can be demoed and verified. Avoid building all dashboard screens before workers exist or all workers before the CLI can consume outputs.

Suggested sequence:

1. SaaS shell and data model.
2. CLI login/project linking.
3. Workflow scan lifecycle.
4. URL and repo signal extraction.
5. Artifact generation.
6. Verification and reports.
7. Local MCP runtime.
8. Hosted MCP and billing.
9. Beta polish and launch.

## 2. Epic 1: SaaS Shell

Goal: create the baseline app, API, auth, database, and dashboard shell.

Stories:

- As a user, I can sign up with email or OAuth.
- As a user, I can see a website portfolio dashboard.
- As a user, I can create a website record with a URL.
- As a developer, I can view FastAPI Swagger docs.
- As an operator, I can see audit records for sensitive actions.
- As a frontend developer, I can use Vite+ as the unified JavaScript/TypeScript toolchain for create, install, dependency updates, env setup, upgrades, dev, check, test, build, preview, package scripts, hooks, staged checks, shadcn commands, and future npm-distributed CLI workflows.
- As a frontend developer, I can initialize the dashboard UI from root `DESIGN.md` using shadcn preset `b7qSYDHIyh` with Base UI primitives.

Acceptance criteria:

- Authenticated routes require session.
- Website records are scoped to owner.
- Dashboard home shows empty and connected states.
- JavaScript/TypeScript tooling uses Vite+ (`vp`) instead of standalone Vite or Bun-first scripts.
- `vp test` is used for the built-in Vite+ test path, while `vp run test` is reserved for package scripts or configured tasks.
- FastAPI, Python workers, database migrations, and infrastructure commands keep native tooling unless explicitly wrapped by a repo script.
- Frontend styling follows root `DESIGN.md`: `base-luma`, olive semantic tokens, Hugeicons, Outfit, Instrument Sans, and `--base base`.
- API exposes OpenAPI docs.
- Basic RLS/ownership checks are implemented.

## 3. Epic 2: Data Model And Security Foundation

Goal: implement schema and security boundaries needed before generation.

Stories:

- As a system, I can store websites, workflows, scans, events, artifacts, and usage.
- As a user, I cannot access another user's records.
- As a user, I can add target-site auth metadata without exposing secrets.
- As an operator, logs redact sensitive data.

Acceptance criteria:

- Core tables exist.
- Owner checks are enforced.
- Secret references are separate from normal metadata.
- Audit logs are written for website and credential actions.

## 4. Epic 3: CLI Foundation

Goal: make CLI the first-class developer path.

Stories:

- As a developer, I can authenticate with `khanect login`.
- As a developer, I can inspect CLI health with `khanect doctor`.
- As a developer, I can link a local repo with `khanect project link`.
- As a developer, I can connect a website from the CLI.
- As a developer, I can check website/project status.
- As an IDE agent, I can request JSON output from supported commands.

Acceptance criteria:

- CLI token is stored safely.
- `.khanect/project.json` contains no secrets.
- Project linking records repo fingerprint.
- Global flags include API URL, profile, project, website, output, verbosity, and color controls.
- CLI supports stable text and JSON output envelopes.
- CLI exposes version, update, doctor, completion, and non-secret config commands.
- CLI errors include next actions.

## 5. Epic 4: Workflow Intake

Goal: capture one workflow and guided hints.

Stories:

- As a user, I can create a workflow from the dashboard.
- As a developer, I can create a workflow from the CLI.
- As a user, I can provide start URL, entities, safe inputs, and forbidden actions.
- As a user, I can edit workflow hints before a scan.

Acceptance criteria:

- Workflow is tied to one website.
- Hints are stored as structured data.
- Forbidden actions are visible in scan reports.
- The UI and CLI use the same API.

## 6. Epic 5: Scan Lifecycle

Goal: create asynchronous scan jobs with progress.

Stories:

- As a user, I can start a scan for a workflow.
- As a user, I can see scan stage and progress.
- As a system, I can store scan events.
- As a system, I can move scans/readiness to `needs_setup` or `blocked`.

Acceptance criteria:

- Scan states match documented lifecycle.
- Events are visible through API and dashboard.
- Retry count is recorded.
- Failed scans explain cause and next action.

## 7. Epic 6: URL Extraction

Goal: integrate Firecrawl for workflow page extraction.

Stories:

- As a system, I can extract markdown and structured page data from the start URL.
- As a system, I can store page maps and forms.
- As a user, I can see what pages/routes were inspected.

Acceptance criteria:

- Firecrawl failures are handled and retried.
- Extracted data is stored with scan id.
- Reports show extracted route evidence.
- Crawl respects workflow scope and forbidden actions.

## 8. Epic 7: Repo Analysis

Goal: analyze repository signals needed for generation.

Stories:

- As a system, I can detect framework and package manager.
- As a system, I can identify routes, APIs, auth guards, schemas, and forms.
- As a user, I can see repo signals used in the report.

Acceptance criteria:

- Repo analysis does not require full code intelligence.
- Detected signals are stored structurally.
- Missing repo access moves readiness to `needs_setup`.
- Framework detection can be overridden.

## 9. Epic 8: OpenAPI Generation

Goal: generate valid OpenAPI specs.

Stories:

- As a user, I receive an OpenAPI artifact for a workflow.
- As a system, I validate generated schemas.
- As a system, I repair formatting errors when possible.
- As a user, I can preview and download the spec.

Acceptance criteria:

- Spec validates before readiness.
- Operations include auth scopes.
- Examples are included for key requests/responses.
- Invalid specs produce actionable errors.

## 10. Epic 9: MCP Generation

Goal: generate MCP tools and server scaffold.

Stories:

- As a user, I receive an MCP bundle.
- As an agent, I can see typed tool schemas.
- As a system, I map tool scopes to OAuth wrapper scopes.
- As a user, I can inspect generated tools.

Acceptance criteria:

- Tool names follow conventions.
- Input/output schemas are valid.
- Side-effect level is declared.
- Bundle references artifact version.

## 11. Epic 10: Patch Packaging

Goal: generate CLI-installable patches.

Stories:

- As a developer, I can preview changed files.
- As a developer, I can apply generated artifacts locally.
- As a developer, I am warned before overwriting local changes.
- As a developer, I receive rollback notes.

Acceptance criteria:

- Patch preview lists all created/modified files.
- Apply requires confirmation.
- Dirty touched files stop the apply by default.
- Generated files are placed predictably.

## 12. Epic 11: Browser Verification And Readiness

Goal: verify workflows safely and produce readiness evidence.

Stories:

- As a system, I can perform non-destructive browser checks.
- As a user, I can see verification transcript.
- As a system, I can auto-retry transient failures.
- As a user, I can understand why readiness failed.

Acceptance criteria:

- Verification avoids production mutation.
- Confidence score is computed.
- Readiness requires validation and evidence.
- Auto-retry history is visible.

## 13. Epic 12: Reports

Goal: present executive and technical scan reports.

Stories:

- As a founder, I can understand readiness at a glance.
- As a developer, I can inspect routes, schemas, tools, and patch.
- As a user, I can see next recommended action.

Acceptance criteria:

- Report has Summary, Evidence, OpenAPI, MCP, Patch, and Logs tabs.
- Summary shows readiness, confidence, outputs, and next action.
- Technical tabs show validation and verification evidence.
- Report handles `needs_setup` and `blocked` states clearly.

## 14. Epic 13: Local MCP Runtime

Goal: allow users to run generated MCP locally.

Stories:

- As a developer, I can run `khanect mcp run`.
- As a developer, I can list generated tools.
- As a developer, I can see sanitized local runtime logs.

Acceptance criteria:

- Local server starts from generated bundle.
- Missing env/config produces clear errors.
- Tool listing includes names, schemas, scopes, and readiness.
- Local runtime does not require hosted plan.

## 15. Epic 14: Hosted MCP Runtime

Goal: provide paid hosted production MCP servers.

Stories:

- As a user, I can publish a ready workflow.
- As a user, I can pause, resume, and roll back.
- As a system, I can meter traffic.
- As a system, I can enforce rate limits and scopes.

Acceptance criteria:

- Hosted publish requires eligible plan.
- Hosted runtime references immutable artifact version.
- Usage events are recorded.
- Pause and rollback work from dashboard and CLI.

## 16. Epic 15: Billing And Analytics

Goal: monetize hosted usage and show product value.

Stories:

- As a user, I can upgrade through Stripe.
- As a user, I can see agent traffic usage.
- As a founder, I can see business outcomes.
- As a system, I can emit billing usage events.

Acceptance criteria:

- Stripe checkout and portal work.
- Plan state controls hosted MCP access.
- Agent traffic is metered.
- Dashboard shows active websites and outcomes.

## 17. Epic 16: Beta Launch Hardening

Goal: make the product usable by early external users.

Stories:

- As a user, I receive useful errors.
- As support, I can trace request ids.
- As an operator, I can monitor scan failures.
- As a security reviewer, I can verify key controls.

Acceptance criteria:

- Logs redact secrets.
- Request ids appear in errors.
- Launch gates from roadmap are satisfied.
- Example CRM demo workflow works end to end.

## 18. Suggested First Vertical Slice

Build the smallest meaningful end-to-end path:

1. Sign in.
2. Connect website.
3. Link repo through CLI.
4. Create one CRM contact workflow.
5. Start scan with mocked extraction.
6. Generate a simple OpenAPI artifact.
7. Generate a simple MCP bundle.
8. Preview patch.
9. Show readiness report.

Then replace mocks with Firecrawl, repo analysis, browser-use verification, and hosted runtime in sequence.
