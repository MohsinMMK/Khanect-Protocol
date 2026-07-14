# @khanect/website-readiness

Private internal A1 kernel. Provides exact Milestone 1 enum contracts, closed assessment/report validation, bounded raw JSON duplicate-key rejection, schema-specific RFC 8785 report serialization, and SHA-256 report envelopes.

Does not provide profile fixtures, profile binding, evaluation, gates, scores, findings, evidence freshness, storage, tenancy, API, CLI, MCP, dashboard, or product readiness claims.

`report_digest` detects changes to framed canonical report bytes only. It does not prove origin, secrecy, authenticity, authorization, deletion resistance, or retention. Parsed-object validation cannot prove original JSON lacked duplicate keys; package-internal raw JSON intake can check before parsing.
