# Plan Review: TP-006 Step 1

Verdict: REVISE

## Blockers

1. Plan omits required `docs/09-security-compliance.md` alignment. PROMPT lists it as required source spec. Step 2 includes tenant-aware boundaries; plan must state security constraints from doc 09 will drive validators/storage tests.

2. Entity scope too vague: “core beta entities” can under-implement docs. Plan must name included/deferred entities. Minimum from `docs/08-data-model.md`: users, projects, websites, repositories, workflows, scans, scan_events, artifacts, oauth_connections, mcp_servers, usage_events, billing_accounts, audit_logs. Future workspaces/workspace_members may be explicitly deferred.

3. File plan too narrow for maintainable implementation. Putting domain models, validators, serialization, storage, and tests only in `src/index.ts` risks large mixed modules. Plan should list concrete files to create/modify, e.g. shared IDs/statuses/entities/validators exports; storage in-memory repository/store module; tests per package.

4. Storage boundary plan lacks exact authorization/query contract. Must define tenant context shape (`owner_user_id`/`project_id`), list/query scoping rules, cross-tenant rejection/not-found behavior, and coverage in tests.

## Required revision

Update STATUS Step 1 plan with:
- explicit doc sources: 08, 05, 09;
- exact entity list and explicit deferrals;
- concrete file layout;
- storage API/tenant boundary contract;
- targeted tests named by behavior: ID prefix validation, required fields/status unions, metadata non-secret validation, serialization round trip, CRUD/list isolation, cross-tenant denial.

After update, request plan review again.
