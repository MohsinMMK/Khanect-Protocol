# ADR-003 — Score and mandatory-gate semantics

## Status

Accepted

## Date

2026-07-14

## Owner and approver source

Owner: product owner role. Approver source: product owner role, 2026-07-14.

## Context

Diagnostic score must not hide failed mandatory conditions.

## Decision

All applicable mandatory gates must pass for aggregate assessment eligibility `pass`; otherwise eligibility is `non-passing`. Score is diagnostic only: low score may accompany pass, and score never rescues failed/unavailable gate. Missing, stale, unknown, blocked, or error evidence fails closed. `not_applicable` needs explicit versioned profile rule, reason, and evidence.

## Scope

Defines per-gate verdict and binary eligibility only; no richer aggregate serialization or precedence.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Score threshold as eligibility rule and adapter-defined N/A are rejected.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Validation contract](../website-readiness/validation-contract.md) and this ADR.

## Claims impact

No claim may call a score alone verified, safe, supported, or passing.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No runtime policy engine, threshold, check composition, or serialized aggregate state.

## Unresolved items

- Exact check composition, thresholds, and freshness windows — Owner: unassigned. Acceptance trigger: approved versioned profile and executable policy design before runtime implementation.

## Trigger

Before executable policy/gate implementation or public assessment claim.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
