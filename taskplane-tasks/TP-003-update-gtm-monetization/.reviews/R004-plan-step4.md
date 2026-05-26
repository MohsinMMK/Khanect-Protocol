REVISE

Step 4 plan improved from R003, but still not reviewable enough. STATUS now names outcomes, required term areas, local-link scan, and `git diff --check`, but does not include exact command, script outline, pass thresholds, or link-resolution rules. Worker could still invent weak verifier during execution and mark pass.

Blockers:
- No concrete docs verifier command or Python/shell snippet.
- No explicit required section/term list in executable/checkable form. Current prose says "required GTM term/section list" but list not recorded.
- No numeric pass criteria for heading count/table row count.
- Local doc reference check lacks precise scope/rules: which Markdown links count, how anchors resolve, what external/mailto/hash-only links ignore.
- STATUS says exact output summary will be logged, but not what fields must be captured.

Required fix before execution:
1. Add exact verifier command or inline Python outline to STATUS Step 4 plan.
2. Record required terms/sections explicitly: positioning, ICP, packaging/pricing, hosted MCP, usage-based monetization, activation funnel, retention, sales/support, security/compliance guardrails, roadmap/launch gates, metrics, experiments, objections, risks.
3. Define minimum thresholds, e.g. heading count >= expected section count and table rows >= plan/persona/metrics tables present.
4. Define local-link scan rules: parse `](...)`, ignore `http(s):`, `mailto:`, absolute URLs, and pure `#anchors`; for relative links, verify target file exists and optional anchor slug exists.
5. Keep `git diff --check`; require rerun after fixes.

After specifics added, approve.
