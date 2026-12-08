# ADR-020 — M4.2 static verifier security profile

## Status

Accepted target boundary

## Date

2026-07-16

## Owner and approver source

Owner: product owner. Approver source: explicit product-owner decisions in M4.2 planning and accepted oracle review, 2026-07-16.

## Context

[ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md) makes Website Readiness diagnosis-only: Khanect reports bounded evidence; customer-controlled AI agents own all repository changes. [ADR-016](ADR-016-bounded-public-deployment-verifier-security.md) deferred every live-verifier decision. M4.2 needs a narrowly bounded selected-target static-evidence profile without silently authorizing crawler, browser, hosted, delivery, or remediation behavior.

## Decision

### Authority, stage, and supersession

ADR-020 resolves and supersedes ADR-016 only for M4.2 selected-target static-verifier transport and evidence decisions explicitly listed here. ADR-016 remains controlling and deferred for M4.3 browser/Lighthouse egress, hosted execution, secure temporary-file guarantees, and every capability not expressly authorized by ADR-020. Where these ADRs conflict for M4.2 static verification, ADR-020 controls.

M4.2 may produce private static observations only. M4.5 owns qualified diagnoses, M4.6 owns complete customer-agent handoff wording, and M4.7 owns CLI/MCP/skill distribution and rerun UX. M4.2 does not prove safety, zero side effects, ownership, ranking, indexing, citation, traffic, security, compliance, browser coverage, or public support. `not_supported` remains controlling through M4.2. Before code, capability implementation is `absent`; after executable M4.2 proof it must be reported truthfully as `implemented` or as a separate private implemented preview row while public support remains `not_supported`.

### Runtime authorization

Eligible family bounds are Node `>=24.18.0 <26.0.0` on macOS 26/Darwin 25 or Ubuntu 24.04 with kernel `>=6.8` and glibc `>=2.39`, using `arm64` or `x64`. Runtime authorization additionally requires an exact match in immutable `validated_runtime_profiles`. Each entry records exact Node version, platform, OS/distribution version, Darwin/kernel release, libc version where applicable, architecture, validation date, and evidence digest. “Minimum,” “current,” “latest,” and “available” are planning labels only; ADR acceptance must resolve them to exact versions. An unvalidated tuple remains unsupported and rejects before DNS even when inside family bounds. Adding a Node minor/patch or platform tuple requires complete M4.2 validation and policy revision. Node 26 requires a new policy version and security review.

`validated_runtime_profiles` is immutable policy data, never caller input. This documentation-only gate authorizes no runtime profile entry or implementation evidence. Until an executable M4.2 validation run records every required field and evidence digest for an entry, the allowlist is empty and every tuple, including the planning host tuple `Node 25.9.0` / macOS `26.5.2` / Darwin `25.5.0` / `arm64`, must reject before DNS. The eligible family includes Node 24 and Node 25 only as family candidates; it does not authorize a broad Node 24 or Node 25 runtime range.

### Authorization and abuse controls

- Trusted runtime creates a one-shot authorization handle after exact assertion: **“I am authorized to assess this target.”**
- Handle is bound in memory to exact normalized URL, has maximum age five minutes, is single-use, and is never serialized or persisted.
- Authorization and exact-origin process-local denyset are checked before DNS.
- Attestation is an assertion, not ownership proof. Process restart clears rate, deny, and authorization state.
- Hosted ownership verification and enforceable suspension remain later scope.
- Verifier purpose/contact/abuse page remains `https://khanect.com/verifier`.

### URL, redirect, request, and rate policy

| Constant                                | Approved value                                                     |
| --------------------------------------- | ------------------------------------------------------------------ |
| Scheme                                  | `https:` only                                                      |
| Port                                    | omitted or explicit `443` only                                     |
| Method                                  | `GET` only                                                         |
| Raw and serialized URL                  | maximum 4,096 UTF-8 bytes each                                     |
| `Location` before/after resolution      | maximum 4,096 UTF-8 bytes                                          |
| Hostname                                | maximum 253 ASCII bytes; label maximum 63 bytes                    |
| Userinfo, IP literal, fragment          | reject                                                             |
| Query                                   | transient only; never evidence, log, or error                      |
| Redirects followed                      | maximum 3                                                          |
| Redirect origin                         | exact same normalized origin only                                  |
| Redirect validation                     | rerun URL, DNS, IP, pinning, peer, TLS, rate, and budget policy    |
| Loop key                                | exact normalized transient URL including query                     |
| Retries                                 | none                                                               |
| HTTP requests                           | maximum 5: one robots, one initial target, maximum three redirects |
| Connection attempts                     | one per HTTP request                                               |
| Connection reuse/pooling/Happy Eyeballs | prohibited                                                         |
| Per-origin active requests              | 1                                                                  |
| Global active assessments/requests      | 4                                                                  |
| Exact-origin token bucket               | capacity 1; refill 1 token/second                                  |
| Global token bucket                     | capacity 4; refill 4 tokens/second                                 |
| Rate-acquisition wait                   | maximum 2 seconds, bounded by total deadline                       |

All followed target requests use one robots policy. Same-origin redirects do not authorize crawler behavior. No cross-assessment cache exists.

### Deadlines

All clocks are monotonic. Every stage uses `min(stageLimit, remainingTotal)`; redirects never reset total deadline. Timeout destroys socket/parser worker; no fallback request occurs.

| Stage                                  |     Limit |
| -------------------------------------- | --------: |
| Entire assessment                      | 30,000 ms |
| Rate acquisition                       |  2,000 ms |
| DNS including CNAME chain, per request |  3,000 ms |
| TCP connection                         |  3,000 ms |
| TLS handshake                          |  4,000 ms |
| Response headers after request flush   |  5,000 ms |
| Body idle                              |  2,000 ms |
| Complete response body                 |  8,000 ms |
| HTML/robots parsing                    |  2,000 ms |
| Socket/worker termination              |    500 ms |

### DNS, IP, and peer policy

| Constant                           |                                                                                            Approved value |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------: |
| CNAME hops                         |                                                                                                         8 |
| Unique names in chain              |                                                                                                         9 |
| Resolver operations per resolution |                                                                                                        12 |
| Unique final A+AAAA answers        |                                                                                                        32 |
| Connection attempts                |                                                                                                         1 |
| Address registry                   | vendored IANA IPv4/IPv6 special-purpose snapshot dated ADR acceptance; checksum and policy version pinned |

Runtime resolves both A and AAAA. One family may return NODATA; timeout or SERVFAIL fails the entire resolution. It rejects zero answers, CNAME loop, cap overflow, and any non-globally-reachable answer, including mapped, transition, zone-scoped, loopback, private, link-local, CGNAT, documentation, benchmarking, multicast, reserved, unspecified, and metadata addresses. It deduplicates normalized binary addresses; deterministic order is normalized IPv4 ascending then IPv6 ascending. Runtime pins the complete reviewed set, connects once to first ordered address, preserves original ASCII hostname for SNI, hostname verification, and `Host`, and verifies normalized peer address belongs to pinned set with peer port `443`. It re-resolves and repins before every HTTP request. False failure from unreachable first address is accepted limitation; no retry hides evidence.

### Direct transport and TLS

Production uses injected direct Node HTTPS/TLS connector. Global `fetch`, Undici default dispatcher, ambient agent, and proxy are prohibited. Runtime rejects before DNS when any proxy/TLS override exists:

- `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY`, including lowercase forms;
- `NODE_TLS_REJECT_UNAUTHORIZED`;
- `NODE_EXTRA_CA_CERTS`;
- `SSL_CERT_FILE` or `SSL_CERT_DIR`;
- unapproved OpenSSL/TLS options in `NODE_OPTIONS` or `process.execArgv`.

TLS uses `rejectUnauthorized: true`, default Node hostname and chain verification, `minVersion: "TLSv1.2"`, and original hostname as `servername`. Client certificates, custom CA, insecure fallback, session cache, and TLS bypass are prohibited. Certificate revocation checking remains an unproven limitation.

### HTTP and content bounds

| Constant                    |                  Approved value |
| --------------------------- | ------------------------------: |
| Response headers            |                             100 |
| Total response-header bytes |                          32,768 |
| Header name                 |                       256 bytes |
| Individual header value     |                     8,192 bytes |
| HTML wire body              |                 1,048,576 bytes |
| Robots wire body            |                   512,000 bytes |
| Content encoding            | absent or exact `identity` only |

Runtime sends `Accept-Encoding: identity`, rejects multiple/conflicting `Content-Encoding`, rejects declared `Content-Length` over limit, and streams/counts actual bytes. Chunked transfer is allowed only under body and timing limits. Fixed request headers are only `Host`, approved user agent, narrow `Accept`, `Accept-Encoding: identity`, and `Connection: close`. Cookie, authorization, referer, forwarding, proxy, and caller headers are prohibited. `Set-Cookie` is ignored and never retained.

Robots is fetched first from exact same-origin `/robots.txt`; robots redirects are prohibited. Full user agent is `KhanectWebsiteReadiness/0.1 (+https://khanect.com/verifier)` and parser product token is `KhanectWebsiteReadiness`. A `2xx` response is parsed as bounded UTF-8; `404`/`410` permits target with closed evidence code. Every other `3xx`, `4xx`, `5xx`, timeout, network error, malformed input, or overflow fails closed. A disallow match prohibits target request.

Robots parser limits are 8,192 lines, 8,192 bytes/line, 256 groups, 4,096 rules, 256 user-agent tokens, and 64 counted sitemap declarations. Internal RFC 9309 parser is allowed only with RFC matching, percent-encoding, wildcard/end-anchor, precedence, permutation, and hostile-input fixtures; it emits codes/counts only.

The target response requires media type `text/html`. Charset may be absent or ASCII-case-insensitive `utf-8` only; duplicate, conflicting, or non-UTF-8 charset rejects. One UTF-8 BOM may be stripped. Decode uses fatal UTF-8 semantics; no replacement decoding, transcoding, or MIME sniffing. Conflicting non-UTF-8 `<meta charset>` produces typed parser failure/limitation.

### Parser and metadata policy

Approved parser candidate is exact `parse5@8.0.1`, integrity `sha512-z1e/HMG90obSGeidlli3hj7cbocou0/wa5HacvI3ASx34PecNjNQeaHNo5WIZpWofN9kgkqV1q5YvXe3F0FoPw==`, MIT license, with transitive `entities@8.0.0`, integrity `sha512-zwfzJecQ/Uej6tusMqwAqU/6KL2XaB2VZ2Jg54Je6ahNBGNH6Ek6g3jjNCF0fG9EWQKGZNddNjU5F1ZQn/sBnA==`, BSD-2-Clause license. Implementation requires exact direct dependency, frozen lockfile, exact transitive resolution, recorded tarball integrity/license inventory, no lifecycle install hooks, and no parser internals/private imports. Parser runs no scripts, entities, resources, or network execution.

Parser runs in worker thread with 64 MiB old-generation limit, 2 MiB stack, and two-second deadline. Custom tree adapter stores allowlisted metadata only; body text and general DOM are discarded. Bounds: 50,000 parser events/nodes; tree depth 128; 64 attributes/element; 20,000 total attributes; 256 metadata elements; 64 values/metadata category; 4,096 bytes/extracted value; 65,536 bytes total extracted metadata. No truncation: overflow is typed closed error.

Internal RFC 8288 `Link` parser may classify only; it never navigates. Bounds: combined `Link` bytes 16,384; 64 link values; 16 parameters/link; 1,024 bytes/parameter value; 4,096 bytes/target value. It uses quoted-string-aware state machine; naive comma splitting is prohibited. Parse ambiguity is `unknown`/error; canonical is never followed.

### Evidence boundary

Recommended M4.2 record kind is `website_readiness_m42_static_evidence`; rejection kind is `website_readiness_m42_static_rejection`; schema version is `1`; policy ID is `m42-static-verifier-policy-v1`; digest framing is `<record_kind>\0<schema_version>\0`.

M4.2 accepts M4.1 trusted runtime handles, never grammar-valid wire references as trusted provenance. Normalized record contains only closed codes, counts, buckets, approved timestamps/durations, tool/policy versions, and opaque references. It contains no URL, origin, host, IP, path, query, header value, certificate name, robots text, HTML, metadata text, cookie, token, secret, or PII. Raw material exists only in bounded memory; no filesystem, logs, snapshots, export, upload, or retention is authorized. References release promptly; JavaScript memory erasure is not guaranteed. M4.1 bytes, record kinds, digests, templates, goldens, and exports remain unchanged.

## Scope

ADR-020 authorizes implementation and deterministic/adversarial validation now for selected-target static HTTPS transport, robots, bounded HTML metadata parsing, and closed static evidence. Capability implementation-axis promotion, runtime-profile authorization, and every support claim require completed executable proof. It excludes crawler, sitemap traversal, browser, Lighthouse, authenticated browsing, cookies, form submission, downloads, service workers, revision correlation, CLI/MCP/skill distribution, customer-agent invocation, repository mutation, patch, shell, merge, deploy, hosted monitoring, storage, retention, billing, dashboard, and public release.

## Consequences

The seam is `transient selected URL → closed static evidence`. It is not complete URL-to-diagnosis-to-agent-to-rerun behavior. Later gates are `M4.2 evidence → M4.5 qualified finding → M4.6 customer-agent handoff → M4.7 CLI/MCP/skill rerun`.

## Claims impact

Claims must name private static scope, policy/runtime profile, evidence environment/freshness, and limitations. They must not call M4.2 safe, implemented before code, supported, zero-side-effect, crawler-capable, browser-complete, hosted, production-ready, or an outcome guarantee.

## Validation

Before capability promotion, deterministic local adversarial tests must prove each accepted authorization, URL, redirect, budget, DNS/rebinding, pin/peer, proxy/TLS, robots, UTF-8, parser, metadata, redaction, runtime-profile, and no-network-CI boundary. Validate every `validated_runtime_profiles` tuple before it is authorized. M4.2 tests must not contact arbitrary public Internet targets.

## Non-goals

No M4.3 browser/Lighthouse egress, hosted execution, secure temporary-file guarantee, crawler, cross-origin redirect, retry, Happy Eyeballs, revision correlation, customer-agent delivery, repository mutation, patch, shell, merge, deploy, storage, export, upload, paid monitoring, dashboard, or public support.

## Unresolved items

- Exact `validated_runtime_profiles` entries and executable evidence digests — Owner: unassigned. Acceptance trigger: complete M4.2 implementation validation for each profile.
- Browser/Lighthouse egress, hosted execution, secure temporary files, and all other verifier expansion — controlled and deferred by ADR-016.
- Crawler — deferred by ADR-017.
- Revision correlation — deferred by ADR-006.

## Trigger

Before any runtime-profile authorization, parser dependency installation, or capability implementation-state change.

## Related contracts

[ADR-006](ADR-006-source-and-deployment-revision-marker.md), [ADR-015](ADR-015-website-readiness-diagnosis-only-customer-agent-handoff.md), [ADR-016](ADR-016-bounded-public-deployment-verifier-security.md), [ADR-017](ADR-017-bounded-public-crawl-scope.md), [ADR-018](ADR-018-m4-1-private-handoff-record-boundary.md), [ADR-019](ADR-019-m4-1c-trusted-template-projection.md), [Public web v1](../website-readiness/public-web-v1.md), [Validation contract](../website-readiness/validation-contract.md), [Claims policy](../website-readiness/claims-policy.md).
