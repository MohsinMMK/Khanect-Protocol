---
name: Khanect Protocol
description: Agent-ready SaaS platform design system using Google DESIGN.md structure and shadcn semantic tokens.
preset:
  provider: shadcn
  code: b7qSYDHIyh
  url: https://ui.shadcn.com/create?preset=b7qSYDHIyh
  version: b
  style: base-luma
  baseColor: olive
  theme: olive
  chartColor: olive
  iconLibrary: hugeicons
  font: outfit
  fontHeading: instrument-sans
  radius: default
  menuColor: inverted-translucent
  menuAccent: subtle
implementation:
  componentBase: base
  cssVariables: true
  tailwind: v4
  cssEntry: src/index.css
  componentsConfig: components.json
colors:
  background: "#FFFFFF"
  foreground: "#0C0C09"
  card: "#FFFFFF"
  cardForeground: "#0C0C09"
  popover: "#FFFFFF"
  popoverForeground: "#0C0C09"
  primary: "#1D1D16"
  primaryForeground: "#FBFBF9"
  secondary: "#F4F4F0"
  secondaryForeground: "#1D1D16"
  muted: "#F4F4F0"
  mutedForeground: "#7C7C67"
  accent: "#F4F4F0"
  accentForeground: "#1D1D16"
  destructive: "#E7000B"
  border: "#E8E8E3"
  input: "#E8E8E3"
  ring: "#ABAB9C"
  chart1: "#D8D8D0"
  chart2: "#7C7C67"
  chart3: "#5B5B4B"
  chart4: "#474739"
  chart5: "#2B2B22"
  sidebar: "#FBFBF9"
  sidebarForeground: "#0C0C09"
  sidebarPrimary: "#1D1D16"
  sidebarPrimaryForeground: "#FBFBF9"
  sidebarAccent: "#F4F4F0"
  sidebarAccentForeground: "#1D1D16"
  sidebarBorder: "#E8E8E3"
  sidebarRing: "#ABAB9C"
typography:
  body:
    fontFamily: "Outfit Variable"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5"
    letterSpacing: "0px"
  body-sm:
    fontFamily: "Outfit Variable"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.4286"
    letterSpacing: "0px"
  label:
    fontFamily: "Outfit Variable"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1.3333"
    letterSpacing: "0px"
  heading:
    fontFamily: "Instrument Sans Variable"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "1.25"
    letterSpacing: "0px"
  heading-sm:
    fontFamily: "Instrument Sans Variable"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.3333"
    letterSpacing: "0px"
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
  xl: "0.875rem"
  2xl: "1.125rem"
  3xl: "1.375rem"
  4xl: "1.625rem"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  app-shell:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
  sidebar:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.sidebarForeground}"
    rounded: "{rounded.lg}"
  sidebar-item-active:
    backgroundColor: "{colors.sidebarAccent}"
    textColor: "{colors.sidebarAccentForeground}"
    rounded: "{rounded.md}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.cardForeground}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primaryForeground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
    typography: "{typography.body-sm}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondaryForeground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
    typography: "{typography.body-sm}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.primaryForeground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
    typography: "{typography.body-sm}"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  badge-muted:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs}"
    typography: "{typography.label}"
  muted-text:
    backgroundColor: "{colors.mutedForeground}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
  accent-surface:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accentForeground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  border-swatch:
    backgroundColor: "{colors.border}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs}"
  input-swatch:
    backgroundColor: "{colors.input}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs}"
  ring-swatch:
    backgroundColor: "{colors.ring}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
    padding: "{spacing.xs}"
  chart-series-1:
    backgroundColor: "{colors.chart1}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
  chart-series-2:
    backgroundColor: "{colors.chart2}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
  chart-series-3:
    backgroundColor: "{colors.chart3}"
    textColor: "{colors.primaryForeground}"
    rounded: "{rounded.sm}"
  chart-series-4:
    backgroundColor: "{colors.chart4}"
    textColor: "{colors.primaryForeground}"
    rounded: "{rounded.sm}"
  chart-series-5:
    backgroundColor: "{colors.chart5}"
    textColor: "{colors.primaryForeground}"
    rounded: "{rounded.sm}"
  sidebar-primary-action:
    backgroundColor: "{colors.sidebarPrimary}"
    textColor: "{colors.sidebarPrimaryForeground}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  sidebar-border-swatch:
    backgroundColor: "{colors.sidebarBorder}"
    textColor: "{colors.sidebarForeground}"
    rounded: "{rounded.sm}"
  sidebar-ring-swatch:
    backgroundColor: "{colors.sidebarRing}"
    textColor: "{colors.sidebarForeground}"
    rounded: "{rounded.sm}"
  popover:
    backgroundColor: "{colors.popover}"
    textColor: "{colors.popoverForeground}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
tokens:
  light:
    background: "oklch(1 0 0)"
    foreground: "oklch(0.153 0.006 107.1)"
    card: "oklch(1 0 0)"
    cardForeground: "oklch(0.153 0.006 107.1)"
    popover: "oklch(1 0 0)"
    popoverForeground: "oklch(0.153 0.006 107.1)"
    primary: "oklch(0.228 0.013 107.4)"
    primaryForeground: "oklch(0.988 0.003 106.5)"
    secondary: "oklch(0.966 0.005 106.5)"
    secondaryForeground: "oklch(0.228 0.013 107.4)"
    muted: "oklch(0.966 0.005 106.5)"
    mutedForeground: "oklch(0.58 0.031 107.3)"
    accent: "oklch(0.966 0.005 106.5)"
    accentForeground: "oklch(0.228 0.013 107.4)"
    destructive: "oklch(0.577 0.245 27.325)"
    border: "oklch(0.93 0.007 106.5)"
    input: "oklch(0.93 0.007 106.5)"
    ring: "oklch(0.737 0.021 106.9)"
    chart1: "oklch(0.88 0.011 106.6)"
    chart2: "oklch(0.58 0.031 107.3)"
    chart3: "oklch(0.466 0.025 107.3)"
    chart4: "oklch(0.394 0.023 107.4)"
    chart5: "oklch(0.286 0.016 107.4)"
    radius: "0.625rem"
    sidebar: "oklch(0.988 0.003 106.5)"
    sidebarForeground: "oklch(0.153 0.006 107.1)"
    sidebarPrimary: "oklch(0.228 0.013 107.4)"
    sidebarPrimaryForeground: "oklch(0.988 0.003 106.5)"
    sidebarAccent: "oklch(0.966 0.005 106.5)"
    sidebarAccentForeground: "oklch(0.228 0.013 107.4)"
    sidebarBorder: "oklch(0.93 0.007 106.5)"
    sidebarRing: "oklch(0.737 0.021 106.9)"
  dark:
    background: "oklch(0.153 0.006 107.1)"
    foreground: "oklch(0.988 0.003 106.5)"
    card: "oklch(0.228 0.013 107.4)"
    cardForeground: "oklch(0.988 0.003 106.5)"
    popover: "oklch(0.228 0.013 107.4)"
    popoverForeground: "oklch(0.988 0.003 106.5)"
    primary: "oklch(0.93 0.007 106.5)"
    primaryForeground: "oklch(0.228 0.013 107.4)"
    secondary: "oklch(0.286 0.016 107.4)"
    secondaryForeground: "oklch(0.988 0.003 106.5)"
    muted: "oklch(0.286 0.016 107.4)"
    mutedForeground: "oklch(0.737 0.021 106.9)"
    accent: "oklch(0.286 0.016 107.4)"
    accentForeground: "oklch(0.988 0.003 106.5)"
    destructive: "oklch(0.704 0.191 22.216)"
    border: "oklch(1 0 0 / 10%)"
    input: "oklch(1 0 0 / 15%)"
    ring: "oklch(0.58 0.031 107.3)"
    chart1: "oklch(0.88 0.011 106.6)"
    chart2: "oklch(0.58 0.031 107.3)"
    chart3: "oklch(0.466 0.025 107.3)"
    chart4: "oklch(0.394 0.023 107.4)"
    chart5: "oklch(0.286 0.016 107.4)"
    sidebar: "oklch(0.228 0.013 107.4)"
    sidebarForeground: "oklch(0.988 0.003 106.5)"
    sidebarPrimary: "oklch(0.488 0.243 264.376)"
    sidebarPrimaryForeground: "oklch(0.988 0.003 106.5)"
    sidebarAccent: "oklch(0.286 0.016 107.4)"
    sidebarAccentForeground: "oklch(0.988 0.003 106.5)"
    sidebarBorder: "oklch(1 0 0 / 10%)"
    sidebarRing: "oklch(0.58 0.031 107.3)"
---

# Khanect Protocol Design System

## Overview

Khanect Protocol uses a shadcn-compatible design system based on preset `b7qSYDHIyh`. The system follows Google `DESIGN.md` structure for documentation while treating shadcn CSS variables as the implementation contract.

The product should feel like a precise SaaS infrastructure tool: spacious, calm, technical, and trustworthy. The visual system is neutral olive, black, white, and soft translucent navigation. Color is used to define hierarchy, state, and data visualization, not decorative noise.

This file is the root design contract. It documents how agents and engineers should create UI that matches the selected shadcn preset without applying the preset automatically.

## Design Principles

- **Semantic tokens first:** components must use shadcn semantic tokens, not hard-coded palette names.
- **Evidence over decoration:** reports, dashboards, and generated artifacts should prioritize readable evidence and clear status.
- **Spacious technical density:** layouts should have breathing room while still exposing commands, schemas, logs, tables, and statuses.
- **Muted navigation:** sidebar and menu treatments use the preset's inverted translucent direction with subtle active states.
- **Component consistency:** use shadcn components generated with `--base base`; do not mix unrelated component primitives without a compatibility reason.
- **Icon consistency:** use Hugeicons for product UI when following this preset.
- **Font consistency:** use Outfit for body/interface text and Instrument Sans for headings.

## Color System

### Token Model

Use shadcn semantic tokens directly:

- `--background`
- `--foreground`
- `--card`
- `--card-foreground`
- `--popover`
- `--popover-foreground`
- `--primary`
- `--primary-foreground`
- `--secondary`
- `--secondary-foreground`
- `--muted`
- `--muted-foreground`
- `--accent`
- `--accent-foreground`
- `--destructive`
- `--border`
- `--input`
- `--ring`
- `--chart-1` through `--chart-5`
- `--sidebar`
- `--sidebar-foreground`
- `--sidebar-primary`
- `--sidebar-primary-foreground`
- `--sidebar-accent`
- `--sidebar-accent-foreground`
- `--sidebar-border`
- `--sidebar-ring`

Do not introduce source-specific or palette-step color aliases in UI classes. If primitive colors are added later, they must map back into semantic shadcn roles.

### Light Theme

```css
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.153 0.006 107.1);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.153 0.006 107.1);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.153 0.006 107.1);
  --primary: oklch(0.228 0.013 107.4);
  --primary-foreground: oklch(0.988 0.003 106.5);
  --secondary: oklch(0.966 0.005 106.5);
  --secondary-foreground: oklch(0.228 0.013 107.4);
  --muted: oklch(0.966 0.005 106.5);
  --muted-foreground: oklch(0.58 0.031 107.3);
  --accent: oklch(0.966 0.005 106.5);
  --accent-foreground: oklch(0.228 0.013 107.4);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.93 0.007 106.5);
  --input: oklch(0.93 0.007 106.5);
  --ring: oklch(0.737 0.021 106.9);
  --chart-1: oklch(0.88 0.011 106.6);
  --chart-2: oklch(0.58 0.031 107.3);
  --chart-3: oklch(0.466 0.025 107.3);
  --chart-4: oklch(0.394 0.023 107.4);
  --chart-5: oklch(0.286 0.016 107.4);
  --radius: 0.625rem;
  --sidebar: oklch(0.988 0.003 106.5);
  --sidebar-foreground: oklch(0.153 0.006 107.1);
  --sidebar-primary: oklch(0.228 0.013 107.4);
  --sidebar-primary-foreground: oklch(0.988 0.003 106.5);
  --sidebar-accent: oklch(0.966 0.005 106.5);
  --sidebar-accent-foreground: oklch(0.228 0.013 107.4);
  --sidebar-border: oklch(0.93 0.007 106.5);
  --sidebar-ring: oklch(0.737 0.021 106.9);
}
```

### Dark Theme

```css
.dark {
  --background: oklch(0.153 0.006 107.1);
  --foreground: oklch(0.988 0.003 106.5);
  --card: oklch(0.228 0.013 107.4);
  --card-foreground: oklch(0.988 0.003 106.5);
  --popover: oklch(0.228 0.013 107.4);
  --popover-foreground: oklch(0.988 0.003 106.5);
  --primary: oklch(0.93 0.007 106.5);
  --primary-foreground: oklch(0.228 0.013 107.4);
  --secondary: oklch(0.286 0.016 107.4);
  --secondary-foreground: oklch(0.988 0.003 106.5);
  --muted: oklch(0.286 0.016 107.4);
  --muted-foreground: oklch(0.737 0.021 106.9);
  --accent: oklch(0.286 0.016 107.4);
  --accent-foreground: oklch(0.988 0.003 106.5);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.58 0.031 107.3);
  --chart-1: oklch(0.88 0.011 106.6);
  --chart-2: oklch(0.58 0.031 107.3);
  --chart-3: oklch(0.466 0.025 107.3);
  --chart-4: oklch(0.394 0.023 107.4);
  --chart-5: oklch(0.286 0.016 107.4);
  --sidebar: oklch(0.228 0.013 107.4);
  --sidebar-foreground: oklch(0.988 0.003 106.5);
  --sidebar-primary: oklch(0.488 0.243 264.376);
  --sidebar-primary-foreground: oklch(0.988 0.003 106.5);
  --sidebar-accent: oklch(0.286 0.016 107.4);
  --sidebar-accent-foreground: oklch(0.988 0.003 106.5);
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: oklch(0.58 0.031 107.3);
}
```

### Tailwind v4 Mapping

Use the preset mapping pattern:

```css
@theme inline {
  --font-sans: "Outfit Variable", sans-serif;
  --font-heading: "Instrument Sans Variable", sans-serif;
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
}
```

Use these utilities in components:

- `bg-background`
- `text-foreground`
- `bg-card`
- `text-card-foreground`
- `bg-primary`
- `text-primary-foreground`
- `bg-secondary`
- `text-secondary-foreground`
- `bg-muted`
- `text-muted-foreground`
- `bg-accent`
- `text-accent-foreground`
- `border-border`
- `ring-ring`
- `bg-sidebar`
- `text-sidebar-foreground`

## Typography

Use Outfit for the default interface font and Instrument Sans for headings.

```css
@import "@fontsource-variable/outfit";
@import "@fontsource-variable/instrument-sans";

@theme inline {
  --font-sans: "Outfit Variable", sans-serif;
  --font-heading: "Instrument Sans Variable", sans-serif;
}
```

Typography rules:

- Use `font-sans` for body, forms, tables, navigation, and command surfaces.
- Use `font-heading` for page titles, section headings, and major dashboard labels.
- Keep interface copy concise.
- Do not scale text size with viewport width.
- Keep letter spacing at `0` unless a component has an explicit technical reason.

Recommended type scale:

| Token       | Size | Use                                    |
| ----------- | ---- | -------------------------------------- |
| `text-xs`   | 12px | Badges, metadata, helper labels.       |
| `text-sm`   | 14px | Tables, nav, compact controls.         |
| `text-base` | 16px | Body, forms, standard UI.              |
| `text-lg`   | 18px | Panel headings.                        |
| `text-xl`   | 20px | Section titles.                        |
| `text-2xl`  | 24px | Page titles.                           |
| `text-3xl`  | 30px | Rare onboarding or empty-state titles. |

## Layout And Spacing

Use a 4px spacing base. Keep the product spacious but operational.

| Space | Use                                       |
| ----- | ----------------------------------------- |
| 4px   | Icon/text gaps, tight metadata.           |
| 8px   | Button internals, badge gaps, dense rows. |
| 12px  | Form groups, toolbar clusters.            |
| 16px  | Standard component padding.               |
| 24px  | Panel and section spacing.                |
| 32px  | Page group spacing.                       |
| 48px  | Major layout separation.                  |

Layout constraints:

- Dashboard content max width: `1440px`.
- Report content max width: `1280px`.
- Workflow wizard max width: `880px`.
- Schema, logs, and patch previews may use full width.
- Avoid nested cards.
- Use tables and split panels for operational views.

## Radius And Shape

The preset radius is:

```css
--radius: 0.625rem;
```

Derived radii:

- `--radius-sm: calc(var(--radius) * 0.6)`
- `--radius-md: calc(var(--radius) * 0.8)`
- `--radius-lg: var(--radius)`
- `--radius-xl: calc(var(--radius) * 1.4)`
- `--radius-2xl: calc(var(--radius) * 1.8)`
- `--radius-3xl: calc(var(--radius) * 2.2)`
- `--radius-4xl: calc(var(--radius) * 2.6)`

Use moderate rounding. Buttons, cards, inputs, dialogs, and popovers should inherit shadcn radius utilities rather than declaring one-off radii.

## Sidebar And Navigation

Navigation follows:

- `menuColor: inverted-translucent`
- `menuAccent: subtle`

Use sidebar tokens for all sidebar surfaces:

- `bg-sidebar`
- `text-sidebar-foreground`
- `bg-sidebar-primary`
- `text-sidebar-primary-foreground`
- `bg-sidebar-accent`
- `text-sidebar-accent-foreground`
- `border-sidebar-border`
- `ring-sidebar-ring`

Navigation should feel restrained. Active states should be clear, but not loud. Use icon + label navigation with Hugeicons.

Recommended primary navigation:

- Portfolio
- Scans
- Artifacts
- MCP Runtime
- Analytics
- Billing
- Settings

## Components

### Component Base

Generate shadcn components with Base UI primitives:

```bash
pnpm dlx shadcn@latest init --template vite --preset b7qSYDHIyh --base base --monorepo
```

This command follows the official shadcn CLI package-manager form. Vite+ remains the canonical project lifecycle tool for install, dev, check, test, and build.

Do not apply this command automatically in this repository unless explicitly requested. This `DESIGN.md` documents the target system; it does not initialize the frontend app.

### Buttons

Use shadcn button variants mapped to semantic tokens:

- primary actions: `bg-primary text-primary-foreground`
- secondary actions: `bg-secondary text-secondary-foreground`
- quiet actions: `bg-transparent text-foreground`
- destructive actions: `bg-destructive`

Use Hugeicons inside icon buttons and icon+text buttons.

### Cards And Panels

Use:

- `bg-card`
- `text-card-foreground`
- `border-border`

Cards are for discrete items, reports, dialogs, and repeated entities. Do not put cards inside cards.

### Forms

Use:

- `bg-background`
- `border-input`
- `ring-ring`
- `text-muted-foreground` for helper text
- `destructive` styles for validation errors

Secret inputs must never show saved values after save.

### Tables

Use tables for website portfolios, workflow lists, artifacts, usage, audit logs, and MCP tools.

Rows should support:

- status badge,
- primary label,
- metadata,
- row action menu,
- stable column widths.

### Dialogs And Popovers

Use:

- `bg-popover`
- `text-popover-foreground`
- `border-border`

Dialogs should be used for confirmation, publish, rotation, rollback, and destructive actions.

## Charts And Data Visualization

Use chart tokens:

- `--chart-1`
- `--chart-2`
- `--chart-3`
- `--chart-4`
- `--chart-5`

Chart usage:

- `chart-1`: primary series or current period.
- `chart-2`: secondary series or previous period.
- `chart-3`: neutral comparison.
- `chart-4`: lower-priority historical data.
- `chart-5`: background benchmark or muted data.

Charts should prioritize:

- active connected websites,
- successful agent actions,
- failed actions,
- hosted MCP calls,
- latency,
- usage by tool,
- business outcomes.

Avoid multi-color palettes outside the token set.

## States And Feedback

Status labels:

- Ready local
- Ready hosted
- Needs input
- Validating
- Blocked
- Paused
- Live

State rules:

- Use `primary` for main actions and active high-priority controls.
- Use `muted` for background status surfaces.
- Use `destructive` only for failed, blocked, or destructive states.
- Use `ring` for focus and active interaction outlines.
- Use text and icons in addition to color for status.

## Accessibility

Requirements:

- Maintain visible focus states through `ring-ring`.
- Preserve contrast for all foreground/background pairs.
- Do not communicate state by color alone.
- Use semantic HTML for navigation, forms, tables, and dialogs.
- Icon-only controls require accessible labels and tooltips.
- Keyboard navigation must work for command surfaces, menus, dialogs, and tables.

## Do And Do Not

Do:

- Use shadcn semantic tokens in every component.
- Use Outfit and Instrument Sans from the preset.
- Use Hugeicons for product UI.
- Use `--base base` for shadcn component generation.
- Keep navigation subtle and inverted where applicable.
- Keep reports and dashboards evidence-first.

Do not:

- Use raw palette class names as component contracts.
- Add non-shadcn component color names or source-specific palette aliases.
- Mix Lucide icons into preset-following UI without a migration reason.
- Hard-code hex colors in React components.
- Apply the shadcn preset automatically as part of reading this file.
- Use decorative gradients or color-heavy dashboard surfaces.

## Implementation Notes

### Expected `components.json`

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "base-luma",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/index.css",
    "baseColor": "olive",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "hugeicons",
  "rtl": false,
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "menuColor": "inverted-translucent",
  "menuAccent": "subtle",
  "registries": {}
}
```

### Expected CSS Imports

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@fontsource-variable/outfit";
@import "@fontsource-variable/instrument-sans";

@custom-variant dark (&:is(.dark *));
```

### Base Layer

```css
@layer base {
  * {
    @apply border-border outline-ring/50;
  }

  body {
    @apply bg-background text-foreground;
  }

  html {
    @apply font-sans;
  }
}
```

### Verification Command References

Preset decode:

```bash
pnpm dlx shadcn@latest preset decode b7qSYDHIyh --json
```

Non-mutating component documentation lookup:

```bash
pnpm dlx shadcn@latest docs button --base base --json
```

Preset create URL:

```text
https://ui.shadcn.com/create?preset=b7qSYDHIyh
```
