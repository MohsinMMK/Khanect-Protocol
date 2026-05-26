# Plan Review: Step 1

Verdict: REVISE

## Blockers

1. Target-file conflict model missing. Plan says checksum validation, but not whether checksums cover bundle payload only or existing target files. Docs require apply stop on conflicts and not overwrite changed files silently. Add explicit manifest/preflight rule: each modify must include expected existing SHA-256 or declared create-only; validate all touched files before any write; block dirty/mismatched/missing/unexpected existing targets; `--yes` cannot bypass.

2. Apply atomicity/failure-safety not concrete enough. Plan should state two-phase apply: validate full bundle, canonicalize all paths, build write plan, run all safety/conflict checks, then write. Tests should prove unsafe later entry causes zero writes, not partial writes.

3. New workspace dependency lacks lock/install scope. Plan adds `@khanect/patches` to `packages/cli-core/package.json`, but not `pnpm-lock.yaml` update or local install step needed for module resolution. Add lockfile to file scope/amendment and validation plan, or choose design avoiding new dependency.

## Non-blocking improvements

- Define exact payload policy: max text payload size, binary rejection/allowlist, supported operations (`create`/`modify`; deletes rejected/deferred).
- Include local apply-log decision: implement `.khanect/generated/patches/apply-log...` or explicitly defer/update docs, since current CLI docs mention local log.
- Add help command coverage so `khanect --help` lists `patch preview` and `patch apply`.

## What looks good

- Correctly moves CLI routing to `packages/cli-core`; `apps/cli` is thin delegate.
- Deferred scope is explicit and mock-first.
- Docs/backlog/context closure gated on passing tests, as required.
