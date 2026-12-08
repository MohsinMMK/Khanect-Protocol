# ADR-017 — Bounded public crawl scope

## Status

Proposed/deferred; not runtime authority

## Date

2026-07-15

## Owner and approver source

Owner: unassigned. Approver source: no approver; crawler scope remains deferred.

## Context

A future customer may want multi-page public-site diagnostic evidence. Current `public-web-v1` explicitly excludes crawler operation. A candidate bounded scope was discussed, but no authorization, safety, or runtime design has been accepted.

## Proposed direction

Candidate future ceiling: at most 25 pages and depth 2 from a caller-selected public target. This is a planning candidate only, not a default, flag, fixture authority, runtime interface, or implementation approval.

## Required decisions before implementation

A separate accepted decision must define target authorization/attestation, supported schemes/ports, same-site/cross-origin rule, robots behavior and user-agent/contact identity, discovery sources, canonical handling, per-origin/global concurrency and rate, request/byte/decompression/time budgets, redirect behavior, DNS/SSRF/peer enforcement, sensitive-content and evidence handling, abuse controls, stop conditions, and browser interaction. It must also define how crawler evidence remains distinct from search-engine indexing or ranking outcomes.

## Scope

Future crawler operation only. It does not change current exact selected-page target scope, M4.2 static verifier security profile, browser target, revision correlation, diagnosis-only handoff, CLI/MCP/skills, or paid monitoring decisions.

## Consequences

Crawler remains excluded from `public-web-v1` and has no implementation authority. M4 may document crawler as blocked/deferred but must not add crawl code, dormant crawl flags, crawl schema fields, discovery traversal, sitemap traversal, or test bypasses based on this ADR.

## Claims impact

No claim may state that Khanect crawls, indexes, discovers, ranks, or verifies complete site coverage. Future bounded observations cannot prove indexing, citation, answer inclusion, traffic, conversion, or ranking.

## Validation

Before acceptance, require deterministic fixtures for robots, authorization, URL scope, redirect, SSRF/rebinding, budget, and stop conditions. This document alone proves none.

## Non-goals

No runtime crawler, sitemap traversal, browser automation, authenticated session, form interaction, download, service worker, hosted monitoring, repository mutation, or deployment.

## Unresolved items

All required decisions remain unresolved. Acceptance trigger: separately accepted crawler security/product design with exact limits and named owner/approver.

## Trigger

Before any crawler implementation, crawler CLI/MCP exposure, or crawler-related claim.

## Related contracts

[ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [ADR-016](ADR-016-bounded-public-deployment-verifier-security.md), [ADR-020](ADR-020-m4-2-static-verifier-security-profile.md), [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md).
