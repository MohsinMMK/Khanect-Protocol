# Website Readiness validation contract

Status: normative design contract. Fixtures below are non-executable contract evidence, not runtime, browser, cloud, upload, or policy-enforcement proof.

Authorities: [glossary](glossary.md), [local profile](public-web-v1.md), [capability matrix](capability-matrix.md), [claims policy](claims-policy.md). Apply the [precedence chain](glossary.md#precedence); this document does not override accepted ADR decisions.

## Contract inputs and outputs

Future assessment record conceptually identifies `module_id`, profile/version, assessment, checks, evidence tier/freshness, gate verdicts, diagnostic score, handoff artifact or typed rejection record where applicable, and provenance. M4.1 defines no `CustomerAgentHandoffState` enum, values, or wire state; artifact/rejection presence has only local emitted/withheld/absent meaning under [ADR-018](../adr/ADR-018-m4-1-private-handoff-record-boundary.md). Exact source/API serialization remains deferred. This document uses `WebsiteReadiness` target namespace from glossary. A handoff is diagnosis-only: it cannot grant Khanect repository-mutation authority or prove an exact source file/cause.

Each mandatory gate emits exact `GateVerdict`: `pass | fail | blocked | unknown | error | not_applicable`.

Aggregate output is **binary eligibility only**: `pass` or `non-passing`. This contract intentionally defines no richer aggregate enum, serialization, or precedence among `fail`, `blocked`, `unknown`, and `error`.

## `public-web-v1-local` mandatory gates

Every listed gate is mandatory unless explicit versioned profile rule marks it `not_applicable` with reason and evidence:

1. evidence integrity;
2. scope completeness;
3. privacy/egress safety;
4. security baseline;
5. accessibility baseline;
6. performance budget;
7. search-readiness baseline;
8. agent-readability baseline;
9. customer-agent handoff safety — conditional only when a handoff is proposed or emitted; it governs bounded, non-mutating diagnostic output.

Exact check composition, thresholds, freshness windows, and applicability rules remain versioned-profile details. This contract does not state they exist in current code.

## Eligibility rules

- Diagnostic score never authorizes or blocks aggregate eligibility.
- Aggregate eligibility may be `pass` only when every applicable mandatory gate is `pass`.
- Low score with all applicable mandatory gates passing may be `pass`; show low score prominently as warning/context.
- Score cannot rescue failed or unavailable gate.
- Missing, stale, `unknown`, `blocked`, or `error` evidence fails closed for mandatory gate and yields `non-passing` eligibility.
- `not_applicable` is valid only when explicit versioned profile rule provides reason and evidence. Applicability uncertainty is `unknown` and `non-passing`.
- `warning` is `CheckOutcome`, not `GateVerdict`; it cannot silently substitute for mandatory-gate `pass`.

## Upload/egress validation target

Local analysis and source-derived evidence stay local by default. Visible **Upload metadata** action requires exact payload summary and fresh explicit confirmation for each upload.

Allowed target categories only: versioned module/profile/assessment/check/gate IDs; normalized outcomes/verdicts; scores; timestamps/durations; tool/browser versions; coarse counts; salted tenant-scoped identifiers (pseudonymous and potentially identifying); evidence digests; redaction report.

Salted tenant-scoped identifiers are pseudonymous and potentially identifying; every allowlisted field/value must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks. Reject and record local rejection evidence for missing confirmation, unknown field, redaction uncertainty, or attempted host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, direct personal data, or re-identifying content. No background upload or raw-source fallback.

Operational retention/deletion, recipients, region, subprocessors, legal basis, re-identification controls, and signing remain deferred. Contract cannot support privacy/compliance claim or `public-web-v1-full` operation.

## Normative design fixtures

| Fixture                                                                           | Required per-gate result                        | Aggregate assessment eligibility                                                     | Contract consequence / claim scope                                                                                |
| --------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Score `100`, security gate `fail`                                                 | security `fail`                                 | `non-passing`                                                                        | Score cannot rescue gate.                                                                                         |
| Score `100`, evidence-integrity evidence missing                                  | evidence integrity `unknown`                    | `non-passing`                                                                        | Missing evidence fails closed.                                                                                    |
| Low score, all applicable gates `pass`                                            | all applicable `pass`                           | `pass`                                                                               | Low score remains warning/context only.                                                                           |
| Stale accessibility evidence                                                      | accessibility `unknown`                         | `non-passing`                                                                        | Fresh valid evidence required.                                                                                    |
| Tool error during performance check                                               | performance `error`                             | `non-passing`                                                                        | Error does not become warning/pass.                                                                               |
| Scope inspection blocked                                                          | scope completeness `blocked`                    | `non-passing`                                                                        | Blocked evidence does not pass.                                                                                   |
| Explicit profile rule excludes customer-agent handoff with reason/evidence        | handoff safety `not_applicable`                 | `pass` only if every other applicable mandatory gate passes; otherwise `non-passing` | Valid N/A requires profile rule, reason, and evidence.                                                            |
| Adapter asserts N/A without profile rule                                          | affected gate `unknown`                         | `non-passing`                                                                        | Applicability uncertainty fails closed.                                                                           |
| Chromium passes, Firefox lacks required target evidence                           | relevant browser-dependent gate `unknown`       | `non-passing`                                                                        | Three-engine target is not one-engine support.                                                                    |
| Arbitrary site reports Lighthouse score `100`                                     | —                                               | —                                                                                    | Exact-100 claim is out of scope unless named pinned fixture/tool/browser/config/environment/date evidence exists. |
| Upload contains source/secret/direct personal or re-identifying content           | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Reject; no raw fallback.                                                                                          |
| Upload consent absent                                                             | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Fresh confirmation required.                                                                                      |
| Upload payload has unknown field                                                  | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Allowlist fails closed.                                                                                           |
| Connected URL only, no scoped assessment evidence                                 | scope completeness `unknown`                    | `non-passing`                                                                        | Connection state is not assessment evidence.                                                                      |
| Legacy SaaS Action Readiness score/artifact only                                  | Website Readiness evidence integrity `unknown`  | `non-passing`                                                                        | Separate module/state namespace.                                                                                  |
| Request promises ranking, indexing, citation, answer inclusion, or traffic        | —                                               | —                                                                                    | Prohibited public-claim scope; no outcome guarantee.                                                              |
| Handoff claims Khanect edits, patches, executes remediation, merges, or deploys   | handoff safety `fail`                           | `non-passing`                                                                        | Customer-controlled AI agent owns repository changes; Khanect remains diagnosis-only.                             |
| Request includes crawler, database selection, OAuth/provider, or source migration | —                                               | —                                                                                    | Out of profile scope; crawler remains deferred under ADR-017 with no implementation inference.                    |
| Request claims source/deployment revision correlation without ADR-006 approval    | evidence integrity `unknown`                    | `non-passing`                                                                        | ADR-006 remains deferred; no correlation claim or implementation is authorized.                                   |

## Evidence record target

Future evidence must preserve profile/version, check/gate identity, outcome/verdict, evidence tier, freshness, tool/browser/config/environment where applicable, scope, limitation, provenance, and redaction/rejection status. M4.1 machine handoff records admit only closed metadata/codes: stable trusted IDs, enums, bounded numeric/coarse-count values, authorized normalized temporal values, limitations, and redaction/rejection codes. M4.1c implements only a private English-only base projection preview: six static observation templates and declarative machine codes, not full human/machine actionable parity. No arbitrary caller/site/observed/instructional text, raw target, or raw-target digest is admitted. Trusted local M4.1 construction mints random library-owned `assessment_id` and `target_ref` references without target/caller payload. Serialized references are pseudonymous and potentially identifying; raw parser/envelope verification has unknown issuance provenance and cannot prove randomness, non-derivation, or target ownership. Grammar/digest-valid wire records cannot enter trusted construction solely by verification. M4.1 returns values in memory only, has no package-root projection export, and itself does not persist values or manage retention; downstream caller/provider/log/backup/agent-tool retention is outside M4.1 and no downstream deletion guarantee exists. Presence of record is not evidence validity; mandatory gate policy decides eligibility.

## Current-state limit

Current repository tests and Vite+ validation prove repository health or named mock/local behavior only. They do not prove this contract, Website Readiness runtime enforcement, browser coverage, Lighthouse outcome, metadata upload, privacy control, full-profile support, or public release.
