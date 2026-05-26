REVISE

Step 4 plan too vague for verification gate. STATUS collapses prompt requirements into generic checkboxes, but no concrete commands, term list, thresholds, or reference-check method. Worker could mark done without proving required GTM coverage.

Required fix before execution:
- Add exact docs verification command/script or script outline.
- Include expected required terms/sections: positioning, ICP, packaging/pricing, hosted MCP, usage-based, activation funnel, retention, sales/support, security/compliance guardrails, roadmap/launch gates, metrics, experiments, objections, risks.
- Define pass criteria for heading/table counts and required term presence.
- Define local doc reference check command/pattern, even if expected zero links.
- Keep `git diff --check`.

Suggested minimal plan:
1. Run small shell/Python verifier against `docs/11-gtm-monetization.md` that prints heading count, table-row count, missing required section/term list, and exits nonzero on missing items.
2. Run local markdown link scan for `](...)` refs; for relative docs paths, verify files exist; ignore external URLs/anchors/mailto.
3. Run `git diff --check`.
4. Fix any failures, rerun all commands, record exact command output summary in STATUS execution log.

After those specifics added, plan should pass.
