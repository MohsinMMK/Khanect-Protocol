# `public-web-v1` target contract

Status: normative target contract. `public-web-v1` is **not** shipped product, public offer, incremental launch, production-ready release, or implementation claim. Full lifecycle launch proof remains controlling.

Authorities: [glossary](glossary.md), [claims policy](claims-policy.md), [capability matrix](capability-matrix.md), [validation contract](validation-contract.md), and [ADR-015](../adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md). Apply the [precedence chain](glossary.md#precedence); this document does not override accepted ADR decisions.

## Defined profile: `public-web-v1-local`

`public-web-v1-local` is target local profile for Website Readiness. It evaluates profile-applicable website properties with local-first analysis, diagnostic score, profile-defined checks, fresh evidence, and mandatory gates. Mandatory gate catalog and eligibility rules are defined in [validation contract](validation-contract.md).

Target journey:

1. User selects website and local assessment scope.
2. Local process evaluates profile-defined checks and presents evidence, diagnostic score, gate verdicts, freshness, limitations, and unsupported/unknown conditions.
3. Khanect emits a bounded human finding and machine-readable handoff for a customer-controlled AI agent. The handoff states observed deployed evidence, likely impact rather than causal proof, limitations, unknown source location when unavailable, desired end state, discovery instructions, and rerun verification criteria.
4. Customer-controlled AI agent owns repository discovery, code changes, tests, review, and deployment decisions. User reruns Khanect after external changes to obtain new evidence.
5. Optional visible **Upload metadata** button appears only for strict metadata export/upload request.
6. Before every upload, UI shows exact payload summary and requires fresh explicit confirmation for that upload.
7. System blocks upload on absent confirmation, unknown field, or redaction uncertainty and creates local rejection evidence without prohibited payload.

Source-derived analysis and evidence stay local by default. No background upload, default upload, remembered consent, organization-wide bypass, or raw-source fallback belongs in this target profile.

## Customer-agent handoff boundary

Website Readiness is diagnosis-only under [ADR-015](../adr/ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md): Khanect core, Website Readiness CLI, Website Readiness MCP tools, and Website Readiness skills do not edit customer repositories, generate or apply patches, execute remediation shell commands, merge, deploy, or authorize another actor to do so. A handoff is information for a customer-controlled AI agent; it is not evidence that Khanect knows an exact source file or that an external change is correct.

Existing SaaS Action Readiness patch, artifact, MCP, and mock-runtime material remains separate historical/current behavior. It does not authorize Website Readiness mutation.

## Upload metadata target boundary

After fresh confirmation, target upload may contain only versioned metadata:

- module/profile/assessment/check/gate identifiers;
- normalized outcomes/verdicts and diagnostic scores;
- timestamps/durations; tool/browser versions; coarse counts;
- salted tenant-scoped identifiers (pseudonymous and potentially identifying); evidence digests; redaction report.

Every allowlisted field/value, including pseudonymous and potentially identifying salted tenant-scoped identifiers, must pass prohibited-value, direct-personal-data, secret, source-content, and re-identification checks. It must not include host, path, query, fragment, URL, raw source, HTML, rendered text, snippets, screenshots, headers, cookies, tokens, secrets, or direct personal data.

Retention/deletion duration, recipients, region, subprocessors, legal basis, re-identification controls, and evidence signing remain unresolved target-only details. This contract does not claim upload controls exist, are legally sufficient, or grant `public-web-v1-full` a capability-matrix `supported` status.

## Reserved profile: `public-web-v1-full`

`public-web-v1-full` is reserved identifier only. Provider requirements, cloud behavior, operational privacy controls, pass rules, and public support remain deferred. No feature may claim full-profile assessment or support from this document.

## Browser and performance boundary

Playwright Chromium, Firefox, and WebKit coverage is target contract, not present support. Chromium-only evidence is partial; without required Firefox and WebKit evidence, affected browser-dependent gates remain `unknown` and aggregate eligibility is `non-passing`. Lighthouse is Chromium-only target contract. `Lighthouse 100` wording needs named pinned fixture and recorded pinned Lighthouse version, Chromium version, configuration, environment, date, and evidence. It cannot describe arbitrary website outcome.

## M4 sequencing boundary

Milestone 4 retains its complete diagnosis program through sequential M4.0–M4.9 gates: contract alignment; closed evidence lifecycle; static network verifier; browser-egress proof; Chromium/axe/Lighthouse evidence; broad diagnostic catalog; human and customer-agent handoff; free CLI/MCP/skill distribution; conditional crawler/revision branches; and final validation. M4.1b has private in-memory closed machine-record evidence only. [ADR-019](../adr/ADR-019-m4-1c-trusted-template-projection.md) authorizes and M4.1c implements only a private English-only six-template `human_summary` base preview, not complete handoff wording or root exports. No handoff enum, arbitrary text/raw target, filesystem temp/export, upload, or external-agent call is authorized. M4.1 itself does not persist values or manage retention; downstream retention/deletion is outside M4.1. This target contract approves no customer-facing M4 runtime. [ADR-020](../adr/ADR-020-m4-2-static-verifier-security-profile.md) is limited M4.2 selected-target static-policy authority; implementation remains absent until executable proof and exact immutable runtime-profile evidence exist. [ADR-016](../adr/ADR-016-bounded-public-deployment-verifier-security.md) remains deferred for browser/Lighthouse, hosted, secure-temp, and expansion scope. [ADR-017](../adr/ADR-017-bounded-public-crawl-scope.md) keeps crawler work deferred. [ADR-006](../adr/ADR-006-source-and-deployment-revision-marker.md) keeps revision correlation deferred.

## Exclusions

This target contract excludes crawler operation, authenticated browsing, provider OAuth, database selection, remote PR implementation, source migration, hosted runtime, automatic deployment, production mutation, and universal agent/client behavior. Existing mock-safe dashboard/API surfaces remain current implementation evidence only; they do not implement Website Readiness assessment, browser coverage, upload enforcement, customer-repository mutation, or full profile.
