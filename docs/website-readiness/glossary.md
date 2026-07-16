# Website Readiness glossary

Status: normative target contract. Not runtime/API schema.

This glossary governs [claims](claims-policy.md), [profile scope](public-web-v1.md), [capabilities](capability-matrix.md), and [validation](validation-contract.md). It does not change current mock-first implementation, serialized values, or API contracts.

## Precedence

When wording conflicts, apply this chain: **accepted ADR decisions** > **five Website Readiness normative contracts** (this glossary, claims policy, `public-web-v1`, capability matrix, validation contract) > **README and docs 01–12 informational overlays**. [ADR-015](../adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) controls Website Readiness diagnosis and customer-agent handoff semantics; existing SaaS Action Readiness behavior remains separate.

## Module boundary

- **Website Readiness** — first target Khanect module. It evaluates profile-applicable website properties through versioned profiles, checks, evidence, diagnostic score, mandatory gates, and diagnosis-only customer-agent handoffs. It is not a saved URL, a connected website, a successful scan, local MCP eligibility, hosted readiness, SaaS action execution, or authority to change a customer repository.
- **SaaS Action Readiness** — separate/additive workflow-oriented product area. Existing workflow, scan, artifact, patch, MCP, and readiness behavior remains under its existing contracts. It is not Website Readiness proof or mutation authority.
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

| Type                        | Exact values                                                    | Meaning                                                                             |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `AssessmentState`           | `pending \| running \| completed \| blocked \| failed`          | Lifecycle of assessment work.                                                       |
| `CheckOutcome`              | `pass \| fail \| warning \| unknown \| error \| not_applicable` | Outcome for one diagnostic check.                                                   |
| `EvidenceTier`              | `none \| self_reported \| static \| runtime \| external`        | Strength/source category; tier alone does not authorize support.                    |
| `GateVerdict`               | `pass \| fail \| blocked \| unknown \| error \| not_applicable` | Outcome for one mandatory gate.                                                     |
| `CustomerAgentHandoffState` | No M4.1 enum, values, or wire state                             | Future conceptual term only; no value grants Khanect repository-mutation authority. |

M4.1 defines no `CustomerAgentHandoffState` enum, values, or wire state under [ADR-018](../adr/ADR-018-m4-1-private-handoff-record-boundary.md). Locally returned handoff-artifact presence means emitted; typed rejection-record presence means withheld; absence means no artifact. These facts do not model delivery, acknowledgement, consumption, customer change, or rerun lifecycle. `blocked` in `AssessmentState` or `GateVerdict` does not replace existing website, workflow, or SaaS Action Readiness `blocked`. Exact future wire representation remains deferred.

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

## Diagnosis and public claims

- **Diagnosis** — bounded report of observed evidence, check outcome, likely impact, limitation, and rerun verification criteria. It does not prove a causal ranking, indexing, citation, traffic, conversion, accessibility, security, compliance, or production outcome.
- **Customer-agent handoff** — human and machine-readable diagnosis for a customer-controlled AI agent. M4.1 machine records use only closed metadata/codes. M4.1c implements a private English-only base projection preview of six static observation templates plus declarative machine codes; it is not complete handoff wording or full human/machine actionable parity. Trusted local construction mints random library-owned `assessment_id`/`target_ref` references without target/caller payload. Serialized references are pseudonymous/potentially identifying; grammar/digest-valid wire values have unknown issuance provenance and cannot prove randomness/non-derivation. M4.1 itself does not persist values or manage retention; downstream retention/deletion is outside M4.1. Customer agent owns repository access, code changes, tests, review, and deployment decisions.
- **CustomerAgentHandoffState** — future conceptual term only. M4.1 defines no enum, values, or wire state; it cannot attribute a customer change to Khanect or prove a website outcome. See ADR-018.
- **Public claim** — externally visible statement governed by [claims policy](claims-policy.md), linked to capability row, profile/version, evidence environment/freshness, execution location, and limitation.
- **Release boundary** — `public-web-v1` remains contract-only. Full lifecycle launch proof remains required before public or production release claims.

## Browser and performance terms

- **Playwright three-engine contract** — target contract for Chromium, Firefox, and WebKit. It is not current implemented support.
- **Chromium-only evidence** — partial private evidence only. It cannot satisfy browser-dependent target gates when Firefox or WebKit evidence is missing; affected gates remain `unknown` and aggregate eligibility remains `non-passing`.
- **Lighthouse result** — Chromium-only target tool result. Exact `Lighthouse 100` language is permitted only for named pinned fixture with pinned Lighthouse, Chromium, configuration, environment, date, and recorded evidence; never arbitrary sites.
