# ADR-002 — Module namespace and SaaS Action Readiness compatibility

## Status

Accepted

## Date

2026-07-14

## Owner and approver source

Owner: product owner role. Approver source: product owner role, 2026-07-14.

## Context

Website Readiness must become first target module without relabeling existing SaaS Action Readiness or website/workflow states.

## Decision

Website Readiness is first target module. SaaS Action Readiness remains separate/additive. `WebsiteReadiness` target namespace owns `AssessmentState`, `CheckOutcome`, `EvidenceTier`, `GateVerdict`, and future conceptual `CustomerAgentHandoffState`. [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) supersedes prior Website Readiness proposal/patch/remediation semantics with diagnosis-only customer-agent handoff semantics; existing SaaS Action Readiness behavior remains unchanged. [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md) defines no M4.1 `CustomerAgentHandoffState` enum, values, or wire state; future representation remains deferred.

## Scope

Docs-only namespace. Existing website, workflow, shared readiness, API, and serialized values remain unchanged.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Reusing existing `needs_setup`, `blocked`, `partial`, `ready_local`, or `ready_hosted` as Website Readiness assessment semantics is rejected.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Glossary](../website-readiness/glossary.md) and this ADR.

## Claims impact

Claims must distinguish target Website Readiness from current mock/action behavior.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No source/API migration, ID change, or existing status redefinition.

## Unresolved items

None within this ADR's accepted docs-only namespace scope. Future API/ID migration is deferred under ADR-005.

## Trigger

Before any Website Readiness wire format, persistence, or API publication.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
