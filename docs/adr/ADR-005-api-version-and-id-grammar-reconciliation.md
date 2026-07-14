# ADR-005 — API version and ID grammar reconciliation

## Status

Deferred

## Date

2026-07-14

## Owner and approver source

Owner: unassigned. Approver source: no approver; decision deferred.

## Context

Current API/prose/shared grammar drift requires deliberate migration design, not docs-only normalization.

## Decision

No API version, resource ID, operation ID, enum, or serialization decision is made. Existing drift must be inventoried in later API work.

## Scope

Applies to future Website Readiness API publication and migrations.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Inventing `proj_`/`workspace_` mapping, new endpoint, or compatibility migration is deferred.

## Evidence

Deferred-decision provenance: no approver. Evidence: [Glossary](../website-readiness/glossary.md), `packages/shared/src/ids.ts`, and this ADR.

## Claims impact

No API support or migration claim is permitted.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No OpenAPI/source edit, ID normalization, or migration.

## Unresolved items

- API version, resource/operation ID grammar, enum mapping, and migration compatibility — Owner: unassigned. Acceptance trigger: approved API migration design before Website Readiness API publication.

## Trigger

Before new Website Readiness API publication or any API/ID/enum migration.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
