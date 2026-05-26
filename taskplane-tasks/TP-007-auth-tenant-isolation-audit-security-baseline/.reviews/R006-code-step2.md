REVISE

Findings:

1. `packages/shared/src/security.ts:5-6,79-81` redaction misses URL query params and camelCase secret field names. Security doc requires redacting URL query params likely containing tokens and form fields named `password/token/secret/key/cookie`; current logic leaves values like `{ callbackUrl: "https://example.com/cb?access_token=abc123", sessionToken: "abc123", csrfToken: "abc123" }` unchanged because neither key regex nor value regex matches. This can leak auth material through audit/error metadata. Fix: treat camelCase/suffix secret keys as secret-like (`sessionToken`, `csrfToken`, etc.) and sanitize/redact URL query params such as `token`, `access_token`, `api_key`, `key`, `secret`, `cookie`. Add tests for both.

Validation run:
- `pnpm --filter @khanect/auth typecheck` ✅
- `pnpm --filter @khanect/shared typecheck` ✅
- `pnpm --filter @khanect/api typecheck` ✅
- `pnpm --filter @khanect/auth test` ✅
- `pnpm --filter @khanect/shared test` ✅
- `pnpm --filter @khanect/api test` ✅
- `pnpm build` ✅
- Manual redaction probe confirms leak: `callbackUrl`, `sessionToken`, `csrfToken` remained unredacted ❌
