# Workspace Standards

Khanect foundation is mock-first until feature tasks add real provider behavior.

## Scripts

Each app and package exposes:

- `lint` — TypeScript no-emit check.
- `typecheck` — TypeScript no-emit check.
- `test` — source-based `tsx --test src/**/*.test.ts` smoke tests.
- `build` — TypeScript emit to `dist/`.

Root scripts compose workspaces through `scripts/run-workspaces.mjs`.

## Mock-first rules

- No real secrets in source, tests, config, fixtures, logs, or docs.
- No network calls in smoke tests.
- External services remain descriptors/adapters until owning tasks add mocked behavior.
- Readiness/status language follows roadmap vocabulary: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.

## Paths

- `apps/web` is canonical dashboard/web UI path.
- `packages/shared` is canonical shared contracts/types path.
- Legacy docs wording such as dashboard/contracts maps to these canonical downstream paths.
