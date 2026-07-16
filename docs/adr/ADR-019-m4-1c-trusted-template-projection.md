# ADR-019 — M4.1c trusted-template projection preview

## Status

Accepted target boundary

## Date

2026-07-16

## Owner and approver source

Owner: product owner. Approver source: explicit product-owner decision in current M4.1c planning session, 2026-07-16.

## Context

[ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) establishes diagnosis-only Website Readiness. [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md) establishes private, memory-only M4.1 records with no delivery lifecycle or customer-agent invocation. M4.1b implements private closed machine records, trusted local construction, unknown wire issuance provenance, rejection records, canonical digest verification, and adversarial tests.

M4.1c needs a narrowly bounded human projection from trusted M4.1b construction. Arbitrary caller, site, observed, or instructional text would violate ADR-018. Generic M4.1b codes do not implement M4.5 diagnostic catalog coverage, M4.6 complete handoff wording, or M4.7 consumer distribution.

## Decision

M4.1c defines a private, English-only base projection preview. It is not final diagnostic wording, localization, a complete customer-agent handoff, an agent delivery mechanism, a support claim, or an M4.5/M4.6/M4.7 substitute.

### Immutable catalog

Projection version is `1`. This exact six-row catalog is accepted:

| Kind       | Existing code            | Template ID                                | Exact ASCII text                                                       | Discovery code                      | Desired-state code         | Rerun code                     |
| ---------- | ------------------------ | ------------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------- | -------------------------- | ------------------------------ |
| finding    | `evidence_unavailable`   | `m41c.finding.evidence-unavailable.v1`     | `Required evidence is unavailable.`                                    | `evidence_availability_review`      | `evidence_available`       | `after_evidence_update`        |
| finding    | `manual_review_required` | `m41c.finding.manual-review-required.v1`   | `Manual review is required.`                                           | `manual_review`                     | `manual_review_complete`   | `after_manual_review`          |
| finding    | `policy_limited`         | `m41c.finding.policy-limited.v1`           | `Assessment is limited by current policy.`                             | `policy_scope_review`               | `policy_scope_confirmed`   | `after_policy_update`          |
| limitation | `no_live_verifier`       | `m41c.limitation.no-live-verifier.v1`      | `Live website verification is not available in this assessment.`       | `live_verifier_availability_review` | `live_evidence_available`  | `when_live_verifier_available` |
| limitation | `no_source_correlation`  | `m41c.limitation.no-source-correlation.v1` | `This assessment does not identify a repository source location.`      | `source_context_review`             | `source_context_available` | `after_source_context_update`  |
| limitation | `private_contract_only`  | `m41c.limitation.private-contract-only.v1` | `This output is private contract evidence and is not a support claim.` | `support_status_review`             | `support_status_explicit`  | `after_capability_update`      |

Guidance values are declarative codes only. They are not executable instructions, source locations, shell commands, patches, repository actions, or mutation authority.

### Projection rules

- Projection accepts trusted M4.1b builder input only. It must not project raw/wire envelopes, raw records, code lists, template IDs, arbitrary prose, locale, parameter bags, or rejection records.
- Output uses `human_summary`, not `human_text`. It contains exact static observation lines only. Structured discovery, desired-state, and rerun codes remain machine fields; M4.1c does not claim full actionable human/machine parity.
- Findings precede limitations. Codes sort in ASCII order within each kind. Every admitted code produces one item. `human_summary` joins item texts with LF (`\n`) and has no trailing LF.
- Catalog text is ASCII, one line, and excludes control characters, ANSI escapes, bidi controls, line separators, and lone surrogates.
- Projection has at most six items. Template IDs are at most 96 UTF-8 bytes; item text at most 256 UTF-8 bytes; each structured item at most 1024 UTF-8 bytes; complete projection at most 6144 UTF-8 bytes.
- Output is freshly allocated and deeply frozen. There is no truncation, fallback, locale selection, or caller-selected template rendering.
- Any wording change requires a new template ID. Any projection shape, ordering, or bound change requires a new projection version.

### Internal-only surface

M4.1c modules remain internal. It adds no package-root exports, package subpaths, consumer API, CLI, MCP tool, skill, customer-agent invocation, or API compatibility commitment. Root export and consumer-contract decisions wait for M4.6/M4.7 real consumers.

M4.1c must keep `wr.customer-agent-handoff` `contract_only` and `planned`. After executable M4.1c proof, documentation may add a separate private projection-preview evidence row; this ADR alone creates no runtime or capability evidence.

## Scope

This ADR authorizes exact private M4.1c projection contract work only. It does not authorize live evidence, network, browser, filesystem temporary data, storage, export, upload, retention, delivery, arbitrary text or parameters, repository access, patch, shell command, merge, deployment, ranking/AEO/LLM outcome claim, complete handoff, or public support.

## Consequences

M4.1b code is current private executable evidence for closed machine records and tests. M4.1c must preserve M1–M3 and M4.1b schemas, exports, canonical bytes, digest domains, literal digest goldens, and behavior. Trusted projection remains separate from grammar/digest-valid wire data whose issuance provenance is unknown.

M4.5 owns broader diagnostic catalog templates. M4.6 owns complete human/machine handoff wording. M4.7 owns CLI/MCP/skill distribution and any consumer compatibility design.

## Rejected or deferred alternatives

- Arbitrary caller, site, observed, instructional, localized, or parameterized text.
- Full actionable human/machine parity in M4.1c.
- Package-root exports, package subpaths, or a stable consumer API before M4.6/M4.7.
- Customer-agent invocation, delivery state, acknowledgement, consumption, repository mutation, patch, shell remediation, merge, or deployment.
- Claiming six generic templates are SEO, AEO, LLM, framework, e-commerce, or complete diagnostic coverage.

## Evidence

Accepted-boundary provenance: explicit product-owner decision dated 2026-07-16. Private executable evidence now exists at `packages/website-readiness/src/m4/projection-types.ts`, `templates.ts`, `projection.ts`, and their focused tests. This remains internal private projection-preview evidence only, not public support, agent delivery, privacy/compliance proof, or release evidence.

## Claims impact

Describe this only as private English-only base projection-preview evidence: static observation-summary machinery with declarative machine codes, no complete handoff, no consumer API, no external-agent call, and no outcome guarantee.

## Validation

Focused tests prove exact catalog bytes, one-to-one machine-item/summary-line identity, deterministic subset/permutation order, bounds, deep freeze, hostile-object and prototype-pollution refusal, no canary leakage, trusted-builder-only admission, unknown wire-provenance exclusion, and M1–M3/M4.1b compatibility. Root/package validation remains required for any later consumer or capability change.

## Non-goals

No package-root export, package subpath, CLI, MCP, skill, network, browser, static verifier, storage, export, upload, customer-agent invocation, delivery, localization, arbitrary text/parameters, full customer-agent handoff, repository mutation, patch, shell command, merge, deploy, or ranking/AEO/LLM outcome claim.

## Unresolved items

- Broader diagnostic template catalog and version migration — Owner: unassigned. Acceptance trigger: M4.5 catalog design and evidence.
- Complete human/machine handoff wording and consumer contract — Owner: unassigned. Acceptance trigger: M4.6 approval and evidence.
- Root exports, CLI/MCP/skill distribution, and compatibility policy — Owner: unassigned. Acceptance trigger: M4.7 consumer design and evidence.

## Trigger

Before M4.1c private trusted-template projection implementation or any claim about a human summary, template catalog, or consumer API.

## Related contracts

[ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md), [Glossary](../website-readiness/glossary.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md), [Capability matrix](../website-readiness/capability-matrix.md).
