# Plan Review — Step 1

Verdict: REVISE

Plan good direction: framework-neutral mock API, storage-backed resources, auth helpers, envelopes, pagination, idempotency, tests, docs. But too vague for Level 3 implementation. Needs sharper endpoint/security contract before coding.

Blockers:

1. Endpoint coverage not explicit. Docs require at least:
   - `GET/POST/PATCH /projects`, `GET /projects/{id}`
   - `GET/POST/PATCH /websites`, `GET /websites/{id}`, `GET /websites/{id}/status`
   - `GET/POST /websites/{id}/repositories`, `GET/PATCH /repositories/{id}`, `POST /repositories/{id}/fingerprint`
   - `GET/POST /websites/{id}/workflows`, `GET/PATCH/DELETE /workflows/{id}`
   Plan says “routes/services” but does not say which operations included vs deferred. Add exact included/deferred list to STATUS.

2. Relationship authorization missing. Plan must require parent-child checks:
   - website project belongs to authenticated owner
   - repository website exists and belongs to owner
   - workflow website exists and belongs to owner
   - PATCH/fingerprint/delete cannot move resource across owner/project/website
   Storage owner filter alone not enough for ID consistency.

3. Idempotency semantics underspecified. Add scope/key behavior: mutation + authenticated user + path/body fingerprint; same key/body returns cached response; same key/different body returns `409` conflict. In-memory only ok. TTL deferral ok.

4. Validation/error contract too broad. Add planned error envelope fields/status mapping for auth, not found/inaccessible, validation, conflict. Current auth helper envelope differs from docs; plan must say resources normalize errors consistently.

5. Docs update scope not concrete. Add note to document implemented mock/in-process API and explicitly mark real HTTP adapter, reachability validation, DB-backed idempotency, workspace RBAC as deferred.

Required revision: update STATUS Step 1 plan with exact operation list, relationship checks, idempotency contract, error envelope mapping, and docs/deferred scope. Then request plan review again.
