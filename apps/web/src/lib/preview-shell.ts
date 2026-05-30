export const previewShell = {
  descriptor: {
    name: "@khanect/web",
    summary: "Vite React dashboard preview",
    layer: "control-plane app",
    readiness: "needs_setup",
    mockSafe: true,
  },
  routes: [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "/",
      description: "What Khanect does and what to do next",
      responsibility: "Show the simple path from website to safe automation output.",
      emptyState: {
        title: "Start by connecting a website",
        description:
          "Khanect needs one target app before it can check workflows or generate outputs.",
        primaryActionLabel: "Connect website",
      },
    },
    {
      id: "websites",
      label: "Websites",
      href: "/websites",
      description: "Target apps you want to automate",
      responsibility: "Add website or app URL Khanect should learn about before workflow checks.",
      emptyState: {
        title: "Add website you want to automate",
        description: "Start here. A website is the app or page where the user task happens.",
        primaryActionLabel: "Connect website",
      },
    },
    {
      id: "workflows",
      label: "Workflows",
      href: "/workflows",
      description: "User tasks you want Khanect to understand",
      responsibility: "Describe repeatable browser work in plain language with safety limits.",
      emptyState: {
        title: "Describe one user task",
        description:
          "A workflow is a task someone wants automated, like creating a lead or checking an invoice.",
        primaryActionLabel: "Describe workflow",
      },
    },
    {
      id: "scans",
      label: "Checks",
      href: "/scans",
      description: "Safety and readiness checks",
      responsibility: "Review whether a workflow is safe and complete enough to generate outputs.",
      emptyState: {
        title: "No checks run yet",
        description:
          "Checks look for missing setup, unsafe actions, and evidence before outputs are generated.",
        primaryActionLabel: "Run checks",
      },
    },
    {
      id: "artifacts",
      label: "Outputs",
      href: "/artifacts",
      description: "Generated reports and MCP-ready files",
      responsibility: "Review reports, OpenAPI, MCP guidance, and files created after checks pass.",
      emptyState: {
        title: "No outputs generated",
        description:
          "Outputs appear after checks pass. They can include reports, MCP guidance, OpenAPI, or patch metadata.",
        primaryActionLabel: "Review checks",
      },
    },
    {
      id: "analytics",
      label: "Analytics",
      href: "/analytics",
      description: "Product usage signals",
      responsibility: "Show activation and usage trends after real activity exists.",
      emptyState: {
        title: "No analytics yet",
        description:
          "Readiness and usage signals appear after checks, reports, or hosted mock events.",
        primaryActionLabel: "Review checks",
      },
    },
    {
      id: "audit",
      label: "Audit",
      href: "/audit",
      description: "Redacted activity history",
      responsibility: "Show safe traceability for checks, outputs, settings, and gated actions.",
      emptyState: {
        title: "No audit events yet",
        description:
          "Redacted events appear after checks or gated workspace actions run in preview.",
        primaryActionLabel: "Open checks",
      },
    },
    {
      id: "settings",
      label: "Settings",
      href: "/settings",
      description: "Workspace setup and limits",
      responsibility: "Manage local setup, billing placeholders, and hosted MCP gates.",
      emptyState: {
        title: "Workspace settings ready",
        description:
          "Use settings for local setup, billing placeholders, and nested hosted MCP controls.",
        primaryActionLabel: "Review setup",
      },
    },
  ],
  activeRoute: "dashboard",
  header: {
    workspaceName: "Khanect Demo Workspace",
    environmentLabel: "Vite local preview",
    primaryAction: { label: "Try sample workflow", href: "/workflows/new" },
  },
  dashboard: {
    title: "Turn website workflows into safe MCP-ready automation",
    subtitle:
      "Connect a website, describe a task, then generate checked outputs your tools can use.",
    metrics: [
      { label: "Connected websites", value: "1", badge: "1 ready" },
      { label: "Ready workflows", value: "1", badge: "1 local-ready" },
      { label: "Setup blockers", value: "1", badge: "1 to resolve" },
    ],
    nextBestAction: {
      title: "Try sample workflow",
      description:
        "Use the Acme CRM preview to see how Khanect moves from website to workflow, checks, and outputs.",
      action: { label: "Try sample workflow", href: "/workflows/new" },
    },
    readinessSummary: {
      title: "Link repository context",
      description: "Billing Portal Demo cannot safely scan yet. Needed data: repository context.",
      blockerLabel: "1 setup item needs input",
      action: { label: "Link repository", href: "/settings/setup" },
    },
    websiteStates: [
      {
        id: "site_acme_crm",
        title: "Acme CRM",
        url: "https://app.example.test",
        status: "scan_ready",
        reason: "Connected target has repo context and setup metadata for safe workflow intake.",
        dataNeeded: "safe workflow definition",
        action: { label: "Describe workflow", href: "/workflows/new" },
      },
      {
        id: "site_billing_demo",
        title: "Billing Portal Demo",
        url: "https://billing.example.test",
        status: "needs_setup",
        reason:
          "Link local repository before scanning; missing repository context and auth/setup metadata.",
        dataNeeded: "repository context and auth/setup metadata",
        action: { label: "Link repository", href: "/settings/setup" },
      },
    ],
    websitesEmptyState: {
      title: "Add website you want to automate",
      description:
        "Start here. Add the app or page where the task happens; checks and outputs come later.",
      action: { label: "Connect website", href: "/websites" },
    },
    cards: [
      {
        title: "Acme CRM",
        description: "https://app.example.test · Try sample lead handoff workflow",
      },
      {
        title: "Lead handoff to CRM",
        description: "ready_local · latest stage completed",
      },
      {
        title: "Readiness report",
        description:
          "Nested scan report at /scans/:scanId/report leads with blockers and next actions.",
      },
    ],
  },
  workflowIntake: {
    title: "Describe workflow",
    description:
      "Tell Khanect the browser task a user wants done, plus the actions that must stay off-limits.",
    mockSafeNotice:
      "This preview saves a draft only. It does not call external services or collect raw credentials.",
    requiredFields: ["name", "goal", "start_url", "safe_inputs", "forbidden_actions"],
    draftValues: {
      name: "Lead handoff to CRM",
      goal: "Create a safe CRM handoff draft for a qualified lead without contacting the customer.",
      start_url: "https://app.example.test/leads/new",
      safe_inputs: "Synthetic lead: Riley Example, riley@example.test, test account only.",
      auth_hints:
        "Use a demo sales-ops role with an already-authenticated test session; no raw credentials.",
      entities: "Lead, account, owner, handoff note.",
      success_signals:
        "Draft handoff confirmation appears with a mock request ID and no message sent.",
      forbidden_actions:
        "Do not send real messages, charge cards, delete records, or change production customer data.",
    },
    steps: [
      {
        id: "basics",
        title: "Basics",
        description: "Name the workflow and explain the business outcome in user language.",
        fields: [
          {
            field: "name",
            label: "Workflow name",
            helperText: "Use product language customers recognize.",
            required: true,
          },
          {
            field: "goal",
            label: "Business goal",
            helperText: "Describe successful agent outcome, not raw endpoints.",
            required: true,
          },
        ],
        requiredFields: ["name", "goal"],
        helperText:
          "Use customer-facing terms so founders and engineers can review the same workflow.",
        validationMessage: "Workflow name and business goal are required before review.",
      },
      {
        id: "start_auth_context",
        title: "Start/auth context",
        description:
          "Point Khanect at the safe starting URL and describe auth shape without secrets.",
        fields: [
          {
            field: "start_url",
            label: "Start URL",
            helperText: "Begin at safe workflow entrypoint.",
            required: true,
          },
          {
            field: "auth_hints",
            label: "Auth hints",
            helperText: "Reference auth shape without raw credentials.",
            required: false,
          },
        ],
        requiredFields: ["start_url"],
        helperText:
          "Auth hints should mention session type, roles, or setup notes only; never paste raw credentials, secrets, or tokens.",
        validationMessage:
          "Start URL is required. Auth hints are optional and must not include raw credentials.",
      },
      {
        id: "safe_inputs_entities",
        title: "Safe inputs/entities",
        description: "List domain objects and synthetic safe input examples for verification.",
        fields: [
          {
            field: "safe_inputs",
            label: "Safe inputs",
            helperText: "Use synthetic data only; secrets are rejected by API validation.",
            required: true,
          },
          {
            field: "entities",
            label: "Entities",
            helperText: "List domain objects involved, such as lead or invoice.",
            required: false,
          },
        ],
        requiredFields: ["safe_inputs"],
        helperText: "Use fake customer data, test accounts, and non-production examples only.",
        validationMessage: "Safe synthetic inputs are required before a mock scan can be prepared.",
      },
      {
        id: "forbidden_actions",
        title: "Forbidden actions",
        description:
          "Name destructive, production-impacting, or policy-sensitive actions that agents must avoid.",
        fields: [
          {
            field: "forbidden_actions",
            label: "Forbidden actions",
            helperText: "Block destructive or production-impacting actions.",
            required: true,
          },
        ],
        requiredFields: ["forbidden_actions"],
        helperText:
          "Be explicit about actions such as sending real messages, charging cards, deleting records, or changing production data.",
        validationMessage: "Forbidden actions are required and currently missing from the draft.",
      },
      {
        id: "success_signals",
        title: "Success signals",
        description: "Define what safe evidence should prove the workflow worked.",
        fields: [
          {
            field: "success_signals",
            label: "Success signals",
            helperText: "Define evidence that proves workflow worked safely.",
            required: false,
          },
        ],
        requiredFields: [],
        helperText:
          "Examples include confirmation text, created test records, audit IDs, or local MCP command output.",
        validationMessage: "Success signals are optional but improve the later readiness report.",
      },
      {
        id: "review",
        title: "Review",
        description:
          "Confirm required fields, safety constraints, and mock-scan readiness before leaving intake.",
        fields: [],
        requiredFields: [],
        helperText: "The review step summarizes the sample workflow before moving to checks.",
        validationMessage:
          "Sample workflow is ready for checks with required safety fields present.",
      },
    ],
    reviewSummary: {
      title: "Draft review before mock scan preparation",
      definedItems: [
        "Workflow name and business goal drafted for Lead handoff to CRM.",
        "Start URL uses a mock-safe app.example.test entrypoint.",
        "Safe inputs use synthetic lead data only.",
        "Auth context describes role/session shape without raw credentials.",
      ],
      missingRequiredFields: [],
      blockerCopy:
        "Sample workflow includes required safety limits, so you can continue to local preview checks.",
      mockSafeNotice:
        "Run checks stays in local preview data. No real browser scan, backend job, or external service starts from this demo.",
      nextAction: {
        label: "Run checks",
        href: "/scans",
        disabled: false,
      },
    },
  },
  scans: {
    title: "Checks and readiness path",
    description:
      "Track safe scan history, stage progress, redacted events, and report entry without starting real scans.",
    supportedStatuses: [
      "needs_setup",
      "blocked",
      "partial",
      "ready_local",
      "ready_hosted",
      "queued",
      "running",
      "completed",
      "failed",
    ],
    scanStates: [
      {
        id: "scan_lead_handoff",
        workflowName: "Lead handoff to CRM",
        status: "completed",
        stage: "completed",
        percent: 100,
        retryCount: 0,
        reportHref: "/scans/scan_lead_handoff/report",
        nextAction: {
          label: "View outputs",
          href: "/artifacts",
          variant: "primary",
        },
        recoveryCopy: "Completed mock scan is ready for blocker-first report review.",
        timeline: [
          {
            stage: "queued",
            label: "queued",
            state: "complete",
            description: "Evidence captured without secrets.",
          },
          {
            stage: "workflow_mapping",
            label: "workflow mapping",
            state: "complete",
            description: "Evidence captured without secrets.",
          },
          {
            stage: "browser_verifying",
            label: "browser verifying",
            state: "complete",
            description: "Evidence captured without secrets.",
          },
          {
            stage: "completed",
            label: "completed",
            state: "complete",
            description: "Evidence captured without secrets.",
          },
        ],
        events: [
          {
            id: "scan_evt_completed_report",
            stage: "report_generating",
            level: "info",
            message: "Readiness report generated with request ID req_redacted_demo_001.",
            createdAt: "2026-05-27T09:12:00.000Z",
          },
          {
            id: "scan_evt_completed_verify",
            stage: "browser_verifying",
            level: "warning",
            message: "Verification found publish blocker; no production message was sent.",
            createdAt: "2026-05-27T09:10:00.000Z",
          },
        ],
      },
      {
        id: "scan_invoice_followup",
        workflowName: "Invoice follow-up",
        status: "running",
        stage: "workflow_mapping",
        percent: 38,
        retryCount: 1,
        reportHref: "/scans/scan_invoice_followup/report",
        nextAction: {
          label: "Watch scan progress",
          href: "/scans/scan_invoice_followup",
          variant: "outline",
        },
        secondaryAction: {
          label: "Cancel safe mock scan",
          href: "/scans/scan_invoice_followup/cancel",
          disabled: true,
          variant: "outline",
        },
        recoveryCopy:
          "Running scan can be watched in preview; cancel remains disabled until real scan controls exist.",
        timeline: [
          {
            stage: "queued",
            label: "queued",
            state: "complete",
            description: "Evidence captured without secrets.",
          },
          {
            stage: "workflow_mapping",
            label: "workflow mapping",
            state: "current",
            description: "Current mock-safe scan stage.",
          },
          {
            stage: "completed",
            label: "completed",
            state: "upcoming",
            description: "Waiting for previous mock-safe stages.",
          },
        ],
        events: [
          {
            id: "scan_evt_mapping",
            stage: "workflow_mapping",
            level: "info",
            message: "Mapping workflow fields from redacted repo refs and mock URL evidence.",
            createdAt: "2026-05-27T09:18:00.000Z",
          },
        ],
      },
      {
        id: "scan_billing_blocked",
        workflowName: "Billing Portal Demo setup",
        status: "failed",
        stage: "failed",
        percent: 100,
        retryCount: 2,
        reportHref: "/scans/scan_billing_blocked/report",
        nextAction: {
          label: "Fix setup blocker",
          href: "/settings/setup",
          variant: "primary",
        },
        secondaryAction: {
          label: "Retry safe scan",
          href: "/scans/scan_billing_blocked/retry",
          disabled: true,
          variant: "outline",
        },
        recoveryCopy:
          "Retry is disabled until repository context and forbidden-action policy are complete.",
        timeline: [
          {
            stage: "failed",
            label: "failed",
            state: "failed",
            description: "Needs safe recovery before report can change.",
          },
        ],
        events: [
          {
            id: "scan_evt_failed_setup",
            stage: "failed",
            level: "error",
            message:
              "Blocked by missing repository context; credential values were not requested or stored.",
            createdAt: "2026-05-27T09:20:00.000Z",
          },
        ],
      },
    ],
    emptyState: {
      title: "No checks run yet",
      description:
        "Describe one workflow first. Checks review setup, safety, and evidence before outputs appear.",
      action: { label: "Describe workflow", href: "/workflows/new" },
    },
  },
  readinessReport: {
    scanId: "scan_lead_handoff",
    title: "Blocker-first readiness report",
    status: "partial",
    scoreLabel: "68/100",
    summary: "Resolve blockers before treating generated artifacts as agent-ready.",
    blockers: ["Browser verification needs a safe success signal"],
    blockerCards: [
      {
        title: "Browser verification needs a safe success signal",
        reason:
          "Browser verification stopped before any production mutation; evidence needs a safe success signal.",
        nextAction: {
          label: "Resolve verification blocker",
          href: "/scans/scan_lead_handoff/report/blockers/0",
          variant: "primary",
        },
      },
    ],
    warnings: ["Hosted MCP publish blocked until scopes, audit, usage, and billing gates pass"],
    nextActions: [
      {
        label: "Resolve verification blocker",
        href: "/scans/scan_lead_handoff/report/actions/0",
        variant: "primary",
      },
      {
        label: "Review generated artifacts",
        href: "/scans/scan_lead_handoff/report/actions/1",
        variant: "secondary",
      },
    ],
    evidenceRefs: [
      {
        label: "Source URL",
        source: "https://app.example.test/leads/new",
        stage: "url_extracting",
        validationResult: "Captured safe entrypoint only; no credential or customer data stored.",
        redacted: true,
      },
      {
        label: "Repository reference",
        source: "apps/crm/workflows/lead-handoff.ts#redacted",
        stage: "repo_analyzing",
        validationResult: "Matched workflow handler names with secrets redacted from metadata.",
        redacted: true,
      },
      {
        label: "Browser verification",
        source: "req_redacted_demo_001",
        stage: "browser_verifying",
        validationResult:
          "Stopped before send action; no message, charge, or record deletion occurred.",
        redacted: true,
      },
    ],
    limitations: [
      "Hosted MCP publish stays gated until scopes, audit, usage, and billing checks pass.",
      "Patch application is advisory in preview and requires explicit confirmation later.",
      "Evidence is mock-safe and redacted; it does not prove production readiness.",
    ],
    artifactPreviews: [
      {
        artifactId: "art_readiness_scan_lead_handoff",
        title: "Readiness report v1",
        status: "partial",
        summaryItems: [
          { label: "kind", value: "readiness_report" },
          { label: "score", value: "68" },
          { label: "blocker_count", value: "1" },
        ],
      },
      {
        artifactId: "art_openapi_scan_lead_handoff",
        title: "OpenAPI v1",
        status: "partial",
        summaryItems: [
          { label: "path_count", value: "3" },
          { label: "operation_count", value: "4" },
          { label: "secrets_redacted", value: "true" },
        ],
      },
    ],
  },
  artifacts: {
    title: "Outputs, local MCP, and hosted gates",
    description:
      "Inspect metadata-only artifact previews, copy local MCP guidance, and review hosted gates before any publish path exists.",
    metadataOnlyNotice:
      "Artifact cards show metadata only. No downloads, patch application, hosted publish, CLI execution, secrets, or production calls happen in this preview.",
    artifactPreviews: [
      {
        artifactId: "art_readiness_scan_lead_handoff",
        type: "readiness_report",
        title: "Readiness report v1",
        status: "partial",
        metadataOnly: true,
        safetyNote:
          "Readiness report preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.",
        action: {
          label: "Open metadata",
          href: "/artifacts/art_readiness_scan_lead_handoff",
        },
        summaryItems: [
          { label: "kind", value: "readiness_report" },
          { label: "score", value: "68" },
          { label: "blocker_count", value: "1" },
        ],
      },
      {
        artifactId: "art_openapi_scan_lead_handoff",
        type: "openapi_spec",
        title: "OpenAPI v1",
        status: "partial",
        metadataOnly: true,
        safetyNote:
          "OpenAPI preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.",
        action: {
          label: "Open metadata",
          href: "/artifacts/art_openapi_scan_lead_handoff",
        },
        summaryItems: [
          { label: "path_count", value: "3" },
          { label: "operation_count", value: "4" },
          { label: "secrets_redacted", value: "true" },
        ],
      },
      {
        artifactId: "art_mcp_bundle_scan_lead_handoff",
        type: "mcp_bundle",
        title: "MCP bundle v1",
        status: "partial",
        metadataOnly: true,
        safetyNote:
          "MCP bundle preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.",
        action: {
          label: "Open metadata",
          href: "/artifacts/art_mcp_bundle_scan_lead_handoff",
        },
        summaryItems: [
          { label: "tool_count", value: "4" },
          { label: "kind", value: "mcp_bundle" },
          { label: "blocker_count", value: "1" },
        ],
      },
      {
        artifactId: "art_patch_scan_lead_handoff",
        type: "cli_patch",
        title: "Patch package v1",
        status: "partial",
        metadataOnly: true,
        safetyNote:
          "Artifact preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.",
        action: {
          label: "Open metadata",
          href: "/artifacts/art_patch_scan_lead_handoff",
        },
        summaryItems: [
          { label: "kind", value: "cli_patch" },
          { label: "blocker_count", value: "1" },
          { label: "warning_count", value: "2" },
        ],
      },
      {
        artifactId: "art_generative_ui_scan_lead_handoff",
        type: "generative_ui_examples",
        title: "Generative UI v1",
        status: "partial",
        metadataOnly: true,
        safetyNote:
          "Generative UI preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.",
        action: {
          label: "Open metadata",
          href: "/artifacts/art_generative_ui_scan_lead_handoff",
        },
        summaryItems: [
          { label: "component_count", value: "3" },
          { label: "kind", value: "generative_ui_examples" },
          { label: "blocker_count", value: "1" },
        ],
      },
    ],
    localMcp: {
      title: "Run local MCP first",
      description:
        "Use local MCP commands only after blockers clear. These copy blocks are preview guidance; they do not execute commands or contact external services.",
      commands: [
        {
          label: "Install CLI",
          command: "khanect install --workspace demo --mock-safe",
          note: "Mock install hint only; no package install runs from the web preview.",
        },
        {
          label: "Run local MCP tool",
          command:
            'khanect mcp call crm_lookup_contact --bundle .khanect/generated/mcp-bundle.json --input \'{"email":"ava@example.com"}\'',
          note: "Local-first command copy. Hosted publish remains gated until every checklist item passes.",
        },
        {
          label: "Inspect tools",
          command: "khanect mcp tools --bundle .khanect/generated/mcp-bundle.json",
          note: "Shows redacted tool metadata, not secrets, credentials, or live customer data.",
        },
      ],
      nextAction: {
        label: "Copy local MCP guidance",
        href: "/artifacts/local-mcp",
        disabled: true,
      },
    },
    hostedMcp: {
      title: "Hosted MCP gates",
      description:
        "Hosted publish stays disabled until readiness, scopes, auth, audit, usage/billing, and confirmation gates pass.",
      disabledReason:
        "Hosted publish is disabled in preview because readiness, scopes, auth, usage/billing, and confirmation gates are incomplete.",
      gates: [
        {
          id: "readiness",
          label: "Readiness",
          ready: false,
          description:
            "Workflow is partial until verification blocker resolves; ready_hosted is required.",
        },
        {
          id: "scopes",
          label: "Scopes",
          ready: false,
          description: "Hosted MCP scopes need explicit review before publish can be enabled.",
        },
        {
          id: "auth",
          label: "Auth",
          ready: false,
          description:
            "Auth metadata is descriptive only; raw credentials are never collected here.",
        },
        {
          id: "audit",
          label: "Audit",
          ready: true,
          description: "Redacted request IDs exist for scan/report evidence.",
        },
        {
          id: "usage_billing",
          label: "Usage and billing",
          ready: false,
          description: "Hosted usage and billing remain placeholder-only before publish.",
        },
        {
          id: "confirmation",
          label: "Confirmation",
          ready: false,
          description: "Publish/pause/rollback require exact-consequence confirmation models.",
        },
      ],
      publishAction: {
        action: {
          label: "Publish hosted MCP",
          href: "/settings/hosted-mcp/lead-handoff/publish",
          disabled: true,
          variant: "primary",
        },
        consequence:
          "Would expose a hosted MCP endpoint if this were production; preview keeps publish disabled and provisions nothing.",
        confirmLabel: "I understand publish is gated",
        cancelLabel: "Cancel",
        requiresExactConfirmation: true,
      },
      riskyActions: [
        {
          action: {
            label: "Pause hosted MCP",
            href: "/settings/hosted-mcp/lead-handoff/pause",
            disabled: true,
            variant: "secondary",
          },
          consequence: "Would pause hosted tool access; preview action is disabled.",
          confirmLabel: "Pause hosted MCP",
          cancelLabel: "Cancel",
          requiresExactConfirmation: true,
        },
        {
          action: {
            label: "Rollback hosted MCP",
            href: "/settings/hosted-mcp/lead-handoff/rollback",
            disabled: true,
            variant: "secondary",
          },
          consequence: "Would roll back hosted endpoint state; preview action is disabled.",
          confirmLabel: "Rollback hosted MCP",
          cancelLabel: "Cancel",
          requiresExactConfirmation: true,
        },
        {
          action: {
            label: "Apply patch package",
            href: "/artifacts/art_patch_scan_lead_handoff/apply",
            disabled: true,
            variant: "destructive",
          },
          consequence: "Would modify source files; preview never applies patches.",
          confirmLabel: "Apply patch package",
          cancelLabel: "Cancel",
          requiresExactConfirmation: true,
        },
        {
          action: {
            label: "Rollback patch package",
            href: "/artifacts/art_patch_scan_lead_handoff/rollback",
            disabled: true,
            variant: "destructive",
          },
          consequence: "Would reverse a patch application; preview action is disabled.",
          confirmLabel: "Rollback patch package",
          cancelLabel: "Cancel",
          requiresExactConfirmation: true,
        },
        {
          action: {
            label: "Download/share artifact package",
            href: "/artifacts/art_patch_scan_lead_handoff/share",
            disabled: true,
            variant: "secondary",
          },
          consequence:
            "Would export generated package metadata; preview download/share is disabled.",
          confirmLabel: "Download/share artifact package",
          cancelLabel: "Cancel",
          requiresExactConfirmation: true,
        },
      ],
    },
  },
  admin: {
    analytics: {
      title: "Activation analytics",
      generatedAt: "Preview data only · no analytics collector enabled",
      metricCards: [
        {
          title: "Connected websites: 1",
          description: "One mock-safe target has enough setup context for guided intake.",
          status: "partial",
        },
        {
          title: "Readiness reports: 1",
          description: "One blocker-first report exists from redacted preview data only.",
          status: "partial",
        },
        {
          title: "Hosted usage events: 0",
          description: "Hosted usage appears only after gated hosted MCP events exist.",
          status: "needs_setup",
        },
      ],
    },
    audit: {
      title: "Audit trail review",
      filterSummary:
        "Showing same-tenant redacted preview events; filters use action, severity, and request ID only.",
      eventCards: [
        {
          id: "audit_scan_completed",
          title: "scan.completed · scan",
          badge: { label: "ready_local", tone: "success" },
          description: "2026-05-28T12:05:00Z · 3 redacted metadata fields",
          requestIdLabel: "req_redacted_demo_001",
          metadataKeys: ["redacted", "scan_id", "workflow_id"],
        },
        {
          id: "audit_publish_blocked",
          title: "hosted.publish_blocked · hosted_mcp_gate",
          badge: { label: "blocked", tone: "danger" },
          description: "2026-05-28T12:10:00Z · 2 redacted metadata fields",
          requestIdLabel: "req_redacted_demo_002",
          metadataKeys: ["gate_ids", "redacted"],
        },
        {
          id: "audit_settings_reviewed",
          title: "settings.launch_limits_reviewed · workspace_settings",
          badge: { label: "partial", tone: "warning" },
          description: "2026-05-28T12:15:00Z · 3 redacted metadata fields",
          requestIdLabel: "req_redacted_demo_003",
          metadataKeys: ["cli_setup", "redacted", "secret_values_rendered"],
        },
      ],
    },
    settings: {
      title: "Workspace settings and launch limits",
      description:
        "Review mock-safe workspace setup, local CLI guidance, auth metadata, billing placeholders, and beta limits before external launch.",
      workspace: [
        {
          id: "workspace_mode",
          label: "Workspace mode",
          value: "Mock local preview",
          description:
            "No production workspace or customer data is connected from this UI preview.",
          badge: { label: "mock-safe", tone: "warning" },
        },
        {
          id: "route_contract",
          label: "Route contract",
          value: "8 approved top-level routes",
          description:
            "Dashboard, Websites, Workflows, Checks, Outputs, Analytics, Audit, Settings remain the only top-level routes.",
          badge: { label: "stable", tone: "success" },
        },
      ],
      cliSetup: [
        {
          id: "cli_install",
          label: "CLI setup",
          value: "Guidance only",
          description:
            "CLI commands are copy guidance; the web preview never executes local commands.",
          badge: { label: "local-first", tone: "warning" },
        },
        {
          id: "local_mcp",
          label: "Local MCP",
          value: "Blocked until readiness blocker clears",
          description: "Local MCP remains before hosted publish and requires blocker review first.",
          badge: { label: "gated", tone: "danger" },
        },
      ],
      authMetadata: [
        {
          id: "auth_shape",
          label: "Auth metadata",
          value: "Role/session notes only",
          description:
            "Store setup shape and required roles only; never render secrets, tokens, passwords, or raw credentials.",
          badge: { label: "redacted", tone: "warning" },
        },
        {
          id: "secret_values",
          label: "Secret values",
          value: "Not collected",
          description:
            "Secret inputs stay outside this preview; audit events expose metadata keys only.",
          badge: { label: "not rendered", tone: "success" },
        },
      ],
      billingLimits: [
        {
          id: "billing_status",
          label: "Billing status",
          value: "Placeholder only",
          description: "No invoice, entitlement, or charge is created from the preview.",
          badge: { label: "placeholder", tone: "warning" },
        },
        {
          id: "hosted_limits",
          label: "Hosted limits",
          value: "Hosted publish disabled",
          description:
            "Usage and billing gates must pass before hosted runtime controls can become active.",
          badge: { label: "blocked", tone: "danger" },
        },
      ],
      launchLimits: [
        "Mock-safe preview only; no production workspace, customer data, or external service calls.",
        "Local-first workflow remains required before hosted MCP publish is considered.",
        "Billing and hosted usage are placeholders; no charges, invoices, or entitlements are changed.",
        "No SOC 2, compliance certification, uptime, or production safety guarantee is claimed.",
      ],
      checklist: {
        title: "Beta launch checklist",
        launchGateBadge: { label: "2/5 gates ready", tone: "warning" },
        sections: [
          {
            title: "Product path",
            description: "Website → workflow scan → artifacts → local MCP story can repeat.",
            status: "blocked",
          },
          {
            title: "Hosted gates",
            description:
              "Hosted publish requires ready_hosted, scopes, audit, usage, pause/rollback, and billing controls.",
            status: "blocked",
          },
          {
            title: "Docs and onboarding",
            description:
              "CLI install, local MCP, artifact preview, hosted publish, troubleshooting, and known limits are documented.",
            status: "ready_local",
          },
          {
            title: "Support traceability",
            description:
              "Support can search request IDs across scans, artifacts, usage, and audit events without secrets.",
            status: "ready_local",
          },
          {
            title: "GTM claim review",
            description:
              "Marketing copy avoids unsupported production safety or compliance certification claims.",
            status: "blocked",
          },
        ],
      },
      nextAction: {
        title: "Launch limits still need review",
        description:
          "Resolve hosted gates and review claim language before any external beta launch decision.",
        action: { label: "Review hosted gates", href: "/settings/hosted-mcp" },
      },
    },
  },
  onboarding: {
    title: "How Khanect works",
    steps: [
      {
        id: "connect_website",
        title: "Connect website",
        description: "Add the app or page where work happens.",
        status: "complete",
        action: {
          label: "Review website",
          href: "/websites/site_acme_crm",
          disabled: false,
        },
      },
      {
        id: "describe_workflow",
        title: "Describe workflow",
        description: "Tell Khanect what user task should happen and what is off-limits.",
        status: "current",
        action: {
          label: "Describe workflow",
          href: "/workflows/new",
          disabled: false,
        },
      },
      {
        id: "generate_outputs",
        title: "Generate outputs",
        description: "Run checks, then review reports and MCP-ready files.",
        status: "upcoming",
        action: { label: "View outputs", href: "/artifacts", disabled: false },
      },
      {
        id: "review_evidence",
        title: "Review safety evidence",
        description: "Inspect blockers, next actions, and evidence before anything is published.",
        status: "upcoming",
        action: {
          label: "Open readiness report",
          href: "/scans/scan_lead_handoff/report",
          disabled: false,
        },
      },
    ],
  },
  securityNotes: [
    "Mock contracts never call external websites or third-party APIs.",
    "Secret values are not rendered in dashboard, analytics, or audit state.",
    "Publish and hosted runtime actions stay disabled unless readiness, usage, audit, and billing gates pass.",
  ],
} as const;

export function createPreviewShell() {
  return previewShell;
}
