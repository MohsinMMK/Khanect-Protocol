# Code Review: TP-012 Step 1

Verdict: REVISE

## Findings

### 1. Repository analyzer plan omits ignored/forbidden path handling

Severity: Blocker  
File: `taskplane-tasks/TP-012-url-extraction-repo-analysis-safe-mocks/STATUS.md:100`

`docs/02-trd.md` requires repo analysis to "Do not read ignored or forbidden paths." Current plan says analyzer will inspect caller-supplied fixture file maps only, but does not define ignore/forbidden path filters or tests. If fixture map contains `.env`, `.git/`, `node_modules/`, lock/cache output, or user-forbidden paths, implementation can emit evidence from disallowed files.

Fix: update Step 1 plan to include repo-analysis input contract for ignored/forbidden paths, default blocked dirs/files, redaction for any skipped evidence, and tests proving ignored/forbidden paths are skipped.

### 2. Worker integration input path not concrete enough

Severity: Major  
File: `taskplane-tasks/TP-012-url-extraction-repo-analysis-safe-mocks/STATUS.md:100`

Plan says worker will attach analyzer stage evidence metadata during `url_extracting` and `repo_analyzing`, but existing `MockScanWorker.advance(scanId)` accepts no fixture HTML/file map/options. Plan does not say whether fixtures come from `scan.metadata`, new constructor options, or new `advance` options. Without concrete source, implementation may add hard-coded evidence or unsafe implicit behavior.

Fix: update plan with exact deterministic fixture source/API and tests for worker events/scan progress metadata at both stages.

## Verification

Reviewed:

- `git diff c1ce4e7..HEAD --name-only`
- `git diff c1ce4e7..HEAD`
- `taskplane-tasks/TP-012-url-extraction-repo-analysis-safe-mocks/PROMPT.md`
- `taskplane-tasks/TP-012-url-extraction-repo-analysis-safe-mocks/STATUS.md`
- `packages/analyzers/src/index.ts`
- `packages/analyzers/src/index.test.ts`
- `packages/workers/src/index.ts`
- `packages/workers/src/index.test.ts`
- relevant `docs/02-trd.md` and `docs/09-security-compliance.md` sections

Tests not run; Step 1 only changed planning markdown.
