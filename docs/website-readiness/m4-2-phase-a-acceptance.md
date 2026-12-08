# M4.2 Phase A acceptance

Date: 2026-07-16  
Status: private, `not_supported`

## Included

- Vendored IANA IPv4/IPv6 special-purpose XML snapshots with SHA-256 binding.
- Deterministic longest-prefix IP admission, including transition, mapped, compatible, translatable, and site-local IPv6 denial.
- Immutable production runtime-profile admission. Production list remains empty.
- Opaque in-memory selected-target and authorization handles.
- Fixture-only primitive CNAME/A/AAAA resolver policy with bounded operations, answers, and CNAME names/hops.
- Canonical numeric IP comparison and pinned-peer checks.
- Inactive private B1 HTTPS transport source foundation. Production remains deny-all; lifecycle proof and review remain pending.

## Explicitly excluded

No production transport execution, browser, crawler, parse5 execution, evidence records, storage, upload, CLI/MCP, orchestration, or support claim. No production target can pass runtime authorization while validated profile list remains empty.

## Verification

Run focused static-verifier tests, Website Readiness tests, root tests, `vp check`, and `vp build`. Snapshot test verifies vendored XML bytes against generated SHA-256 metadata and generated CIDRs against snapshot address records.
