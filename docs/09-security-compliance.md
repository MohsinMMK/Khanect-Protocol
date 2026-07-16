# Security And Compliance

## 1. Purpose

This document defines Khanect Protocol's beta security and compliance requirements. Khanect inspects authenticated SaaS apps, analyzes repositories, generates OpenAPI/MCP artifacts, and may host MCP runtimes that execute agent tool calls. Security bar must be higher than a normal developer utility.

This document covers:

- security posture,
- assets and trust boundaries,
- threat model,
- control requirements,
- target-site auth wrapper safety,
- hosted MCP runtime safety,
- API/data/tenant isolation,
- secret handling,
- audit and monitoring,
- retention and privacy,
- SOC2-readiness evidence,
- incident response,
- acceptance criteria.

Khanect beta must be security-ready, but must not claim SOC2, HIPAA, PCI, ISO 27001, or other certification until formally audited/certified.

## 2. Source Alignment

This spec aligns with:

- `docs/01-prd.md` — trust gaps, security requirements, launch gates.
- `docs/02-trd.md` — technical controls and runtime requirements.
- `docs/03-architecture.md` — trust boundaries and system components.
- `docs/04-cli-and-installation.md` — CLI login, patch apply, local MCP safety.
- `docs/05-api-auth-openapi.md` — API auth, scopes, errors, hosted MCP control API.
- `docs/06-mcp-generative-ui.md` — policy gate, side effects, tool safety, audit.
- `docs/07-design-system.md` — consent, confirmation, secret-state UI.
- `docs/08-data-model.md` — RLS, ownership, secret refs, audit/usage schemas.

## 3. Security Posture

Beta security commitments:

- tenant isolation by `owner_user_id` and future `workspace_id`,
- row-level security where available,
- object-level authorization on every API request,
- secret manager/KMS-backed secret storage,
- no raw secrets in Postgres metadata, logs, UI, or generated artifacts,
- explicit consent for website crawling, repo analysis, test credentials, and hosted MCP publish,
- non-destructive verification by default,
- generated tool scopes and side-effect metadata,
- policy gate before hosted MCP tool execution,
- confirmations for risky side effects,
- audit logs for sensitive actions,
- rate limits and abuse controls,
- hosted runtime pause/revoke/rollback,
- incident response basics and evidence capture.

Security principles:

| Principle                 | Requirement                                                               |
| ------------------------- | ------------------------------------------------------------------------- |
| Least privilege           | Grant minimal scopes to users, workers, tools, and runtimes.              |
| Defense in depth          | Enforce controls at API, DB, runtime, and UI layers.                      |
| Explicit consent          | User must confirm ownership/authorization before scanning/publishing.     |
| No secret exposure        | Secrets are stored only in secret manager and referenced by `secret_ref`. |
| Agent calls are untrusted | Validate input, check scopes, policy, readiness, and side effects.        |
| Audit by default          | Sensitive operations produce audit evidence.                              |
| Safe failure              | Block or require confirmation when confidence/risk unclear.               |

## 4. Assets

| Asset                                  | Sensitivity | Protection                                       |
| -------------------------------------- | ----------- | ------------------------------------------------ |
| User identity/session                  | high        | secure auth, revocation, audit.                  |
| Website URL/app metadata               | medium      | tenant isolation, access control.                |
| Repository metadata                    | medium/high | tenant isolation; repo tokens in secret manager. |
| Target-site credentials/cookies/tokens | critical    | secret manager only; never return or log.        |
| Generated OpenAPI specs                | medium/high | artifact ACLs, signed download, redaction.       |
| MCP bundles/tool schemas               | medium/high | artifact ACLs, versioning, review.               |
| Verification transcripts/logs          | high        | redaction, retention limits, artifact ACLs.      |
| Hosted MCP runtime secrets             | critical    | secret manager, isolated runtime access.         |
| Usage events                           | medium      | tenant isolation, aggregation, privacy.          |
| Audit logs                             | high        | append-only intent, restricted access.           |
| Billing/Stripe metadata                | high        | Stripe secret verification, minimal storage.     |

## 5. Trust Boundaries

```mermaid
flowchart LR
  User["User browser/CLI"] --> API["Khanect Control API"]
  API --> DB["Postgres metadata"]
  API --> Secrets["Secret manager/KMS"]
  API --> Storage["Object storage"]
  API --> Queue["Worker queue"]
  Queue --> Worker["Scan/generation workers"]
  Worker --> Target["Customer target SaaS"]
  Worker --> Repo["Customer repository/local metadata"]
  MCPClient["External MCP client/agent"] --> Runtime["Hosted MCP runtime"]
  Runtime --> Policy["Policy gate"]
  Runtime --> Secrets
  Runtime --> Target
  Runtime --> DB
```

Boundary rules:

| Boundary                | Risk                            | Control                                         |
| ----------------------- | ------------------------------- | ----------------------------------------------- |
| Browser/CLI → API       | stolen tokens, CSRF, BOLA       | auth, CSRF, object authz, request IDs.          |
| API → DB                | cross-tenant reads/writes       | RLS, owner checks, parameterized queries.       |
| API/Worker → Secrets    | secret overexposure             | secret refs, IAM least privilege, audit.        |
| Worker → target SaaS    | unsafe actions, credential leak | safe crawling, forbidden actions, auth wrapper. |
| Runtime → target SaaS   | agent tool abuse                | scopes, policy gate, confirmation, rate limits. |
| Artifact storage → user | data leakage                    | signed URLs, short TTL, authz before URL.       |
| Stripe webhook → API    | forged events                   | signature verification, idempotency.            |

## 6. Threat Model

### 6.1 Threat actors

| Actor                            | Capability                      | Concern                                                  |
| -------------------------------- | ------------------------------- | -------------------------------------------------------- |
| External attacker                | unauthenticated internet access | account takeover, API abuse, webhooks, scanning.         |
| Authenticated malicious user     | own account/token               | cross-tenant access, artifact exfiltration, abuse scans. |
| Compromised user token           | valid API/CLI token             | unauthorized scans/downloads/publish.                    |
| Malicious/compromised MCP client | calls hosted tools              | tool abuse, prompt injection, excessive calls.           |
| Malicious target-site content    | controls UI content             | prompt/tool injection into generated schemas.            |
| Compromised worker/runtime       | internal network access         | secret exfiltration, cross-tenant data access.           |
| Insider/admin                    | privileged access               | inappropriate data/secret access.                        |
| Third-party vendor compromise    | auth/hosting/Stripe/storage     | supply-chain or data exposure.                           |

### 6.2 Key threats and mitigations

| Threat                                | Impact                                         | Controls                                                                 |
| ------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------ |
| Broken object-level authorization     | Cross-tenant data leak.                        | owner checks, RLS, tests, audit.                                         |
| Secret leakage                        | Target app compromise.                         | secret manager, redaction, no UI return, rotation.                       |
| Hosted MCP tool abuse                 | Unauthorized target-side action.               | scopes, policy gate, confirmations, rate limits.                         |
| Prompt/tool injection from target app | Unsafe generated tools or hidden instructions. | treat content as untrusted, validation, human review, side-effect gates. |
| Destructive verification              | Customer data loss.                            | non-destructive default, forbidden actions, safe inputs.                 |
| Artifact leakage                      | Generated API/patch exposure.                  | artifact ACLs, signed URLs, short TTL.                                   |
| Stripe webhook forgery                | Billing manipulation.                          | signature validation, idempotency.                                       |
| Worker SSRF/crawling abuse            | Internal network exposure.                     | URL validation, private IP blocking, domain allow rules.                 |
| Excessive scans/runtime calls         | Cost/target abuse.                             | rate limits, quotas, abuse detection.                                    |
| Audit tampering                       | Loss of accountability.                        | append-only design, restricted write, backups.                           |

## 7. Control Framework

Controls use IDs for implementation tracking.

| Domain                | Prefix |
| --------------------- | ------ |
| Access control        | `AC`   |
| Tenant isolation      | `TI`   |
| Secrets               | `SC`   |
| API security          | `API`  |
| MCP/runtime safety    | `MCP`  |
| Safe scanning         | `SCAN` |
| Artifacts             | `ART`  |
| Logging/audit         | `LOG`  |
| Privacy/retention     | `PRV`  |
| Compliance operations | `CMP`  |
| Incident response     | `IR`   |
| Vendor/supply chain   | `VEN`  |

Each control should have:

- requirement,
- owner,
- evidence,
- acceptance test.

## 8. Access Control Controls

| ID      | Requirement                                                                                | Owner       | Evidence                         | Acceptance test                          |
| ------- | ------------------------------------------------------------------------------------------ | ----------- | -------------------------------- | ---------------------------------------- |
| `AC-01` | All non-public API endpoints require authentication.                                       | Backend     | route middleware config, tests.  | Unauthenticated request returns `401`.   |
| `AC-02` | API checks object ownership for every resource by ID.                                      | Backend     | authz helper, integration tests. | User A cannot read User B artifact/scan. |
| `AC-03` | CLI tokens are revocable and scoped.                                                       | Backend/CLI | token model, logout test.        | Revoked token fails API calls.           |
| `AC-04` | Cookie sessions use secure/HTTP-only/same-site settings and CSRF protection for mutations. | Backend     | session config, CSRF tests.      | Cross-site mutation fails.               |
| `AC-05` | Future workspace roles map to least privilege.                                             | Backend     | role matrix, tests.              | Viewer cannot publish hosted MCP.        |
| `AC-06` | Admin/support access is separate, restricted, and audited.                                 | Ops         | admin policy, audit logs.        | Admin access creates audit entry.        |

Implementation notes:

- Prefer short-lived access tokens and refresh rotation.
- Validate token issuer, audience, expiry, algorithm, and revocation state.
- Do not authorize using client-provided `owner_user_id`, `project_id`, or `workspace_id` alone; derive from authenticated context and resource graph.
- Current mock baseline (TP-007): `@khanect/auth` accepts deterministic `Authorization: Bearer mock_<subject>` sessions for local tests only, returns documented `AUTH_REQUIRED`/`FORBIDDEN` responses, derives tenant context from the authenticated user, and records redacted audit metadata. Production OAuth/OIDC, PKCE/device flows, cookie/CSRF enforcement, and remote revocation remain deferred controls.

## 9. Tenant Isolation Controls

| ID      | Requirement                                                                   | Owner        | Evidence                | Acceptance test                               |
| ------- | ----------------------------------------------------------------------------- | ------------ | ----------------------- | --------------------------------------------- |
| `TI-01` | Tenant-owned tables include direct or derivable `owner_user_id`/`project_id`. | Backend/Data | schema migrations.      | Schema lint verifies ownership columns/paths. |
| `TI-02` | Enable Postgres RLS where supported.                                          | Backend/Data | RLS policies.           | Cross-tenant SQL session cannot read rows.    |
| `TI-03` | API handlers enforce ownership even with RLS.                                 | Backend      | integration tests.      | Forced foreign ID returns `404`/`403`.        |
| `TI-04` | Artifact signed URLs only issued after ownership check.                       | Backend      | download handler tests. | Cross-tenant artifact download blocked.       |
| `TI-05` | Hosted MCP resolves tenant from `mcp_server_id`, not caller body.             | Runtime      | runtime tests.          | Spoofed tenant in call ignored/blocked.       |
| `TI-06` | Logs/analytics avoid cross-tenant raw joins.                                  | Data/Ops     | query review.           | Analytics exports aggregate/anonymize.        |

RLS pattern:

```sql
owner_user_id = current_setting('app.current_user_id', true)
```

Future workspace policy must check `workspace_members` role and status.

Current mock baseline (TP-007): `@khanect/auth` and `apps/api` expose framework-neutral helpers that require `owner_user_id` match before resource access and audit denied cross-tenant attempts. Workspace RBAC and Postgres RLS remain future implementation work; request bodies are not trusted for tenant identity.

## 10. Secret Handling Controls

Sensitive values:

- target-site credentials,
- cookies/session tokens,
- OAuth client secrets,
- repository tokens,
- hosted MCP runtime secrets,
- Stripe webhook secrets,
- API signing keys,
- encryption keys.

| ID      | Requirement                                                | Owner        | Evidence                    | Acceptance test                           |
| ------- | ---------------------------------------------------------- | ------------ | --------------------------- | ----------------------------------------- |
| `SC-01` | Store raw secrets only in secret manager/KMS/Vault.        | Backend/Ops  | secret storage integration. | DB scan finds no raw secret patterns.     |
| `SC-02` | Postgres stores `secret_ref` and non-secret metadata only. | Backend/Data | schema + tests.             | API never returns raw secret.             |
| `SC-03` | Redact secrets from logs/errors/UI/artifacts.              | Platform     | log redaction tests.        | Canary secret absent from logs.           |
| `SC-04` | Support credential rotation and revocation.                | Backend      | rotate/revoke endpoints.    | Revoked secret cannot be used by runtime. |
| `SC-05` | Audit secret create/rotate/revoke/test.                    | Backend      | audit logs.                 | Each secret operation emits audit event.  |
| `SC-06` | Limit worker/runtime secret access by tenant/resource.     | Ops/Runtime  | IAM policy.                 | Worker cannot fetch unrelated secret ref. |
| `SC-07` | Never show saved secret value after submit.                | Frontend     | UI tests.                   | Secret state shows metadata only.         |

Current CLI implementation note (TP-010): mock login stores only redacted mock token metadata in local session files, applies best-effort `0600` permissions, sanitizes secret-like `--api-url` and `--website` query parameters before writing `session.json` or `.khanect/project.json`, and tests sentinel values across stdout/stderr plus persisted files. Production OS keychain/secret-manager storage and remote token revocation remain deferred.

Redaction requirements:

- redact values matching tokens/cookies/authorization headers,
- redact URL query params likely containing tokens,
- redact form fields named password/token/secret/key/cookie,
- redact target-site PII in logs unless explicitly allowed and minimized.

Current mock baseline (TP-007): `@khanect/shared` provides recursive redaction for secret-like keys, camelCase token/session fields, bearer/mock/GitHub/live-key values, and URL query parameters such as `access_token`, `api_key`, `key`, `secret`, `cookie`, and `session`. `InMemoryAuditSink` stores deep-cloned/deep-frozen audit snapshots and returns clones to model append-only application behavior.

Current analyzer baseline (TP-012): `@khanect/analyzers` redacts secret-like URL query keys and values plus form input values even when the field name is benign, and repository analysis skips `.env*`, secret-like, ignored, and caller-forbidden paths before content heuristics so secret snippets are not emitted as evidence.

## 11. Consent And Ownership

Khanect must require users to confirm they own or are authorized to inspect target website/repository.

Consent moments:

| Flow               | Consent copy must cover                          |
| ------------------ | ------------------------------------------------ |
| Website connection | URL reachability/crawling.                       |
| Repository link    | repo metadata and route analysis.                |
| Target auth setup  | test credentials/session use.                    |
| Workflow scan      | safe input use and non-destructive verification. |
| Patch apply        | local file modifications.                        |
| Hosted MCP publish | external agent access to generated tools.        |
| Billing checkout   | Stripe terms and plan limits.                    |

Controls:

| ID       | Requirement                                           | Owner            | Evidence                    | Acceptance test                         |
| -------- | ----------------------------------------------------- | ---------------- | --------------------------- | --------------------------------------- |
| `CMP-01` | Consent captured for website/repo/scan/publish flows. | Product/Frontend | UI screenshots, audit logs. | User cannot start flow without consent. |
| `CMP-02` | Consent events write audit records.                   | Backend          | audit logs.                 | Consent action appears in audit.        |
| `CMP-03` | User can revoke target auth and pause hosted MCP.     | Product/Backend  | UI/API tests.               | Revocation stops runtime calls.         |

## 12. Safe Crawling And SSRF Controls

Khanect crawls/analyzes user-provided URLs. Treat URLs as untrusted.

| ID        | Requirement                                                                                                                                                                                                                                                                                 | Owner          | Evidence             | Acceptance test                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `SCAN-01` | Validate URLs before fetch/browser use.                                                                                                                                                                                                                                                     | Worker         | URL validator tests. | Invalid/private URL blocked.                                                                                                      |
| `SCAN-02` | Block private IP ranges, localhost, metadata endpoints unless explicitly safe internal mode exists. Current fixture analyzer blocks localhost, IPv4 private/link-local/metadata ranges, IPv6 loopback/link-local/ULA literals, and IPv4-mapped private literals before evidence extraction. | Worker/Ops     | network tests.       | `169.254.169.254`, `[fc00::1]`, `[fe80::1]`, and `[::ffff:192.168.1.1]` blocked; public domains such as `fc.example.com` allowed. |
| `SCAN-03` | Limit crawl depth/pages/time. Current fixture analyzer caps parsed links and performs no recursive crawl or network fetch.                                                                                                                                                                  | Worker         | crawl config.        | Crawl stops at configured ceiling.                                                                                                |
| `SCAN-04` | Respect target domain boundaries by default. Current fixture analyzer marks cross-origin links blocked unless explicitly allowed by fixture origin allow-list.                                                                                                                              | Worker         | browser tests.       | Cross-domain navigation requires allow.                                                                                           |
| `SCAN-05` | Use safe synthetic inputs for verification.                                                                                                                                                                                                                                                 | Worker/Product | workflow schema.     | Scan rejects missing safe inputs when needed.                                                                                     |
| `SCAN-06` | Disable destructive actions by default.                                                                                                                                                                                                                                                     | Worker/Runtime | policy config.       | Delete/send/billing action blocked unless explicitly allowed.                                                                     |

Non-destructive default means:

- no deletes,
- no payment/subscription changes,
- no external messages/emails/invites,
- no bulk updates,
- no irreversible actions,
- no production customer contact unless user explicitly provides safe input and confirms.

Current analyzer baseline (TP-012): fixture URL extraction never submits forms, clicks buttons, performs network fetches, or mutates target state. It records non-GET/destructive form actions as safety blocks and exposes deterministic safe-crawl logs for tests/reports.

## 13. Non-Destructive Verification

Browser verification should prove readiness without damaging target data.

Controls:

| ID        | Requirement                                                              | Owner      | Evidence                | Acceptance test                                     |
| --------- | ------------------------------------------------------------------------ | ---------- | ----------------------- | --------------------------------------------------- |
| `SCAN-07` | Workflow intake captures forbidden actions.                              | Product    | stored workflow fields. | Scan policy reads forbidden actions.                |
| `SCAN-08` | Verification records limitations when action cannot be safely completed. | Worker     | readiness report.       | Unsafe step produces limitation, not forced action. |
| `SCAN-09` | Verification transcript redacts sensitive values.                        | Worker     | transcript tests.       | Secret canary absent.                               |
| `SCAN-10` | Browser automation is isolated per tenant/scan.                          | Ops/Worker | sandbox config.         | Cookies/storage not shared across scans.            |

## 14. Auth Wrapper Security

Target-site auth wrapper converts existing target auth into scoped agent-facing access.

Requirements:

- expose scoped workflow access,
- avoid exposing raw cookies/tokens to agents,
- validate scopes before tool execution,
- support expiration,
- support rotation/revocation,
- record audit events,
- isolate credentials by website/workflow/runtime,
- bind secret refs to tenant/resource.

Controls:

| ID      | Requirement                                                                            | Owner   | Evidence           | Acceptance test                           |
| ------- | -------------------------------------------------------------------------------------- | ------- | ------------------ | ----------------------------------------- |
| `SC-08` | Target auth connection stores only `secret_ref`.                                       | Backend | schema/API tests.  | GET connection omits raw secret.          |
| `SC-09` | Runtime can use target credential only through server-side secret access.              | Runtime | integration tests. | MCP response never includes cookie/token. |
| `SC-10` | Connection status supports `active`, `expired`, `revoked`, `failed`, `needs_rotation`. | Backend | schema/API.        | Expired connection blocks hosted calls.   |
| `SC-11` | Scopes on connection are enforced before target access.                                | Runtime | policy tests.      | Missing scope returns auth error.         |
| `SC-12` | Rotation/revocation invalidates runtime cache.                                         | Runtime | cache tests.       | Call after revoke fails.                  |

## 15. Hosted MCP Runtime Security

Hosted MCP is highest-risk beta surface because external agents can trigger tool calls.

Runtime must enforce:

1. caller authentication,
2. active MCP server status,
3. artifact version pinning,
4. readiness `ready_hosted`,
5. target auth connection active,
6. tool exists in manifest,
7. input schema validation,
8. required scopes,
9. side-effect policy,
10. confirmation requirement,
11. rate limits,
12. audit/usage logging,
13. secret redaction.

Controls:

| ID       | Requirement                                                | Owner              | Evidence                | Acceptance test                                   |
| -------- | ---------------------------------------------------------- | ------------------ | ----------------------- | ------------------------------------------------- |
| `MCP-01` | Hosted publish requires `ready_hosted`.                    | Backend/Runtime    | publish tests.          | `ready_local` artifact publish blocked.           |
| `MCP-02` | Runtime pins immutable artifact version.                   | Runtime            | manifest record.        | Artifact mutation does not affect active runtime. |
| `MCP-03` | Tool input validates against JSON Schema before execution. | Runtime            | schema tests.           | Invalid input fails before target call.           |
| `MCP-04` | Required scopes checked per tool call.                     | Runtime            | auth tests.             | Missing scope blocked.                            |
| `MCP-05` | Policy gate blocks unsafe side effects.                    | Runtime            | policy tests.           | `delete_record` blocked in beta.                  |
| `MCP-06` | Confirmation required for risky side effects.              | Runtime/Product    | confirmation tests.     | `send_message` needs confirmation.                |
| `MCP-07` | Every hosted tool call creates usage event.                | Runtime            | usage logs.             | Call creates `usage_events` row.                  |
| `MCP-08` | Sensitive/mutating tool calls create audit event.          | Runtime            | audit logs.             | Create/update/send call audited.                  |
| `MCP-09` | Runtime supports pause/rollback/revoke kill switch.        | Runtime            | control API tests.      | Paused server rejects calls.                      |
| `MCP-10` | Tool descriptions and target content treated as untrusted. | Runtime/Generation | prompt-injection tests. | Hidden instructions cannot bypass policy.         |
| `MCP-11` | Runtime has per-tenant resource limits.                    | Ops/Runtime        | load tests.             | Spike receives `429`/block.                       |

## 16. API Security Controls

API threats include BOLA/IDOR, broken auth, excessive data exposure, mass assignment, and unrestricted resource use.

Controls:

| ID       | Requirement                                             | Owner        | Evidence           | Acceptance test                        |
| -------- | ------------------------------------------------------- | ------------ | ------------------ | -------------------------------------- |
| `API-01` | Use schema validation for request bodies.               | Backend      | validation tests.  | Unknown/disallowed fields rejected.    |
| `API-02` | Prevent mass assignment on sensitive fields.            | Backend      | model tests.       | Client cannot set `owner_user_id`.     |
| `API-03` | Error envelope avoids sensitive details.                | Backend      | error snapshots.   | Stack/secret absent from errors.       |
| `API-04` | Idempotency for retryable mutations.                    | Backend      | idempotency tests. | Same key/body returns same result.     |
| `API-05` | Cursor pagination for list endpoints.                   | Backend      | API tests.         | Large list paginates.                  |
| `API-06` | Stripe webhooks verify signature and event idempotency. | Backend      | webhook tests.     | Forged signature rejected.             |
| `API-07` | CORS limited to approved origins.                       | Backend/Ops  | config review.     | Unknown origin denied.                 |
| `API-08` | Security headers configured for dashboard/API.          | Frontend/Ops | header scan.       | CSP/HSTS/etc present where applicable. |
| `API-09` | Request IDs included in API responses/logs.             | Backend      | logs/tests.        | Error includes `request_id`.           |

## 17. Artifact Security

Artifacts may contain generated specs, MCP bundles, patches, transcripts, and reports.

Controls:

| ID       | Requirement                                                                                                                                                                                                                             | Owner           | Evidence                                                       | Acceptance test                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ART-01` | Artifact metadata stores owner/project/scan lineage.                                                                                                                                                                                    | Backend/Data    | schema.                                                        | Artifact authz can derive owner.                                                                                                                                        |
| `ART-02` | Artifact content immutable per version.                                                                                                                                                                                                 | Backend/Storage | checksum/version tests.                                        | Existing artifact content not overwritten.                                                                                                                              |
| `ART-03` | Downloads require authz and short-lived signed URLs or authenticated streaming.                                                                                                                                                         | Backend         | download tests.                                                | Cross-tenant download blocked.                                                                                                                                          |
| `ART-04` | Generated artifacts pass redaction scan before availability.                                                                                                                                                                            | Worker          | redaction report.                                              | Secret canary blocked.                                                                                                                                                  |
| `ART-05` | Patch artifacts require local preview and explicit confirmation before apply; patch bundles must block traversal, protected/destructive paths, checksum mismatch, symlink/hardlink escapes, unsupported operations, and partial writes. | CLI/Product     | `packages/patches`, `packages/cli-core`, and `apps/cli` tests. | Preview writes nothing; unconfirmed apply is blocked; `--yes` never bypasses safety checks; dry-run writes nothing; unsafe later entries leave zero filesystem changes. |
| `ART-06` | Verification transcripts retain only safe evidence.                                                                                                                                                                                     | Worker          | transcript tests.                                              | Sensitive target fields redacted.                                                                                                                                       |

## 18. Rate Limits And Abuse Prevention

Rate limits apply to:

- auth attempts,
- API requests,
- scan creation,
- URL extraction/crawling,
- browser verification,
- artifact downloads,
- hosted MCP calls,
- Stripe webhook processing,
- CLI device polling.

Abuse signals:

- repeated invalid credentials,
- high scan volume across unrelated domains,
- repeated blocked destructive workflows,
- hosted MCP traffic spikes,
- suspicious artifact downloads,
- repeated target-site rate limits,
- device-code polling abuse,
- many failed publish attempts.

Controls:

| ID        | Requirement                                               | Owner       | Evidence        | Acceptance test                   |
| --------- | --------------------------------------------------------- | ----------- | --------------- | --------------------------------- |
| `API-10`  | Rate limit by user/IP/token/tenant where appropriate.     | Backend/Ops | gateway config. | Burst receives `429`.             |
| `MCP-12`  | Hosted MCP rate limits by server/project/caller/tool.     | Runtime     | load tests.     | Tool spike limited.               |
| `SCAN-11` | Scan quotas enforce plan limits.                          | Backend     | billing tests.  | Free plan scan cap enforced.      |
| `ART-07`  | Artifact download rate limits and logs suspicious access. | Backend     | tests/logs.     | Excess downloads limited/audited. |
| `IR-01`   | Abuse escalation path can pause server/account.           | Ops         | runbook.        | Manual pause stops calls.         |

## 19. Logging, Monitoring, And Audit

### 19.1 Required audit events

Audit these actions:

- login,
- website created/updated/disabled,
- repository linked,
- credential added/rotated/revoked/tested,
- scan started/retried/cancelled,
- artifact generated/downloaded/applied,
- hosted MCP published/paused/rolled back,
- hosted MCP tool call executed for sensitive/mutating actions,
- billing changed,
- admin/support access,
- policy gate block for risky action.

### 19.2 Controls

| ID       | Requirement                                                        | Owner        | Evidence            | Acceptance test                            |
| -------- | ------------------------------------------------------------------ | ------------ | ------------------- | ------------------------------------------ |
| `LOG-01` | Every request has request ID.                                      | Backend/Ops  | logs.               | Request ID trace joins API/worker/runtime. |
| `LOG-02` | Audit logs include actor, action, resource, timestamp, request ID. | Backend      | audit schema/tests. | Audit fields populated.                    |
| `LOG-03` | Logs redact secrets and sensitive target data.                     | Platform     | redaction tests.    | Canary absent.                             |
| `LOG-04` | Security-relevant alerts exist.                                    | Ops          | alert config.       | Simulated failed auth spike alerts.        |
| `LOG-05` | Audit logs are append-only by application behavior.                | Backend/Data | permissions/tests.  | Normal app cannot mutate audit row.        |
| `LOG-06` | Hosted MCP calls produce usage and audit events.                   | Runtime      | runtime tests.      | Tool call traceable.                       |

Monitoring signals:

- API error rate,
- auth failure rate,
- cross-tenant authz denials,
- scan failure rate,
- target auth expiration/failure,
- hosted MCP call volume/latency/errors,
- policy gate blocks,
- artifact download volume,
- Stripe webhook failures.

## 20. Data Retention And Deletion

Beta retention defaults:

| Data                      | Retention                                                 |
| ------------------------- | --------------------------------------------------------- |
| User/project metadata     | Until account/project deletion.                           |
| Website/workflow metadata | Until deleted/archived.                                   |
| Scan events               | While website active; plan-specific later.                |
| Artifacts                 | Versioned; retention by plan/deletion policy.             |
| Verification transcripts  | Retain with scan; redact sensitive values.                |
| Usage events              | Retain for billing/analytics period.                      |
| Audit logs                | Retain for security review; longer than operational logs. |
| Secrets                   | Delete/revoke when connection/website/project deleted.    |
| Billing metadata          | Retain per legal/Stripe/accounting needs.                 |

Controls:

| ID       | Requirement                                               | Owner           | Evidence          | Acceptance test                            |
| -------- | --------------------------------------------------------- | --------------- | ----------------- | ------------------------------------------ |
| `PRV-01` | Retention policy documented by data type.                 | Product/Legal   | policy doc.       | Data inventory maps retention.             |
| `PRV-02` | Delete website revokes target auth and pauses hosted MCP. | Backend/Runtime | deletion tests.   | Calls fail after delete.                   |
| `PRV-03` | User deletion removes/revokes secrets and access.         | Backend/Ops     | deletion tests.   | Secret refs invalid after deletion.        |
| `PRV-04` | Artifact expiry removes content or marks unavailable.     | Backend/Storage | lifecycle tests.  | Expired artifact cannot download.          |
| `PRV-05` | Audit retention preserves minimal security evidence.      | Backend/Legal   | retention config. | Delete flow retains allowed audit summary. |

## 21. Privacy Requirements

Privacy posture:

- collect only data needed for workflow generation/readiness,
- avoid storing target customer records except redacted evidence,
- explain scan/auth/hosted MCP use clearly,
- allow users to revoke credentials,
- support data deletion request path,
- minimize usage event payloads,
- do not train models on customer data without explicit separate consent.

Controls:

| ID       | Requirement                                             | Owner        | Evidence            | Acceptance test                         |
| -------- | ------------------------------------------------------- | ------------ | ------------------- | --------------------------------------- |
| `PRV-06` | Product UI explains what data is collected during scan. | Product      | UI copy.            | Consent text visible before scan.       |
| `PRV-07` | Usage events store summaries, not raw sensitive inputs. | Runtime/Data | usage schema tests. | Tool input PII absent where not needed. |
| `PRV-08` | Data export/deletion process exists before paid launch. | Ops/Product  | runbook.            | Test deletion request completed.        |
| `PRV-09` | Third-party subprocessors documented.                   | Legal/Ops    | vendor inventory.   | Vendor list exists and reviewed.        |

## 22. Compliance Readiness

Khanect should prepare for future SOC2-style controls by designing evidence from beta.

No certification claims until formal process completed.

### 22.1 SOC2-ready control areas

| Area               | Beta evidence to collect                                |
| ------------------ | ------------------------------------------------------- |
| Access control     | auth config, role matrix, RLS tests, admin access logs. |
| Change management  | PRs, code reviews, deploy logs, migration history.      |
| Incident response  | runbook, incident log template, tabletop notes.         |
| Risk assessment    | threat model, risk register, remediation tracking.      |
| Vendor management  | vendor inventory, data access notes.                    |
| Logging/monitoring | alert rules, audit log samples, retention config.       |
| Secrets management | secret manager config, rotation logs.                   |
| Data retention     | retention matrix, deletion tests.                       |
| Availability       | backups, uptime checks, restore tests.                  |
| Secure development | dependency scans, SAST/DAST results, security tests.    |

### 22.2 Compliance controls

| ID       | Requirement                                        | Owner       | Evidence               | Acceptance test                               |
| -------- | -------------------------------------------------- | ----------- | ---------------------- | --------------------------------------------- |
| `CMP-04` | Maintain asset/data inventory.                     | Ops/Product | inventory doc.         | All stores/vendors listed.                    |
| `CMP-05` | Maintain vendor inventory.                         | Ops/Legal   | vendor list.           | Vendors include auth/hosting/storage/Stripe.  |
| `CMP-06` | Security review required before hosted MCP launch. | Eng/Ops     | launch checklist.      | Checklist complete before release.            |
| `CMP-07` | Dependency vulnerability scanning in CI.           | Eng         | CI output.             | Critical vulns block release or are accepted. |
| `CMP-08` | Backups and restore process documented/tested.     | Ops         | restore test evidence. | Restore drill succeeds.                       |
| `CMP-09` | Change management evidence retained.               | Eng         | PR/deploy logs.        | Production deploy linked to review.           |

## 23. Incident Response

Minimum beta incident process:

1. Detect alert/report.
2. Triage severity and scope.
3. Contain: pause hosted MCP, revoke credentials/tokens, disable affected flows.
4. Preserve evidence: logs, request IDs, audit entries.
5. Eradicate root cause.
6. Recover service safely.
7. Notify affected users if required.
8. Write postmortem and control improvements.

Severity guide:

| Severity | Examples                                                                                     | Response                                      |
| -------- | -------------------------------------------------------------------------------------------- | --------------------------------------------- |
| SEV-1    | confirmed secret leak, cross-tenant data exposure, hosted MCP abuse causing target-side harm | immediate containment, leadership/user comms. |
| SEV-2    | serious auth bypass risk, artifact exposure, repeated hosted runtime abuse                   | same day fix/mitigation.                      |
| SEV-3    | limited failed exploit, non-sensitive bug, noisy rate-limit gap                              | scheduled remediation.                        |
| SEV-4    | hardening/improvement                                                                        | backlog.                                      |

Controls:

| ID      | Requirement                                            | Owner           | Evidence      | Acceptance test                  |
| ------- | ------------------------------------------------------ | --------------- | ------------- | -------------------------------- |
| `IR-02` | Incident runbook exists.                               | Ops             | runbook.      | Team can identify first 3 steps. |
| `IR-03` | Kill switches exist for hosted MCP and target auth.    | Runtime/Backend | API/UI tests. | Pause/revoke stops calls.        |
| `IR-04` | Security contact/reporting channel exists before beta. | Product/Ops     | docs/page.    | User can report vulnerability.   |
| `IR-05` | Postmortem template and incident log maintained.       | Ops             | templates.    | Test tabletop produces record.   |

## 24. Secure SDLC

Controls:

| ID       | Requirement                                      | Owner           | Evidence   | Acceptance test                      |
| -------- | ------------------------------------------------ | --------------- | ---------- | ------------------------------------ |
| `CMP-10` | Security-sensitive changes require review.       | Eng             | PR review. | Auth/runtime/secret PR has reviewer. |
| `CMP-11` | Run tests for authz, RLS, redaction, MCP policy. | Eng             | CI tests.  | CI fails on missing critical tests.  |
| `CMP-12` | Dependency scanning configured.                  | Eng             | CI output. | Critical finding triaged.            |
| `CMP-13` | Infrastructure changes reviewed.                 | Ops/Eng         | IaC PRs.   | Secret/IAM changes reviewed.         |
| `CMP-14` | Security launch checklist required before beta.  | Product/Eng/Ops | checklist. | Launch gate signed off.              |

Recommended test categories:

- object authorization tests,
- RLS tests,
- secret redaction tests,
- SSRF URL validation tests,
- hosted MCP policy tests,
- artifact download authz tests,
- webhook signature tests,
- rate limit tests.

## 25. Vendor And Supply Chain

Key vendors likely include:

- auth provider,
- hosting/cloud provider,
- Postgres provider,
- object storage,
- secret manager/KMS,
- Stripe,
- model/AI provider,
- crawling/browser infrastructure,
- logging/monitoring.

Controls:

| ID       | Requirement                                                           | Owner         | Evidence       | Acceptance test                      |
| -------- | --------------------------------------------------------------------- | ------------- | -------------- | ------------------------------------ |
| `VEN-01` | Vendor inventory includes data processed.                             | Ops/Legal     | inventory.     | Each vendor has data category.       |
| `VEN-02` | Production secrets not stored in repo/CI logs.                        | Eng/Ops       | scans.         | Secret scan clean.                   |
| `VEN-03` | Model/vendor data-use terms reviewed before processing customer data. | Product/Legal | review record. | Approved vendor list exists.         |
| `VEN-04` | Dependency lockfiles and package review used.                         | Eng           | lockfiles/CI.  | Unpinned risky deps blocked/triaged. |

## 26. Security UI Requirements

User-facing security UX must make risk clear.

Required UI patterns:

- consent checkboxes before crawling/repo scan/hosted publish,
- secret state panel showing configured/rotated/expires, never value,
- confirmation dialogs for publish/pause/rollback/revoke/apply patch/risky tool actions,
- readiness badges that block hosted publish until `ready_hosted`,
- audit page with sensitive actions,
- request ID visible on errors,
- warning copy for target auth expiration and hosted runtime risks.

## 27. Launch Gates

Do not launch beta until:

- auth works with revocation,
- RLS/ownership checks exist,
- cross-tenant tests pass,
- secrets are encrypted and redacted,
- target auth can rotate/revoke,
- scan verification is non-destructive by default,
- generated artifacts are versioned,
- artifact downloads are authorized,
- hosted runtime can be paused,
- MCP policy gate blocks unsafe actions,
- usage/audit events are recorded,
- billing usage is visible if billing enabled,
- support can trace request IDs,
- incident runbook exists,
- security acceptance tests pass.

**TP-021 follow-up status (2026-06-15):** TP-016 patch packaging/local apply safety is superseded by tested mock-first local patch bundle preview/apply controls. The `patch_apply_safety` gate in the `@khanect/readiness` final release audit now reports `passed`, citing `packages/patches/src/index.ts` (full implementation of all 12 `PatchSafetyErrorCode` paths) and `packages/patches/src/index.test.ts` (14 tests covering path traversal, protected paths, symlink/hardlink escapes, dirty-file detection, checksum mismatches, dry-run, confirmed apply, and no-bypass confirmation). Current repo remains **not release-ready** for external beta/release because hosted runtime isolation/secret/policy/rollback controls are mock/control-plane only; real browser/SSRF sandbox, public security contact/support rota, and formal owner sign-off remain deferred. Do not claim hosted production safety or compliance certification until these gates pass.

## 28. Security Acceptance Criteria

Security/compliance implementation is beta-ready when:

1. All non-public API routes require auth.
2. Object-level authorization blocks cross-tenant access for every resource type.
3. RLS is enabled where feasible and backed by API-level checks.
4. Raw secrets are stored only in secret manager/KMS/Vault.
5. API responses, logs, UI, artifacts, and errors redact secrets.
6. Website/repo/scan/hosted publish flows capture explicit consent.
7. URL crawling blocks SSRF/private network targets by default.
8. Browser verification is non-destructive by default and respects forbidden actions.
9. Target auth wrapper supports scoped access, expiration, rotation, revocation, audit.
10. Hosted MCP publish requires `ready_hosted`.
11. Hosted MCP runtime validates input, scopes, readiness, policy, confirmation, rate limits before target access.
12. Hosted MCP pause/revoke/rollback kill switches work.
13. Artifact downloads require authz and short-lived access.
14. Audit logs cover login, credential changes, scans, artifacts, hosted MCP actions, billing, and sensitive tool calls.
15. Usage events support metering without raw sensitive inputs.
16. Rate limits exist for auth, API, scans, artifacts, and hosted MCP calls.
17. Stripe webhooks verify signatures and process idempotently.
18. Incident response runbook and security contact exist.
19. Vendor/data inventory exists.
20. Secure SDLC checks cover dependencies, authz, redaction, MCP policy, and artifacts.

## 29. Open Questions

1. Which auth provider and token TTL/refresh strategy ships in beta?
2. Which secret manager/KMS provider ships first?
3. Which Postgres/RLS provider is final?
4. Should hosted MCP require OAuth 2.1 immediately or start with scoped integration tokens?
5. Which side effects are completely blocked in beta?
6. What exact rate limits apply per plan?
7. What retention windows apply to transcripts, logs, artifacts, usage, and audit?
8. What model/AI vendors process customer data, and under what terms?
9. Should security contact be email-only or support responsible disclosure page?
10. What compliance scope is expected first: SOC2 Type I readiness, security questionnaire readiness, or internal controls only?
11. Should audit logs be database-enforced append-only in beta?
12. What admin/support tooling is allowed before formal RBAC/workspaces?

## 30. Milestone 1 Website Readiness Target Trust Boundary

This section is target architecture, not operational privacy/compliance evidence. Local analysis and source-derived evidence stay local by default. A future user must explicitly select visible **Upload metadata**, review exact strict-metadata payload summary, and give fresh confirmation for every upload. No default/background upload, remembered consent, organization bypass, or raw-source fallback is permitted.

Allowed target metadata categories are versioned module/profile/assessment/check/gate IDs, normalized outcomes/verdicts, scores, timestamps/durations, tool/browser versions, coarse counts, salted tenant-scoped identifiers (pseudonymous and potentially identifying), evidence digests, and redaction report. Every allowlisted field/value must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks. Prohibited fields are host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, and direct personal data. Unknown fields, redaction uncertainty, or missing consent fail closed and create local rejection evidence without prohibited payload.

Website Readiness is diagnosis-only under [ADR-015](adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md): it emits bounded evidence and customer-agent handoff; customer-controlled AI agent owns repository changes. Website Readiness does not generate/apply patches, execute remediation shell commands, merge, deploy, or create remote PRs. Existing SaaS Action Readiness patch controls remain separate current/history material.

Retention/deletion duration, recipients, region, subprocessors, legal basis, re-identification controls, and signing remain unresolved target-only details. Live verifier secure-temp guarantees and browser/Lighthouse egress architecture are separately deferred in [ADR-016](adr/ADR-016-bounded-public-deployment-verifier-security.md). Do not claim operational privacy controls, legal sufficiency, compliance, certification, full-profile support, production security, or zero side effects until approved and implemented. Authorities: [claims policy](website-readiness/claims-policy.md), [validation contract](website-readiness/validation-contract.md), and [ADR-012](adr/ADR-012-log-retention-and-redaction.md).
