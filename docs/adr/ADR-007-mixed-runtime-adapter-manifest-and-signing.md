# ADR-007 — Mixed-runtime adapter manifest and signing

## Status

Deferred

## Date

2026-07-14

## Owner and approver source

Owner: unassigned. Approver source: no approver; decision deferred.

## Context

Non-local/mixed-runtime adapters need trust design not present in Gate A.

## Decision

Adapter manifest format, signer, verification, key custody, rotation, and trust policy are deferred.

## Scope

Future non-local/mixed-runtime adapter trust only.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Treating target adapters as signed or choosing signing system is deferred.

## Evidence

Deferred-decision provenance: no approver. Evidence: [Capability matrix](../website-readiness/capability-matrix.md) and this ADR.

## Claims impact

No claim may state adapters are signed, verified, or universally compatible.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No manifest, cryptography, key handling, or adapter runtime.

## Unresolved items

- Manifest format, signer, verification, key custody, rotation, and trust policy — Owner: unassigned. Acceptance trigger: approved trust design before non-local mixed-runtime adapter implementation.

## Trigger

Before non-local mixed-runtime adapter trust or signing implementation.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
