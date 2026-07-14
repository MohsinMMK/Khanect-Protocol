# Design System

## 1. Purpose

This document defines Khanect Protocol's design system for dashboard, scan wizard, reports, CLI-adjacent screens, hosted MCP management, and Generative UI payloads returned by MCP tools.

The system must make technical evidence legible. Khanect users need to understand what was detected, what was generated, what is safe, what is blocked, and what to do next.

Design goals:

- make readiness visible,
- make risk explicit,
- make generated artifacts inspectable,
- keep dense technical screens calm,
- support dashboard and agent-rendered UI with shared semantics,
- align implementation with shadcn/Tailwind token usage,
- avoid decorative UI that hides operational state.

## 2. Source Alignment

This design system aligns with:

- `docs/01-prd.md` — journeys, product scope, readiness, reports.
- `docs/02-trd.md` — technical surfaces and artifact generation.
- `docs/03-architecture.md` — control/runtime/worker boundaries.
- `docs/04-cli-and-installation.md` — CLI flows, install UX, command output.
- `docs/05-api-auth-openapi.md` — status/error/scope/auth vocabulary.
- `docs/06-mcp-generative-ui.md` — Generative UI component types and schemas.
- `docs/08-data-model.md` — entity names and statuses.
- `docs/09-security-compliance.md` — secret handling, audit, consent.

Design surfaces:

| Surface                    | Primary job                                               |
| -------------------------- | --------------------------------------------------------- |
| Marketing-adjacent landing | Explain product and onboarding entry point.               |
| Authenticated dashboard    | Manage websites, workflows, scans, artifacts, hosted MCP. |
| Scan wizard                | Collect workflow inputs safely.                           |
| Report interface           | Show evidence, readiness, artifacts, warnings, commands.  |
| CLI companion UI           | Explain local commands, link project, copy/apply patches. |
| Hosted MCP management      | Publish, pause, rollback, inspect usage and audit.        |
| Generative UI              | Render MCP tool results inside agent clients.             |

## 3. Design Direction

Khanect should feel like a modern technical operations product: crisp, spacious, evidence-heavy, and calm.

Style direction:

- light/dark compatible,
- neutral foundation,
- restrained accent colors,
- strong typography hierarchy,
- card/panel structure for summaries,
- tables for operational detail,
- code/schema viewers for generated artifacts,
- badges for readiness and risk,
- clear next actions.

Avoid:

- novelty gradients in authenticated product screens,
- vague AI magic language,
- dense walls of logs without grouping,
- green-only success signals,
- hidden destructive actions,
- custom color values outside tokens.

## 4. Preset Contract

Use the root `DESIGN.md` shadcn preset contract:

- preset code `b7qSYDHIyh`,
- official shadcn package-manager generation with `--template vite --preset b7qSYDHIyh --base base --monorepo`,
- Tailwind semantic tokens,
- `tailwind.baseColor: "olive"` in generated `components.json` files when preset decode and generated output drift,
- Hugeicons for iconography,
- Outfit for interface/body,
- Instrument Sans for headings,
- inverted translucent sidebar style,
- semantic color variables for all surfaces.

Component implementation should prefer shadcn primitives and local composition over importing multiple visual systems.

Required implementation posture:

| Area        | Rule                                               |
| ----------- | -------------------------------------------------- |
| Colors      | Use CSS variables and Tailwind semantic utilities. |
| Components  | Use shadcn primitives as baseline.                 |
| Icons       | Use one icon family consistently.                  |
| Fonts       | Use configured font variables.                     |
| Charts      | Use tokenized chart colors.                        |
| Code blocks | Use monospace and copy actions.                    |
| Forms       | Use inline validation and accessible labels.       |
| Dialogs     | Use for risky actions and focused setup.           |
| Data tables | Use for operational resource lists.                |

## 5. Design Principles

### 5.1 Semantic tokens first

Components must use semantic tokens instead of hardcoded palette values.

Good:

```tsx
<div className="bg-card text-card-foreground border border-border" />
```

Avoid:

```tsx
<div className="bg-white text-zinc-900 border-zinc-200" />
```

### 5.2 Evidence over decoration

Reports, scans, generated artifacts, and hosted MCP screens must prioritize evidence:

- source URL,
- repo file reference,
- scan stage,
- validation result,
- artifact version,
- confidence,
- blocked reason,
- next command/action.

### 5.3 Spacious technical density

Screens should be readable without being empty. Use:

- summary cards at top,
- tables below,
- side panels for details,
- collapsible logs/evidence,
- code viewers for generated files.

### 5.4 Safety by default

Risky actions should be visually and interactionally clear:

- publish hosted MCP,
- rotate/revoke credentials,
- apply patch,
- rollback MCP server,
- send message through target SaaS,
- delete/archive resource.

Use confirmation dialogs with exact consequence copy.

### 5.5 Status clarity

Every primary object should show status in same visual language:

- website connection,
- workflow readiness,
- scan stage,
- artifact validation,
- hosted MCP runtime,
- target auth connection,
- billing state.

### 5.6 Agent UI compatibility

Generative UI payloads must map to product components where possible. `record_card`, `records_table`, `confirmation`, `status_panel`, and `artifact_preview` should share labels, status colors, and fallback copy rules.

## 6. Color System

### 6.1 Token model

Use semantic variables:

| Token                      | Purpose                   |
| -------------------------- | ------------------------- |
| `--background`             | App background.           |
| `--foreground`             | Main text.                |
| `--card`                   | Cards/panels.             |
| `--card-foreground`        | Card text.                |
| `--popover`                | Dialog/popover surface.   |
| `--popover-foreground`     | Dialog/popover text.      |
| `--primary`                | Primary action.           |
| `--primary-foreground`     | Primary action text.      |
| `--secondary`              | Secondary controls.       |
| `--secondary-foreground`   | Secondary text.           |
| `--muted`                  | Muted panels.             |
| `--muted-foreground`       | Metadata/helper text.     |
| `--accent`                 | Active nav/highlight.     |
| `--accent-foreground`      | Accent text.              |
| `--destructive`            | Destructive/risky action. |
| `--destructive-foreground` | Destructive action text.  |
| `--border`                 | Default borders.          |
| `--input`                  | Form borders.             |
| `--ring`                   | Focus ring.               |
| `--chart-1..5`             | Chart series.             |
| `--sidebar`                | Sidebar background.       |
| `--sidebar-foreground`     | Sidebar text.             |

### 6.2 Light theme

Light theme should feel clean and operational.

Recommended token intent:

```css
:root {
  --background: oklch(0.99 0.005 260);
  --foreground: oklch(0.18 0.025 260);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.18 0.025 260);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.18 0.025 260);
  --primary: oklch(0.45 0.18 260);
  --primary-foreground: oklch(0.98 0.01 260);
  --secondary: oklch(0.96 0.01 260);
  --secondary-foreground: oklch(0.22 0.025 260);
  --muted: oklch(0.96 0.01 260);
  --muted-foreground: oklch(0.52 0.025 260);
  --accent: oklch(0.94 0.03 260);
  --accent-foreground: oklch(0.25 0.08 260);
  --destructive: oklch(0.58 0.2 25);
  --destructive-foreground: oklch(0.98 0.01 25);
  --border: oklch(0.9 0.01 260);
  --input: oklch(0.88 0.01 260);
  --ring: oklch(0.55 0.16 260);
}
```

### 6.3 Dark theme

Dark theme should remain readable for long technical sessions.

```css
.dark {
  --background: oklch(0.14 0.02 260);
  --foreground: oklch(0.96 0.01 260);
  --card: oklch(0.18 0.02 260);
  --card-foreground: oklch(0.96 0.01 260);
  --popover: oklch(0.18 0.02 260);
  --popover-foreground: oklch(0.96 0.01 260);
  --primary: oklch(0.7 0.15 260);
  --primary-foreground: oklch(0.12 0.02 260);
  --secondary: oklch(0.24 0.02 260);
  --secondary-foreground: oklch(0.94 0.01 260);
  --muted: oklch(0.22 0.02 260);
  --muted-foreground: oklch(0.7 0.02 260);
  --accent: oklch(0.25 0.04 260);
  --accent-foreground: oklch(0.94 0.02 260);
  --destructive: oklch(0.65 0.18 25);
  --destructive-foreground: oklch(0.98 0.01 25);
  --border: oklch(0.3 0.02 260);
  --input: oklch(0.32 0.02 260);
  --ring: oklch(0.7 0.15 260);
}
```

### 6.4 Status colors

Use semantic variants. Do not rely on color alone.

| Variant   | Meaning                     | Typical token mapping                  |
| --------- | --------------------------- | -------------------------------------- |
| `neutral` | Informational/default.      | `secondary`/`muted`.                   |
| `success` | Ready/passed/active.        | green semantic utility or chart token. |
| `warning` | Needs attention/partial.    | amber semantic utility.                |
| `danger`  | Blocked/failed/destructive. | `destructive`.                         |
| `info`    | Running/queued/setup.       | blue/cyan semantic utility.            |

## 7. Typography

Use Outfit for interface font and Instrument Sans for headings.

```css
@import "@fontsource-variable/outfit";
@import "@fontsource-variable/instrument-sans";

@theme inline {
  --font-sans: "Outfit Variable", sans-serif;
  --font-heading: "Instrument Sans Variable", sans-serif;
}
```

Typography rules:

- `font-sans` for body, forms, tables, navigation, command surfaces.
- `font-heading` for page titles, section headings, major dashboard labels.
- Monospace for commands, code, schema, request IDs, artifact IDs.
- Keep interface copy concise.
- Do not scale font size with viewport width.
- Avoid all-caps except small labels if letter spacing is tuned.

Type scale:

| Token       | Size | Use                                         |
| ----------- | ---: | ------------------------------------------- |
| `text-xs`   | 12px | Badges, metadata, request IDs, timestamps.  |
| `text-sm`   | 14px | Tables, nav, compact controls, helper text. |
| `text-base` | 16px | Body, forms, standard UI.                   |
| `text-lg`   | 18px | Panel headings.                             |
| `text-xl`   | 20px | Section titles.                             |
| `text-2xl`  | 24px | Page titles.                                |
| `text-3xl`  | 30px | Onboarding/empty-state hero.                |

## 8. Layout And Spacing

Use a 4px spacing base.

| Space | Use                                       |
| ----- | ----------------------------------------- |
| 4px   | Icon/text gaps, tight metadata.           |
| 8px   | Button internals, badge gaps, dense rows. |
| 12px  | Form groups, toolbar clusters.            |
| 16px  | Standard component padding.               |
| 24px  | Panel/section spacing.                    |
| 32px  | Page group spacing.                       |
| 48px  | Major layout separation.                  |
| 64px  | Rare onboarding/empty-state separation.   |

Layout constraints:

| Surface            |    Max width | Notes                           |
| ------------------ | -----------: | ------------------------------- |
| Dashboard content  |       1440px | Multi-panel operational layout. |
| Report content     |       1280px | Evidence + artifacts + logs.    |
| Workflow wizard    |        880px | Focused form flow.              |
| Auth/setup pages   |        520px | Centered or split layout.       |
| Code/schema viewer |   full width | Horizontal space preferred.     |
| Generative UI card | host-defined | Must degrade to compact width.  |

Rules:

- avoid nested cards,
- group cards inside sections, not cards,
- use sticky side panels only for long reports,
- place primary action top-right for desktop,
- keep dangerous actions separated from primary happy path.

## 9. Radius, Border, Shadow

Radius:

| Token         | Use                               |
| ------------- | --------------------------------- |
| `rounded-sm`  | Badges, inline chips.             |
| `rounded-md`  | Inputs, buttons, table row menus. |
| `rounded-lg`  | Cards, panels.                    |
| `rounded-xl`  | Major dashboard panels, dialogs.  |
| `rounded-2xl` | Rare onboarding/hero panels.      |

Border/shadow rules:

- Use border as primary separation.
- Use subtle shadows only for popovers/dialogs/floating panels.
- Avoid heavy shadows in dense technical screens.
- Use dashed border for drop zones/import states.

## 10. Iconography

Use Hugeicons consistently.

Icon rules:

- 16px for table rows, buttons, badges.
- 20px for panel headings and nav items.
- 24px for empty states or feature cards.
- Icons must have text labels unless action is globally familiar and has tooltip/aria-label.
- Use consistent icon for same entity across app.

Suggested entity icons:

| Entity          | Icon intent     |
| --------------- | --------------- |
| Website         | globe/browser   |
| Repository      | git branch/repo |
| Workflow        | route/flow      |
| Scan            | radar/search    |
| Artifact        | file/package    |
| MCP server      | plug/server     |
| Auth connection | key/shield      |
| Usage           | chart/activity  |
| Audit           | receipt/log     |
| Billing         | credit card     |

## 11. Navigation And App Shell

### 11.1 Sidebar

Sidebar uses inverted translucent direction with muted contrast.

Required sections:

- Dashboard,
- Websites,
- Workflows,
- Scans,
- Artifacts,
- MCP Servers,
- Usage,
- Billing,
- Audit,
- Settings.

Sidebar rules:

- active item uses `bg-sidebar-accent` and `text-sidebar-accent-foreground`,
- inactive items use muted foreground,
- status badges in nav should be rare and meaningful,
- collapse behavior must preserve icons and tooltips,
- mobile shell uses drawer navigation.

### 11.2 Header

Header should include:

- page title,
- short subtitle or breadcrumb,
- project/website switcher where relevant,
- primary action,
- user/account menu.

Avoid overloading header with filters; use toolbar below title for tables.

## 12. Product Page Patterns

### 12.1 Dashboard home

Dashboard home should answer:

- Which websites are connected?
- Which workflows are agent-ready?
- What is blocked?
- What changed recently?
- What should user do next?

Recommended layout:

1. Summary metric cards.
2. Readiness overview.
3. Connected websites table.
4. Recent scans/artifacts timeline.
5. Next actions panel.

Metric cards:

| Metric             | Description                                |
| ------------------ | ------------------------------------------ |
| Connected websites | Total configured websites.                 |
| Ready workflows    | Count of `ready_local` and `ready_hosted`. |
| Hosted MCP calls   | Usage in current billing period.           |
| Blocked items      | Scans/workflows needing action.            |

### 12.2 Website detail

Website page should show:

- URL/name/status,
- repo linkage,
- target auth state,
- workflows,
- latest scan,
- artifacts,
- hosted MCP status,
- audit/activity.

Top status panel should not hide blockers.

### 12.3 Workflow detail

Workflow page should show:

- goal,
- start URL,
- safe inputs,
- forbidden actions,
- success signals,
- latest scan status,
- generated tools,
- readiness gates,
- next action.

Use field groups and evidence panels instead of one long form.

### 12.4 Scan wizard

Wizard steps:

1. Website and URL.
2. Repo/project link.
3. Workflow description.
4. Safe inputs.
5. Forbidden actions.
6. Target auth setup.
7. Review and start scan.

Wizard rules:

- show progress stepper,
- allow save draft,
- validate each step inline,
- explain why safe inputs are needed,
- make forbidden actions prominent,
- never show saved secrets after submission,
- final review should list side effects and scope.

### 12.5 Scan detail

Scan detail should include:

- status panel,
- stage timeline,
- generated artifacts,
- warnings/errors,
- evidence links,
- logs,
- retry/cancel actions.

Long logs should be collapsed by default with search/filter.

### 12.6 Report interface

Report should be structured:

1. Readiness summary.
2. Generated OpenAPI/MCP artifacts.
3. Verification evidence.
4. Warnings and limitations.
5. CLI commands.
6. Patch preview.
7. Next actions.

Report must expose confidence and limitations clearly.

Current implementation note: the Vite React dashboard in `apps/web` consumes shared report/view-model helpers and exposes a `ReadinessReportViewModel` with readiness badge, score label, warnings, next-action buttons, and artifact preview panels. The mock API report payload exposes confidence, artifact refs, generated commands, summary counts, and sanitized event metadata; rendered Vite routes now provide the mock-safe app shell and preview endpoints.

### 12.7 Hosted MCP page

Hosted MCP page should show:

- server status,
- endpoint URL,
- artifact version,
- tools and scopes,
- target auth connection,
- readiness gates,
- usage metrics,
- recent tool calls,
- audit events,
- pause/rollback controls.

Publish/rollback/pause require confirmations.

### 12.8 Usage and billing

Usage page:

- period summary,
- call volume,
- success/failure rate,
- top tools,
- billable events,
- rate limit state.

Billing page:

- current plan,
- limits,
- usage against limits,
- checkout/portal actions,
- invoice/status messages.

### 12.9 Audit page

Audit table columns:

- time,
- actor,
- action,
- resource,
- status/severity,
- request ID,
- details action.

Never render secret values from audit metadata.

## 13. Components

### 13.1 Buttons

Variants:

| Variant       | Use                            |
| ------------- | ------------------------------ |
| `default`     | Primary safe action.           |
| `secondary`   | Secondary action.              |
| `outline`     | Low-emphasis action.           |
| `ghost`       | Navigation/row actions.        |
| `destructive` | Destructive/risky action.      |
| `link`        | External/internal link action. |

Rules:

- One primary button per panel/section.
- Destructive action needs icon + explicit label.
- Loading state disables repeat submissions.
- Icon-only buttons require `aria-label` and tooltip.

### 13.2 Badges

Badge variants:

| Variant   | Use                             |
| --------- | ------------------------------- |
| `neutral` | metadata, default state.        |
| `info`    | running, setup, queued.         |
| `success` | ready, active, passed.          |
| `warning` | partial, needs input, expiring. |
| `danger`  | blocked, failed, revoked.       |

Badge anatomy:

- optional icon/dot,
- short label,
- tooltip for detailed meaning if needed.

### 13.3 Cards and panels

Use cards for:

- summary metrics,
- readiness summary,
- artifact previews,
- workflow configuration groups,
- scan evidence summaries.

Rules:

- no cards inside cards,
- use `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`,
- keep one main idea per card,
- use tables/lists inside cards only when small.

### 13.4 Tables

Tables are primary for operational lists:

- websites,
- workflows,
- scans,
- artifacts,
- MCP tools,
- usage events,
- audit logs,
- billing events.

Table requirements:

- stable columns,
- sort/filter where useful,
- status badge column,
- row action menu,
- empty state,
- pagination for large lists,
- responsive collapse for mobile.

### 13.5 Forms

Forms must include:

- labels,
- helper text,
- inline validation,
- disabled/loading state,
- field-level errors,
- submit-level errors,
- dirty-state protection for long forms.

Secret/auth forms:

- never display saved secret values,
- show `Configured`/`Not configured` state,
- support rotate/revoke actions,
- show last rotated/expired metadata,
- use confirmation for revoke/rotate.

### 13.6 Dialogs and popovers

Dialogs for:

- publish hosted MCP,
- pause/rollback server,
- rotate/revoke credentials,
- apply patch,
- delete/archive resource,
- confirm risky side effect.

Dialog requirements:

- title states action,
- body states consequence,
- primary button repeats verb,
- destructive buttons use destructive variant,
- cancel path visible,
- focus trapped,
- escape/cancel supported unless operation is critical.

### 13.7 Code and schema viewers

Use for:

- OpenAPI spec,
- MCP manifest,
- JSON schemas,
- CLI commands,
- patch diff,
- logs.

Required controls:

- copy,
- download,
- wrap toggle,
- expand/collapse,
- validation badge,
- language label,
- line numbers for long files.

### 13.8 Timeline

Use timeline for:

- scan events,
- readiness progress,
- audit history,
- hosted MCP publish history.

Timeline item fields:

- timestamp,
- stage/action,
- status/severity,
- message,
- request ID when useful,
- expand for metadata.

### 13.9 Metric cards

Metric card anatomy:

- label,
- value,
- optional trend,
- period,
- status/help tooltip.

Do not use metric cards for values user cannot act on.

## 14. Readiness And Status Language

### 14.1 Canonical readiness statuses

| Status         | Variant | Meaning                                          | User copy        |
| -------------- | ------- | ------------------------------------------------ | ---------------- |
| `needs_setup`  | info    | More setup required before scan/runtime.         | Needs setup      |
| `blocked`      | danger  | Cannot proceed until issue fixed.                | Blocked          |
| `partial`      | warning | Some artifacts or checks exist, not fully ready. | Partially ready  |
| `ready_local`  | success | Safe enough for local MCP/install flow.          | Ready for local  |
| `ready_hosted` | success | Safe enough for hosted MCP publish.              | Ready for hosted |

### 14.2 Operational statuses

| Status      | Variant | Use                                   |
| ----------- | ------- | ------------------------------------- |
| `draft`     | neutral | Workflow/server not active yet.       |
| `queued`    | info    | Scan/job waiting.                     |
| `running`   | info    | Active scan/job.                      |
| `completed` | success | Finished successfully.                |
| `failed`    | danger  | Finished with failure.                |
| `cancelled` | neutral | User/system cancelled.                |
| `active`    | success | Hosted server/auth connection active. |
| `paused`    | warning | Runtime intentionally stopped.        |
| `revoked`   | danger  | Credential/server no longer usable.   |
| `expired`   | warning | Credential expired.                   |

### 14.3 Copy rules

Good status copy:

- `Ready for local install`
- `Hosted publish blocked`
- `Target auth expired`
- `Patch has conflicts`
- `Browser verification passed`

Avoid:

- `Something went wrong`
- `AI uncertain`
- `Almost done` without next action
- `Success` without object/action.

## 15. Empty States

Empty states must include:

- title,
- one-sentence explanation,
- primary action,
- optional secondary link/docs,
- no fake dashboards.

Examples:

| Surface     | Title                         | Action                  |
| ----------- | ----------------------------- | ----------------------- |
| Websites    | `Connect your first SaaS app` | `Add website`           |
| Workflows   | `Describe a workflow to scan` | `Create workflow`       |
| Scans       | `No scans yet`                | `Start scan`            |
| Artifacts   | `No generated artifacts`      | `Run scan`              |
| MCP servers | `No hosted MCP servers`       | `Publish from artifact` |
| Audit       | `No audit events yet`         | none or docs link       |

## 16. Error, Warning, And Recovery UI

Errors should match API error model:

- code,
- human message,
- recoverable/retryable state,
- next action,
- request ID,
- docs link if available.

Error panel anatomy:

```text
[Icon] Short title
Human message.
Next action: ...
Request ID: req_123
[Retry] [View docs]
```

Validation errors:

- inline field error,
- summary for multi-field errors,
- keep entered data,
- focus first invalid field on submit.

## 17. Artifact Preview Patterns

Artifact previews appear in reports, artifact pages, CLI companion screens, and Generative UI.

Supported artifact types:

- `openapi_spec`,
- `mcp_bundle`,
- `cli_patch`,
- `verification_transcript`,
- `readiness_report`,
- `generative_ui_examples`,
- `logs_bundle`.

Preview anatomy:

- artifact type badge,
- version,
- validation status,
- readiness badge,
- file/object summary,
- warnings,
- copy/download action,
- CLI command where relevant.

Current implementation note: artifact previews are metadata-only summaries. OpenAPI previews expose title/version/path counts, MCP bundle previews expose tool names and scopes, generative UI previews expose component counts/types, readiness report previews expose status/score/gate counts, and unknown artifacts fall back to safe summary metadata without rendering raw artifact content.

Patch preview must show:

- creates/modifies/deletes,
- conflicts,
- commands,
- confirmation requirement.

## 18. Generative UI Components

Generative UI from MCP tools must map to design components while staying renderer-independent.

### 18.1 Mapping

| Generative UI type | Product component        | Use                                   |
| ------------------ | ------------------------ | ------------------------------------- |
| `record_card`      | Card                     | One created/found record.             |
| `records_table`    | Table                    | Multiple records/search result.       |
| `form_error`       | Form error panel         | Tool input/target validation failure. |
| `confirmation`     | Dialog/confirmation card | Risky side effect confirmation.       |
| `status_panel`     | Status panel/timeline    | Scan/tool/runtime progress.           |
| `metric_grid`      | Metric cards             | Usage/summary result.                 |
| `timeline`         | Timeline                 | Events/audit/progress.                |
| `artifact_preview` | Artifact preview panel   | Spec/patch/report result.             |
| `fallback_text`    | Text block               | Minimal renderer fallback.            |

### 18.2 Generative UI rules

- Every payload includes `fallback_text`.
- Payloads are pure JSON, not executable UI code.
- Do not include secrets or raw credentials.
- Keep titles short and action-specific.
- Include labels for every field.
- Include status/severity where relevant.
- Include confirmation copy for risky side effects.
- Keep tables bounded to 50 rows or include pagination.

### 18.3 `record_card` anatomy

```json
{
  "type": "record_card",
  "version": "1.0",
  "title": "Contact created",
  "subtitle": "Ava Patel · ava.patel@example.com",
  "status": "success",
  "badges": [{ "label": "New contact", "variant": "success" }],
  "fields": [
    { "label": "Name", "value": "Ava Patel", "format": "text" },
    { "label": "Email", "value": "ava.patel@example.com", "format": "email" }
  ],
  "fallback_text": "Created contact Ava Patel with email ava.patel@example.com."
}
```

### 18.4 `records_table` anatomy

```json
{
  "type": "records_table",
  "version": "1.0",
  "title": "Matching contacts",
  "columns": [
    { "key": "name", "label": "Name", "format": "text" },
    { "key": "email", "label": "Email", "format": "email" }
  ],
  "rows": [
    {
      "id": "cnt_123",
      "cells": {
        "name": "Ava Patel",
        "email": "ava.patel@example.com"
      }
    }
  ],
  "pagination": { "has_more": false, "next_cursor": null },
  "fallback_text": "Found 1 matching contact: Ava Patel."
}
```

### 18.5 `confirmation` anatomy

```json
{
  "type": "confirmation",
  "version": "1.0",
  "title": "Confirm hosted publish",
  "message": "This will expose the CRM contact tool through hosted MCP.",
  "severity": "warning",
  "actions": [
    { "id": "confirm", "label": "Publish MCP", "style": "primary" },
    { "id": "cancel", "label": "Cancel", "style": "secondary" }
  ],
  "fallback_text": "Confirmation required before publishing hosted MCP."
}
```

## 19. Forms For Auth And Secrets

Auth/secret setup appears in target-site auth wrapper, repository connections, hosted MCP, billing, and CLI login support screens.

Rules:

- Label secret fields clearly.
- Explain storage and use.
- Never render saved secret values.
- Show only metadata: configured, last rotated, expires, scopes.
- Provide rotate/revoke buttons.
- Use destructive confirmation for revoke.
- Use warning state for expiring/expired credentials.
- Include audit note for sensitive changes.

Secret state component:

```text
Target auth connection
Status: Active
Scopes: contacts.read, contacts.create
Last rotated: May 25, 2026
Expires: Jun 25, 2026
[Rotate] [Revoke]
```

## 20. Charts And Data Visualization

Use charts for operational insight, not decoration.

Good chart uses:

- hosted MCP calls over time,
- scan success/failure trend,
- tool latency distribution,
- top tools,
- usage vs plan limit,
- readiness distribution.

Rules:

- use chart tokens,
- label axes,
- include numeric summary,
- support empty/loading/error states,
- avoid 3D/novel chart styles,
- do not use color alone.

## 21. CLI And Command UI

CLI-adjacent UI appears in install, project link, patch apply, local MCP run, and report pages.

Command block requirements:

- monospace,
- copy button,
- shell label,
- working directory hint if needed,
- expected result,
- warning when destructive or mutating,
- platform-specific tabs if commands differ.

Example:

```bash
khanect scan status scan_123 --watch
```

Command cards should pair command with explanation:

- what command does,
- when to run,
- what success looks like,
- what to do on failure.

## 22. Accessibility

Requirements:

- keyboard navigation for all controls,
- visible focus rings via `ring-ring`,
- semantic headings in page order,
- labels for all inputs,
- `aria-label` for icon-only controls,
- no color-only status,
- sufficient contrast in light/dark,
- reduced-motion support,
- screen-reader useful status text,
- focus management in dialogs/wizards,
- error summaries announce validation failures.

Generative UI accessibility:

- field labels required,
- fallback text required,
- action labels must be explicit,
- table headers required,
- confirmation severity must be text and color.

## 23. Responsive Behavior

Breakpoints should follow Tailwind defaults unless product needs force otherwise.

Responsive rules:

| Width        | Behavior                                                     |
| ------------ | ------------------------------------------------------------ |
| `<640px`     | Single column, drawer nav, cards over tables where possible. |
| `640–1024px` | Two-column where safe, tables scroll horizontally.           |
| `>1024px`    | Sidebar + content, split panels allowed.                     |
| `>1280px`    | Dense operational layouts, side evidence panels.             |

Tables on mobile:

- prefer important columns only,
- move row metadata into expandable detail,
- keep action menu accessible,
- allow horizontal scroll for schemas/audit if needed.

## 24. Loading, Skeleton, And Progress

Use loading states that preserve layout.

Patterns:

- skeleton for page/table/card load,
- inline spinner for button action,
- progress stepper for scan pipeline,
- streaming timeline for scan events,
- status panel for long-running verification.

Long-running operations must show:

- current stage,
- elapsed time if useful,
- recent event,
- cancel/stop where supported,
- request/scan ID for support.

## 25. Voice And Copy

Voice:

- direct,
- technical but plain,
- action-oriented,
- evidence-backed,
- never overclaims automation.

Preferred words:

- `Generated`,
- `Verified`,
- `Blocked`,
- `Ready for local`,
- `Ready for hosted`,
- `Needs setup`,
- `Target auth expired`,
- `Artifact version`.

Avoid:

- `magic`,
- `autonomous without limits`,
- `guaranteed`,
- `fully secure`,
- vague `AI found something`.

## 26. Design Tokens For Implementation

Tailwind utility examples:

| UI part            | Classes                                                        |
| ------------------ | -------------------------------------------------------------- |
| App background     | `bg-background text-foreground`                                |
| Card               | `bg-card text-card-foreground border border-border rounded-xl` |
| Muted text         | `text-muted-foreground`                                        |
| Input              | `border-input bg-background focus-visible:ring-ring`           |
| Popover            | `bg-popover text-popover-foreground border-border`             |
| Primary button     | `bg-primary text-primary-foreground`                           |
| Destructive button | `bg-destructive text-destructive-foreground`                   |
| Sidebar            | `bg-sidebar text-sidebar-foreground`                           |
| Code block         | `font-mono bg-muted text-foreground border border-border`      |

Implementation rules:

- centralize variant definitions,
- create shared status badge component,
- create shared evidence panel component,
- create shared artifact preview component,
- create shared command block component,
- reuse generative UI renderer components for dashboard previews where possible.

Current implementation:

- `packages/ui` exposes shadcn-compatible semantic token constants for color, radius, spacing, and typography.
- `packages/ui` exposes status tone mapping plus badge, action, card, and empty-state view-model helpers.
- `apps/web` consumes those helpers in the Vite React dashboard, imports `@khanect/ui/globals.css`, and serves mock-safe `/health` and `/dev-shell.json` routes through Vite config.

## 27. Component Inventory

Minimum beta component inventory:

| Component              | Needed by                                                                 |
| ---------------------- | ------------------------------------------------------------------------- |
| App shell/sidebar      | Dashboard.                                                                |
| Page header            | All product pages.                                                        |
| Status badge           | All resource lists.                                                       |
| Readiness badge        | Workflows/scans/artifacts/MCP.                                            |
| Metric card            | Dashboard/usage.                                                          |
| Data table             | Websites/scans/artifacts/audit/usage.                                     |
| Evidence panel         | Reports/scans.                                                            |
| Artifact preview       | Reports/artifacts/CLI companion/MCP UI.                                   |
| Code viewer            | OpenAPI/MCP/patch/logs.                                                   |
| Command block          | CLI/install/report.                                                       |
| Stepper                | Scan wizard/pipeline.                                                     |
| Timeline               | Scan events/audit.                                                        |
| Secret state panel     | Auth wrapper/settings.                                                    |
| Confirmation dialog    | Risky actions.                                                            |
| Generative UI renderer | MCP examples/tool results.                                                |
| Empty state            | All empty resource lists.                                                 |
| Action model           | Dashboard CTAs, onboarding steps, disabled future actions.                |
| Shell route model      | Sidebar/header navigation contracts consumed by the Vite React dashboard. |
| Error panel            | API/runtime errors.                                                       |

## 28. Acceptance Criteria

Design system is beta-ready when:

1. Tokens support light/dark themes without hardcoded component colors.
2. Typography and spacing rules are implemented consistently.
3. Sidebar/app shell supports dashboard navigation.
4. Readiness statuses render consistently: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.
5. Product pages have patterns for dashboard, website, workflow, scan, report, artifact, MCP, usage, audit, billing.
6. Forms support auth/secret setup without exposing saved secrets.
7. Artifact previews support OpenAPI, MCP bundle, CLI patch, verification transcript, readiness report.
8. Generative UI component mappings exist for `record_card`, `records_table`, `form_error`, `confirmation`, `status_panel`, `artifact_preview`, `fallback_text`.
9. Error UI aligns with API error envelope and shows request ID/next action.
10. Accessibility requirements cover keyboard, focus, labels, contrast, dialogs, status text.
11. Responsive behavior is defined for mobile/tablet/desktop.
12. CLI command blocks support copy, context, warnings, expected success.
13. Components avoid nested cards and use tables for operational density.
14. Risky actions use explicit confirmation and destructive styling where appropriate.

## 29. Open Questions

1. Should Khanect ship its own Generative UI renderer package or only JSON payload schemas?
2. Which shadcn registry structure should store app components and generative UI components?
3. Which exact Hugeicons set should be licensed/installed?
4. Should marketing pages share same token palette or use separate brand layer?
5. What chart library should be standardized for usage and readiness charts?
6. Should CLI screenshots/asciinema appear in product UI or docs only?
7. What max table density is acceptable for audit/usage pages?
8. Should status colors be strict WCAG-tested custom semantic tokens instead of utility variants?

## 30. Milestone 1 Website Readiness Target Copy System

This target overlay does not replace current Website, workflow, scan, or SaaS Action Readiness UI states. Website connection/setup uses `needs_setup`, `connected`, `scan_ready`, `blocked`, `disabled`; existing SaaS Action Readiness uses `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`; Website Readiness target assessment uses separate `WebsiteReadiness` namespace from [glossary](website-readiness/glossary.md).

| UI concept            | Target copy rule                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Assessment lifecycle  | Label `pending`, `running`, `completed`, `blocked`, `failed` as assessment state, never website connection or workflow state.                                      |
| Diagnostic score      | Label **Diagnostic score**. It explains checks; it does not authorize eligibility.                                                                                 |
| Mandatory gates       | Label each gate `pass`, `fail`, `blocked`, `unknown`, `error`, or profile-authorized `not_applicable`; no green aggregate when any applicable gate lacks `pass`.   |
| Aggregate eligibility | Use only **Pass** or **Non-passing**. Do not serialize or imply richer aggregate precedence.                                                                       |
| Freshness             | Show evidence timestamp/window when available; use **Unknown** or **Stale** rather than implying current evidence.                                                 |
| Unsupported/target    | Use **Planned target**, **Not supported**, or **Contract-only**. Never use **verified**, **safe**, **production-ready**, or **supported** without matrix evidence. |
| Metadata upload       | Button label: **Upload metadata**. Show exact payload summary and fresh confirmation; show local rejection reason without prohibited values.                       |

Never use score/gate copy to promise ranking, indexing, traffic, citation, answer inclusion, universal model/client behavior, security/compliance/WCAG conformance, production safety, automatic deployment, browser support, or Lighthouse 100. Use [claims policy](website-readiness/claims-policy.md), [capability matrix](website-readiness/capability-matrix.md), and [validation contract](website-readiness/validation-contract.md) as authorities.
