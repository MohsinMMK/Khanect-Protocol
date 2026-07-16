# ADR-015 — Website Readiness diagnosis-only customer-agent handoff

## Status

Accepted target boundary

## Date

2026-07-15

## Owner and approver source

Owner: product owner. Approver source: explicit product-owner decision in current planning session, 2026-07-15.

## Context

Website Readiness needs to tell a customer and that customer's AI agent what deployed-site evidence was observed, what may need attention, and how to rerun verification. Earlier Website Readiness target wording allowed Khanect-local branches, patches, and patch application. That wording conflicts with current product direction: a customer-controlled AI agent, using its own repository authority and tools, owns every repository change.

Existing SaaS Action Readiness patch, MCP, artifact, and mock-runtime behavior is separate historical/current product material. This ADR does not change it.

## Decision

Website Readiness is diagnosis-only:

- Khanect emits bounded evidence, limitations, human findings, and machine-readable customer-agent handoffs.
- A handoff may identify deployed observation, likely impact, confidence, unknown source location, desired end state, customer-agent discovery instructions, and rerun verification criteria.
- Khanect core, Website Readiness CLI, Website Readiness MCP tools, and Website Readiness skills do not edit customer repositories, generate or apply patches, execute remediation shell commands, merge, deploy, or authorize another actor to do so.
- The customer-controlled AI agent owns repository discovery, code changes, tests, review, and deployment decisions. A customer reruns Khanect to obtain new diagnostic evidence.
- Live evidence cannot establish an exact repository file or prove ranking, indexing, citation, answer inclusion, traffic, conversion, or any other causal outcome.

This decision supersedes ADR-009 and ADR-010 only for future Website Readiness proposal, patch, and remediation semantics. ADR-009, ADR-010, and all existing SaaS Action Readiness patch behavior remain unchanged outside Website Readiness.

## Scope

Applies to future Website Readiness profile, report, handoff, CLI, MCP, skill, and roadmap wording. It does not create a runtime, public API, source schema, browser runner, crawler, repository integration, dashboard, paid monitoring service, or support claim.

## Consequences

Website Readiness target contracts use diagnosis and customer-agent handoff terms rather than Khanect-local patch/application terms. Future M4 work may provide free repeatable CLI/MCP/skill distribution only as read-only diagnostic surfaces. Future paid monitoring/dashboard work may reuse redacted evidence contracts, but requires separate authorization, storage, retention, deletion, scheduling, billing, and hosted-egress decisions.

## Rejected or deferred alternatives

- Khanect-generated or Khanect-applied repository patches are rejected for Website Readiness.
- Repository shell remediation, merge, deploy, remote PR creation, and automatic remediation are rejected for Website Readiness.
- Customer-agent source correlation, revision matching, and exact source-file attribution remain deferred; ADR-006 controls deployment-revision correlation.

## Evidence

Accepted-boundary provenance: explicit product-owner decision dated 2026-07-15. Evidence: this ADR and updated Website Readiness target contracts. This documentation is not executable evidence or public support proof.

## Claims impact

Claims may describe bounded deployed-site observations and customer-agent handoff limitations only. They must not promise code changes, ranking or AI-answer outcomes, repository-file attribution, security/accessibility/compliance conformance, or production readiness.

## Validation

Review Website Readiness contracts and roadmap for conflicting patch/application language. Preserve existing SaaS Action Readiness material as separate historical/current behavior. No runtime validation follows from this ADR.

## Non-goals

No patch generation, apply command, repository write, remote PR, merge, deploy, automatic remediation, hosted monitoring, billing, dashboard, crawler, browser execution, or revision implementation.

## Unresolved items

- Exact additive M4.1 record fields, trusted template catalog, permitted parameter vocabulary, bounds, rejection codes, and compatibility procedure — Owner: unassigned. [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md) accepts M4.1 privacy boundaries; acceptance trigger for executable detail is M4.1b/c adversarial evidence tests.
- User-facing Website Readiness CLI/MCP/skill distribution — Owner: unassigned. Acceptance trigger: M4 sequential gate validation.
- Paid monitoring/dashboard authorization and operations — Owner: unassigned. Acceptance trigger: separate managed-service design and approval.

## Trigger

Before any Website Readiness report, CLI, MCP, skill, or remediation-related implementation is published or implemented.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md), [ADR-006](ADR-006-source-and-deployment-revision-marker.md), [ADR-010](ADR-010-local-branch-patch-and-remote-pr-states.md), [ADR-014](ADR-014-agent-skill-adapter-support-matrix.md), [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md).
