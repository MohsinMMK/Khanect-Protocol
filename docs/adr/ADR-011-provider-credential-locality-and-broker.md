# ADR-011 — Provider credential locality and broker

## Status

Deferred

## Date

2026-07-14

## Owner and approver source

Owner: unassigned. Approver source: no approver; decision deferred.

## Context

Provider credentials would cross local trust boundary and need deliberate broker model.

## Decision

Credential locality, provider list, broker architecture, storage, consent, rotation, and audit controls are deferred.

## Scope

Future provider/OAuth/broker integrations only.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Selecting provider, OAuth flow, broker, or cloud credential store is deferred.

## Evidence

Deferred-decision provenance: no approver. Evidence: [Public web v1](../website-readiness/public-web-v1.md) and this ADR.

## Claims impact

No provider connection, OAuth, credential safety, or broker claim is permitted.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No OAuth, provider integration, secret handling, or broker implementation.

## Unresolved items

- Provider list, credential locality, broker, consent, rotation, and audit controls — Owner: unassigned. Acceptance trigger: approved credential trust-boundary design before any provider credential crosses it.

## Trigger

Before any provider credential crosses local trust boundary.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
