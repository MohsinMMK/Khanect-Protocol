# ADR-006 — Source and deployment revision marker

## Status

Deferred

## Date

2026-07-14

## Owner and approver source

Owner: unassigned. Approver source: no approver; decision deferred.

## Context

Cross-runtime assessment needs future correlation design, but no accepted marker grammar exists.

## Decision

Revision-marker format, provenance method, retention, and correlation semantics are deferred.

## Scope

Future source/deployment evidence correlation only.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Choosing commit hash, build ID, deployment ID, or fallback marker is deferred.

## Evidence

Deferred-decision provenance: no approver. Evidence: [Validation contract](../website-readiness/validation-contract.md) and this ADR.

## Claims impact

No claim may state source/deployment correlation exists.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No marker schema, source instrumentation, or deployment integration.

## Unresolved items

- Revision-marker format, provenance, and correlation semantics — Owner: unassigned. Acceptance trigger: approved cross-runtime correlation design before implementation.

## Trigger

Before cross-runtime source/deployment revision correlation is implemented.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
