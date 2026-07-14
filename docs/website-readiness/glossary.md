# Website Readiness glossary

Status: normative target contract. Not runtime/API schema.

This glossary governs [claims](claims-policy.md), [profile scope](public-web-v1.md), [capabilities](capability-matrix.md), and [validation](validation-contract.md). It does not change current mock-first implementation, serialized values, or API contracts.

## Precedence

When wording conflicts, apply this chain: **accepted ADR decisions** > **five Website Readiness normative contracts** (this glossary, claims policy, `public-web-v1`, capability matrix, validation contract) > **README and docs 01–12 informational overlays**. Overlays summarize and link; they do not redefine ADR or contract semantics.

## Module boundary

- **Website Readiness** — first target Khanect module. It evaluates profile-applicable website properties through versioned profiles, checks, evidence, diagnostic score, and mandatory gates. It is not a saved URL, a connected website, a successful scan, local MCP eligibility, hosted readiness, or SaaS action execution.
- **SaaS Action Readiness** — separate/additive workflow-oriented product area. Existing workflow, scan, artifact, and readiness behavior remains under its existing contracts.
- **Target contract** — approved design requirement for future implementation. It is not evidence that feature ships, works, is publicly supported, or is production-ready.
- **Profile** — versioned set of applicable gates, check composition, evidence requirements, and limits. `public-web-v1-local` is defined target profile. `public-web-v1-full` is reserved; providers, cloud behavior, and pass rules remain deferred.
- **Capability** — versioned product behavior tracked through independent implementation state, evidence environment, and public support status in [capability matrix](capability-matrix.md).

## Existing state namespaces — unchanged

These status sets retain current meanings. Shared lexical overlap is not semantic equivalence.

| Namespace                | Existing values                                                    | Meaning here                                                                            |
| ------------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Website connection/setup | `needs_setup`, `connected`, `scan_ready`, `blocked`, `disabled`    | Current website-resource lifecycle; not Website Readiness assessment verdict.           |
| SaaS Action Readiness    | `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted` | Existing action/workflow readiness vocabulary; not Website Readiness assessment result. |
| Workflow lifecycle       | `draft`, `scanning`, `active`, `blocked`, `archived`               | Existing workflow resource lifecycle; not Website Readiness assessment result.          |

Source authority for current serialized shared statuses: `packages/shared/src/statuses.ts`. Milestone 1 creates no source, persistence, API, ID, or serialization migration.

## `WebsiteReadiness` target namespace

Future contracts use this namespace/module mapping, not existing shared status fields:

| Type               | Exact values                                                              | Meaning                                                                      |
| ------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `AssessmentState`  | `pending \| running \| completed \| blocked \| failed`                    | Lifecycle of assessment work.                                                |
| `CheckOutcome`     | `pass \| fail \| warning \| unknown \| error \| not_applicable`           | Outcome for one diagnostic check.                                            |
| `EvidenceTier`     | `none \| self_reported \| static \| runtime \| external`                  | Strength/source category of evidence; tier alone does not authorize support. |
| `GateVerdict`      | `pass \| fail \| blocked \| unknown \| error \| not_applicable`           | Outcome for one mandatory gate.                                              |
| `RemediationState` | `not_proposed \| proposed \| applied_local \| verified_local \| rejected` | State of local remediation proposal/application.                             |

`blocked` in `AssessmentState` or `GateVerdict` does not replace existing website, workflow, or SaaS Action Readiness `blocked`. Exact wire representation is deferred to future implementation.

## Assessment and evidence

- **Assessment** — bounded evaluation for one website under one profile/version.
- **Check** — individual measurement that emits `CheckOutcome`; checks may inform score, evidence, and gates.
- **Mandatory gate** — profile-defined authorization condition. Every applicable gate must pass before aggregate eligibility can be `pass`; see [validation contract](validation-contract.md).
- **Diagnostic score** — explanatory score. It never authorizes or blocks aggregate eligibility.
- **Evidence** — provenance-bearing input/result supporting a check or gate.
- **Evidence freshness** — profile-defined time validity. Missing or stale mandatory-gate evidence is non-passing.
- **Evidence tier** — `EvidenceTier` category, not proof of correctness, safety, or support.
- **Local rejection evidence** — local record that attempted metadata upload was denied because consent, field allowlist, or redaction safety failed. It contains no prohibited payload.
- **Upload metadata** — visible user-triggered control permitted by target local profile. It may send only strict allowlisted metadata after fresh per-upload confirmation; it is not currently implemented.

## Remediation and public claims

- **Remediation proposal** — reviewable suggested change; no automatic mutation.
- **Local branch/worktree** — isolated local change location. Current v1 target remediation ends here.
- **Patch** — reviewable local change bundle. It may be proposed, applied locally, and verified locally only under target contract.
- **Remote draft PR** — deferred future option, not promised or permanently rejected. Requires separate approval and security review.
- **Public claim** — externally visible statement governed by [claims policy](claims-policy.md), linked to capability row, profile/version, evidence environment/freshness, execution location, and limitation.
- **Release boundary** — `public-web-v1` remains contract-only. Full lifecycle launch proof remains required before public or production release claims.

## Browser and performance terms

- **Playwright three-engine contract** — target contract for Chromium, Firefox, and WebKit. It is not current implemented support.
- **Lighthouse result** — Chromium-only target tool result. Exact `Lighthouse 100` language is permitted only for named pinned fixture with pinned Lighthouse, Chromium, configuration, environment, date, and recorded evidence; never arbitrary sites.
