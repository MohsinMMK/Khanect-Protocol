# Pi Subagents Guide

Compact repo guide for `pi-subagents`: parent delegates focused work to child Pi sessions; parent owns decisions, synthesis, final verification.

## Source References

- README: `/Users/mohsinkhan/.pi/agent/npm/node_modules/pi-subagents/README.md`
- Skill: `/Users/mohsinkhan/.pi/agent/npm/node_modules/pi-subagents/skills/pi-subagents/SKILL.md`
- Agents: `/Users/mohsinkhan/.pi/agent/npm/node_modules/pi-subagents/agents/*.md`
- Workflows: `/Users/mohsinkhan/.pi/agent/npm/node_modules/pi-subagents/prompts/*.md`
- Pi docs: `/opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/docs/extensions.md`
- Config: `~/.pi/agent/settings.json`, `.pi/settings.json`, `~/.pi/agent/extensions/subagent/config.json`
- Project docs: `docs/01-prd.md` PRD; `02-trd.md` TRD; `03-architecture.md`; `04-cli-and-installation.md`; `05-api-auth-openapi.md`; `06-mcp-generative-ui.md`; `07-design-system.md`; `08-data-model.md`; `09-security-compliance.md`; `10-roadmap.md`; `11-gtm-monetization.md`; `12-implementation-backlog.md`.

## Project Vite+ Operating Rules

Khanect Protocol JS/TS workflow is Vite+ (`vp`) first. Use `. "$HOME/.vite-plus/env"` before `vp` in non-login shells. Root lifecycle commands:

- `vp install`
- `vp dev apps/web`
- `vp preview apps/web`
- `vp check`
- `vp test`
- `vp build`

Frontend is Vite React in `apps/web`; old Node HTTP mock web server is removed. `/`, `/health`, and `/dev-shell.json` are served through Vite-supported app config, not a custom Node mock server. UI follows shadcn official monorepo pattern with approved repo adaptations: keep `@khanect/ui`, keep current Node/pnpm constraints, enforce `DESIGN.md` preset `b7qSYDHIyh` with `--base base` and manual `olive` baseColor correction where shadcn generated config drifts from preset decode.

Use official shadcn package-manager invocations for write-stage component work (`pnpm dlx shadcn@latest ...` / `npx shadcn@latest ...` as docs show). Do not use `vp dlx shadcn@latest init/add` for write-stage shadcn operations. Generated planning artifacts are ignored: `migration-plan/`, `research/`, `progress.md`. Do not reformat historical `taskplane-tasks/**` unless task explicitly targets them.

Validation before claiming JS/TS tooling/frontend completion:

- `vp install`
- `vp check`
- `vp test`
- `vp build`
- route smoke for `vp dev apps/web`: `/`, `/health`, `/dev-shell.json`
- package-local tests for touched packages, especially `pnpm --dir apps/web test` and `pnpm --dir packages/ui test` when frontend/UI touched

## Mental Model

Parent = orchestrator/decision-maker/synthesizer/verifier. Subagent = focused child with one task. Foreground streams; async runs in background. Nothing runs automatically. Children do not run subagents unless explicitly given `tools: subagent` for fanout.

## Question Policy

Use `ask_user_question` before planning or making changes whenever user asks to do work.
Ask first, implement second; do not assume scope, acceptance, constraints, or phase goals.
For pi-subagents workflows, collect at least 15 clarifying questions for each phase: context, plan, implementation, review, validation.
For Taskplane task creation/execution, collect at least 20-30 clarifying questions before writing packets or starting `/orch`.
Group questions by theme: goal, non-goals, files, dependencies, tests, docs, risks, approval boundaries.
If tool UI limits questions per call, ask in staged rounds and continue only after answers cover minimum count.
Skip minimum only for tiny direct edits where user explicitly says no questions or gives complete exact patch.
Record assumptions in prompt/task packet when user declines or cannot answer.

## Builtins

| Agent             |   Ctx |     Writes | Use                             |
| ----------------- | ----: | ---------: | ------------------------------- |
| `scout`           | fresh |         no | repo recon, files, flow, risks  |
| `researcher`      | fresh |         no | web/docs/spec research          |
| `context-builder` | fresh |         no | deep context + meta-prompt      |
| `planner`         |  fork |         no | implementation plan             |
| `oracle`          |  fork |         no | drift/assumption decision check |
| `worker`          |  fork |        yes | single-writer implementation    |
| `reviewer`        | fresh | if allowed | diff/plan/code review           |
| `delegate`        | fresh |        yes | generic child task              |

## Hard Rules

Prefer `async: true`. One writer in active worktree. Parallelize read/review/research, not edits. Use `context: "fresh"` for adversarial review; fork for inherited-history `oracle`/`worker`/`planner`. Child prompts must state goal, evidence, success criteria, constraints, validation, output, stop/escalation. Escalate unapproved product/scope/architecture choices. Async worker result is not final. Parallel tasks need unique `output` paths or `output: false`. Use `outputMode: "file-only"` for large artifacts.

## Tool Shapes

Single: `subagent({ agent:"scout", task:"Map auth flow", async:true })`
Parallel review: `subagent({ tasks:[{agent:"reviewer",task:"Review diff for correctness. Inspect files. Do not modify source.",output:false},{agent:"reviewer",task:"Review tests/validation. Inspect files. Do not modify source.",output:false},{agent:"reviewer",task:"Review simplicity/maintainability. Inspect files. Do not modify source.",output:false}], context:"fresh", concurrency:3, async:true })`
Chain: `subagent({ chain:[{agent:"scout",task:"Gather context for {task}",output:"context.md"},{agent:"planner",task:"Plan from {previous}",output:"plan.md"},{agent:"worker",task:"Implement approved plan from {previous}. Validate and report changed files."}], async:true, clarify:false })`
Vars: `{task}` original request, `{previous}` prior/parallel output, `{chain_dir}` artifact dir. `worktree:true` isolates parallel writers; requires clean git tree.

## Workflows

Implementation: clarify → scout/context-builder if needed → planner for complex work → one async worker → fresh parallel reviewers → parent synthesis → one worker applies accepted fixes → final parent verification.
Review loop cap: 3 rounds; stop on no blockers/fixes, only optional/deferred feedback, unapproved decision, or cap.
Risky decision: ask `oracle` to reconstruct inherited decisions, find drift/hidden assumptions, recommend safest next move.
Research: `researcher` for docs/specs/evidence + `scout` for repo patterns; synthesize before edits.
Handoff: chain-mode parallel `context-builder` outputs under `context-build/...` with `outputMode:"file-only"`; parent synthesizes final meta-prompt.

## Slash Commands

`/run <agent> [task]`; `/chain a "task" -> b "task"`; `/parallel a "task" -> b "task"`; `/run-chain <chainName> -- <task>`; `/subagents-doctor`. Shortcuts: `/parallel-review`, `/review-loop`, `/parallel-research`, `/parallel-context-build`, `/parallel-handoff-plan`, `/gather-context-and-clarify`, `/parallel-cleanup`. `autofix` applies only synthesized fixes worth doing now.

## Files, Settings, Control

Agent precedence: `.pi/agents/**/*.md` → `.agents/**/*.md` → `~/.pi/agent/agents/**/*.md` → builtins. Chains: `.pi/chains/**/*.chain.md` or `~/.pi/agent/chains/**/*.chain.md`. Key fields: `name`, `package`, `model`, `thinking`, `tools`, `extensions`, `systemPromptMode`, `inheritProjectContext`, `inheritSkills`, `skills`, `defaultContext`, `output`, `defaultReads`, `defaultProgress`, `maxSubagentDepth`. Override builtins via `subagents.agentOverrides`; config knobs include `asyncByDefault`, `forceTopLevelAsync`, `parallel.*`, `defaultSessionDir`, `maxSubagentDepth`, `intercomBridge`, `worktreeSetupHook`.

## Status + Intercom

Control: `subagent({action:"status"})`, `status` with `id`, `resume` with `id/message/index`, `interrupt` with `id`, `doctor`. `resume` follows live async child or revives saved child session. `interrupt` soft-cancels and pauses. `needs_attention` means no observed activity, not failure. With `pi-intercom`, child uses `contact_supervisor`: `need_decision` for blocking approval, `progress_update` for meaningful concise update. No invented targets; no routine completion handoffs.

## Failure + Prompt Shape

Unknown agent → `list`; setup weird → `doctor`; fork fails → persist parent or use fresh; max depth → flatten/raise; intercom waiting → resolve ask; output conflict → unique paths; worktree fails → clean git/cwd/hook JSON; child start fail → inspect status/artifacts/logs. Best prompt: Goal; Context/evidence; Success criteria; Hard constraints; Validation; Output; Stop/escalation.

## Repo Policy

Non-trivial implementation: clarify → plan/context → one async `worker` → fresh reviewers → accepted fixes → parent verify. Broad/risky work: add `oracle` and validators. Research-heavy: `researcher` + `scout`; synthesize before edit. Dirty worktree: read-only planners/reviewers, then one writer. Complete only after parent verifies files/tests and blockers resolved.

# Pi Goal Guide

Source: `/Users/mohsinkhan/.pi/agent/npm/node_modules/@narumitw/pi-goal/README.md`.
`pi-goal` adds session-scoped `/goal` and `goal_complete` for autonomous, verifiable completion.
Commands: `/goal <objective>`, `/goal --tokens 100k <objective>`, `/goal`, `/goal edit ...`, `/goal pause`, `/goal resume`, `/goal clear`.
Goal state lives in current Pi session, not globally per folder; reload/reopen same session can restore unfinished goal.
States: `active`, `paused`, `budget_limited`, `complete`; token budget can stop auto-continuation.
While active, keep working until full objective is done; do not shrink goal to smaller task.
Before `goal_complete`, audit every requirement against files, command output, tests, or external state.
Call `goal_complete({ summary })` only after verified completion and no known required work remains.
Abort/error pauses goal; queued user/extension messages take priority over auto-continuation.
Use longer goals via referenced files because `/goal` objective limit is 4,000 chars.

# Taskplane Guide

Compact repo guide for Taskplane: deterministic multi-agent task orchestration for Pi using structured task packets, isolated git worktrees, worker/reviewer/merger agents, waves, lanes, and dashboard.

## Source References

- README: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/README.md`
- Task creation skill: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/skills/create-taskplane-task/SKILL.md`
- PROMPT/STATUS template: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/skills/create-taskplane-task/references/prompt-template.md`
- CONTEXT template: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/templates/tasks/CONTEXT.md`
- Supervisor primer: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/extensions/taskplane/supervisor-primer.md`
- Agent prompts: `/Users/mohsinkhan/.pi/agent/npm/node_modules/taskplane/templates/agents/*.md`

## Mental Model

Flow: idea → spec → task packets → `/orch` batch → isolated workers → inline reviews → merges into orch branch → user integrates. Taskplane creates/executes tasks; parent/user controls task intent and final integration. Working branch stays stable until `/orch-integrate`.

## Core Pieces

Task packet = `{task-folder}/PROMPT.md` + `STATUS.md` + runtime `.reviews/` + `.DONE`. `PROMPT.md` says mission, deps, context, file scope, steps, tests, docs, guardrails. `STATUS.md` is worker memory/checkpoints. `CONTEXT.md` owns area state and `Next Task ID`.
Agents: supervisor monitors/recoveries; worker edits in lane worktree and commits step boundaries; reviewer gives APPROVE/REVISE at plan/code/test gates; merger merges lane branch into orch branch and verifies.
Engine: parses tasks → dependency DAG → waves → lanes → worktrees → workers/reviewers → lane branches → orch branch → integrate.

## Setup + Commands

Install: `pi install npm:taskplane`; init repo: `taskplane init`; verify: `taskplane doctor`; dashboard: `taskplane dashboard`; settings: `/taskplane-settings`.
Pi commands: `/orch` guided entry; `/orch-plan <areas|paths|all>` preview; `/orch <areas|paths|all>` run; `/orch-status`; `/orch-pause`; `/orch-resume [--force]`; `/orch-abort [--hard]`; `/orch-deps`; `/orch-sessions`; `/orch-integrate`.
Tool equivalents available here: `orch_start`, `orch_status`, `orch_pause`, `orch_resume`, `orch_abort`, `orch_integrate`, `orch_retry_task`, `orch_skip_task`, `orch_force_merge`.

## Task Creation Rules

Before creating task, read `.pi/taskplane-config.json` first; fallback `.pi/task-runner.yaml` only if JSON absent. If missing config, tell user run `taskplane init`. Use `taskRunner.taskAreas`, `referenceDocs`, `standards`, `testing.commands`, `selfDocTargets`, `protectedDocs`, `neverLoad`.
Pick area from config + area `CONTEXT.md`. Read `Next Task ID`, create `{PREFIX-###-slug}/`, increment `Next Task ID` in `CONTEXT.md`, write `PROMPT.md` and `STATUS.md`, report `/orch path/to/PROMPT.md`.
Score complexity explicitly: Blast radius + Pattern novelty + Security + Reversibility, each 0-2. Sum 0-1=L0 none, 2-3=L1 plan, 4-5=L2 plan+code, 6-8=L3 full. Do not default L0. Size: S <2h, M 2-4h, L 4-8h split if possible, XL 8h+ must split.

## PROMPT.md Requirements

Required sections: task title/date/size/review level/score, Canonical Task Folder, Mission, Dependencies, Context to Read First, Environment, File Scope, Steps, Testing & Verification, Documentation Requirements, Completion Criteria, Git Commit Convention, Do NOT, immutable divider, Amendments.
Dependencies format is machine-parsed: `- **None**`, `- **Task:** TP-001 (...)`, `- **Task:** area/TP-001 (...)`, `- **External:** ...`. Bad formatting can silently miss deps or fail parsing.
File Scope controls lane affinity; overlapping scopes serialize to avoid conflicts. List concrete files/dirs/wildcards task will touch. Missing scope causes bad parallel placement.
Context loading: Tier 1 PROMPT/STATUS automatic; Tier 2 area CONTEXT when listed; Tier 3 only needed docs from config. Never list `taskRunner.neverLoad` docs.

## STATUS.md + Hydration

STATUS is only memory between iterations. Match PROMPT step granularity. Use outcome-level checkboxes, not micro-implementation scripts. Aim 2-5 meaningful items per step.
Use `⚠️ Hydrate` markers when details depend on runtime discovery. Workers may expand checkboxes inside existing steps. Workers must not add/remove/renumber steps; engine parses steps once, so new runtime steps show in dashboard but never execute.

## Reviews + Checkpoints

Default review behavior: review level ≥1 plan review before each implementation step; ≥2 code review after; L3 adds test review. Use `**Plan-review checkpoint**` / `**Code review checkpoint**` markers for consolidated reviews when one design spans mechanical steps.
Per-step override allowed: `> **Review override: code review** — reason`. Use per-step for independent clusters; consolidated for single deliverable.

## Multi-Repo / Workspace

Multi-repo tasks need `#### Segment: <repoId>` markers inside each step. Order: shared/common repos → per-repo implementation → integration/docs in packet repo. Final doc/delivery step uses packet repo. Max 10 segments; split beyond that. Single-repo tasks need no segment markers.

## Commit + Docs Discipline

Workers commit at step boundaries; hydration commits immediately. Commit messages must include task ID: `feat(TP-001): complete Step N — ...`, `fix(TP-001): ...`, `test(TP-001): ...`, `hydrate: TP-001 expand Step N checkboxes`.
Every task needs testing step with full suite as quality gate. Implementation steps should use targeted tests. Docs must include `Must Update` and `Check If Affected`; protected docs require approval. Discoveries/tech debt go to STATUS/CONTEXT, not scope creep.

## Runtime Files + Recovery

Batch state: `.pi/batch-state.json`. Worktrees: `.worktrees/{operatorId}-{batchId}/lane-{N}/`. Lane branches: `task/{operatorId}-lane-{N}-{batchId}`. Orch branch: `orch/{operatorId}-{batchId}`. Supervisor lock/events/actions: `.pi/supervisor/*`. Merge results/requests live under `.pi/merge-result-*` and `.pi/merge-request-*`.
For trouble: check `orch_status`, dashboard, `.pi/batch-state.json`, lane STATUS.md, `.reviews/`, worker sessions/logs. Pause before investigation when needed. Resume with `force:true` only from paused/stopped/failed after diagnostics.

## Failure Playbook

Task bad/missing deps → fix PROMPT deps/file scope before run. Worker failed transiently → `orch_retry_task`. Task impossible/out of scope → `orch_skip_task`. Mixed succeeded/failed lane merge → skip failed or `orch_force_merge(skipFailed:true)`. Batch stuck/alert spam → `supervisor_takeover`, inspect, then resume/abort. Completed batch → `orch_integrate` fast-forward/merge/PR.

## Repo Policy

Create Taskplane tasks only when user wants autonomous queued execution. Do not use Taskplane for tiny direct edits. Task packets must be self-contained because workers start fresh. Concrete deliverables prevent empty completions: name files/functions/tests to create or modify; include at least one new/changed test for implementation tasks; never rely on conversation memory.
