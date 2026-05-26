# TP-022: Add Local Dev Server — Status

**Current Step:** Step 1: Plan dev-server approach
**Status:** 🟡 In Progress
**Last Updated:** 2026-05-26
**Review Level:** 2
**Review Counter:** 0
**Iteration:** 1
**Size:** M

---

### Step 0: Preflight
**Status:** ✅ Complete

- [x] Required files and paths exist
- [x] Dependencies satisfied
- [x] Current scripts and app entrypoints inspected

---

### Step 1: Plan dev-server approach
**Status:** 🟨 In Progress

- [ ] Decide minimal localhost-only server approach
- [ ] Define root commands: `pnpm dev`, optional `pnpm dev:api`, `pnpm dev:web`
- [ ] Record exact implementation plan in STATUS.md

---

### Step 2: Implement API dev server
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand based on current API contracts and Node/tsx tooling.

- [ ] Add localhost-only API dev entrypoint with health/descriptor/demo JSON routes
- [ ] Add package/root scripts to run API dev server
- [ ] Add API dev-server tests

---

### Step 3: Implement web dev surface
**Status:** ⬜ Not Started

> ⚠️ Hydrate: Expand based on current web view models and chosen serving approach.

- [ ] Add local web HTML/static mock dashboard surface
- [ ] Add package/root scripts to run web dev surface/root dev command
- [ ] Add web dev-surface tests

---

### Step 4: Testing & Verification
**Status:** ⬜ Not Started

- [ ] Targeted API/web tests passing
- [ ] FULL suite passing: `pnpm lint && pnpm test && pnpm build`
- [ ] Documented dev command smoke-tested and stopped cleanly
- [ ] All failures fixed

---

### Step 5: Documentation & Delivery
**Status:** ⬜ Not Started

- [ ] README updated
- [ ] Relevant docs updated
- [ ] Discoveries/deferred follow-ups logged

---

## Reviews

| # | Type | Step | Verdict | File |
|---|------|------|---------|------|

---

## Discoveries

| Discovery | Disposition | Location |
|-----------|-------------|----------|

---

## Execution Log

| Timestamp | Action | Outcome |
|-----------|--------|---------|
| 2026-05-26 | Task staged | PROMPT.md and STATUS.md created |
| 2026-05-26 19:39 | Task started | Runtime V2 lane-runner execution |
| 2026-05-26 19:39 | Step 0 started | Preflight |

---

## Blockers

*None*

---

## Notes

Goal: make repo ready for operator to start local dev server.
