REVISE

Findings:

1. `packages/shared/src/security.ts:57-63` does not typecheck. `cloneJson`/`deepFreeze` accept `JsonValue`, but `AuditLog` is not assignable to `JsonValue` because interface lacks index signature. Step 2 marks targeted tests complete, but quality gate fails for changed shared package. Fix: add audit-specific clone/freeze helpers or widen helpers to serializable objects safely, then rerun typecheck.

Validation run:
- `pnpm --filter @khanect/auth test` ✅
- `pnpm --filter @khanect/shared test` ✅
- `pnpm --filter @khanect/api test` ✅
- `pnpm --filter @khanect/auth typecheck` ✅
- `pnpm --filter @khanect/shared typecheck` ❌
  - `src/security.ts(57,20): error TS2352`
  - `src/security.ts(57,41): error TS2345`
  - `src/security.ts(59,12): error TS2352`
  - `src/security.ts(59,22): error TS2345`
  - `src/security.ts(63,40): error TS2352`
  - `src/security.ts(63,50): error TS2345`
