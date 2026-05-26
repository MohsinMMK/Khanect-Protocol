REVISE

Findings:

1. `packages/shared/src/security.ts:55-62` audit sink not append-only snapshot. Stored event frozen shallow only; `metadata` remains mutable through returned event or `list()[0].metadata`. Caller can alter stored audit after write. Violates Step 2 "append-only audit sink" and security doc LOG-05. Fix: deep clone + deep freeze event/metadata on write; return cloned readonly snapshot from `write()`/`list()`. Add mutation test.

2. `packages/shared/src/security.ts:5` redaction misses documented generic `key` field names. Security doc says redact form fields named `password/token/secret/key/cookie`; current pattern catches `apiKey` but not `key`, `privateKey`, `access_key`. Non-secret-looking key values can leak. Fix pattern to cover key variants, with tests for `key`, `privateKey`, `access_key`.

3. `packages/auth/src/index.ts:143-150` unknown auth errors return HTTP 500 with code `FORBIDDEN`. Envelope contradicts status and can misclassify server bugs as authz denials. Fix with explicit internal error code/type, or rethrow unknown errors so API layer maps 500 correctly. Add test.

Validation run:
- `pnpm --filter @khanect/auth test` ✅
- `pnpm --filter @khanect/shared test` ✅
- `pnpm --filter @khanect/api test` ✅
- `pnpm --filter @khanect/auth typecheck` ✅
- `pnpm --filter @khanect/shared typecheck` ✅
- `pnpm --filter @khanect/api typecheck` ✅
- `pnpm build` ✅
