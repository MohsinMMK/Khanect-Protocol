# Code Review: TP-012 Step 2

Verdict: REVISE

## Findings

1. `packages/analyzers/src/index.ts:114-115,243-254` — SSRF guard misses IPv6 private/link-local/ULA hosts. `http://[fc00::1]/`, `http://[fd00::1]/`, `http://[fe80::1]/`, and IPv4-mapped private forms pass `parseSafeUrl` because `PRIVATE_HOST_RE` only covers IPv4, localhost, metadata IPv4, and loopback IPv6. Step requires SSRF guardrails. Add IPv6 private/link-local/loopback coverage and tests for start URLs + links.

2. `packages/analyzers/src/index.ts:275-282,403-410` — form/query redaction only checks secret-like keys, not secret-like values. Non-secret field names can still leak fixture secrets in `valuePreview` (`<input name="company" value="secret-canary">` returns `secret-canary`), and URL params like `?q=token=secret-canary` stay visible. Task requires redaction and no secret snippets from HTML/form evidence. Add value-pattern redaction helper and tests for secret-like values under benign keys.

## Verification

Ran:

- `git diff 5e853a7..HEAD --name-only`
- `git diff 5e853a7..HEAD`
- `pnpm --filter @khanect/analyzers test`
- `pnpm --filter @khanect/workers test`
- `pnpm --filter @khanect/analyzers build`
- `pnpm --filter @khanect/workers build`

All targeted tests/builds pass, but safety/redaction gaps remain.
