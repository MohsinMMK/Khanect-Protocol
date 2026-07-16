# ADR-016 — Bounded public deployment verifier security

## Status

Proposed/deferred; not implementation approval

## Date

2026-07-15

## Owner and approver source

Owner: unassigned. Approver source: no approver; security design remains deferred.

## Context

Future Website Readiness needs bounded live public-site observations for diagnosis and customer-agent handoff. This introduces SSRF, DNS rebinding, redirect, browser-egress, privacy, abuse, and temporary-evidence risks. Existing contracts do not approve a public network verifier.

## Proposed direction

A future verifier may be local, private, diagnostic-only, and `not_supported`. It may observe only a caller-selected public HTTP/HTTPS target after policy validation, emit redacted evidence and limitations, and never edit customer repositories or promise website outcomes. It must not be treated as a crawler, browser support activation, hosted monitoring service, or production approval.

No request, connection, browser navigation, tool run, or code implementation is authorized by this proposal.

## Required decisions before implementation

All following constants and mechanisms are unresolved and require an accepted follow-up decision with named owner/approver:

| Decision area                 | Required unresolved decision                                                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supported platform/runtime    | Exact OS, runtime, sandbox primitives, and fail-closed unsupported-platform behavior.                                                                                                                                                                                                    |
| Target and request bounds     | Exact scheme/port policy, request count, response-header/body limits, decompression limit, concurrency, rate, total duration, and per-operation timeout.                                                                                                                                 |
| Redirect policy               | Exact redirect count, cross-origin policy, downgrade refusal, revalidation, and transcript redaction.                                                                                                                                                                                    |
| DNS/connection enforcement    | All-answer A/AAAA handling, special-use address sets, resolver behavior, connection pinning, peer verification, proxy/environment handling, and rebinding response.                                                                                                                      |
| TLS                           | Certificate, hostname, chain, protocol, and failure behavior; no bypass semantics.                                                                                                                                                                                                       |
| Robots                        | User-agent/contact identity; unavailable, malformed, unreachable, and disallow policy.                                                                                                                                                                                                   |
| Authorization and abuse       | Caller attestation/target-ownership posture, third-party target rules, rate limiting, concurrency limits, abuse reporting, and suspension response.                                                                                                                                      |
| Evidence lifecycle            | Allowed transient data, secure-temp platform guarantees, ownership/mode/no-follow controls, quotas, logs/errors, cleanup on success/error/cancel/signal, and stated limits after process or host failure.                                                                                |
| Browser and Lighthouse egress | One named browser-wide and Lighthouse-wide deny-by-default outbound architecture that proves enforcement for documents, frames, redirects, speculative loads, subresources, WebSockets, EventSource, workers, and tool-controlled Chrome. Playwright interception alone is insufficient. |

## Scope

Future local public-site verifier only. It must preserve Website Readiness diagnosis-only boundaries under [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), the three-engine target under [ADR-008](ADR-008-browser-adapter-reference-engine.md), and deferred revision correlation under [ADR-006](ADR-006-source-and-deployment-revision-marker.md).

## Consequences

Until accepted decisions exist, no live HTTP transport, DNS resolver, browser runner, Lighthouse runner, crawler, user-facing live verifier command, or hosted monitoring feature is approved. Chromium-only evidence, if later collected under a separately accepted design, remains partial and non-passing for current three-engine browser-dependent gates.

## Claims impact

No claim may describe the verifier as safe, implemented, supported, private by guarantee, zero-side-effect, crawler-capable, browser-complete, or production-ready. GET/HEAD requests can still cause server-side effects; future wording must say only that intended mutation methods and retained browser state are bounded by accepted policy.

## Validation

Before implementation approval, review this ADR against Website Readiness contracts and provide deterministic adversarial tests for every accepted mechanism. Browser/Lighthouse mode requires direct browser-wide egress proof, not only application-layer routing tests.

## Non-goals

No crawler, authenticated flow, cookie retention, form submission, download, service-worker activation, revision correlation, repository write, customer-agent execution, hosted monitoring, tenant storage, dashboard, billing, or deployment.

## Unresolved items

Every row in Required decisions before implementation remains unresolved. Acceptance trigger: separate accepted security decision with exact constants, supported platforms, named owner/approver, and testable enforcement architecture.

## Trigger

Before implementation of any live public deployment verifier transport or browser/tool execution.

## Related contracts

[ADR-006](ADR-006-source-and-deployment-revision-marker.md), [ADR-008](ADR-008-browser-adapter-reference-engine.md), [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md).
