REVISE

Findings:
- Blocking: `docs/05-api-auth-openapi.md:1267-1286` blocked publish docs still not align with implemented API. Sample includes combined `details.plan`, `details.required`, and `next_action`; implementation returns only `{ error: { code, message, details, retryable }, request_id }`, with one failure detail at time: `{ readiness }`, `{ scopes }`, or `{ plan_id }` (`apps/api/src/resources.ts:539-541`, `apps/api/src/resources.ts:803-804`). Text also says package policy gate / `publish_allowed_policy`, but no publish policy check exists in implementation. Fix doc to actual contract or implement documented gate.

Checks:
- Ran `git diff b24d1ef..HEAD --name-only`.
- Ran `git diff b24d1ef..HEAD`.
- Read PROMPT, STATUS, changed API docs, and relevant API implementation.

Validation:
- Not run. Step 4 delta docs/status only; finding is contract/documentation mismatch.
