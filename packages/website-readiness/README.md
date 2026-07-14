# @khanect/website-readiness

Private A2 `fixture-audit-v1` fixture kernel. Implemented code provides closed hostile-safe report validation, pinned profile binding, deterministic fixture evaluation, evidence freshness handling, static golden envelopes, RFC 8785 canonical report bytes, and SHA-256 framed report digests.

Pending parent review/checkpoint. Internal in-memory metadata vault contract is implemented for fixture integrity tests only; no public capability, support, durability, tenancy, authentication, authorization, anonymity, storage, or security claim. Non-product. `not_supported`. No Website Readiness assessment, crawler, browser, upload, privacy, filesystem storage, API, CLI, MCP, dashboard, security/compliance, or production readiness claim.

`report_digest` detects changes to framed canonical report bytes only. It does not prove origin, secrecy, authenticity, authorization, deletion resistance, or retention. Raw JSON intake must use duplicate-key scanning before parsing.
