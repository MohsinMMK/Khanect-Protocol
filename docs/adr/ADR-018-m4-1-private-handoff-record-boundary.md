# ADR-018 — M4.1 private handoff record boundary

## Status

Accepted target boundary

## Date

2026-07-15

## Owner and approver source

Owner: product owner. Approver source: explicit product-owner decision in current M4.1 planning session, 2026-07-15.

## Context

[ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) establishes that Website Readiness diagnoses and a customer-controlled AI agent owns repository work. M4.1 needs private, closed handoff-record contracts before any live verifier, browser, CLI, MCP, skill, or customer-agent integration exists.

Arbitrary caller/site text, URLs, paths, raw-target digests, source fragments, credentials, and tool output can carry prohibited content. A digest of prohibited input does not make that input permitted. Filesystem temporary evidence also adds platform, cleanup, retention, and hostile-filesystem risks not needed by M4.1's pure record work.

## Decision

M4.1 uses these boundaries:

- No `CustomerAgentHandoffState` enum, values, wire state, or delivery lifecycle is defined. Locally returned handoff-artifact presence means emitted; a typed rejection record means withheld; absence means no artifact. These facts do not model delivery, acknowledgement, consumption, customer change, or rerun lifecycle.
- Machine records are closed metadata/code-only records: stable Khanect-owned IDs, enums, bounded approved parameters, coarse counts, authorized timestamps/durations, validated normalized records, limitations, redaction/rejection codes, and Khanect-owned rejection-field enums. Rejection records never accept caller-provided path text. They contain no arbitrary caller, site, observed, or instructional text.
- Human prose derives only from Khanect-owned static template IDs plus approved parameters limited to closed enums, Khanect-owned IDs, bounded numeric/coarse-count values, and authorized normalized temporal values. It cannot introduce arbitrary caller/site/observed/instructional strings, code, patches, shell commands, or repository-mutation authority.
- Trusted local construction mints random opaque `assessment_id` and `target_ref` references with library-owned, field-specific prefixes and no target/caller payload. Runtime-issued handles, not TypeScript brands or serialized strings, authorize trusted construction. Serialized references are pseudonymous and potentially identifying. Raw parser/envelope verification checks grammar, kind, schema, and digest only; its issuance provenance is `unknown` and it cannot prove randomness, non-derivation, or target ownership. Grammar/digest-valid wire data cannot enter trusted construction solely by verification. M4.1 records no host, path, URL, raw-target digest, repository path, or source location. Customer supplies target/repository context separately to its AI agent.
- M4.1 returns values in memory only. M4.1 itself does not persist values or manage retention: it creates no filesystem temporary evidence, file export, upload, external-agent invocation, dashboard storage, or delivery-success record. Downstream caller, provider, log, backup, or agent-tool retention is outside M4.1; M4.1 makes no downstream deletion guarantee.
- M4.1b private code is additive in `packages/website-readiness/src/m4/`. It uses strict validated input, domain-separated SHA-256 digest, and digest recomputation at acceptance boundaries. A digest proves canonical-byte equality only; it is not authenticity, secrecy, provenance, target ownership, or safe-preimage proof. [ADR-019](ADR-019-m4-1c-trusted-template-projection.md) controls any M4.1c trusted-template projection; M4.1c has no package-root export authority.
- Milestones 1–3 schemas, exports, enum values, goldens, digest domains, and serialized bytes remain unchanged.

## Scope

This ADR was documentation authority for M4.1a and remains boundary authority for M4.1. M4.1b now supplies private executable closed-schema, digest-recomputation, rejection, compatibility, and adversarial no-leak evidence under `packages/website-readiness/src/m4/`; it creates no package export, CLI, MCP tool, skill, network request, browser run, temporary filesystem adapter, file export, upload, retention service, customer-agent call, support claim, or public runtime.

M4.1c now supplies private executable trusted-template, compatibility, deterministic, and adversarial no-leak evidence under `packages/website-readiness/src/m4/`; it remains internal with no package-root export, consumer API, delivery, or support claim.

## Consequences

M4.1 code may use only fresh typed projections of admitted metadata/code fields. Raw or arbitrary values cannot be admitted by redaction, hashing, or later filtering. A future delivery lifecycle requires separate evidence and approval after a real local distribution workflow exists.

Secure temporary evidence, platform-specific cleanup, and residual-data claims remain deferred to later accepted security work. [ADR-020](ADR-020-m4-2-static-verifier-security-profile.md) supersedes [ADR-016](ADR-016-bounded-public-deployment-verifier-security.md) only for M4.2 selected-target bounded-memory static evidence lifecycle; ADR-016 remaining secure-temp, browser/Lighthouse, hosted, and expansion scope stays deferred. [ADR-006](ADR-006-source-and-deployment-revision-marker.md) and [ADR-017](ADR-017-bounded-public-crawl-scope.md) remain deferred.

## Rejected or deferred alternatives

- M4.1 handoff lifecycle enum or delivery/acknowledgement/consumption/change/rerun states.
- Arbitrary bounded text, redacted raw text, raw target/URL/path, or raw-target digest in M4.1 records.
- Temporary filesystem evidence, local file export, upload, external-agent invocation, M4.1 persistence or managed retention, dashboard storage, or deletion guarantee.
- New dependency or modification of Milestone 1–3 schemas, exports, enum values, goldens, digest domains, or serialized bytes.

## Evidence

Accepted-boundary provenance: explicit product-owner decision dated 2026-07-15. This ADR and related contracts are target documentation, not executable evidence, privacy/compliance proof, public support proof, or release evidence.

## Claims impact

M4.1b may be described as private, memory-only closed machine-record implementation evidence only. M4.1c may be described only as private internal English-only static observation-summary projection-preview evidence under ADR-019, with declarative machine codes and no complete handoff, consumer API, delivery, or external-agent call. M4.1 itself does not persist values or manage retention, and makes no downstream deletion guarantee. M4.1 must not be described as a live verifier, safe storage, agent delivery, AI-agent integration, complete handoff, or support. No claim may imply ranking, indexing, citation, traffic, conversion, exact source attribution, or causal outcome.

## Validation

Before M4.1 capability evidence changes, executable tests must prove closed-field admission, raw-JSON/hostile-object rejection, domain-separated digest recomputation, trusted-template-only human projection, rejection behavior, prohibited-data canary absence from values/errors/logs/snapshots, and M1–M3 byte/schema compatibility.

## Non-goals

No network, DNS, browser, Lighthouse, axe, crawler, revision correlation, CLI, MCP, skill, repository mutation, patch, shell remediation, merge, deploy, file export, upload, external-agent call, M4.1 persistence or managed retention, dashboard, billing, or managed monitoring.

## Unresolved items

- Broader M4.1c template catalog, localization, and projection-version migration — Owner: unassigned. The six-template English-only base preview has private executable evidence; M4.5 catalog design and evidence are required for broader diagnostics.
- Broader template catalog, complete handoff wording, package exports, and consumer compatibility procedure — Owner: unassigned. M4.5/M4.6/M4.7 approval and evidence are required.
- Any future handoff delivery lifecycle — Owner: unassigned. Acceptance trigger: approved local distribution workflow and evidence.
- Live verifier temporary evidence, platform cleanup, and residual-data controls — Owner: unassigned. Acceptance trigger: accepted ADR-016 follow-up security design.

## Trigger

Before M4.1 private record/schema implementation or any claim about customer-agent handoff storage, redaction, delivery, retention, or deletion.

## Related contracts

[ADR-006](ADR-006-source-and-deployment-revision-marker.md), [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [ADR-016](ADR-016-bounded-public-deployment-verifier-security.md), [ADR-017](ADR-017-bounded-public-crawl-scope.md), [ADR-019](ADR-019-m4-1c-trusted-template-projection.md), [Glossary](../website-readiness/glossary.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md), [Capability matrix](../website-readiness/capability-matrix.md).
