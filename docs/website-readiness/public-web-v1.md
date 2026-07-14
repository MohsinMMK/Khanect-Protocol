# `public-web-v1` target contract

Status: normative target contract. `public-web-v1` is **not** shipped product, public offer, incremental launch, production-ready release, or implementation claim. Full lifecycle launch proof remains controlling.

Authorities: [glossary](glossary.md), [claims policy](claims-policy.md), [capability matrix](capability-matrix.md), [validation contract](validation-contract.md). Apply the [precedence chain](glossary.md#precedence); this document does not override accepted ADR decisions.

## Defined profile: `public-web-v1-local`

`public-web-v1-local` is target local profile for Website Readiness. It evaluates profile-applicable website properties with local-first analysis, diagnostic score, profile-defined checks, fresh evidence, and mandatory gates. Mandatory gate catalog and eligibility rules are defined in [validation contract](validation-contract.md).

Target journey:

1. User selects website and local assessment scope.
2. Local process evaluates profile-defined checks and presents evidence, diagnostic score, gate verdicts, freshness, limitations, and unsupported/unknown conditions.
3. User reviews remediation proposal. Any change ends at local branch/worktree plus reviewable patch.
4. Optional visible **Upload metadata** button appears only for strict metadata export/upload request.
5. Before every upload, UI shows exact payload summary and requires fresh explicit confirmation for that upload.
6. System blocks upload on absent confirmation, unknown field, or redaction uncertainty and creates local rejection evidence without prohibited payload.

Source-derived analysis and evidence stay local by default. No background upload, default upload, remembered consent, organization-wide bypass, or raw-source fallback belongs in this target profile.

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

## Remediation boundary

Target remediation is non-destructive and reviewable:

- allowed endpoint: local branch/worktree plus patch;
- no base-branch write, merge, deployment, production mutation, or remote PR creation;
- remote draft PR is future-deferred and needs separate owner approval plus security review.

## Browser and performance boundary

Playwright Chromium, Firefox, and WebKit coverage is target contract, not present support. Lighthouse is Chromium-only target contract. `Lighthouse 100` wording needs named pinned fixture and recorded pinned Lighthouse version, Chromium version, configuration, environment, date, and evidence. It cannot describe arbitrary website outcome.

## Exclusions

This target contract excludes crawler operation, authenticated browsing, provider OAuth, database selection, remote PR implementation, source migration, hosted runtime, automatic deployment, production mutation, and universal agent/client behavior. Existing mock-safe dashboard/API surfaces remain current implementation evidence only; they do not implement Website Readiness assessment, browser coverage, upload enforcement, or full profile.
