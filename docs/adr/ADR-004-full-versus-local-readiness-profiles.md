# ADR-004 — Full versus local readiness profiles

## Status

Accepted

## Date

2026-07-14

## Owner and approver source

Owner: product owner role for local-profile boundary. Approver source: product owner role, 2026-07-14. Full-profile rules have no approver; owner unassigned.

## Context

Local-first target needs clear profile boundary before cloud/provider design.

## Decision

Define `public-web-v1-local` as target local profile. Reserve `public-web-v1-full` identifier only; its providers, cloud behavior, pass rules, and support remain deferred. `public-web-v1` remains contract-only, not release/public offer.

## Scope

Local target uses Gate A privacy, gate, and remediation constraints. Full profile gains no implied implementation.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Incremental/public release interpretation and invented full-profile requirements are rejected.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Public web v1](../website-readiness/public-web-v1.md) and this ADR.

## Claims impact

Claims may describe planned local target only; no full-profile support claim.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No full profile implementation, provider selection, cloud operation, or release decision.

## Unresolved items

- `public-web-v1-full` provider, cloud, and pass rules — Owner: unassigned. Acceptance trigger: approved full-profile architecture before implementation or support claim.

## Trigger

Before full-profile implementation, provider integration, or public release proposal.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
