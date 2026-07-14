# ADR-012 — Log retention and redaction

## Status

Accepted target constraints; operations deferred

## Date

2026-07-14

## Owner and approver source

Owner: product owner role for accepted target constraints; deferred operational details owner unassigned. Approver source: product owner role, 2026-07-14, for accepted constraints; no approver for deferred operations.

## Context

Metadata upload needs strict target egress boundary without operational privacy overclaim.

## Decision

Local analysis/source-derived evidence stays local by default. Visible user-triggered upload requires fresh per-upload confirmation and strict allowlisted metadata only. Unknown fields, redaction uncertainty, or absent consent fail closed and create local rejection evidence; no background upload or raw-source fallback.

## Scope

Allowed metadata: versioned IDs, normalized outcomes/verdicts, scores, timestamps/durations, tool/browser versions, coarse counts, salted tenant-scoped IDs (pseudonymous and potentially identifying), evidence digests, redaction report. Every allowlisted field/value must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks. Prohibited: host, path, query, fragment, URL, source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, direct personal data.

## Consequences

This ADR constrains future work and public wording. Current repository remains mock-first unless separate executable evidence says otherwise.

## Rejected or deferred alternatives

Retention/deletion duration, recipients, region, subprocessors, legal basis, re-identification controls, signing, and full-profile operational support remain deferred.

## Evidence

Accepted-boundary provenance: product owner role approval dated 2026-07-14. Deferred-operation provenance: no approver. Evidence: [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), and this ADR.

## Claims impact

No privacy/compliance/legal-sufficiency or operational-upload claim.

## Validation

Review against Gate A contracts; this ADR is documentation only and proves no runtime behavior.

## Non-goals

No remote storage, redaction runtime, consent UI, retention implementation, or legal assessment.

## Unresolved items

- Retention/deletion duration, recipients, region, subprocessors, legal basis, re-identification controls, and signing — Owner: unassigned. Acceptance trigger: approved operational privacy design before remote receipt/storage, operational claim, or full-profile support.

## Trigger

Before remote receipt/storage, operational privacy claim, or full-profile support.

## Related contracts

[Glossary](../website-readiness/glossary.md), [Claims policy](../website-readiness/claims-policy.md), [Public web v1](../website-readiness/public-web-v1.md), [Capability matrix](../website-readiness/capability-matrix.md), [Validation contract](../website-readiness/validation-contract.md).
