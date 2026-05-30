# Research: Khanect web UI alignment pass

## Summary

Use official shadcn sidebar/dashboard/data-table patterns as implementation base, then apply Linear/Vercel product-UI discipline: one persistent app frame, predictable headers/actions, deliberate alignment, soft structure, muted chrome, dense-but-calm content. Add data controls only where data volume/use-case warrants them: search/filter, sort, column visibility, row selection, row actions, pagination, and URL-backed state.

## Findings

1. **Canonical app frame should be one shared shell** — shadcn official dashboard block uses `SidebarProvider` + `AppSidebar` + `SidebarInset`, with fixed-height header, `SidebarTrigger`, separator, breadcrumb, and content area `flex flex-1 flex-col gap-4 p-4 pt-0`; use this exact frame across all pages/tabs so content starts at same x/y and actions stay predictable. [Source](https://ui.shadcn.com/blocks)
2. **Sidebar should be official, composable, grouped, collapsible** — shadcn sidebar docs define `SidebarHeader`, scrollable `SidebarContent`, `SidebarGroup`, `SidebarMenu`, sticky `SidebarFooter`, `SidebarRail`, `SidebarInset`, active states, icon collapse, and `cmd+b`/`ctrl+b` shortcut. Use it, not custom nav. [Source](https://ui.shadcn.com/docs/components/base/sidebar)
3. **Data tables should stay custom but built from official primitives** — shadcn says every data grid differs; build tables from `Table` + TanStack Table, then add only needed capabilities: row actions via `DropdownMenu`, pagination via `Button`/`Select`, sorting, filtering via `Input`, column visibility via `DropdownMenuCheckboxItem`, row selection via `Checkbox`. [Source](https://ui.shadcn.com/docs/components/base/data-table)
4. **Linear-style alignment means chrome redesign, not page-by-page decoration** — Linear improved sidebar, tabs, headers, and panels to reduce visual noise, maintain alignment, and increase hierarchy/density. They focused on global inverted-L chrome, then stress-tested Inbox, Triage, Issues List, Project, Cycles, Roadmap, Search. Khanect should align shell/header/sidebar first, then page internals. [Source](https://linear.app/now/how-we-redesigned-the-linear-ui)
5. **Premium density comes from muted chrome, not tiny controls** — Linear’s later refresh dims navigation so main content wins, makes tabs compact, reduces icon usage/size, removes unnecessary icon treatments, and softens borders so “structure should be felt not seen.” Use muted inactive nav text/icons, smaller icon presence, subtle borders, and content-first contrast. [Source](https://linear.app/now/behind-the-latest-design-refresh)
6. **Vercel guidelines give pass/fail UI QA rules** — every element should align to grid/baseline/edge/optical center; keyboard must work everywhere; focus rings visible; hit targets ≥24px desktop and 44px mobile; links must be links; empty/error/dense states must be designed; tabular numbers should be used for comparisons; excessive scrollbars are defects. [Source](https://vercel.com/design/guidelines)
7. **Dashboard/data screens need purpose and audience fit** — Linear dashboard guidance: fewer dashboards/pages, clear owner/use-case, match design to purpose, tune density to audience/frequency, provide context beside numbers, use consistent minimal visuals. For Khanect, avoid random cards; each page should answer one operational question. [Source](https://linear.app/now/dashboards-best-practices)

## Principles

- One shell: same sidebar, top header, breadcrumb/action row, content padding, max-width/full-width policy on every route.
- Chrome recedes: sidebar/header muted; main content gets strongest contrast.
- Structure felt: prefer spacing, soft borders, cards, and separators only where relationships need clarity.
- Density premium: compact nav + controls, airy content groups; no cramped tables/cards.
- Predictable actions: primary action top-right; secondary actions grouped; row actions in kebab menu.
- URL-backed state: tabs, filters, pagination, selection context, and expanded panels deep-link where useful.
- Official shadcn only: no third-party UI kits, no custom one-off primitives if shadcn primitive/block exists.

## Component recommendations

- App shell: `SidebarProvider`, `Sidebar`, `SidebarHeader`, `SidebarContent`, `SidebarGroup`, `SidebarMenu`, `SidebarFooter`, `SidebarRail`, `SidebarInset`, `SidebarTrigger`.
- Header: `Breadcrumb`, `Separator`, `Button`, optional `DropdownMenu` for page actions.
- Navigation: grouped `SidebarMenuButton asChild`, `isActive`, nested `SidebarMenuSub`, badges only for meaningful counts.
- Page layout: shared `PageHeader`, `PageSection`, `PageToolbar`, `EmptyState` wrappers using shadcn `Card`, `Separator`, `Skeleton`, `Alert` where needed.
- Data controls: shadcn `Table`, `Input`, `Button`, `Select`, `Checkbox`, `DropdownMenu`, `Badge` with TanStack Table.
- Feedback/states: `Skeleton` matching final layout, `Alert` for recoverable errors, `Dialog`/`AlertDialog` for destructive confirmation, `Toast/Sonner` if already official in project.
- Metrics/cards: `Card` grid with tabular numbers, muted labels, compact trend badges; avoid decorative chart noise.

## Concrete implementation checklist

1. Inventory all pages/tabs; classify as list/table, detail, dashboard, form, settings, empty/onboarding.
2. Create/standardize one app shell using shadcn dashboard/sidebar block structure.
3. Lock shared dimensions: sidebar width, header height, content padding, card radius, border color, section gaps.
4. Replace per-page header variants with one header pattern: breadcrumb/title left, tabs/filter row below or inline, actions right.
5. Align all content to same left edge under header; remove page-specific top padding/margins.
6. Convert nav to official `SidebarGroup` + `SidebarMenu`; set active state consistently.
7. Dim inactive nav/header chrome; keep main content text/card contrast higher.
8. Normalize cards: same radius, border, padding, heading/description spacing, no arbitrary shadows.
9. Normalize tables: shared table wrapper, toolbar, empty state, loading skeleton, pagination position.
10. Add data controls where needed: search/filter, sort headers, column visibility, row selection, row actions, page size.
11. Persist filters/tabs/pagination in URL for share/refresh/back behavior.
12. Add all states: loading, empty, sparse, dense, error, permission/no access.
13. Audit accessibility: semantic links/buttons, visible focus, labels/aria-label for icon buttons, keyboard navigation.
14. Audit responsive: mobile sidebar sheet behavior, 44px touch targets, no horizontal overflow, safe-area padding.
15. Visual QA: screenshot key routes side-by-side; verify same frame x/y, header action positions, table/card starts, and scroll behavior.

## Sources

- Kept: Building Blocks for the Web - shadcn/ui (https://ui.shadcn.com/blocks) — official dashboard/sidebar frame example.
- Kept: Sidebar - shadcn/ui (https://ui.shadcn.com/docs/components/base/sidebar) — official sidebar API/composition/theming.
- Kept: Data Table - shadcn/ui (https://ui.shadcn.com/docs/components/base/data-table) — official table/control implementation guide.
- Kept: Web Interface Guidelines - Vercel (https://vercel.com/design/guidelines) — detailed UI QA rules for alignment, interaction, content, accessibility, performance.
- Kept: How we redesigned the Linear UI (part Ⅱ) (https://linear.app/now/how-we-redesigned-the-linear-ui) — practical chrome/sidebar/header redesign strategy.
- Kept: A calmer interface for a product in motion (https://linear.app/now/behind-the-latest-design-refresh) — current Linear-style density, muted chrome, softer structure.
- Kept: Best practices for designing Linear Dashboards (https://linear.app/now/dashboards-best-practices) — dashboard purpose/audience/context guidance.
- Dropped: shadcn.io blocks (unofficial) — not official shadcn/ui.
- Dropped: shadcn Chinese mirror — duplicate/non-primary source.
- Dropped: Vercel Geist component catalog — useful brand reference, but less actionable than Vercel guidelines for Khanect implementation.
- Dropped: Linear docs conceptual model — product-specific model, not UI alignment guidance.

## Gaps

- No live Khanect screenshots or current route inventory reviewed; final spacing/header specs should be confirmed against existing code/screens.
- “Exact framing/positions” requires design-token decisions in repo: sidebar width, header height, content padding, max-width policy, responsive breakpoints.
- Next step: repo scout pass to map current pages/components, then implement shared shell/layout primitives before per-page polish.
