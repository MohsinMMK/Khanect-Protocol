# Code Review: TP-006 Step 2

Verdict: REVISE

## Findings

### 1. Cross-tenant `create` can overwrite existing records by ID

Severity: Blocker  
File: `packages/storage/src/memory-store.ts`

`create()` validates only new record visibility, then writes with `Map#set`. If tenant B submits same ID as tenant A but with B owner/project fields, store overwrites A record. Tenant isolation broken; mock persistence can lose or replace other tenant data.

Fix: before insert, check table for existing ID. If exists, throw conflict error regardless visibility. Add test where tenant A creates record, tenant B creates same ID with own owner/project, A record remains unchanged and B create fails.

### 2. Cross-tenant `delete` returns `false`, not `TenantAccessError`

Severity: Major  
File: `packages/storage/src/memory-store.ts`

Approved Step 2 plan says mutating cross-tenant attempts throw `TenantAccessError`. `delete()` calls `get()`, hidden cross-tenant record becomes `undefined`, then returns `false`. Cross-tenant delete attempt is silently treated as absent.

Fix: inspect raw record by ID before visibility filtering. If raw record exists but not visible, throw `TenantAccessError`; if no raw record, return `false`. Add explicit test.

## Verification

Ran:

- `pnpm --filter @khanect/shared test`
- `pnpm --filter @khanect/storage test`
- `pnpm --filter @khanect/shared lint`
- `pnpm --filter @khanect/storage lint`

All passed, but tests miss blockers above.
