REVISE

Blocker:
- `packages/cli-core/src/index.ts:269-283` ignores `--cwd` when deriving project link repo metadata. `resolvePaths()` writes `.khanect/project.json` under `--cwd`, but `repoRoot`/`repo_fingerprint`/`framework` use original process cwd unless `--repo-root` also supplied. Global `--cwd <path>` spec says use another project directory, and Step 2 requires config/project path handling. Fix by resolving command cwd once, using it for project path and default repo root/framework/fingerprint.
  - Evidence: `khanect project link --website web_123 --cwd "$tmp" --json` wrote file under `$tmp/.khanect/project.json`, but output/project data used current repo as `Repo` and `framework: "unknown"` even when `$tmp` path contained `vite`.

Validation run:
- `pnpm --filter @khanect/cli-core test` ✅
- `pnpm --filter @khanect/cli test` ✅
- `pnpm --filter @khanect/cli build` ✅

Non-blocking:
- JSON redaction over-redacts local paths in `data.wrote` when temp/path segments look token-like before `.khanect`; machine output may lose exact path. Consider narrower token regex or avoid redacting non-secret filesystem paths.
