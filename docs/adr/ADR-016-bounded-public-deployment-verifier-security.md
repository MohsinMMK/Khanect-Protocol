# ADR-016 — Bounded public deployment verifier security

## Status

Partially superseded for M4.2 by ADR-020; otherwise proposed/deferred

## Date

2026-07-15

## Owner and approver source

Owner: unassigned for remaining deferred scope. Approver source: ADR-020 has explicit product-owner approval for its M4.2 static scope only.

## Context

Future Website Readiness needs bounded live public-site observations for diagnosis and customer-agent handoff. This introduces SSRF, DNS rebinding, redirect, browser-egress, privacy, abuse, and temporary-evidence risks. Existing contracts do not approve a public network verifier.

## Proposed direction

A future verifier may be local, private, diagnostic-only, and `not_supported`. It may observe only a caller-selected public target after policy validation, emit redacted evidence and limitations, and never edit customer repositories or promise website outcomes. It must not be treated as a crawler, browser support activation, hosted monitoring service, or production approval.

[ADR-020](ADR-020-m4-2-static-verifier-security-profile.md) resolves exact M4.2 selected-target static HTTPS transport and closed-evidence decisions. It does not authorize browser navigation, Lighthouse, hosted execution, secure temporary files, crawler behavior, or any future verifier expansion.

## Remaining decisions before implementation

Only verifier scope outside ADR-020 remains unresolved and requires accepted follow-up decision with named owner/approver:

| Decision area                                                                                                               | Remaining decision                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M4.2 static runtime, target/request, redirect, DNS/connection, TLS, robots, authorization/abuse, bounded in-memory evidence | Resolved only for selected-target static scope by ADR-020. Runtime authorization still fails closed until exact `validated_runtime_profiles` evidence exists.                                                                                                                     |
| Secure temporary evidence lifecycle                                                                                         | Deferred: platform guarantees, ownership/mode/no-follow controls, cleanup after cancellation/signal, and residual-data claims remain outside ADR-020.                                                                                                                             |
| Browser and Lighthouse egress                                                                                               | Deferred: one named browser-wide and Lighthouse-wide deny-by-default outbound architecture must prove documents, frames, redirects, speculative loads, subresources, WebSockets, EventSource, workers, and tool-controlled Chrome. Playwright interception alone is insufficient. |
| Hosted execution and future verifier expansion                                                                              | Deferred: any scope beyond ADR-020 needs separate accepted policy, owner, approver, and executable evidence.                                                                                                                                                                      |

## Scope

This ADR controls only deferred verifier scope outside ADR-020. It preserves Website Readiness diagnosis-only boundaries under [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), the three-engine target under [ADR-008](ADR-008-browser-adapter-reference-engine.md), and deferred revision correlation under [ADR-006](ADR-006-source-and-deployment-revision-marker.md).

## Consequences

ADR-020 is M4.2 static-policy authority only; it creates no implementation evidence or support claim. Browser runner, Lighthouse runner, crawler, user-facing live verifier command, hosted monitoring, secure-temp behavior, and all scope expansions remain unapproved here. Chromium-only evidence, if later collected under a separately accepted design, remains partial and non-passing for current three-engine browser-dependent gates.

## Claims impact

No claim may describe the verifier as safe, implemented, supported, private by guarantee, zero-side-effect, crawler-capable, browser-complete, or production-ready. GET/HEAD requests can still cause server-side effects; future wording must say only that intended mutation methods and retained browser state are bounded by accepted policy.

## Validation

Before implementation approval, review this ADR against Website Readiness contracts and provide deterministic adversarial tests for every accepted mechanism. Browser/Lighthouse mode requires direct browser-wide egress proof, not only application-layer routing tests.

## Non-goals

No crawler, authenticated flow, cookie retention, form submission, download, service-worker activation, revision correlation, repository write, customer-agent execution, hosted monitoring, tenant storage, dashboard, billing, or deployment.

## Unresolved items

ADR-020 resolves M4.2 static rows only. Remaining rows are unresolved: exact runtime-profile entries with executable evidence, secure temporary evidence lifecycle, browser/Lighthouse egress, hosted execution, and all future expansions. Acceptance trigger: separate accepted security decision with exact constants, supported platforms, named owner/approver, and testable enforcement architecture.

## Trigger

Before browser/tool execution, hosted execution, secure temporary-file guarantees, or any verifier capability outside ADR-020.

## Related contracts

[ADR-006](ADR-006-source-and-deployment-revision-marker.md), [ADR-008](ADR-008-browser-adapter-reference-engine.md), [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [ADR-020](ADR-020-m4-2-static-verifier-security-profile.md), [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md).
