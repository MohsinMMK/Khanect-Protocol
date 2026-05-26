REVISE

Plan materially improved, but still not safe to implement.

Blockers:
- Exact file list incomplete. `apps/api` will import/use new auth helpers, so `apps/api/package.json` likely needs `@khanect/auth` workspace dependency. Add explicit modify item or state API helpers avoid package import.
- Must-update docs incomplete. PROMPT requires `docs/05-api-auth-openapi.md`; STATUS file list omits it. Add to files-to-modify and doc plan.
- Error-code plan conflicts current API contract. Docs define `AUTH_REQUIRED` 401 and `FORBIDDEN` 403; plan introduces `AUTHZ_DENIED`. Use existing documented code or explicitly plan doc update with compatibility rationale.
- Package dependency plan vague. New `packages/auth` likely depends on `@khanect/shared`; `apps/api` likely depends on `@khanect/auth`. Record dependency/package.json changes concretely before implementation.

Non-blocking improvements:
- Mark Step 1 checklist items complete once STATUS updated for resubmission.
- Include exact targeted commands: `pnpm --filter @khanect/auth test`, `pnpm --filter @khanect/shared test`, `pnpm --filter @khanect/api test`, plus full gate.

Fix: update STATUS.md Step 1 with missing files, dependency changes, documented error-code choice, docs update plan. Resubmit.
