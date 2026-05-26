# @khanect/auth

Mock-first auth, tenant context, and authorization helpers for local Khanect Protocol development.

- Parses deterministic `Authorization: Bearer mock_<user>` sessions.
- Derives tenant context from trusted session/user records, not request bodies.
- Uses documented `AUTH_REQUIRED` and `FORBIDDEN` error codes.
- Emits redacted audit metadata only; no real auth provider calls or secrets.
