# ADR-010 — Local branch, patch, and remote PR states

## Status

Accepted current-v1 boundary; remote PR deferred

**Supersession note:** [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) supersedes this ADR's local branch/patch semantics for future Website Readiness only. This ADR remains current/history material for separate SaaS Action Readiness behavior.

## Date

2026-07-14

## Owner and approver source

Owner: product owner role for current-v1 boundary. Approver source: product owner role, 2026-07-14. Remote draft-PR option has no approver; owner unassigned.

## Context

Remediation needs safe present boundary while preserving future option.

## Decision

Current v1 ends at local branch/worktree plus reviewable patch. Remote draft PR is future-deferred, neither promised nor permanently rejected.

## Scope

Current target permits no base-branch write, merge, deploy, remote PR creation, or production mutation.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Automatic remote PR and permanent remote-PR prohibition are both rejected.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Evidence: [Public web v1](../website-readiness/public-web-v1.md) and this ADR.

## Claims impact

No claim may promise remote PR, merge, deploy, or automatic remediation.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No git provider integration, remote operation, or deployment.

## Unresolved items

- Remote draft-PR future option — Owner: unassigned. Acceptance trigger: separate product-owner-role approval and security review before remote adapter implementation.

## Trigger

Before remote draft-PR adapter work; requires separate owner approval and security review.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
