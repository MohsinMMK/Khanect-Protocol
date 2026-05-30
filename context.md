# Code Context

## Files Retrieved

1. `apps/web/src/App.tsx` (lines 1-240, 241-419) - router, shell layout, breadcrumbs, top-level vs placeholder route wiring.
2. `apps/web/src/components/shell-foundation.tsx` (lines 1-199, 200-359) - shared app shell, sidebar nav, page/action/status/metric/empty primitives.
3. `apps/web/src/routes/pages.tsx` (lines 1-320, 468-1227, 1236-1919) - all page bodies, local route wrapper, website form/table/cards, workflow/check/output/admin layouts.
4. `apps/web/src/routes/catalog.ts` (lines 1-120) - route catalog for top-level and nested/placeholder routes.
5. `apps/web/src/lib/preview-shell.ts` (lines 1-260) - fixture-backed route labels, dashboard copy, workflow/check/output/admin data consumed by pages.
6. `apps/web/src/lib/websites-adapter.ts` (lines 1-139) - website record/input types and in-memory CRUD used by Websites page.
7. `packages/ui/src/index.ts` (lines 1-200) - UI semantic types/helpers: button variants, status tones, view-model builders.
8. `packages/ui/src/components/tabs.tsx` (lines 1-70) - current shadcn/base-ui tabs styling, default pill + line variant.
9. `packages/ui/src/components/card.tsx` (lines 1-75) - current Card primitives and large rounded/shadow defaults.
10. `packages/ui/src/components/input.tsx` (lines 1-25) - current Input primitive.
11. `packages/ui/src/components/button.tsx` (lines 1-57) - current Button variants/sizes.
12. `packages/ui/src/styles/globals.css` (lines 1-151) - design tokens, fonts, radius scale, app source scanning.
13. `packages/ui/components.json` (lines 1-24) - shadcn config: base-luma, olive, hugeicons, aliases.

## Key Code

### Router + page flow

`apps/web/src/App.tsx`:

```tsx
function ShellLayout() {
  const location = useLocation();
  const { data, isError, isLoading } = useControlShellQuery();
  const activeRoute = resolveShellRouteId(location.pathname, data.routes);

  return (
    <AppShell ... routes={data.routes} activeRoute={activeRoute}>
      {isLoading ? <LoadingState /> : null}
      {isError ? <ErrorState /> : <Outlet />}
    </AppShell>
  );
}
```

Top-level routes call `TopLevelRoutePage routeId=...` then `RoutePage`. Nested routes mostly call `PlaceholderRoutePage`; `/workflows/new` calls `GuidedWorkflowSamplePage`. See `apps/web/src/App.tsx` lines 276-400.

### Current shared layout primitives

`apps/web/src/components/shell-foundation.tsx`:

```tsx
export function AppShell(...) {
  return (
    <SidebarProvider defaultOpen={true} style={{ "--sidebar-width": "18rem" } as CSSProperties}>
      <Sidebar ...><SidebarNav ... /></Sidebar>
      <SidebarInset id="main-content" className="min-w-0 p-4 lg:p-6">
        <div className="mb-4 flex items-center"><SidebarTrigger ... /></div>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
```

`PageHeader` exists but returns `sr-only` header. Visible page header comes from local `SparseRoute` in `pages.tsx`, not shared.

### Current page wrapper needing consolidation

`apps/web/src/routes/pages.tsx` lines 116-153:

```tsx
function SparseRoute({ title, action, actionSlot, children }) {
  return (
    <>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        ...{" "}
        <h1 id="page-title" className="font-heading text-3xl ... md:text-4xl">
          {title}
        </h1>{" "}
        ...
        {actionSlot ?? (action ? <ActionControl action={action} /> : null)}
      </header>
      <div className="mt-6 space-y-6 pb-10">{children}</div>
    </>
  );
}
```

This is best extraction point for one max-width, header+grid, shared x-axis alignment.

### Pages needing alignment

`RoutePage` switch at `apps/web/src/routes/pages.tsx` lines 155-174 maps:

- Dashboard: lines 177-284. Mixed story card, onboarding/glossary grid, collapsible metrics. Uses `CardHeader/CardContent` without enclosing `Card` in first section.
- Websites: lines 468-1032. Heaviest page. Has form tabs, raw `select`, raw `textarea`, raw checkbox labels, mobile cards, desktop native table, include-archived filter.
- Guided workflow sample: lines 1182-1235. Separate nested page, same `SparseRoute`, activation checklist, accordion.
- Workflows: lines 1236-1355. Static read-only workflow fields; raw `textarea` cards.
- Scans: lines 1357-1468 + `ReadinessReportSection` 1470-1561. Card grid + accordion report.
- Artifacts: lines 1563-1741. Uses `Tabs` for output types, two collapsible MCP panels.
- Analytics: lines 1743-1791. Metric card grid + empty state.
- Audit: lines 1793-1838. Event card grid + empty state.
- Settings: lines 1840-1919. Setup card grid + checklist/launch limits.

### Tables/forms/filter controls

Current controls live mostly inside `WebsitesPage`:

- State/query/mutations lines 468-522.
- Include archived checkbox filter lines 629-649.
- Form lines 655-854: Tabs, Input, raw `select`, raw checkbox, raw `textarea`, reset actions.
- Desktop table lines 891-943 plus `WebsiteTableRow` lines 1151-1180.
- Mobile card list `WebsiteCard` lines 1103-1149.
  No shared `Table`, `Select`, `Checkbox`, `Textarea`, `Label`, `DataTable`, or `Toolbar` component exists in `packages/ui/src/components` currently.

### UI primitives available

`packages/ui/src/components`: accordion, alert, badge, breadcrumb, button, card, collapsible, dropdown-menu, empty, hover-card, input, progress, separator, sheet, sidebar, skeleton, sonner, tabs, tooltip.
Important: official shadcn only per user choice. Missing likely official shadcn adds: `table`, `select`, `checkbox`, `textarea`, `label` (maybe `scroll-area` if table overflow desired).

### Tabs current shape

`packages/ui/src/components/tabs.tsx` lines 8-21, 24-41, 44-61:

- `Tabs` flex column with gap.
- `TabsList` `inline-flex w-fit ... rounded-full p-1`, `variant="line"` exists.
- `TabsTrigger` supports line underline via `after` and active state.
  For “same x-axis tabs”, likely standardize one TabsList variant/class across Website form and Artifacts output tabs.

## Architecture

- `createPreviewShell()` (`apps/web/src/lib/preview-shell.ts`) is source of route labels/copy/mock records. `controlFixtures.shell` seeds React Query and website adapter.
- `App.tsx` builds TanStack Router. Root route renders `ShellLayout`; `ShellLayout` fetches mock-safe shell data and wraps `Outlet` in `AppShell`.
- `AppShell` supplies sidebar navigation and main inset only. It does not enforce content max width, page header placement, section grid, or page tabs.
- `pages.tsx` owns all actual visible page layouts. Most pages repeat `section className="rounded-2xl bg-muted/30 p-5"`, card grids, section headings, `max-w-3xl`, `mt-5`, `space-y-*`.
- `packages/ui` provides low-level shadcn/base-ui primitives and semantic helpers. App imports components by subpath (`@khanect/ui/components/...`), so new official shadcn primitives should live under `packages/ui/src/components/*` and be imported directly.

## Start Here

Start at `apps/web/src/routes/pages.tsx`. It contains visible layout for all pages and largest drift. Extract/replace `SparseRoute` first, then align page sections/cards/forms/tables around that shared structure. Next open `apps/web/src/components/shell-foundation.tsx` to decide whether new layout primitives belong there or in a new app-local file.

## Likely Files To Change

1. `apps/web/src/routes/pages.tsx` - main alignment pass across all page bodies, tabs, website table/form/filter controls.
2. `apps/web/src/components/shell-foundation.tsx` - add/refine `PageFrame`, visible `PageHeader`, `SectionPanel`, `SectionHeader`, data toolbar/status primitives, max-width container inside `AppShell` or child wrapper.
3. `packages/ui/src/components/table.tsx` - add official shadcn table if replacing native table.
4. `packages/ui/src/components/select.tsx` - add official shadcn select if replacing raw `select`.
5. `packages/ui/src/components/checkbox.tsx` - add official shadcn checkbox if replacing raw checkboxes.
6. `packages/ui/src/components/textarea.tsx` - add official shadcn textarea for metadata/workflow fields.
7. `packages/ui/src/components/label.tsx` - add official shadcn label for consistent form labels.
8. `packages/ui/src/components/tabs.tsx` - possibly adjust default/line variant or class usage to get same x-axis tabs.
9. `packages/ui/src/components/card.tsx` - risk area if changing global card density/radius; many pages/cards depend on current large rounded/shadow defaults.
10. `apps/web/src/App.tsx` - only if moving breadcrumbs/header/max-width handling out of pages or improving placeholder route alignment.
11. `apps/web/src/routes/catalog.ts` - likely no visual change, but useful route inventory.

## Constraints / Risks

- User specified all app pages, Linear/Vercel style, official shadcn only, one max width, header+grid, same x-axis tabs, airy premium density, add data controls, one layout pass.
- No edits done in scout pass.
- `PageHeader` is currently `sr-only`; visible header duplication/ARIA `page-title` IDs may break if adding another visible header without removing old one.
- Native table/form controls in `WebsitesPage` create visual drift. Replacing with shadcn primitives can affect accessibility, form value wiring, and tests.
- `packages/ui` uses Base UI-backed shadcn components, not Radix defaults. New official shadcn adds must match repo pattern/config (`components.json`: base-luma, olive, hugeicons, aliases).
- Changing `Card`, `Button`, `Input`, or `Tabs` globally can alter many screens and package tests. Prefer app-level composition/classes unless global design token change intended.
- `SparseRoute` local wrapper is used by top-level pages and `GuidedWorkflowSamplePage`; placeholder routes use `PageHeader` + `Empty`. Align both paths.
- Data comes from fixtures/adapters only; avoid backend assumptions.
- Validation after implementation should include `vp check`, `vp test`, `vp build`, plus `pnpm --dir apps/web test` and `pnpm --dir packages/ui test` if UI touched.
