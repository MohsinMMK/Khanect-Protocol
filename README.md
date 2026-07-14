# Khanect Protocol

Khanect Protocol is mock-first TypeScript workspace for Khanect product contracts and local development scaffolds.

## Product direction

**Website Readiness** is Khanect's first **target** module. It is a local-first contract for evaluating profile-applicable website properties with diagnostic score, mandatory gates, evidence, and reviewable local remediation proposals.

`public-web-v1` is a normative contract-only target. It is not a shipped release, public offer, production-ready service, or implementation claim. `public-web-v1-local` is defined target profile; `public-web-v1-full` remains reserved until cloud/provider/pass-rule decisions exist.

**SaaS Action Readiness** remains separate and additive. Existing website/workflow, Control API, CLI, MCP, and mock scaffolds describe current or planned SaaS Action Readiness/shared-platform work. They are not Website Readiness runtime or support evidence.

Current repository remains mock-first. Vite dashboard, local resource bridge, and typed adapters support local development preview only; they do not establish crawler, browser, upload, privacy, hosted runtime, security/compliance, or Website Readiness assessment support.

## Website Readiness target contracts

- [Glossary](docs/website-readiness/glossary.md)
- [Claims policy](docs/website-readiness/claims-policy.md)
- [`public-web-v1` target](docs/website-readiness/public-web-v1.md)
- [Capability matrix](docs/website-readiness/capability-matrix.md)
- [Validation contract](docs/website-readiness/validation-contract.md)

Claims must follow matrix status, implementation evidence, environment/freshness, profile, and limitation. No claim guarantees ranking, indexing, traffic, citation, answer inclusion, universal model/client behavior, security/compliance/WCAG conformance, production safety, automatic remediation/deployment, browser support, or arbitrary-site Lighthouse 100. Playwright three-engine and Chromium-only Lighthouse coverage remain target contracts pending executable evidence. Local remediation target ends at local branch/worktree plus reviewable patch; remote PR, merge, and deployment are deferred.

Open-core architecture intent covers local CLI, local MCP, schemas, policy engine, evidence format, adapters, and generated skills. Repository/file Apache-2.0 licensing is inactive pending legal review and required artifacts; do not treat this repository as Apache-2.0 licensed. See [ADR-001](docs/adr/ADR-001-open-core-license-and-proprietary-boundary.md).

## Canonical product documentation

| File                                                        | Purpose                                                                |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Root Design Contract](DESIGN.md)                           | Design preset, tokens, exports, and implementation rules.              |
| [Product Requirements](docs/01-prd.md)                      | Product scope, target overlay, journeys, requirements.                 |
| [Technical Requirements](docs/02-trd.md)                    | Technical target boundaries and current mock-first constraints.        |
| [Architecture](docs/03-architecture.md)                     | Current architecture history and target trust boundaries.              |
| [CLI and Installation](docs/04-cli-and-installation.md)     | Current CLI scaffolds and target local-only remediation boundary.      |
| [API, Auth, and OpenAPI](docs/05-api-auth-openapi.md)       | Current API material, generated OpenAPI separation, drift inventory.   |
| [MCP and Generative UI](docs/06-mcp-generative-ui.md)       | SaaS Action MCP behavior and Website Readiness compatibility boundary. |
| [Design System](docs/07-design-system.md)                   | UI state/copy rules.                                                   |
| [Data Model](docs/08-data-model.md)                         | Current entities and conceptual Website Readiness boundary.            |
| [Security and Compliance](docs/09-security-compliance.md)   | Current controls and target local-source/egress boundary.              |
| [Roadmap](docs/10-roadmap.md)                               | Product-roadmap history plus Milestone 1 contract overlay.             |
| [GTM and Monetization](docs/11-gtm-monetization.md)         | Claims-controlled target positioning.                                  |
| [Implementation Backlog](docs/12-implementation-backlog.md) | Bounded future implementation follow-ups.                              |

## Architecture decision records

1. [ADR-001](docs/adr/ADR-001-open-core-license-and-proprietary-boundary.md)
2. [ADR-002](docs/adr/ADR-002-module-namespace-and-action-readiness-compatibility.md)
3. [ADR-003](docs/adr/ADR-003-score-and-mandatory-gate-semantics.md)
4. [ADR-004](docs/adr/ADR-004-full-versus-local-readiness-profiles.md)
5. [ADR-005](docs/adr/ADR-005-api-version-and-id-grammar-reconciliation.md)
6. [ADR-006](docs/adr/ADR-006-source-and-deployment-revision-marker.md)
7. [ADR-007](docs/adr/ADR-007-mixed-runtime-adapter-manifest-and-signing.md)
8. [ADR-008](docs/adr/ADR-008-browser-adapter-reference-engine.md)
9. [ADR-009](docs/adr/ADR-009-customer-persistence-proposal-boundary.md)
10. [ADR-010](docs/adr/ADR-010-local-branch-patch-and-remote-pr-states.md)
11. [ADR-011](docs/adr/ADR-011-provider-credential-locality-and-broker.md)
12. [ADR-012](docs/adr/ADR-012-log-retention-and-redaction.md)
13. [ADR-013](docs/adr/ADR-013-control-plane-storage-ports-and-decision-trigger.md)
14. [ADR-014](docs/adr/ADR-014-agent-skill-adapter-support-matrix.md)

## Local development

Install Vite+ with official installer, then run from repository root:

```bash
vp install
vp dev apps/web
vp check
vp test
vp build
vp preview apps/web
```

`vp dev apps/web` starts Vite React dashboard. It serves mock-safe `/health` and `/dev-shell.json` through Vite plugin pipeline. Canonical local validation gates: `vp install`, `vp check`, `vp test`, `vp build`.

| Surface        | Default URL         | Purpose                            |
| -------------- | ------------------- | ---------------------------------- |
| Web dashboard  | Vite dev server URL | Mock-safe React dashboard preview. |
| Web health     | `/health`           | Mock-safe JSON health response.    |
| Web shell JSON | `/dev-shell.json`   | Mock-safe dashboard preview model. |

### Optional local website resource bridge

For explicit two-process, mock-only website CRUD preview, run in separate terminals:

```bash
pnpm dev:api
vp dev apps/web
```

API binds only `127.0.0.1:4310`; Vite must run `http://localhost:5173` because local CORS permits that origin only. Create mock project, then configure browser local storage and reload web app:

```bash
curl -X POST http://127.0.0.1:4310/api/resources/projects \
  -H 'content-type: application/json' \
  -d '{"name":"Local preview"}'
```

Set `khanect:api-resource-base-url` to `http://127.0.0.1:4310/api/resources` and `khanect:project-id` to returned project ID. After reload, Websites page can create, archive, show archived, restore, and open website detail through local bridge. API uses Alice/default development fixture unless caller supplies another mock fixture identity; records are process-memory only and restart loss is expected.

It is not production authentication, durable storage, external verification, or agent readiness. Workflow, scan, artifact, hosted-MCP, and admin adapters remain typed contract previews, not live browser integrations.

## Repository status

Repository contains documentation foundation, mock-first TypeScript workspace scaffolds, local dev servers, CLI/runtime contracts, and source-based tests. Production infrastructure, external service integrations, customer artifacts, and Website Readiness executable enforcement remain deferred to owning implementation milestones.
