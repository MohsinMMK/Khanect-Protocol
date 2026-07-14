# ADR-001 — Open-core license and proprietary boundary

## Status

Accepted architecture; license activation deferred

## Date

2026-07-14

## Owner and approver source

Owner: product owner role for accepted architecture. Approver source: product owner role, 2026-07-14. License activation has no approver; owner unassigned.

## Context

Khanect needs an explicit architecture boundary without claiming current repository licensing.

## Decision

Architecture intends local CLI, local MCP, schemas, policy engine, evidence format, adapters, and generated skills as open-core components. Hosted services and control plane remain proprietary-boundary candidates. This decision does not license any file, package, or repository.

## Scope

Applies to architecture and claims only; no package ownership, distribution, or license-file decision.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Repository Apache-2.0 activation is deferred. It remains blocked on ownership, `LICENSE`, `NOTICE`, trademark, contributor, third-party, and proprietary-boundary review plus tracked artifacts.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), and this ADR.

## Claims impact

Do not state repository/files are Apache-2.0 licensed.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No license activation, file headers, package ownership, legal compliance, or hosted-boundary implementation.

## Unresolved items

- License activation and legal owner identity — Owner: unassigned. Acceptance trigger: approved ownership, `LICENSE`, `NOTICE`, trademark, contributor, third-party, and proprietary-boundary review with required artifacts tracked.

## Trigger

Activate only after required legal review is approved and required artifacts are tracked.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
