# Website Readiness claims policy

Status: normative target policy. Current repository remains mock-first; this policy is not runtime enforcement or legal/compliance advice.

Read [glossary](glossary.md) first. Apply the [precedence chain](glossary.md#precedence); this document does not override accepted ADR decisions. [ADR-015](../adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) controls Website Readiness diagnosis/handoff language. Capability evidence and limits live in [capability matrix](capability-matrix.md); gate language lives in [validation contract](validation-contract.md); target offer boundary lives in [public-web-v1](public-web-v1.md).

## Claim rule

Every normative capability claim must name or link:

1. capability key and profile/version;
2. implementation state, concrete implementation evidence, evidence environment, and public support status;
3. evidence freshness, execution location, input/data class, and emitted evidence or gate relation;
4. future dependency plus relevant browser/tool/version where applicable; and
5. limitation or excluded outcome.

No implementation state or mock/fixture evidence automatically permits `supported`. `public-web-v1` means contract-only target, never shipped release, public offer, incremental launch, or production readiness.

## Allowed target phrasing

Use qualified language:

- “Website Readiness target contract evaluates profile-applicable checks through diagnostic score and mandatory gates.”
- “`public-web-v1-local` is planned target profile; source-derived analysis remains local by default.”
- “Website Readiness target emits bounded diagnosis and a customer-agent handoff; customer-controlled AI agent owns any repository change.”
- “Target upload flow requires visible **Upload metadata** action and fresh per-upload confirmation.”
- “Playwright Chromium, Firefox, and WebKit coverage is target contract; Lighthouse is Chromium-only target contract.”
- “Chromium-only evidence is partial and leaves affected three-engine browser gates `unknown`/non-passing when Firefox or WebKit evidence is absent.”

Use only when matching matrix row says target/planned and context makes current lack of implementation clear.

## Conditional claims

| Subject                | Allowed only with all listed evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mandatory-gate pass    | Profile/version, all applicable gate verdicts, fresh valid evidence, limitations, and no claim beyond evaluated scope.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Local metadata upload  | Exact payload summary, fresh confirmation for that upload, allowlist/redaction report, local rejection record where denied. Current implementation status must remain truthful.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Browser coverage       | Named engine, tool/version, profile, fixture/site scope, date/freshness, evidence environment, support axis, and missing-engine limitation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Lighthouse 100`       | Named pinned fixture plus pinned Lighthouse version, Chromium version, configuration, environment, date, and recorded evidence. Never arbitrary site.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Customer-agent handoff | M4.1 machine record uses only closed metadata/codes. M4.1c implements private internal English-only base projection preview: six static observation templates and declarative machine codes, not complete handoff wording or human/machine actionable parity. Trusted local construction mints random library-owned `assessment_id`/`target_ref` references without target/caller payload. Serialized references are pseudonymous/potentially identifying; wire validation has unknown issuance provenance and cannot prove randomness/non-derivation. M4.1 returns values in memory only and does not itself persist or manage retention; downstream retention/deletion is outside M4.1. No package-root export, upload, external-agent call, patch, shell command, merge, deploy, or outcome guarantee. |

## Prohibited claims

Do not claim or imply Khanect guarantees:

- ranking, indexing, traffic, citation, answer inclusion, retrieval, or discovery by search engine, AI answer engine, model, or client;
- exact ranking cause, exact repository file from live evidence, or that a customer-agent change caused an outcome;
- universal model, agent, browser, or client compatibility;
- security, compliance, legal sufficiency, accessibility conformance, WCAG conformance, privacy compliance, or production safety;
- Website Readiness patch generation/application, remediation shell execution, remote pull request, base-branch write, merge, deployment, production mutation, or automatic remediation;
- current crawler, authenticated browsing, OAuth/provider, hosted service, database, or full-profile operation;
- arbitrary-site or unqualified `Lighthouse 100` result;
- repository or files being Apache-2.0 licensed. Open-core architecture intent does not activate license without approved legal artifacts.

Avoid unqualified words such as “verified,” “safe,” “supported,” “production-ready,” “automatic,” “guaranteed,” “public release,” and “compliant.” Replace with concrete scope and evidence.

## Egress and privacy language

Safe target wording: “Local profile keeps analysis and source-derived evidence local by default. User may explicitly request upload of strict allowlisted metadata after fresh confirmation.”

Never imply upload controls currently operate, are legally sufficient, or establish retention, deletion, recipients, region, subprocessors, legal basis, re-identification controls, or evidence signing. Those operational details and `public-web-v1-full` support remain deferred.

Strict allowlist excludes host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, and direct personal data. Salted tenant-scoped identifiers are pseudonymous and potentially identifying, permitted only as strict metadata after fresh consent and field screening. Every allowlisted field/value must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks; unknown fields, redaction uncertainty, or missing consent fail closed in target design.

## Review checklist

Before publishing claim, verify matrix row and answer:

- Is this target contract or current evidence?
- Does it preserve Website Readiness and SaaS Action Readiness separation?
- Does it say customer-controlled agent owns repository mutation?
- Does it avoid ranking/citation/conversion causation and unsupported source-file attribution?
- Does browser/performance language name evidence scope and missing-engine limitation?
- Does it avoid prohibited outcomes, operating claims, and legal promises?
