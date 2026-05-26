APPROVE

Plan adequate for Step 2.

Good:
- Exact source/test/package files named for implementation.
- Command surface matches task: entrypoint, parser/grammar, config paths, JSON/human output, auth, project link/unlink.
- Mock-first boundary clear; production PKCE/keychain/remote API deferred.
- Security constraints sufficient: no real tokens, redaction, no raw token output, best-effort `0600` session file perms.
- Tests cover command behavior, persistence isolation, JSON/errors, unsupported commands, exit codes, secret handling.
- Targeted package tests planned for both `@khanect/cli-core` and `@khanect/cli`.

Non-blocking guidance:
- Put `@khanect/cli-core` in `apps/cli/package.json` dependency section required by repo packaging/runtime, not only dev-only if CLI imports it at runtime.
- Keep config writes isolated with `KHANECT_CONFIG_HOME` and/or `--cwd`; tests must never touch real home.
- Preserve stable JSON error envelope if docs specify fields: `code`, `message`, `nextAction`, `exitCode`.
- Do docs in Step 4, but avoid implementation choices that would force edits outside task file scope.

No blockers.
