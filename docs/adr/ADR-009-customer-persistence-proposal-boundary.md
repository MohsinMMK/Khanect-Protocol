# ADR-009 — Customer persistence proposal boundary

## Status

Accepted boundary

## Date

2026-07-14

## Owner and approver source

Owner: product owner role for local remediation boundary. Approver source: product owner role, 2026-07-14. Persistence design has no approver; owner unassigned.

## Context

Target remediation and metadata evidence need non-mutating boundary before persistence design.

## Decision

Current remediation authority ends at local proposal, local branch/worktree, and reviewable patch only. Customer persistence design remains deferred pending the trigger in this ADR.

## Scope

No database selection, customer-data mutation, base-branch write, merge, deploy, or production mutation.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Choosing persistence provider or treating proposal as applied customer state is rejected/deferred.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), and this ADR.

## Claims impact

Claims may describe reviewable local proposal only.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No database, persistence API, mutation, merge, or deployment.

## Unresolved items

- Customer persistence model, provider, durability, and mutation semantics — Owner: unassigned. Acceptance trigger: approved persistence architecture before durable assessment state or customer-data mutation.

## Trigger

Before customer persistence, durable assessment state, or any production mutation.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
