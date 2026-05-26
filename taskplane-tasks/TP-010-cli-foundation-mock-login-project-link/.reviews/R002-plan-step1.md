APPROVE

Plan now satisfies Step 1 checkpoint.

Good:
- Exact implementation files named: `packages/cli-core/src/index.ts`, `apps/cli/src/index.ts`, package manifests, existing test files.
- Scope matches PROMPT: only CLI app/core plus required docs/status.
- Mock-first boundary explicit. PKCE/device/keychain/remote API deferred, not invented.
- Security posture improved: no raw token, redaction, isolated config home, `0600` best-effort session file perms.
- Tests cover required command behavior, persistence, JSON mode, error codes, no token leakage.
- Docs update plan includes both must-update docs, with prior `docs/09-security-compliance.md` scope concern resolved.

Non-blocking guidance for Step 2:
- If `apps/cli` imports `@khanect/cli-core` at runtime, prefer manifest placement consistent with repo policy but ensure built CLI resolves dependency when packaged.
- Keep JSON error envelope stable: include code/message/nextAction/exitCode where feasible per CLI doc.
- Add temp-dir tests for `KHANECT_CONFIG_HOME` and `--cwd` isolation to avoid home-dir writes.

No blockers.
