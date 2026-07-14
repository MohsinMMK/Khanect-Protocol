# Khanect Protocol

Khanect Protocol is a SaaS platform that turns authenticated SaaS applications into agent-ready systems. A founder or developer connects a live URL and a repository, guides Khanect toward one workflow at a time, and receives three production-oriented outputs:

- a validated OpenAPI specification,
- a generated Model Context Protocol (MCP) server,
- and an installable patch that can be applied through the Khanect CLI.

The beta is designed for SaaS founders who want their own application to become usable by ChatGPT, Claude, internal AI agents, and future IDE-agent integrations without hand-building every API, OAuth wrapper, MCP endpoint, and agent UI contract from scratch.

## Product Direction

Khanect Protocol treats agent readiness as a full lifecycle:

1. Connect a website and repository.
2. Describe one important authenticated workflow.
3. Let Khanect analyze routes, forms, APIs, auth state, and UI behavior.
4. Generate OpenAPI, MCP, and installable artifacts.
5. Verify the workflow through non-destructive browser checks.
6. Run the MCP server locally or publish it to Khanect-hosted infrastructure.
7. Monitor agent traffic and business outcomes from the dashboard.

The first beta targets authenticated SaaS applications, using a generic CRM as the running example. Example workflows include listing contacts, creating leads, updating deal stages, viewing account history, and summarizing overdue tasks.

## Documentation Index

| File                                                        | Purpose                                                                                                               |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Root Design Contract](DESIGN.md)                           | Google-compatible DESIGN.md file with shadcn preset `b7qSYDHIyh`, semantic tokens, exports, and implementation rules. |
| [Product Requirements](docs/01-prd.md)                      | Personas, scope, journeys, requirements, metrics, acceptance criteria, and product risks.                             |
| [Technical Requirements](docs/02-trd.md)                    | Frontend, backend, workers, infrastructure, runtime, observability, and delivery constraints.                         |
| [Architecture](docs/03-architecture.md)                     | Split-plane architecture, ingestion, workflow scanning, generation pipeline, data flow, retries, and failure modes.   |
| [CLI and Installation](docs/04-cli-and-installation.md)     | CLI-first onboarding, commands, artifact preview, patch application, local runtime, and hosted publish flow.          |
| [API, Auth, and OpenAPI](docs/05-api-auth-openapi.md)       | REST resources, auth model, OAuth wrapper, generated OpenAPI lifecycle, scopes, and external access.                  |
| [MCP and Generative UI](docs/06-mcp-generative-ui.md)       | MCP generation, tool contracts, runtime behavior, Generative UI payloads, CRM examples, and fallbacks.                |
| [Design System](docs/07-design-system.md)                   | Spacious premium enterprise UI direction, tokens, layout, components, states, charts, and accessibility.              |
| [Data Model](docs/08-data-model.md)                         | Core entities, relationships, lifecycle state, billing usage, audit logs, and future workspace support.               |
| [Security and Compliance](docs/09-security-compliance.md)   | Tenant isolation, secrets, consent, safe crawling, rate limits, auditability, and beta security posture.              |
| [Roadmap](docs/10-roadmap.md)                               | Phased delivery plan, launch gates, dependencies, hosted runtime expansion, and future IDE support.                   |
| [GTM and Monetization](docs/11-gtm-monetization.md)         | Positioning, pricing, agent-traffic billing, acquisition channels, and expansion paths.                               |
| [Implementation Backlog](docs/12-implementation-backlog.md) | Ordered epics, stories, acceptance criteria, dependencies, and suggested build sequence.                              |

## Core Principles

- **Workflow first:** Khanect scans one meaningful workflow at a time, not an entire application blindly.
- **URL and repo together:** live behavior and source structure are both treated as first-class signals.
- **Mostly automatic, evidence backed:** generation should proceed automatically when confidence is high, but readiness requires validation evidence.
- **Safe by default:** beta verification avoids mutating production data unless a later version adds explicit sandbox or staging permissions.
- **Hybrid runtime:** local/self-hosted output is available for developers, while hosted MCP is a paid production path.
- **CLI before IDE:** the first build focuses on a reliable CLI flow. IDE-agent integrations come after the core contracts are stable.

## Beta Stack

| Area                          | Selection                                                                                                                                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                      | React, TypeScript, TanStack Query, Vite+ (`vp`)                                                                                                                                                                                                                                             |
| JavaScript/TypeScript tooling | Vite+ manages JS/TS create, install, dependency updates, env setup, upgrades, dev, check, test, build, preview, package scripts, hooks, staged checks, CI tasks, shadcn commands, and future npm-distributed CLI workflows. Vite remains the underlying web dev/build engine through Vite+. |
| UI                            | Tailwind CSS v4, shadcn UI `base-luma`, Base UI primitives, olive preset `b7qSYDHIyh`, Hugeicons, Outfit, Instrument Sans                                                                                                                                                                   |
| Backend                       | FastAPI and Python async workers with native Python tooling, not `vp`                                                                                                                                                                                                                       |
| Data                          | Supabase/PostgreSQL with row-level security                                                                                                                                                                                                                                                 |
| Crawl                         | Firecrawl for structured discovery and markdown extraction                                                                                                                                                                                                                                  |
| Browser verification          | browser-use for guided non-destructive checks                                                                                                                                                                                                                                               |
| Protocol runtime              | Python MCP SDK                                                                                                                                                                                                                                                                              |
| API docs                      | OpenAPI 3.1 and Swagger UI                                                                                                                                                                                                                                                                  |
| Billing                       | Stripe                                                                                                                                                                                                                                                                                      |
| Product analytics             | PostHog or Mixpanel                                                                                                                                                                                                                                                                         |
| Secrets                       | Supabase metadata with KMS/Vault-backed encrypted secret storage                                                                                                                                                                                                                            |

## Local Development

Install Vite+ (`vp`) using the official Vite+ installer, then use Vite+ commands from the repository root:

```bash
vp install
vp dev apps/web
vp check
vp test
vp build
vp preview apps/web
```

`vp dev apps/web` starts the Vite React dashboard from the official Vite+ app-root target form. `vp preview apps/web` previews the production build. The web app remains mock-safe and exposes Vite-supported plugin routes for local checks:

| Surface        | Default URL         | Purpose                                                                    |
| -------------- | ------------------- | -------------------------------------------------------------------------- |
| Web dashboard  | Vite dev server URL | React dashboard using shadcn semantic tokens and the `b7qSYDHIyh` preset.  |
| Web health     | `/health`           | Mock-safe JSON health response served through the Vite plugin pipeline.    |
| Web shell JSON | `/dev-shell.json`   | Mock-safe dashboard preview model served through the Vite plugin pipeline. |

`vp install`, `vp check`, `vp test`, and `vp build` are the canonical local validation gates. Backend mock surfaces remain package-specific until their owning implementation tasks migrate them.

### Optional local website resource bridge

For an explicit two-process, mock-only website CRUD preview, run these in separate terminals:

```bash
pnpm dev:api
vp dev apps/web
```

The API binds only to `127.0.0.1:4310`; Vite must run at `http://localhost:5173` because local CORS permits that origin only. Create a mock project, then configure browser local storage and reload the web app:

```bash
curl -X POST http://127.0.0.1:4310/api/resources/projects \
  -H 'content-type: application/json' \
  -d '{"name":"Local preview"}'
```

Set `khanect:api-resource-base-url` to `http://127.0.0.1:4310/api/resources` and `khanect:project-id` to returned project ID. After reload, Websites page can create, archive, view archived, restore, and open website detail through local bridge. API uses the Alice/default development fixture unless a caller supplies another mock fixture identity; records remain process-memory only and restart loss is expected. It is not production authentication, durable storage, external verification, or agent readiness. Workflow, scan, artifact, hosted-MCP, and admin adapters remain typed contract previews, not live browser integrations.

## Glossary

- **Website:** A connected SaaS application owned by a Khanect user.
- **Workflow:** One user goal Khanect can expose to agents, such as "create a contact" or "summarize open deals."
- **Scan:** A versioned analysis run for one workflow against a live URL and optional repository context.
- **Artifact:** A generated output, such as an OpenAPI spec, MCP server bundle, CLI patch, report, or verification transcript.
- **Readiness:** A workflow state indicating whether generated artifacts are schema-valid, confidence-scored, and browser-verified.
- **OAuth wrapper:** Khanect's standardized agent-facing authorization layer over an existing target application session or auth mechanism.
- **Generative UI payload:** A structured response that lets AI clients render cards, tables, forms, confirmations, charts, or fallback text.

## What This Repository Contains Today

This repository currently contains the build-ready documentation foundation plus mock-first TypeScript workspace scaffolds, local dev servers, CLI/runtime contracts, and source-based tests. Production infrastructure, real external service integrations, and generated customer artifacts remain deferred to owning implementation tasks.
