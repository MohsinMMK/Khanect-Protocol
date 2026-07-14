# ADR-008 — Browser adapter reference engine

## Status

Accepted target contract

## Date

2026-07-14

## Owner and approver source

Owner: product owner role. Approver source: product owner role, 2026-07-14.

## Context

Browser evidence needs scoped target coverage without current support overclaim.

## Decision

Target contract is Playwright Chromium, Firefox, and WebKit. Lighthouse is Chromium-only. Exact `Lighthouse 100` wording needs named pinned fixture plus pinned Lighthouse, Chromium, configuration, environment, date, and evidence.

## Scope

Target contract only; executable evidence and support status remain inactive/planned.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

One-engine universal coverage, arbitrary-site Lighthouse 100, and present support claims are rejected.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), and this ADR.

## Claims impact

Browser claims must name target/evidence scope and never guarantee outcome.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No browser runner, fixture, Lighthouse run, or support activation.

## Unresolved items

- Pinned fixture, tool/browser/config/environment evidence, and support activation — Owner: unassigned. Acceptance trigger: executable three-engine and Lighthouse evidence before support or exact-100 claim.

## Trigger

Before browser adapter implementation, support activation, or exact Lighthouse claim.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
