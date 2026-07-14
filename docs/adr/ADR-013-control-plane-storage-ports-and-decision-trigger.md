# ADR-013 — Control-plane storage ports and decision trigger

## Status

Deferred

## Date

2026-07-14

## Owner and approver source

Owner: unassigned. Approver source: no approver; decision deferred.

## Context

Future control plane may need storage abstraction, but provider/port choice is unresolved.

## Decision

Storage ports, provider, tenancy model, durability, encryption, residency, and operational controls are deferred.

## Scope

Future persistent control-plane design only.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Selecting database/object store or asserting storage controls is deferred.

## Evidence

Deferred-decision provenance: no approver. Evidence: [Capability matrix](../website-readiness/capability-matrix.md) and this ADR.

## Claims impact

No persistent-control-plane, tenancy, or storage-security claim is permitted.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No storage package, schema, provider, or migration.

## Unresolved items

- Storage ports, provider, tenancy, durability, encryption, residency, and operations — Owner: unassigned. Acceptance trigger: approved persistent control-plane architecture before storage/provider selection.

## Trigger

Before persistent control-plane storage/provider/port selection.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
