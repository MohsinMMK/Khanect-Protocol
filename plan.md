# Implementation Plan

## Goal

Align every web app page to one Linear/Vercel-style layout system: one max width, shared header + grid frame, consistent x-axis tabs, airy premium density, and official shadcn data controls.

## Tasks

1. **Establish shared page frame contract**: Create single layout primitive used by all route pages.
   - File: `apps/web/src/components/page-frame.tsx`
   - Changes: add `PAGE_MAX_WIDTH_CLASS = "max-w-[90rem]"`, `PageFrame`, `PageHeaderBar`, `PageGrid`, `PageSection`, `PageToolbar`, `PageTabsNav` components. Use only existing `@khanect/ui` shadcn primitives (`Tabs`, `TabsList`, `TabsTrigger`, `Card`, `Badge`, `Button`, `Separator`) plus Tailwind semantic tokens. Header: title + short subtitle + primary action. Grid: `grid gap-6 lg:grid-cols-12`. Panels: no nested cards.
   - Acceptance: one exported max-width class exists; all frame pieces use token classes only; no hardcoded color palette; TypeScript compiles.

2. **Apply one max-width shell**: Make app content align on one x-axis.
   - File: `apps/web/src/components/shell-foundation.tsx`
   - Changes: keep sidebar, but wrap `SidebarInset` children in `mx-auto w-full max-w-[90rem]`; normalize padding to `px-4 py-4 md:px-6 lg:px-8`; reduce trigger row to same left edge as content. Keep sidebar accessibility labels and tooltips.
   - Acceptance: browser screenshots show same content left edge on `/`, `/websites`, `/workflows`, `/scans`, `/artifacts`, `/analytics`, `/audit`, `/settings`, and sampled nested routes.

3. **Replace hidden/duplicate route headers with shared header**: Make one visible header per page.
   - File: `apps/web/src/components/shell-foundation.tsx`
   - Changes: either remove `PageHeader` from visible layout or keep as `sr-only` accessibility-only helper; avoid a second visible page title outside `PageFrame`.
   - File: `apps/web/src/App.tsx`
   - Changes: keep breadcrumbs `sr-only` or below frame metadata; placeholder pages use `PageFrame` header instead of separate `PageHeader` + duplicate empty action.
   - Acceptance: each route has one visible `h1`; placeholder routes have one “Back to section” action, not two.

4. **Install missing official shadcn data controls only if absent**: Use generated primitives, not custom controls.
   - File: `packages/ui/src/components/table.tsx`
   - File: `packages/ui/src/components/checkbox.tsx`
   - File: `packages/ui/src/components/select.tsx`
   - Changes: if missing, add via official command `pnpm dlx shadcn@latest add table checkbox select` from repo setup context. Keep generated code in `packages/ui/src/components`. Do not hand-roll equivalents.
   - Acceptance: components import from `@khanect/ui/components/*`; no raw new custom table/select/checkbox primitives added in app code.

5. **Convert `SparseRoute` into shared frame wrapper**: Route bodies get same header, tabs, toolbar, and grid slots.
   - File: `apps/web/src/routes/pages.tsx`
   - Changes: replace `SparseRoute` implementation with `PageFrame` usage. Add `routeTabs` from `shell.routes` or `topLevelRouteCatalog`; render horizontal x-axis tabs directly under header on all top-level routes and guided nested `/workflows/new`. Keep active tab aligned with content grid. If `TabsTrigger` cannot render `Link`, use `Tabs` for visual state plus accessible `Link` children after verifying API.
   - Acceptance: all top-level pages render same horizontal tab row at same x/y alignment; active route indicated; keyboard navigation and links still work.

6. **Refactor Dashboard to frame grid**: Premium first page, less stacked copy.
   - File: `apps/web/src/routes/pages.tsx`
   - Changes: in `DashboardPage`, use `PageFrame` title `Website → output`, primary CTA from `deriveDashboardContinue(progress)`, top grid with main progress panel (`lg:col-span-8`) and compact next-action panel (`lg:col-span-4`). Move glossary and detailed metrics to below-fold/collapsible section. Keep reset demo progress below hero toolbar.
   - Acceptance: dashboard screenshot shows one header, tabs, two-column grid, airy spacing, no duplicate product-story paragraph above fold.

7. **Refactor Websites with official data controls**: Keep CRUD, align table/form.
   - File: `apps/web/src/routes/pages.tsx`
   - Changes: put `Create website` in `PageHeaderBar` action; move `Show archived` into `PageToolbar` using official `Checkbox`; replace desktop raw table markup with shadcn `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`; replace raw `select` controls with official `Select`; keep mobile `WebsiteCard`. Keep `aria-live`, `aria-describedby`, validation, mutations, archive/restore confirmations.
   - Acceptance: create/edit/archive/restore still work; tests still find `Show archived`, `Confirm archive`, `Confirm restore`, `Reset to template`, `Metadata JSON`, `Basics`, `Advanced`; screenshot shows toolbar and table aligned to frame.

8. **Refactor Workflows and guided sample to shared frame**: Same header/tabs, calmer form density.
   - File: `apps/web/src/routes/pages.tsx`
   - Changes: `WorkflowsPage` uses header title `Describe workflow`, CTA `Run checks`; grid places required workflow fields in primary column and review summary in side column. `GuidedWorkflowSamplePage` uses same tabs/header x-axis, title `Review sample`, CTA `Run checks`; close `sample-details` accordion by default; keep sample fields below intro.
   - Acceptance: `/workflows` and `/workflows/new` screenshots share max width and tab axis; fields and review summary remain reachable; `Run checks` route flow intact.

9. **Refactor Checks and Outputs to operational grid**: Summary first, details controlled.
   - File: `apps/web/src/routes/pages.tsx`
   - Changes: `ScansPage` uses top status summary panel + scan states grid/table; keep readiness report as second section. Remove duplicate alert CTA if header already has `View outputs`. `ArtifactsPage` uses route tabs + artifact tabs aligned to frame; top artifact preview in `lg:col-span-8`, local/hosted MCP cards in side/below sections.
   - Acceptance: `/scans` and `/artifacts` screenshots show aligned tabs, one primary CTA, airy panels; scan details and metadata accordions still work.

10. **Refactor Admin pages to same frame and data density**: Analytics, audit, settings consistent.
    - File: `apps/web/src/routes/pages.tsx`
    - Changes: `AnalyticsPage`: metric grid only, remove contradictory empty state when metric cards exist. `AuditPage`: use shadcn table for event list on desktop and cards on mobile; metadata details collapsed. `SettingsPage`: group settings into horizontal `Tabs` or `Accordion` within frame; first group open, launch limits below.
    - Acceptance: admin screenshots share same header/tabs/max-width; audit has table headers; settings no longer renders eight equal cards above fold.

11. **Align model copy only if visible UI still duplicates**: Keep data source stable.
    - File: `apps/web/src/lib/preview-shell.ts`
    - File: `apps/web/src/index.ts`
    - Changes: only shorten route responsibilities, dashboard subtitle, and duplicate action labels if still visible after layout refactor. Update both duplicate sources together. Preserve route ids, labels, hrefs, mock-safe/security meaning.
    - Acceptance: view-model tests pass; no product scope/route names drift.

12. **Update tests for layout invariants and official controls**: Guard new alignment contract.
    - File: `apps/web/src/index.test.ts`
    - Changes: keep existing route stability, CRUD, safety, no-route-creep tests. Add source assertions for `PageFrame`, `PageTabsNav`, `PAGE_MAX_WIDTH_CLASS`, shadcn `Table`, `Checkbox`, `Select` imports if added, one route tab source. Remove assertions that require old dense first-fold copy only when moved below fold.
    - Acceptance: `pnpm --dir apps/web test` passes and fails if shared frame removed.

13. **Run code validation**: Required repo checks.
    - File: none
    - Changes: run `. "$HOME/.vite-plus/env" && vp install`, `vp check`, `vp test`, `vp build`, and `pnpm --dir apps/web test`.
    - Acceptance: all commands pass; failures fixed before visual validation.

14. **Run browser screenshot validation**: Verify alignment visually across routes.
    - File: `validation/layout-screenshots/` (ignored artifact if created)
    - Changes: start `vp dev apps/web`; capture screenshots at `390x844`, `768x1024`, `1440x900` for `/`, `/websites`, `/workflows`, `/workflows/new`, `/scans`, `/artifacts`, `/analytics`, `/audit`, `/settings`, plus placeholders `/websites/new`, `/scans/new`, `/settings/setup`. Use browser/CDP/Playwright manually or add temporary local script only if needed.
    - Acceptance: screenshots confirm one max width, shared header, same x-axis tabs, consistent grid gutters, no duplicated CTAs in first frame, no horizontal overflow, mobile single-column behavior.

15. **Stop/escalate when scope decision needed**: Avoid guessing product/design changes.
    - File: none
    - Changes: stop and ask before adding non-listed routes, changing route labels/IA, changing design preset/tokens, adding non-shadcn UI library, changing CRUD behavior, or enforcing a numeric density budget not provided by user.
    - Acceptance: implementation stays layout-focused and no unapproved architecture/product changes land.

## Files to Modify

- `apps/web/src/components/shell-foundation.tsx` - one max-width shell wrapper, header duplication cleanup, sidebar/content alignment.
- `apps/web/src/App.tsx` - breadcrumbs/placeholder pages use shared frame pattern; duplicate placeholder CTA removed.
- `apps/web/src/routes/pages.tsx` - all page bodies refactored to shared `PageFrame`, same route tabs, grid frame, official data controls, airy density.
- `apps/web/src/lib/preview-shell.ts` - optional copy sync if visible duplicates remain.
- `apps/web/src/index.ts` - optional duplicate model copy sync with `preview-shell.ts`.
- `apps/web/src/index.test.ts` - layout/source guardrails and updated moved-copy assertions.
- `packages/ui/src/components/table.tsx` - official shadcn table if added.
- `packages/ui/src/components/checkbox.tsx` - official shadcn checkbox if added.
- `packages/ui/src/components/select.tsx` - official shadcn select if added.
- `pnpm-lock.yaml` - only if shadcn add changes dependencies.

## New Files

- `apps/web/src/components/page-frame.tsx` - shared page frame, header, tabs nav, grid, toolbar, section primitives.
- `validation/layout-screenshots/` - optional ignored screenshot output folder for visual validation artifacts.

## Dependencies

- Task 1 must happen before Tasks 5-10.
- Tasks 2-3 should happen before route refactors so screenshots measure real shell alignment.
- Task 4 must happen before Websites/Admin data-control conversion in Tasks 7 and 10.
- Task 11 depends on final visible copy after Tasks 5-10.
- Task 12 depends on component names/imports from Tasks 1 and 4.
- Task 14 depends on Tasks 2-13 passing.

## Risks

- `TabsTrigger` navigation API may not support direct TanStack `Link` render. Verify before implementation; fallback must remain accessible and use shadcn styling without custom tab primitive.
- Adding `select`/`checkbox` via shadcn may introduce dependencies or generated style drift. Use official command only; validate `components.json` preset/baseColor contract.
- Existing exact-string tests may fail when dense copy moves or duplicate CTAs disappear. Update tests to protect behavior, not old density.
- Website CRUD form is interactive and accessibility-heavy. Do not sacrifice `aria-live`, `aria-describedby`, validation, focus, or mutation behavior for visual density.
- Browser screenshots are subjective unless reviewer compares against acceptance list. Capture before/after or annotated final set for explicit validation.
- Stop/escalate if design asks conflict: one max-width vs doc-specific widths, top-level sidebar IA vs requested x-axis tabs, official shadcn only vs missing generated components, or adding Playwright to CI.
