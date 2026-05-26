# TP-002: Update Roadmap — Status

**Current Step:** Step 5: Documentation & Delivery
**Status:** ✅ Complete
**Last Updated:** 2026-05-26
**Review Level:** 1
**Review Counter:** 7
**Iteration:** 2
**Size:** M

> **Hydration:** Checkboxes represent meaningful outcomes, not individual code changes. Workers expand steps when runtime discoveries warrant it — aim for 2-5 outcome-level items per step, not exhaustive implementation scripts.

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied
- [x] Current roadmap structure and gaps identified

---

### Step 1: Align roadmap scope and sequencing
**Status:** ✅ Complete

**Plan-review checkpoint**

- [x] Review `docs/10-roadmap.md` and updated docs `01`–`09` for roadmap-relevant requirements
- [x] Identify stale/missing phases, dependencies, gates, metrics, and risks
- [x] Decide revised phase model without duplicating implementation backlog
- [x] Record concise plan in STATUS.md before editing

---

### Step 2: Refine roadmap document
**Status:** ✅ Complete

- [x] Rewrite/refine `docs/10-roadmap.md` as a full roadmap with phases, goals, deliverables, dependencies, owners/areas, exit criteria, risks, metrics, and launch gates
- [x] Include SaaS shell, data/security foundation, CLI/project linking, workflow scans, artifacts, MCP/generative UI, browser verification, local MCP, hosted MCP, billing/usage, beta launch, and post-beta expansion
- [x] Align canonical readiness statuses: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`
- [x] Add dependency and gate tables so sequencing is actionable
- [x] Keep roadmap distinct from `docs/12-implementation-backlog.md`

---

### Step 3: Consistency check against backlog and docs
**Status:** ✅ Complete

- [x] Check `docs/12-implementation-backlog.md` for conflicts with roadmap phases
- [x] Update `docs/12-implementation-backlog.md` only if roadmap creates an obvious mismatch or missing cross-reference
- [x] Verify roadmap terminology matches updated API/MCP/data/security/design docs
- [x] Verify launch gates include security, artifacts, hosted runtime, billing/usage, support traceability, and docs readiness
- [x] R003: Map backlog epics/sequence against roadmap phases and confirm no reorder conflict
- [x] R003: Reconcile `needs_input` vs canonical readiness statuses and decide whether backlog needs narrow update
- [x] R003: Scan roadmap for non-canonical readiness/status words and clarify setup statuses versus readiness statuses
- [x] R003: Cross-check API/MCP/data/security/design terms for auth scopes, policy gates, artifact ACL/versioning, usage/billing/audit, status vocabulary, RLS, and secret refs
- [x] R003: Record launch gate checklist outcome in STATUS with source doc references

---

### Step 4: Testing & Verification
**Status:** ✅ Complete

- [x] Docs verification completed
- [x] Local doc references checked
- [x] `git diff --check` passes
- [x] All verification failures fixed
- [x] R005: Record exact docs verification command and pass/fail criteria in STATUS
- [x] R005: Record exact local doc-reference check command and pass/fail criteria in STATUS
- [x] R005: Record `git diff --check` and failure rerun handling plan in STATUS
- [x] R006: Paste full docs verification command/script into STATUS
- [x] R006: Paste full local ref plus anchor verification command/script into STATUS
- [x] R006: List `git diff --check` exactly and state execution log fields for pass/fail/rerun outcomes

---

### Step 5: Documentation & Delivery
**Status:** ✅ Complete

- [x] "Must Update" docs modified
- [x] "Check If Affected" docs reviewed
- [x] Discoveries logged
- [x] Final summary added to execution log

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|
| 1 | plan | 1 | APPROVE | review_step inline |
| 2 | plan | 2 | APPROVE | review_step inline |
| 3 | plan | 3 | REVISE | .reviews/R003-plan-step3.md |
| 4 | plan | 3 | APPROVE | review_step inline |
| 5 | plan | 4 | REVISE | .reviews/R005-plan-step4.md |
| 6 | plan | 4 | REVISE | .reviews/R006-plan-step4.md |
| 7 | plan | 4 | APPROVE | review_step inline |

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|
| Current roadmap is phase-based but lacks owner/area columns, dependency/gate tables, explicit metrics, canonical readiness statuses, and full launch gate coverage. | Address in Steps 1-3 roadmap rewrite. | docs/10-roadmap.md |
| Backlog used `needs_input` where roadmap/API/design docs require canonical readiness vocabulary. | Narrowly updated backlog references to `needs_setup`; no durable CONTEXT.md update needed. | docs/12-implementation-backlog.md |

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 00:31 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 00:31 | Step 0 started | Preflight |
| 2026-05-26 00:45 | Worker iter 1 | done in 865s, tools: 97 |
| 2026-05-26 00:49 | Worker iter 2 | done in 241s, tools: 53 |
| 2026-05-26 00:49 | Task complete | .DONE created |

---

## Blockers

*None*

---

## Notes

- Step 1 source review: docs 01-09 confirm roadmap must center one safe CRM-like vertical slice, canonical readiness statuses, OpenAPI/MCP/artifact lineage, CLI local-first path, browser verification, hosted MCP policy gates, billing/usage/audit, support traceability, and security launch gates.
- Step 1 gaps: current roadmap misses explicit owner/area assignments, dependency matrix, readiness gate matrix, beta launch/security gate tables, metrics by phase, risk register, local-vs-hosted sequencing detail, support/docs gates, and status vocabulary alignment.
- Revised phase model: keep 0-8 + post-beta, but make Phase 1 foundation include SaaS shell/data/security baseline; Phase 2 CLI/project link; Phase 3 workflow scan/evidence; Phase 4 artifact generation/reporting; Phase 5 browser verification/readiness; Phase 6 local MCP/patch apply; Phase 7 hosted MCP/billing/usage/audit; Phase 8 beta launch/support/docs/GTM. Use tables for phases, dependencies, gates, metrics, and risks; reference backlog for task detail instead of duplicating stories.
- Step 2 edit plan: rewrite `docs/10-roadmap.md` into execution roadmap with summary, principles, phase table, phase details, dependency/gate tables, readiness gates, beta launch gates, metrics, risk register, post-beta path, and backlog relationship. Keep implementation tasks in `docs/12-implementation-backlog.md`, not roadmap.
- Step 3 revised plan after R003: compare backlog epics 1-16 and sequence against roadmap phases; explicitly reconcile `needs_input` as scan job state versus readiness terms; scan roadmap for status vocabulary; cross-check API/MCP/data/security/design terms; record launch gate checklist with source docs. Modify backlog only if mismatch needs cross-reference.
- Step 3 backlog check: suggested sequence maps to roadmap phases 1-8; backlog has more granular epics (data/security split, workflow intake vs scan, reports split) but no reorder conflict. Found stale `needs_input` terms that conflict with canonical readiness vocabulary and should be narrowly updated to `needs_setup`.
- Step 3 terminology check: roadmap includes API/MCP/data/security/design terms for auth scopes, policy gate, artifact versioning/ACL, usage/billing/audit, RLS, secret refs/redaction, and canonical readiness statuses. `needs_input` count is now 0 in roadmap and backlog.
- Step 3 launch gate check: `docs/10-roadmap.md` Beta Launch Gates table includes security (`docs/09`), artifacts (`docs/05`, `docs/08`), hosted runtime (`docs/02`, `docs/06`), billing/usage (`docs/01`, `docs/05`, `docs/08`), support traceability (`docs/09`), and docs/onboarding readiness (`docs/01`, `docs/04`).
- Step 4 docs verification command: Python script counts `docs/10-roadmap.md` headings and markdown table rows, requires at least 10 headings and 10 table rows, and asserts terms: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`, dependency, gate, metrics, risk, billing, usage, audit, hosted MCP, local MCP, browser verification, artifact.
- Step 4 local doc-reference command: Python script scans markdown links in `docs/10-roadmap.md` and `docs/12-implementation-backlog.md`; local relative refs must resolve on disk, local anchors must match generated heading slugs in the target file, while URLs/mailto and empty links are ignored. Any missing local target or local anchor fails.
- Step 4 whitespace command: run exactly `git diff --check`. Failure handling: fix docs/backlog issue, rerun same failing command(s), and record pass/fail outcomes in STATUS before checking Step 4 boxes. Execution log fields for every verification run/rerun: timestamp, command name, exact command, result (`PASS`/`FAIL`), stdout/stderr summary or exact error, fix applied if failed, and rerun result.
- Step 4 exact docs verification command:
  `python3 - <<'PY'`
  `from pathlib import Path`
  `import re`
  `p = Path('docs/10-roadmap.md')`
  `s = p.read_text()`
  `required = ['needs_setup','blocked','partial','ready_local','ready_hosted','dependency','gate','metrics','risk','billing','usage','audit','hosted MCP','local MCP','browser verification','artifact']`
  `missing = [x for x in required if x.lower() not in s.lower()]`
  `headings = len(re.findall(r'^#{1,6} ', s, re.M))`
  `table_rows = len(re.findall(r'^\\|.*\\|$', s, re.M))`
  `if missing or headings < 10 or table_rows < 10: raise SystemExit(f'missing={missing} headings={headings} table_rows={table_rows}')`
  `print(f'roadmap verification ok headings={headings} table_rows={table_rows}')`
  `PY`
- Step 4 exact local doc-reference plus anchor command:
  `python3 - <<'PY'`
  `from pathlib import Path`
  `import re, urllib.parse`
  `files = [Path('docs/10-roadmap.md'), Path('docs/12-implementation-backlog.md')]`
  `link_re = re.compile(r'\[[^\]]+\]\(([^)]+)\)')`
  `heading_re = re.compile(r'^(#{1,6})\s+(.+?)\s*#*$', re.M)`
  `def slug(text):`
  `    text = re.sub(r'<[^>]+>', '', text).strip().lower()`
  `    text = re.sub(r'[^a-z0-9 _-]', '', text)`
  `    return re.sub(r'\s+', '-', text)`
  `errors = []`
  `for f in files:`
  `    text = f.read_text()`
  `    anchors = {slug(m.group(2)) for m in heading_re.finditer(text)}`
  `    for raw in link_re.findall(text):`
  `        target = raw.strip()`
  `        if not target or target.startswith(('http://','https://','mailto:')):`
  `            continue`
  `        path_part, _, anchor = target.partition('#')`
  `        path_part = urllib.parse.unquote(path_part)`
  `        dest = (f.parent / path_part).resolve() if path_part else f.resolve()`
  `        if path_part and not dest.exists():`
  `            errors.append(f'{f}: missing target {target}')`
  `            continue`
  `        if anchor:`
  `            anchor_set = anchors if not path_part else {slug(m.group(2)) for m in heading_re.finditer(dest.read_text())}`
  `            if slug(urllib.parse.unquote(anchor)) not in anchor_set:`
  `                errors.append(f'{f}: missing anchor {target}')`
  `if errors: raise SystemExit('\n'.join(errors))`
  `print('local doc references ok files=' + ','.join(str(f) for f in files))`
  `PY`
| 2026-05-26 00:37 | Review R001 | plan Step 1: APPROVE |
| 2026-05-26 00:37 | Review R002 | plan Step 2: APPROVE |
| 2026-05-26 00:40 | Review R003 | plan Step 3: REVISE |
| 2026-05-26 00:41 | Review R004 | plan Step 3: APPROVE |
| 2026-05-26 00:43 | Review R005 | plan Step 4: REVISE |
| 2026-05-26 00:45 | Review R006 | plan Step 4: REVISE |
| 2026-05-26 00:47 | Review R007 | plan Step 4: APPROVE |
| 2026-05-26 | Step 4 verification | command name: docs verification; exact command: `python3 - <<'PY' ... PY` from Notes; result: PASS; stdout: `roadmap verification ok headings=23 table_rows=100`; fix applied: none; rerun result: not needed |
| 2026-05-26 | Step 4 verification | command name: local doc-reference plus anchor check; exact command: `python3 - <<'PY' ... PY` from Notes; result: PASS; stdout: `local doc references ok files=docs/10-roadmap.md,docs/12-implementation-backlog.md`; fix applied: none; rerun result: not needed |
| 2026-05-26 | Step 4 verification | command name: whitespace check; exact command: `git diff --check`; result: PASS; stdout/stderr: none; fix applied: none; rerun result: not needed |
| 2026-05-26 | Step 5 documentation check | Must Update `docs/10-roadmap.md` modified in commit `0749ddd feat(TP-002): complete Step 2 — refine roadmap` |
| 2026-05-26 | Step 5 documentation check | Check If Affected `docs/12-implementation-backlog.md` reviewed and narrowly updated in commit `f81c65a feat(TP-002): complete Step 3 — consistency check`; `taskplane-tasks/CONTEXT.md` durable update not needed |
| 2026-05-26 | Final summary | Roadmap refined with phase plan, dependencies, gates, metrics, risks, readiness statuses, beta launch gates, and post-beta path; backlog checked/updated for readiness vocabulary; docs verification, local refs/anchors, and `git diff --check` passed |
