# Plan Review: Step 3

Verdict: REVISE

## Blockers

1. Artifact fixture path safety missing. Plan says load `.khanect/generated/patches/<artifact_id>.json`, but does not require validating `<artifact_id>` as opaque ID or confining resolved path to patch fixture dir. Add explicit rule/test: reject `/`, `\\`, `..`, empty, extension/path-looking IDs; resolve `<artifact_id>.json` under linked project `artifact_dir/patches`; assert resolved path stays inside that dir; require bundle `artifact_id` equals requested ID. `--yes` must not bypass this.

## Non-blocking improvements

- Add explicit Step 3 checkbox for project-link resolution: read `.khanect/project.json`, use linked repo root/`artifact_dir` for bundle lookup and patch target root, return stable `AUTH_REQUIRED`/project-link error when missing.
- Consider `patch preview --check` behavior or document deferral, because current CLI docs list it.

## What looks good

- Correct target implementation in `packages/cli-core`, with `apps/cli` kept as thin delegate unless tests require changes.
- Safe apply semantics covered: blocked unconfirmed apply, `--dry-run` no-write, `--yes` confirmation only, stable human/JSON errors.
- Test matrix covers success, missing fixture, unsafe bundle, JSON/human output, dry-run, unconfirmed apply, and help output.

## Verification

- Read task `PROMPT.md` and `STATUS.md`.
- Inspected `packages/patches/src/index.ts`, `packages/patches/README.md`, `packages/cli-core/src/index.ts`, CLI tests, app CLI delegate/tests, package manifests, and CLI/security docs patch sections.
