# @khanect/website-readiness

Private Milestone 2 `fixture-audit-v1` fixture kernel. Implemented code provides closed hostile-safe report validation, pinned profile binding, deterministic fixture evaluation, evidence freshness handling, static golden envelopes, RFC 8785 canonical report bytes, and SHA-256 framed report digests.

Pending parent review/checkpoint. Internal in-memory and synchronous local filesystem metadata-vault contracts are implemented for fixture integrity tests only and pending review. The filesystem adapter requires a trusted caller-supplied pre-existing canonical root, exact owner/mode checks, a single writer, platform refusal when required primitives are unavailable, digest-only filenames, bounded regular-file quarantine, and append-only logical records; it provides no delete API. No public capability, support, durability, tenancy, authentication, authorization, anonymity, storage, encryption, or security claim. Non-product. `not_supported`. No Website Readiness assessment, crawler, browser, upload, privacy, filesystem storage, API, CLI, MCP, dashboard, security/compliance, or production readiness claim.

`report_digest` detects changes to framed canonical report bytes only. It does not prove origin, secrecy, authenticity, authorization, deletion resistance, or retention. Raw JSON intake must use duplicate-key scanning before parsing.
