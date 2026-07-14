# Website Readiness validation contract

Status: normative design contract. Fixtures below are non-executable contract evidence, not runtime, browser, cloud, upload, or policy-enforcement proof.

Authorities: [glossary](glossary.md), [local profile](public-web-v1.md), [capability matrix](capability-matrix.md), [claims policy](claims-policy.md). Apply the [precedence chain](glossary.md#precedence); this document does not override accepted ADR decisions.

## Contract inputs and outputs

Future assessment record identifies `module_id`, profile/version, assessment, checks, evidence tier/freshness, gate verdicts, diagnostic score, remediation state, and provenance. Exact source/API serialization remains deferred; this document uses `WebsiteReadiness` target namespace from glossary.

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
9. remediation safety — conditional only when remediation is proposed or applied.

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
| Explicit profile rule excludes remediation with reason/evidence                   | remediation `not_applicable`                    | `pass` only if every other applicable mandatory gate passes; otherwise `non-passing` | Valid N/A requires profile rule, reason, and evidence.                                                            |
| Adapter asserts N/A without profile rule                                          | affected gate `unknown`                         | `non-passing`                                                                        | Applicability uncertainty fails closed.                                                                           |
| Chromium passes, Firefox lacks required target evidence                           | relevant browser-dependent gate `unknown`       | `non-passing`                                                                        | Three-engine target is not one-engine support.                                                                    |
| Arbitrary site reports Lighthouse score `100`                                     | —                                               | —                                                                                    | Exact-100 claim is out of scope unless named pinned fixture/tool/browser/config/environment/date evidence exists. |
| Upload contains source/secret/direct personal or re-identifying content           | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Reject; no raw fallback.                                                                                          |
| Upload consent absent                                                             | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Fresh confirmation required.                                                                                      |
| Upload payload has unknown field                                                  | privacy/egress `fail`; local rejection evidence | `non-passing`                                                                        | Allowlist fails closed.                                                                                           |
| Connected URL only, no scoped assessment evidence                                 | scope completeness `unknown`                    | `non-passing`                                                                        | Connection state is not assessment evidence.                                                                      |
| Legacy SaaS Action Readiness score/artifact only                                  | Website Readiness evidence integrity `unknown`  | `non-passing`                                                                        | Separate module/state namespace.                                                                                  |
| Request promises ranking, indexing, citation, answer inclusion, or traffic        | —                                               | —                                                                                    | Prohibited public-claim scope; no outcome guarantee.                                                              |
| Proposed remote/default-branch mutation                                           | remediation safety `fail`                       | `non-passing`                                                                        | Local branch/worktree + patch only.                                                                               |
| Request includes crawler, database selection, OAuth/provider, or source migration | —                                               | —                                                                                    | Out of profile scope; excluded/deferred with no implementation inference.                                         |

## Evidence record target

Future evidence must preserve profile/version, check/gate identity, outcome/verdict, evidence tier, freshness, tool/browser/config/environment where applicable, scope, limitation, provenance, and redaction/rejection status. Presence of record is not evidence validity; mandatory gate policy decides eligibility.

## Current-state limit

Current repository tests and Vite+ validation prove repository health or named mock/local behavior only. They do not prove this contract, Website Readiness runtime enforcement, browser coverage, Lighthouse outcome, metadata upload, privacy control, full-profile support, or public release.
