APPROVE

Plan now satisfies Step 1 gate.

Validated:
- Exact create/modify file list covers new `@khanect/auth`, shared security utilities, API integration/tests, and required docs.
- Dependency changes explicit: `@khanect/auth` depends on `@khanect/shared`; `@khanect/api` depends on `@khanect/auth`; workspace glob already covers `packages/*`.
- Security posture sound for mock-first baseline: no real providers/secrets, auth-derived tenant context, no client-owned tenant trust, denial-by-default, audit/redaction behavior.
- Error-code choice aligned with existing docs: `AUTH_REQUIRED` 401 and `FORBIDDEN` 403.
- Test plan maps to deliverables and includes targeted package tests plus full `pnpm lint && pnpm test && pnpm build` gate.
- Ambiguous production controls deferred instead of invented.

Non-blocking implementation notes:
- New `packages/auth/package.json` must include same required scripts as other workspaces: `build`, `lint`, `test`, `typecheck`; root workspace check enforces this.
- Keep docs precise: label production OAuth/OIDC, RLS, durable audit retention, secret manager/IAM as deferred controls, not implemented controls.
- Avoid widening scope into framework/router selection; current framework-neutral API helpers fit task.
