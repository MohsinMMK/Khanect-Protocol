Implemented approved frontend all-pages layout alignment pass.

Changed files:

- `apps/web/src/components/page-frame.tsx` — new shared max-width, header, body, section helper primitives for one x-axis frame.
- `apps/web/src/components/shell-foundation.tsx` — app shell content now uses same `max-w-7xl` canvas under shadcn sidebar inset.
- `apps/web/src/App.tsx` — top-level, placeholder, and guided workflow routes now wrap breadcrumbs + pages in shared `PageFrame`.
- `apps/web/src/routes/pages.tsx` — all route pages now use shared `PageIntro`/`PageBody`; Websites and workflow data controls moved to official shadcn `Checkbox`, `Label`, `Select`, `Textarea`, and `Table` primitives.
- `apps/web/src/index.test.ts` — assertions updated for shared layout frame and official shadcn data controls.
- `packages/ui/src/components/{table,checkbox,select,textarea,label}.tsx` — added via official `pnpm dlx shadcn@latest add table checkbox select textarea label --cwd packages/ui`.

Validation:

- `pnpm dlx shadcn@latest add table checkbox select textarea label --cwd packages/ui` — pass, created 5 official components, no overwrite prompt.
- `. "$HOME/.vite-plus/env" && vp check apps/web packages/ui` — pass.
- `pnpm --dir apps/web test` — pass, 34 tests.
- `pnpm --dir packages/ui test` — pass, 5 tests.
- `. "$HOME/.vite-plus/env" && vp test` — pass, 167 tests.
- `. "$HOME/.vite-plus/env" && vp build` — pass; known >500 kB chunk warning remains.
- Dev route smoke: `/`, `/websites`, `/workflows`, `/workflows/new`, `/scans`, `/artifacts`, `/analytics`, `/audit`, `/settings`, `/health`, `/dev-shell.json` all returned 200.

Notes:

- Full unscoped `vp check` currently fails on pre-existing/untracked `context.md`, `plan.md`, and `research.md` formatting, so validation used scoped frontend check plus full tests/build.
- No direct browser automation tool was available in this worker session; performed route smoke via running Vite dev server and curl.
- `packages/ui/components.json` still preserves `style: "base-luma"` and `baseColor: "olive"`.
