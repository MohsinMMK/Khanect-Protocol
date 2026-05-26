APPROVE

R001 blockers resolved.

Checks:
- File-scope drift addressed by PROMPT amendment: existing workspace is `packages/generators`, implementation under `packages/generators/src/openapi.ts` acceptable.
- Dependency plan explicit for `packages/artifacts`, `packages/generators`, and `apps/api` package imports.
- Tenant isolation plan concrete: list uses `requireScan(context, scanId)`; artifact routes load metadata then require owning scan before return. Cross-tenant 404 behavior preserved.
- Registry lifecycle clear: per-`KhanectResourceApi` injected `artifactRegistry?: ArtifactRegistry`, default new instance, no module-global mutable registry.
- Tests planned for schema generation, metadata, immutability, and API retrieval.
- Docs planned for required `docs/05-api-auth-openapi.md` and `docs/08-data-model.md` updates.

Proceed Step 2.
