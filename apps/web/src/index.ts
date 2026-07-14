import type { BillingSubscriptionMock, UsageSummary } from "@khanect/billing";
import type {
  ArtifactType,
  ReadinessStatus,
  ScanStage,
  ScanStatus,
  WebsiteStatus,
  WorkflowStatus,
} from "@khanect/shared";
import {
  createAction,
  createBadge,
  createCard,
  createEmptyState,
  type ActionViewModel,
  type BadgeViewModel,
  type CardViewModel,
  type EmptyStateViewModel,
} from "@khanect/ui";

export const WEB_DESCRIPTOR = {
  name: "@khanect/web",
  summary: "mock-first dashboard web shell contracts",
  layer: "control-plane app",
  readiness: "needs_setup",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WEB_DESCRIPTOR;

export type ShellRouteId =
  | "dashboard"
  | "websites"
  | "workflows"
  | "scans"
  | "artifacts"
  | "analytics"
  | "audit"
  | "settings";

export interface RouteEmptyStateViewModel {
  title: string;
  description: string;
  primaryActionLabel: string;
}

export interface ShellRoute {
  id: ShellRouteId;
  label: string;
  href: string;
  icon: string;
  description: string;
  responsibility: string;
  emptyState: RouteEmptyStateViewModel;
  badge?: BadgeViewModel;
}

export const TOP_LEVEL_ROUTE_HREFS = [
  "/",
  "/websites",
  "/workflows",
  "/scans",
  "/artifacts",
  "/analytics",
  "/audit",
  "/settings",
] as const;

export const READINESS_REPORT_ROUTE_PATTERN = "/scans/:scanId/report" as const;

export interface WebsiteSummary {
  id: string;
  name: string;
  url: string;
  status: WebsiteStatus;
  latestScanStatus: ScanStatus;
  repoLinked: boolean;
  authConfigured: boolean;
  nextAction: string;
}

export interface WebsiteVisibleState {
  id: string;
  title: string;
  url: string;
  badge: BadgeViewModel;
  reason: string;
  dataNeeded: string;
  nextAction: ActionViewModel;
}

export interface DashboardReadinessSummary {
  title: string;
  description: string;
  blockerLabel: string;
  nextAction: ActionViewModel;
}

export interface WorkflowSummary {
  id: string;
  name: string;
  status: WorkflowStatus;
  readiness: ReadinessStatus;
  lastStage: ScanStage;
  latestScanId?: string;
}

export type WorkflowIntakeField =
  | "name"
  | "goal"
  | "start_url"
  | "entities"
  | "safe_inputs"
  | "auth_hints"
  | "forbidden_actions"
  | "success_signals";

export interface WorkflowIntakeHint {
  field: WorkflowIntakeField;
  label: string;
  helperText: string;
  required: boolean;
}

export interface WorkflowIntakeStepViewModel {
  id:
    | "basics"
    | "start_auth_context"
    | "safe_inputs_entities"
    | "forbidden_actions"
    | "success_signals"
    | "review";
  title: string;
  description: string;
  fields: readonly WorkflowIntakeHint[];
  requiredFields: readonly WorkflowIntakeField[];
  helperText: string;
  validationMessage: string;
}

export interface WorkflowIntakeReviewSummary {
  title: string;
  definedItems: readonly string[];
  missingRequiredFields: readonly WorkflowIntakeField[];
  blockerCopy: string;
  mockSafeNotice: string;
  nextAction: ActionViewModel;
}

export interface WorkflowIntakeWizardViewModel {
  title: string;
  description: string;
  mockSafeNotice: string;
  steps: readonly WorkflowIntakeStepViewModel[];
  requiredFields: readonly WorkflowIntakeField[];
  draftValues: Readonly<Partial<Record<WorkflowIntakeField, string>>>;
  reviewSummary: WorkflowIntakeReviewSummary;
}

export interface ScanProgressEventSummary {
  id: string;
  stage: ScanStage;
  level: "debug" | "info" | "warning" | "error";
  message: string;
  createdAt: string;
}

export interface ScanProgressSummary {
  id: string;
  workflowId: string;
  status: ScanStatus;
  stage: ScanStage;
  percent: number;
  retryCount: number;
  nextAction: ActionViewModel;
  events: readonly ScanProgressEventSummary[];
}

export interface ScanStageTimelineItem {
  stage: ScanStage;
  label: string;
  state: "complete" | "current" | "upcoming" | "failed";
  description: string;
}

export interface ScanVisibleState {
  id: string;
  workflowName: string;
  status: ScanStatus;
  badge: BadgeViewModel;
  stage: ScanStage;
  percent: number;
  retryCount: number;
  reportHref: string;
  nextAction: ActionViewModel;
  secondaryAction?: ActionViewModel;
  recoveryCopy: string;
  timeline: readonly ScanStageTimelineItem[];
  events: readonly ScanProgressEventSummary[];
}

export interface ScansViewModel {
  title: string;
  description: string;
  supportedStatuses: readonly (ScanStatus | ReadinessStatus)[];
  scanStates: readonly ScanVisibleState[];
  emptyState: EmptyStateViewModel;
}

export interface OnboardingStep {
  id: "connect_website" | "describe_workflow" | "generate_outputs" | "review_evidence";
  title: string;
  description: string;
  status: "complete" | "current" | "upcoming" | "blocked";
  action: ActionViewModel;
}

export interface DemoApiContract {
  method: "GET" | "POST";
  path: string;
  requestBody?: Record<string, unknown>;
  responseShape: Record<string, string>;
  mockOnly: true;
}

export interface DashboardMetric {
  label: string;
  value: string;
  badge: BadgeViewModel;
}

export interface DashboardViewModel {
  title: string;
  subtitle: string;
  metrics: readonly DashboardMetric[];
  readinessSummary: DashboardReadinessSummary;
  websiteCards: readonly CardViewModel[];
  workflowCards: readonly CardViewModel[];
  websiteStates: readonly WebsiteVisibleState[];
  websitesEmptyState: EmptyStateViewModel;
  nextBestAction: EmptyStateViewModel;
}

export interface ArtifactPreviewViewModel {
  artifactId: string;
  type: ArtifactType;
  title: string;
  status: ReadinessStatus;
  summaryItems: readonly { label: string; value: string }[];
  emptyState?: EmptyStateViewModel;
  action: ActionViewModel;
  metadataOnly: boolean;
  safetyNote: string;
}

export interface ArtifactMetadataRouteViewModel {
  artifact?: ArtifactPreviewViewModel;
  contextSummary: string;
  safetyCopy: string;
  backAction: ActionViewModel;
  emptyState?: EmptyStateViewModel;
}

export interface BackendReplacementStepViewModel {
  id:
    | "persist_intake"
    | "repo_analysis"
    | "browser_verification"
    | "artifact_generation"
    | "cli_local_mcp"
    | "hosted_runtime_gates";
  title: string;
  replacesMockSurface: readonly string[];
  successSignal: string;
  guardrail: string;
}

export interface ConfirmationRequiredActionViewModel {
  action: ActionViewModel;
  consequence: string;
  confirmLabel: string;
  cancelLabel: string;
  requiresExactConfirmation: boolean;
}

export interface LocalMcpGuidanceViewModel {
  title: string;
  description: string;
  commands: readonly { label: string; command: string; note: string }[];
  nextAction: ActionViewModel;
}

export interface HostedMcpGateViewModel {
  id: "readiness" | "scopes" | "auth" | "audit" | "usage_billing" | "confirmation";
  label: string;
  ready: boolean;
  description: string;
}

export interface HostedMcpGatesViewModel {
  title: string;
  description: string;
  gates: readonly HostedMcpGateViewModel[];
  disabledReason: string;
  publishAction: ConfirmationRequiredActionViewModel;
  riskyActions: readonly ConfirmationRequiredActionViewModel[];
}

export interface ArtifactsViewModel {
  title: string;
  description: string;
  metadataOnlyNotice: string;
  artifactPreviews: readonly ArtifactPreviewViewModel[];
  localMcp: LocalMcpGuidanceViewModel;
  hostedMcp: HostedMcpGatesViewModel;
}

export interface ReadinessEvidenceRef {
  label: string;
  source: string;
  stage: ScanStage;
  validationResult: string;
  redacted: boolean;
}

export interface ReadinessReportBlocker {
  title: string;
  reason: string;
  nextAction: ActionViewModel;
}

export interface ReadinessReportViewModel {
  scanId: string;
  title: string;
  status: ReadinessStatus;
  badge: BadgeViewModel;
  scoreLabel: string;
  summary: string;
  blockers: readonly string[];
  blockerCards: readonly ReadinessReportBlocker[];
  warnings: readonly string[];
  evidenceRefs: readonly ReadinessEvidenceRef[];
  limitations: readonly string[];
  nextActions: readonly ActionViewModel[];
  artifactPreviews: readonly ArtifactPreviewViewModel[];
}

export interface HostedMcpServerViewModel {
  id: string;
  label: string;
  status: "draft" | "publishing" | "active" | "paused" | "failed" | "rolled_back" | "archived";
  readiness: ReadinessStatus;
  endpointLabel: string;
  badge: BadgeViewModel;
  actions: readonly ActionViewModel[];
}

export interface BillingUsageDashboardViewModel {
  title: string;
  planName: string;
  usageLabel: string;
  limitBadge: BadgeViewModel;
  billingPlaceholderLabel: string;
  hostedPublishPreviewAllowed: boolean;
  serverCards: readonly CardViewModel[];
  recentUsage: readonly { id: string; label: string; badge: BadgeViewModel }[];
  nextAction: EmptyStateViewModel;
}

export interface AnalyticsMetricInput {
  label: string;
  value: number;
  status: string;
  description: string;
}

export interface AnalyticsDashboardViewModel {
  title: string;
  generatedAt: string;
  metricCards: readonly CardViewModel[];
  readinessCards: readonly CardViewModel[];
  supportCard: CardViewModel;
  funnelCards: readonly CardViewModel[];
}

export interface AuditEventViewModel {
  id: string;
  title: string;
  badge: BadgeViewModel;
  description: string;
  requestIdLabel: string;
  metadataKeys: readonly string[];
}

export interface AuditLogReviewViewModel {
  title: string;
  filterSummary: string;
  eventCards: readonly AuditEventViewModel[];
  emptyState?: EmptyStateViewModel;
}

export interface BetaLaunchChecklistViewModel {
  title: string;
  launchGateBadge: BadgeViewModel;
  sections: readonly CardViewModel[];
  supportReadiness: EmptyStateViewModel;
}

export interface SettingsVisibleItem {
  id: string;
  label: string;
  value: string;
  description: string;
  badge: BadgeViewModel;
}

export interface SettingsDashboardViewModel {
  title: string;
  description: string;
  workspace: readonly SettingsVisibleItem[];
  cliSetup: readonly SettingsVisibleItem[];
  authMetadata: readonly SettingsVisibleItem[];
  billingLimits: readonly SettingsVisibleItem[];
  launchLimits: readonly string[];
  checklist: BetaLaunchChecklistViewModel;
  nextAction: EmptyStateViewModel;
}

export interface AdminSurfacesViewModel {
  analytics: AnalyticsDashboardViewModel;
  audit: AuditLogReviewViewModel;
  settings: SettingsDashboardViewModel;
}

export interface WebShellViewModel {
  descriptor: KhanectDescriptor;
  routes: readonly ShellRoute[];
  activeRoute: ShellRouteId;
  header: {
    workspaceName: string;
    environmentLabel: string;
    primaryAction: ActionViewModel;
  };
  dashboard: DashboardViewModel;
  workflowIntake: WorkflowIntakeWizardViewModel;
  scans: ScansViewModel;
  readinessReport: ReadinessReportViewModel;
  artifacts: ArtifactsViewModel;
  admin: AdminSurfacesViewModel;
  onboarding: {
    title: string;
    steps: readonly OnboardingStep[];
    demoContracts: readonly DemoApiContract[];
  };
  securityNotes: readonly string[];
}

export const mockWebsites: readonly WebsiteSummary[] = [
  {
    id: "site_acme_crm",
    name: "Acme CRM",
    url: "https://app.example.test",
    status: "scan_ready",
    latestScanStatus: "completed",
    repoLinked: true,
    authConfigured: true,
    nextAction: "Try sample lead handoff workflow",
  },
  {
    id: "site_billing_demo",
    name: "Billing Portal Demo",
    url: "https://billing.example.test",
    status: "needs_setup",
    latestScanStatus: "queued",
    repoLinked: false,
    authConfigured: false,
    nextAction: "Link local repository before scanning",
  },
] as const;

export const mockWorkflows: readonly WorkflowSummary[] = [
  {
    id: "workflow_lead_handoff",
    name: "Lead handoff to CRM",
    status: "active",
    readiness: "ready_local",
    lastStage: "completed",
    latestScanId: "scan_lead_handoff",
  },
  {
    id: "workflow_invoice_followup",
    name: "Invoice follow-up",
    status: "draft",
    readiness: "needs_setup",
    lastStage: "queued",
  },
] as const;

export function describeWorkspace(): KhanectDescriptor {
  return WEB_DESCRIPTOR;
}

export function createShellRoutes(activeRoute: ShellRouteId): readonly ShellRoute[] {
  const routes: readonly Omit<ShellRoute, "badge">[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "/",
      icon: "layout-dashboard",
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
      icon: "globe",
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
      icon: "workflow",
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
      icon: "activity",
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
      icon: "package",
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
      icon: "chart-line",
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
      icon: "shield-check",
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
      icon: "settings",
      description: "Workspace setup and limits",
      responsibility: "Manage local setup, billing placeholders, and hosted MCP gates.",
      emptyState: {
        title: "Workspace settings ready",
        description:
          "Use settings for local setup, billing placeholders, and nested hosted MCP controls.",
        primaryActionLabel: "Review setup",
      },
    },
  ];

  return routes.map((route) => {
    if (route.id !== activeRoute) {
      return route;
    }

    return {
      ...route,
      badge: createBadge("Current", "active", `${route.label} navigation`),
    };
  });
}

export function createDashboardViewModel(
  websites: readonly WebsiteSummary[] = mockWebsites,
  workflows: readonly WorkflowSummary[] = mockWorkflows,
): DashboardViewModel {
  const connectedWebsites = websites.filter(
    (website) => website.status === "connected" || website.status === "scan_ready",
  ).length;
  const readyWorkflows = workflows.filter(
    (workflow) => workflow.readiness === "ready_local" || workflow.readiness === "ready_hosted",
  ).length;
  const blockedItems = [
    ...websites.map((website) => website.status),
    ...workflows.map((workflow) => workflow.status),
  ].filter((status) => status === "blocked").length;
  const setupBlockedWebsites = websites.filter(
    (website) => website.status === "needs_setup" || !website.repoLinked || !website.authConfigured,
  ).length;
  const nextWebsite = websites.find(
    (website) => website.status !== "scan_ready" || !website.repoLinked || !website.authConfigured,
  );
  const nextBestAction = createDashboardNextBestAction(websites, workflows, nextWebsite);
  const blockerCount = blockedItems + setupBlockedWebsites;

  return {
    title: "Turn website workflows into safe MCP-ready automation",
    subtitle:
      "Connect a website, describe a task, then generate checked outputs your tools can use.",
    metrics: [
      {
        label: "Connected websites",
        value: String(connectedWebsites),
        badge: createBadge(
          `${connectedWebsites} ready`,
          connectedWebsites > 0 ? "scan_ready" : "needs_setup",
        ),
      },
      {
        label: "Ready workflows",
        value: String(readyWorkflows),
        badge: createBadge(
          `${readyWorkflows} local-ready`,
          readyWorkflows > 0 ? "ready_local" : "needs_setup",
        ),
      },
      {
        label: "Setup blockers",
        value: String(blockerCount),
        badge: createBadge(
          `${blockerCount} to resolve`,
          blockerCount > 0 ? "needs_setup" : "connected",
        ),
      },
    ],
    readinessSummary: {
      title: nextBestAction.title,
      description: nextBestAction.description,
      blockerLabel:
        blockerCount > 0
          ? `${blockerCount} setup item${blockerCount === 1 ? " needs" : "s need"} input`
          : "No setup blockers in mock data",
      nextAction: nextBestAction.primaryAction,
    },
    websiteCards: websites.map((website) =>
      createCard({
        title: website.name,
        description: `${website.url} · ${website.nextAction}`,
        status: website.status,
        actions: [
          createAction("View website", "outline", `/websites/${website.id}`),
          createAction(
            "Describe workflow",
            "primary",
            "/workflows/new",
            website.status !== "scan_ready",
          ),
        ],
      }),
    ),
    workflowCards: workflows.map((workflow) =>
      createCard({
        title: workflow.name,
        description: `${workflow.readiness} · latest stage ${workflow.lastStage}`,
        status: workflow.readiness,
        actions: [
          workflow.latestScanId
            ? createAction("Open report", "secondary", `/scans/${workflow.latestScanId}/report`)
            : createAction("Review scans", "secondary", "/scans"),
        ],
      }),
    ),
    websiteStates: createWebsiteVisibleStates(websites),
    websitesEmptyState: createWebsitesEmptyState(),
    nextBestAction,
  };
}

export function createWebsiteVisibleStates(
  websites: readonly WebsiteSummary[] = mockWebsites,
): readonly WebsiteVisibleState[] {
  return websites.map((website) => {
    const missing = [
      website.repoLinked ? undefined : "repository context",
      website.authConfigured ? undefined : "auth/setup metadata",
    ].filter((item): item is string => Boolean(item));
    const dataNeeded = missing.length > 0 ? missing.join(" and ") : "safe workflow definition";
    const isScanReady = website.status === "scan_ready" && missing.length === 0;

    return {
      id: website.id,
      title: website.name,
      url: website.url,
      badge: createBadge(website.status, website.status, `Website status for ${website.name}`),
      reason: isScanReady
        ? "Connected target has repo context and setup metadata for safe workflow intake."
        : `${website.nextAction}; missing ${dataNeeded}.`,
      dataNeeded,
      nextAction: createAction(
        isScanReady
          ? "Describe workflow"
          : website.repoLinked
            ? "Add auth/setup"
            : "Link repository",
        isScanReady ? "primary" : "outline",
        isScanReady ? "/workflows/new" : "/settings/setup",
        false,
      ),
    };
  });
}

export function createWebsitesEmptyState(): EmptyStateViewModel {
  return createEmptyState({
    title: "Add website you want to automate",
    description:
      "Start here. Add the app or page where the task happens; checks and outputs come later.",
    primaryAction: createAction("Connect website", "primary", "/websites"),
    secondaryAction: createAction("Review setup guide", "link", "/settings/setup"),
    iconLabel: "Website setup empty state",
  });
}

function createWebsiteSetupBlockerEmptyState(website: WebsiteSummary): EmptyStateViewModel {
  const hasRepo = website.repoLinked;
  return createEmptyState({
    title: hasRepo ? "Add auth/setup metadata" : "Link repository context",
    description: `${website.name} cannot safely scan yet. Needed data: ${hasRepo ? "auth/setup metadata" : "repository context"}.`,
    primaryAction: createAction(
      hasRepo ? "Add auth/setup" : "Link repository",
      "primary",
      "/settings/setup",
    ),
    secondaryAction: createAction("Review websites", "link", "/websites"),
    iconLabel: "Website setup blocker",
  });
}

function createDashboardNextBestAction(
  websites: readonly WebsiteSummary[],
  workflows: readonly WorkflowSummary[],
  nextWebsite: WebsiteSummary | undefined,
): EmptyStateViewModel {
  if (websites.length === 0) {
    return createWebsitesEmptyState();
  }

  if (nextWebsite) {
    return createWebsiteSetupBlockerEmptyState(nextWebsite);
  }

  if (workflows.length === 0) {
    return createEmptyState({
      title: "Describe first workflow",
      description:
        "A website is ready. Describe one user task with safe inputs and forbidden actions.",
      primaryAction: createAction("Describe workflow", "primary", "/workflows/new"),
      secondaryAction: createAction("Review websites", "link", "/websites"),
      iconLabel: "Workflow onboarding",
    });
  }

  return createEmptyState({
    title: "Review latest readiness report",
    description:
      "A local-ready workflow exists. Review blockers, evidence, and next actions before any hosted MCP surface.",
    primaryAction: createAction(
      "Open readiness report",
      "primary",
      "/scans/scan_lead_handoff/report",
    ),
    secondaryAction: createAction("Review artifacts", "link", "/artifacts"),
    iconLabel: "Readiness report next action",
  });
}

export function createWorkflowIntakeHints(): readonly WorkflowIntakeHint[] {
  return [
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
    {
      field: "start_url",
      label: "Start URL",
      helperText: "Begin at safe workflow entrypoint.",
      required: true,
    },
    {
      field: "entities",
      label: "Entities",
      helperText: "List domain objects involved, such as lead or invoice.",
      required: false,
    },
    {
      field: "safe_inputs",
      label: "Safe inputs",
      helperText: "Use synthetic data only; secrets are rejected by API validation.",
      required: true,
    },
    {
      field: "auth_hints",
      label: "Auth hints",
      helperText: "Reference auth shape without raw credentials.",
      required: false,
    },
    {
      field: "forbidden_actions",
      label: "Forbidden actions",
      helperText: "Block destructive or production-impacting actions.",
      required: true,
    },
    {
      field: "success_signals",
      label: "Success signals",
      helperText: "Define evidence that proves workflow worked safely.",
      required: false,
    },
  ];
}

export function createWorkflowIntakeWizard(
  hints: readonly WorkflowIntakeHint[] = createWorkflowIntakeHints(),
): WorkflowIntakeWizardViewModel {
  const hintsByField = new Map(hints.map((hint) => [hint.field, hint]));
  const step = (
    id: WorkflowIntakeStepViewModel["id"],
    title: string,
    description: string,
    fields: readonly WorkflowIntakeField[],
    helperText: string,
    validationMessage: string,
  ): WorkflowIntakeStepViewModel => {
    const resolvedFields = fields.map((field) => {
      const hint = hintsByField.get(field);
      if (!hint) throw new Error(`Missing workflow intake hint for ${field}`);
      return hint;
    });

    return {
      id,
      title,
      description,
      fields: resolvedFields,
      requiredFields: resolvedFields.filter((hint) => hint.required).map((hint) => hint.field),
      helperText,
      validationMessage,
    };
  };
  const missingRequiredFields: readonly WorkflowIntakeField[] = [];
  const draftValues: Readonly<Partial<Record<WorkflowIntakeField, string>>> = {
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
  };

  return {
    title: "Describe workflow",
    description:
      "Tell Khanect the browser task a user wants done, plus the actions that must stay off-limits.",
    mockSafeNotice:
      "This preview saves a draft only. It does not call external services or collect raw credentials.",
    draftValues,
    steps: [
      step(
        "basics",
        "Basics",
        "Name the workflow and explain the business outcome in user language.",
        ["name", "goal"],
        "Use customer-facing terms so founders and engineers can review the same workflow.",
        "Workflow name and business goal are required before review.",
      ),
      step(
        "start_auth_context",
        "Start/auth context",
        "Point Khanect at the safe starting URL and describe auth shape without secrets.",
        ["start_url", "auth_hints"],
        "Auth hints should mention session type, roles, or setup notes only; never paste raw credentials, secrets, or tokens.",
        "Start URL is required. Auth hints are optional and must not include raw credentials.",
      ),
      step(
        "safe_inputs_entities",
        "Safe inputs/entities",
        "List domain objects and synthetic safe input examples for verification.",
        ["safe_inputs", "entities"],
        "Use fake customer data, test accounts, and non-production examples only.",
        "Safe synthetic inputs are required before a mock scan can be prepared.",
      ),
      step(
        "forbidden_actions",
        "Forbidden actions",
        "Name destructive, production-impacting, or policy-sensitive actions that agents must avoid.",
        ["forbidden_actions"],
        "Be explicit about actions such as sending real messages, charging cards, deleting records, or changing production data.",
        "Forbidden actions are required and currently missing from the draft.",
      ),
      step(
        "success_signals",
        "Success signals",
        "Define what safe evidence should prove the workflow worked.",
        ["success_signals"],
        "Examples include confirmation text, created test records, audit IDs, or local MCP command output.",
        "Success signals are optional but improve the later readiness report.",
      ),
      step(
        "review",
        "Review",
        "Confirm required fields, safety constraints, and mock-scan readiness before leaving intake.",
        [],
        "The review step summarizes the sample workflow before moving to checks.",
        "Sample workflow is ready for checks with required safety fields present.",
      ),
    ],
    requiredFields: hints.filter((hint) => hint.required).map((hint) => hint.field),
    reviewSummary: {
      title: "Draft review before mock scan preparation",
      definedItems: [
        "Workflow name and business goal drafted for Lead handoff to CRM.",
        "Start URL uses a mock-safe app.example.test entrypoint.",
        "Safe inputs use synthetic lead data only.",
        "Auth context describes role/session shape without raw credentials.",
      ],
      missingRequiredFields,
      blockerCopy:
        "Sample workflow includes required safety limits, so you can continue to local preview checks.",
      mockSafeNotice:
        "Run checks stays in local preview data. No real browser scan, backend job, or external service starts from this demo.",
      nextAction: createAction("Run checks", "primary", "/scans"),
    },
  };
}

export function createScanProgressSummary(
  scan: {
    id: string;
    workflow_id: string;
    status: ScanStatus;
    stage: ScanStage;
    retry_count: number;
    progress?: { percent?: unknown };
  },
  events: readonly ScanProgressEventSummary[] = [],
): ScanProgressSummary {
  const percent =
    typeof scan.progress?.percent === "number" ? scan.progress.percent : stagePercent(scan.stage);
  return {
    id: scan.id,
    workflowId: scan.workflow_id,
    status: scan.status,
    stage: scan.stage,
    percent,
    retryCount: scan.retry_count,
    nextAction:
      scan.status === "completed"
        ? createAction("Open readiness report", "primary", `/scans/${scan.id}/report`)
        : scan.status === "failed"
          ? createAction("Retry safe scan", "outline", `/scans/${scan.id}/retry`, true)
          : createAction("Watch scan progress", "outline", `/scans/${scan.id}`),
    events,
  };
}

export function createScanStageTimeline(currentStage: ScanStage): readonly ScanStageTimelineItem[] {
  if (currentStage === "failed") {
    return [
      {
        stage: "failed",
        label: "failed",
        state: "failed",
        description: "Needs safe recovery before report can change.",
      },
    ];
  }

  const stages: readonly ScanStage[] = [
    "queued",
    "url_extracting",
    "repo_analyzing",
    "workflow_mapping",
    "browser_verifying",
    "report_generating",
    "completed",
  ];
  const currentIndex = stages.indexOf(currentStage);

  return stages.map((stage, index) => {
    const state = deriveTimelineState(currentStage, currentIndex, index);

    return {
      stage,
      label: stage.replaceAll("_", " "),
      state,
      description: timelineStateDescription(state),
    };
  });
}

export function createScansViewModel(): ScansViewModel {
  const scans: readonly ScanVisibleState[] = [
    {
      id: "scan_lead_handoff",
      workflowName: "Lead handoff to CRM",
      status: "completed",
      badge: createBadge("completed", "completed", "Scan status"),
      stage: "completed",
      percent: 100,
      retryCount: 0,
      reportHref: "/scans/scan_lead_handoff/report",
      nextAction: createAction("View outputs", "primary", "/artifacts"),
      recoveryCopy: "Completed mock scan is ready for blocker-first report review.",
      timeline: createScanStageTimeline("completed"),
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
      badge: createBadge("running", "running", "Scan status"),
      stage: "workflow_mapping",
      percent: 38,
      retryCount: 1,
      reportHref: "/scans/scan_invoice_followup/report",
      nextAction: createAction("Watch scan progress", "outline", "/scans/scan_invoice_followup"),
      secondaryAction: createAction(
        "Cancel safe mock scan",
        "outline",
        "/scans/scan_invoice_followup/cancel",
        true,
      ),
      recoveryCopy:
        "Running scan can be watched in preview; cancel remains disabled until real scan controls exist.",
      timeline: createScanStageTimeline("workflow_mapping"),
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
      badge: createBadge("failed", "failed", "Scan status"),
      stage: "failed",
      percent: 100,
      retryCount: 2,
      reportHref: "/scans/scan_billing_blocked/report",
      nextAction: createAction("Fix setup blocker", "primary", "/settings/setup"),
      secondaryAction: createAction(
        "Retry safe scan",
        "outline",
        "/scans/scan_billing_blocked/retry",
        true,
      ),
      recoveryCopy:
        "Retry is disabled until repository context and forbidden-action policy are complete.",
      timeline: createScanStageTimeline("failed"),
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
  ];

  return {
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
    scanStates: scans,
    emptyState: createEmptyState({
      title: "No checks run yet",
      description:
        "Describe one workflow first. Checks review setup, safety, and evidence before outputs appear.",
      primaryAction: createAction("Describe workflow", "primary", "/workflows/new"),
      iconLabel: "No checks run",
    }),
  };
}

export function createOnboardingSteps(): readonly OnboardingStep[] {
  return [
    {
      id: "connect_website",
      title: "Connect website",
      description: "Add the app or page where work happens.",
      status: "complete",
      action: createAction("Review websites", "outline", "/websites"),
    },
    {
      id: "describe_workflow",
      title: "Describe workflow",
      description: "Tell Khanect what user task should happen and what is off-limits.",
      status: "current",
      action: createAction("Describe workflow", "primary", "/workflows/new"),
    },
    {
      id: "generate_outputs",
      title: "Generate outputs",
      description: "Run checks, then review reports and MCP-ready files.",
      status: "upcoming",
      action: createAction("View outputs", "secondary", "/artifacts"),
    },
    {
      id: "review_evidence",
      title: "Review safety evidence",
      description: "Inspect blockers, next actions, and evidence before anything is published.",
      status: "upcoming",
      action: createAction("Open readiness report", "secondary", "/scans/scan_lead_handoff/report"),
    },
  ];
}

export function createDemoApiContracts(): readonly DemoApiContract[] {
  return [
    {
      method: "POST",
      path: "/api/mock/websites",
      requestBody: { url: "https://app.example.test", name: "Acme CRM" },
      responseShape: {
        id: "string",
        status: "needs_setup | connected | scan_ready | blocked",
        nextAction: "string",
      },
      mockOnly: true,
    },
    {
      method: "POST",
      path: "/api/mock/workflows",
      requestBody: { websiteId: "site_acme_crm", name: "Lead handoff to CRM" },
      responseShape: {
        id: "string",
        status: "draft | scanning | active | blocked",
        readiness: "ReadinessStatus",
      },
      mockOnly: true,
    },
  ];
}

export function createArtifactPreviewViewModel(input: {
  artifact_id: string;
  type: ArtifactType;
  version: string;
  summary: Record<string, unknown>;
  readiness?: ReadinessStatus;
}): ArtifactPreviewViewModel {
  const label = artifactLabel(input.type);
  const summaryItems = Object.entries(input.summary)
    .filter(
      ([key, value]) =>
        [
          "path_count",
          "operation_count",
          "tool_count",
          "component_count",
          "score",
          "max_score",
          "blocker_count",
          "warning_count",
          "kind",
          "title",
        ].includes(key) &&
        value !== "" &&
        value !== undefined,
    )
    .map(([key, value]) => ({
      label: key.replaceAll("_", " "),
      value: String(value),
    }));
  const viewModel: ArtifactPreviewViewModel = {
    artifactId: input.artifact_id,
    type: input.type,
    title: `${label} ${input.version}`,
    status: input.readiness ?? "partial",
    summaryItems,
    action: createAction("Open metadata", "secondary", `/artifacts/${input.artifact_id}`),
    metadataOnly: true,
    safetyNote: `${label} preview shows metadata only. Downloads, patch actions, and hosted publish stay gated in this mock-safe preview.`,
  };
  if (summaryItems.length === 0) {
    viewModel.emptyState = createEmptyState({
      title: "Preview unavailable",
      description: `${label} preview metadata is not available yet. Download remains disabled until artifact is regenerated.`,
      primaryAction: createAction(
        "Regenerate artifact",
        "secondary",
        `/artifacts/${input.artifact_id}/regenerate`,
        true,
      ),
      iconLabel: "Artifact preview fallback",
    });
  }
  return viewModel;
}

export function createConfirmationRequiredAction(input: {
  label: string;
  href: string;
  variant?: ActionViewModel["variant"];
  disabled?: boolean;
  consequence: string;
  confirmLabel?: string;
}): ConfirmationRequiredActionViewModel {
  return {
    action: createAction(
      input.label,
      input.variant ?? "secondary",
      input.href,
      input.disabled ?? true,
    ),
    consequence: input.consequence,
    confirmLabel: input.confirmLabel ?? input.label,
    cancelLabel: "Cancel",
    requiresExactConfirmation: true,
  };
}

export function createLocalMcpGuidanceViewModel(): LocalMcpGuidanceViewModel {
  return {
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
    nextAction: createAction("Copy local MCP guidance", "outline", "/artifacts/local-mcp", true),
  };
}

export function createHostedMcpGatesViewModel(): HostedMcpGatesViewModel {
  const gates: readonly HostedMcpGateViewModel[] = [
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
      description: "Auth metadata is descriptive only; raw credentials are never collected here.",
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
  ];

  return {
    title: "Hosted MCP gates",
    description:
      "Hosted publish stays disabled until readiness, scopes, auth, audit, usage/billing, and confirmation gates pass.",
    gates,
    disabledReason:
      "Hosted publish is disabled in preview because readiness, scopes, auth, usage/billing, and confirmation gates are incomplete.",
    publishAction: createConfirmationRequiredAction({
      label: "Publish hosted MCP",
      href: "/settings/hosted-mcp/lead-handoff/publish",
      variant: "primary",
      disabled: true,
      consequence:
        "Would expose a hosted MCP endpoint if this were production; preview keeps publish disabled and provisions nothing.",
      confirmLabel: "I understand publish is gated",
    }),
    riskyActions: [
      createConfirmationRequiredAction({
        label: "Pause hosted MCP",
        href: "/settings/hosted-mcp/lead-handoff/pause",
        consequence: "Would pause hosted tool access; preview action is disabled.",
      }),
      createConfirmationRequiredAction({
        label: "Rollback hosted MCP",
        href: "/settings/hosted-mcp/lead-handoff/rollback",
        consequence: "Would roll back hosted endpoint state; preview action is disabled.",
      }),
      createConfirmationRequiredAction({
        label: "Apply patch package",
        href: "/artifacts/art_patch_scan_lead_handoff/apply",
        variant: "destructive",
        consequence: "Would modify source files; preview never applies patches.",
      }),
      createConfirmationRequiredAction({
        label: "Rollback patch package",
        href: "/artifacts/art_patch_scan_lead_handoff/rollback",
        variant: "destructive",
        consequence: "Would reverse a patch application; preview action is disabled.",
      }),
      createConfirmationRequiredAction({
        label: "Download/share artifact package",
        href: "/artifacts/art_patch_scan_lead_handoff/share",
        consequence: "Would export generated package metadata; preview download/share is disabled.",
      }),
    ],
  };
}

export function createArtifactsViewModel(): ArtifactsViewModel {
  return {
    title: "Outputs, local MCP, and hosted gates",
    description:
      "Inspect metadata-only artifact previews, copy local MCP guidance, and review hosted gates before any publish path exists.",
    metadataOnlyNotice:
      "Artifact cards show metadata only. No downloads, patch application, hosted publish, CLI execution, secrets, or production calls happen in this preview.",
    artifactPreviews: [
      ...createDemoReadinessReportViewModel().artifactPreviews,
      createArtifactPreviewViewModel({
        artifact_id: "art_mcp_bundle_scan_lead_handoff",
        type: "mcp_bundle",
        version: "v1",
        readiness: "partial",
        summary: { tool_count: 4, kind: "mcp_bundle", blocker_count: 1 },
      }),
      createArtifactPreviewViewModel({
        artifact_id: "art_patch_scan_lead_handoff",
        type: "cli_patch",
        version: "v1",
        readiness: "partial",
        summary: { kind: "cli_patch", blocker_count: 1, warning_count: 2 },
      }),
      createArtifactPreviewViewModel({
        artifact_id: "art_generative_ui_scan_lead_handoff",
        type: "generative_ui_examples",
        version: "v1",
        readiness: "partial",
        summary: {
          component_count: 3,
          kind: "generative_ui_examples",
          blocker_count: 1,
        },
      }),
    ],
    localMcp: createLocalMcpGuidanceViewModel(),
    hostedMcp: createHostedMcpGatesViewModel(),
  };
}

export function createArtifactMetadataRouteViewModel(
  artifactId: string,
  artifacts: ArtifactsViewModel = createArtifactsViewModel(),
): ArtifactMetadataRouteViewModel {
  const artifact = artifacts.artifactPreviews.find((preview) => preview.artifactId === artifactId);
  const base = {
    contextSummary:
      "Lead handoff to CRM sample output for Acme CRM. This route completes the website to workflow to checks to outputs preview loop.",
    safetyCopy:
      "This view renders metadata only. It does not download artifacts, apply patches, start CLI commands, publish hosted MCP, or contact external services.",
    backAction: createAction("Back to outputs", "outline", "/artifacts"),
  };

  if (!artifact) {
    return {
      ...base,
      emptyState: createEmptyState({
        title: "Artifact metadata unavailable",
        description:
          "The selected preview artifact is not part of the current mock-safe output bundle.",
        primaryAction: createAction("Review outputs", "primary", "/artifacts"),
        iconLabel: "Missing artifact metadata",
      }),
    };
  }

  return { ...base, artifact };
}

export function createBackendReplacementSequence(): readonly BackendReplacementStepViewModel[] {
  return [
    {
      id: "persist_intake",
      title: "Persist workflow intake",
      replacesMockSurface: ["/workflows/new draft values", "local onboarding marker"],
      successSignal:
        "A user-created workflow draft survives reload, appears in workflow lists, and can be resumed.",
      guardrail: "Persist metadata and safe inputs only; reject raw credentials and secrets.",
    },
    {
      id: "repo_analysis",
      title: "Analyze linked repository",
      replacesMockSurface: ["repository reference evidence", "setup blocker copy"],
      successSignal:
        "A linked repo produces redacted route, handler, schema, and auth evidence for one workflow.",
      guardrail:
        "Store redacted evidence references, not source secrets or private credential values.",
    },
    {
      id: "browser_verification",
      title: "Run safe browser verification",
      replacesMockSurface: ["scan timeline", "browser verification event"],
      successSignal:
        "A non-destructive browser check records a safe success signal or a specific blocker.",
      guardrail:
        "Stop before forbidden actions and require explicit sandbox approval for mutation.",
    },
    {
      id: "artifact_generation",
      title: "Generate OpenAPI, MCP, UI, and patch artifacts",
      replacesMockSurface: ["metadata-only output cards", "readiness artifact previews"],
      successSignal:
        "Generated artifacts validate against schema checks and link back to their evidence refs.",
      guardrail:
        "Keep downloads and patch actions gated until artifact validation and review pass.",
    },
    {
      id: "cli_local_mcp",
      title: "Run local MCP through CLI",
      replacesMockSurface: ["copy-only local MCP commands"],
      successSignal:
        "The CLI can run a generated MCP bundle locally and execute a mock-safe tool call.",
      guardrail:
        "Local MCP stays first; hosted publish remains disabled until local evidence passes.",
    },
    {
      id: "hosted_runtime_gates",
      title: "Enable hosted runtime gates",
      replacesMockSurface: ["hosted MCP gate checklist", "billing and usage placeholders"],
      successSignal:
        "Hosted publish can be enabled only when readiness, scopes, auth, audit, usage, billing, and confirmation gates pass.",
      guardrail:
        "Publish, rollback, patch application, and sharing stay disabled until explicit gate evidence exists.",
    },
  ];
}

export function createHostedMcpServerViewModel(input: {
  id: string;
  label: string;
  status: HostedMcpServerViewModel["status"];
  readiness: ReadinessStatus;
  endpoint_url: string | null;
}): HostedMcpServerViewModel {
  const canPublish = false;
  const canPause = false;
  return {
    id: input.id,
    label: input.label,
    status: input.status,
    readiness: input.readiness,
    endpointLabel: input.endpoint_url ?? "Endpoint not provisioned in mock preview",
    badge: createBadge(
      input.status,
      input.status === "active" ? "ready_hosted" : input.readiness,
      `Hosted MCP status: ${input.status}`,
    ),
    actions: [
      createAction(
        "Publish hosted mock",
        "primary",
        `/settings/hosted-mcp/${input.id}/publish`,
        !canPublish,
      ),
      createAction(
        "Pause hosted mock",
        "secondary",
        `/settings/hosted-mcp/${input.id}/pause`,
        !canPause,
      ),
      createAction("View usage", "outline", `/analytics/hosted-mcp/${input.id}/usage`),
    ],
  };
}

export function createBillingUsageDashboardViewModel(input: {
  subscription: BillingSubscriptionMock;
  servers?: readonly Parameters<typeof createHostedMcpServerViewModel>[0][];
  usage_events?: readonly {
    id: string;
    tool_name: string;
    outcome: string;
    billable: boolean;
  }[];
}): BillingUsageDashboardViewModel {
  const usage: UsageSummary = input.subscription.usage;
  const usageLabel = "Hosted usage placeholder · no billable amount calculated";
  const serverCards = (input.servers ?? []).map((server) => {
    const vm = createHostedMcpServerViewModel(server);
    return createCard({
      title: vm.label,
      description: `${vm.status} · ${vm.endpointLabel}`,
      status: vm.status === "active" ? "ready_hosted" : vm.readiness,
      actions: vm.actions,
    });
  });
  return {
    title: "Hosted MCP usage and billing",
    planName: input.subscription.plan.name,
    usageLabel,
    limitBadge: createBadge(
      usage.limit_status,
      usage.limit_status === "exceeded"
        ? "blocked"
        : usage.limit_status === "warning"
          ? "partial"
          : "ready_hosted",
      `Usage limit status: ${usage.limit_status}`,
    ),
    billingPlaceholderLabel:
      "Billing placeholder only · no invoice, charge, or entitlement created",
    hostedPublishPreviewAllowed: input.subscription.hosted_publish_entitled,
    serverCards,
    recentUsage: (input.usage_events ?? []).map((event) => ({
      id: event.id,
      label: `${event.tool_name} · ${event.outcome}`,
      badge: createBadge(event.billable ? "Usage placeholder" : "Usage preview", "partial"),
    })),
    nextAction: createEmptyState({
      title: input.subscription.hosted_publish_entitled
        ? "Publish a ready hosted MCP workflow"
        : "Upgrade required for hosted MCP",
      description: input.subscription.hosted_publish_entitled
        ? "Only ready_hosted mock servers can be published; no infrastructure is provisioned."
        : "Free Developer includes local MCP only in mock billing.",
      primaryAction: createAction(
        input.subscription.hosted_publish_entitled ? "Review hosted servers" : "Review plan limits",
        "primary",
        "/settings/billing",
      ),
      iconLabel: "Hosted MCP billing status",
    }),
  };
}

export function createAnalyticsDashboardViewModel(input: {
  generated_at: string;
  metrics: readonly AnalyticsMetricInput[];
  readiness_distribution: Record<string, number>;
  support_signals: {
    failed_scans: number;
    policy_blocked_calls: number;
    request_ids: readonly string[];
  };
  funnel_stages?: readonly {
    id: string;
    label: string;
    count: number;
    dropoff_risk: "low" | "medium" | "high";
    next_action: string;
  }[];
}): AnalyticsDashboardViewModel {
  const metricCards = input.metrics.map((metric) =>
    createCard({
      title: `${metric.label}: ${metric.value}`,
      description: metric.description,
      status: metric.status,
      actions: [
        createAction(
          "Inspect metric",
          "outline",
          `/analytics?metric=${encodeURIComponent(metric.label)}`,
        ),
      ],
    }),
  );
  const readinessCards = Object.entries(input.readiness_distribution).map(([status, count]) =>
    createCard({
      title: `${status}: ${count}`,
      description: "Workflow and scan readiness distribution for launch triage.",
      status,
      actions: [createAction("Filter readiness", "outline", `/analytics/readiness/${status}`)],
    }),
  );
  const supportRequestIds = input.support_signals.request_ids.join(", ") || "No request IDs yet";
  return {
    title: "Activation analytics",
    generatedAt: input.generated_at,
    metricCards,
    readinessCards,
    supportCard: createCard({
      title: `${input.support_signals.failed_scans} failed scans · ${input.support_signals.policy_blocked_calls} policy blocks`,
      description: `Recent support request IDs: ${supportRequestIds}`,
      status: input.support_signals.failed_scans > 0 ? "blocked" : "ready_local",
      actions: [createAction("Open support trace", "primary", "/audit?source=analytics")],
    }),
    funnelCards: (input.funnel_stages ?? []).map((stage) =>
      createCard({
        title: `${stage.label}: ${stage.count}`,
        description: `${stage.dropoff_risk} drop-off risk · ${stage.next_action}`,
        status:
          stage.dropoff_risk === "high"
            ? "blocked"
            : stage.dropoff_risk === "medium"
              ? "partial"
              : "ready_local",
        actions: [createAction("Open funnel stage", "outline", `/analytics/funnel/${stage.id}`)],
      }),
    ),
  };
}

export function createAuditLogReviewViewModel(input: {
  events: readonly {
    id: string;
    action: string;
    resource_type: string;
    severity: string;
    request_id?: string | null;
    metadata?: Record<string, unknown>;
    created_at: string;
  }[];
  filterSummary?: string;
}): AuditLogReviewViewModel {
  const eventCards = input.events.map((event) => ({
    id: event.id,
    title: `${event.action} · ${event.resource_type}`,
    badge: createBadge(event.severity, event.severity, `Audit severity for ${event.action}`),
    description: `${event.created_at} · ${Object.keys(event.metadata ?? {}).length} redacted metadata fields`,
    requestIdLabel: event.request_id ?? "No request ID",
    metadataKeys: Object.keys(event.metadata ?? {}).sort(),
  }));
  const viewModel: AuditLogReviewViewModel = {
    title: "Audit trail review",
    filterSummary: input.filterSummary ?? "Showing same-tenant redacted audit events",
    eventCards,
  };
  if (eventCards.length === 0) {
    return {
      ...viewModel,
      emptyState: createEmptyState({
        title: "No audit events match filters",
        description: "Try another request ID, action, severity, or project filter.",
        primaryAction: createAction("Clear filters", "primary", "/audit"),
        iconLabel: "Empty audit search",
      }),
    };
  }
  return viewModel;
}

export function createBetaLaunchChecklistViewModel(input: {
  localMcpReady: boolean;
  hostedGatesReady: boolean;
  docsReady: boolean;
  supportReady: boolean;
  gtmClaimsReviewed: boolean;
}): BetaLaunchChecklistViewModel {
  const sections = [
    {
      title: "Product path",
      description: "Website → workflow scan → artifacts → local MCP story can repeat.",
      ready: input.localMcpReady,
      href: "/analytics/funnel/local_mcp",
    },
    {
      title: "Hosted gates",
      description:
        "Hosted publish requires ready_hosted, scopes, audit, usage, pause/rollback, and billing controls.",
      ready: input.hostedGatesReady,
      href: "/settings/hosted-mcp",
    },
    {
      title: "Docs and onboarding",
      description:
        "CLI install, local MCP, artifact preview, hosted publish, troubleshooting, and known limits are documented.",
      ready: input.docsReady,
      href: "/settings/docs",
    },
    {
      title: "Support traceability",
      description:
        "Support can search request IDs across scans, artifacts, usage, and audit events without secrets.",
      ready: input.supportReady,
      href: "/audit",
    },
    {
      title: "GTM claim review",
      description:
        "Marketing copy avoids unsupported production safety or compliance certification claims.",
      ready: input.gtmClaimsReviewed,
      href: "/settings/launch",
    },
  ];
  const readyCount = sections.filter((section) => section.ready).length;
  return {
    title: "Beta launch checklist",
    launchGateBadge: createBadge(
      `${readyCount}/${sections.length} gates ready`,
      readyCount === sections.length ? "ready_hosted" : "partial",
      "Beta launch readiness",
    ),
    sections: sections.map((section) =>
      createCard({
        title: section.title,
        description: section.description,
        status: section.ready ? "ready_local" : "blocked",
        actions: [
          createAction(
            section.ready ? "Review evidence" : "Resolve gate",
            section.ready ? "outline" : "primary",
            section.href,
          ),
        ],
      }),
    ),
    supportReadiness: createEmptyState({
      title: input.supportReady ? "Support traceability ready" : "Support drill required",
      description: input.supportReady
        ? "Request IDs, audit events, usage events, and failure taxonomy are linked for beta support."
        : "Run support request-ID drill before external beta.",
      primaryAction: createAction("Open audit trail", "primary", "/audit"),
      secondaryAction: createAction("Review known limits", "link", "/settings/launch/known-limits"),
      iconLabel: "Beta support readiness",
    }),
  };
}

export function createDemoAnalyticsDashboardViewModel(): AnalyticsDashboardViewModel {
  return createAnalyticsDashboardViewModel({
    generated_at: "Preview data only · no analytics collector enabled",
    metrics: [
      {
        label: "Connected websites",
        value: 1,
        status: "partial",
        description: "One mock-safe target has enough setup context for guided intake.",
      },
      {
        label: "Readiness reports",
        value: 1,
        status: "partial",
        description: "One blocker-first report exists from redacted preview data only.",
      },
      {
        label: "Hosted usage events",
        value: 0,
        status: "needs_setup",
        description: "Hosted usage appears only after gated hosted MCP events exist.",
      },
    ],
    readiness_distribution: {
      ready_local: 1,
      partial: 1,
      blocked: 1,
    },
    support_signals: {
      failed_scans: 1,
      policy_blocked_calls: 0,
      request_ids: ["req_redacted_demo_001", "req_redacted_demo_002"],
    },
    funnel_stages: [
      {
        id: "connect_site",
        label: "Connect website",
        count: 1,
        dropoff_risk: "low",
        next_action: "Keep repo and auth metadata current.",
      },
      {
        id: "workflow_intake",
        label: "Guided workflow intake",
        count: 1,
        dropoff_risk: "medium",
        next_action: "Add forbidden actions before scan prep can proceed.",
      },
      {
        id: "hosted_usage",
        label: "Hosted usage",
        count: 0,
        dropoff_risk: "high",
        next_action: "Resolve hosted gates before usage can appear.",
      },
    ],
  });
}

export function createDemoAuditLogReviewViewModel(): AuditLogReviewViewModel {
  return createAuditLogReviewViewModel({
    filterSummary:
      "Showing same-tenant redacted preview events; filters use action, severity, and request ID only.",
    events: [
      {
        id: "audit_scan_completed",
        action: "scan.completed",
        resource_type: "scan",
        severity: "ready_local",
        request_id: "req_redacted_demo_001",
        created_at: "2026-05-28T12:05:00Z",
        metadata: {
          workflow_id: "workflow_lead_handoff",
          scan_id: "scan_lead_handoff",
          redacted: true,
        },
      },
      {
        id: "audit_publish_blocked",
        action: "hosted.publish_blocked",
        resource_type: "hosted_mcp_gate",
        severity: "blocked",
        request_id: "req_redacted_demo_002",
        created_at: "2026-05-28T12:10:00Z",
        metadata: {
          gate_ids: "readiness, scopes, audit, usage_billing, confirmation",
          redacted: true,
        },
      },
      {
        id: "audit_settings_reviewed",
        action: "settings.launch_limits_reviewed",
        resource_type: "workspace_settings",
        severity: "partial",
        request_id: "req_redacted_demo_003",
        created_at: "2026-05-28T12:15:00Z",
        metadata: {
          cli_setup: "metadata_only",
          secret_values_rendered: false,
          redacted: true,
        },
      },
    ],
  });
}

export function createSettingsDashboardViewModel(): SettingsDashboardViewModel {
  const checklist = createBetaLaunchChecklistViewModel({
    localMcpReady: false,
    hostedGatesReady: false,
    docsReady: true,
    supportReady: true,
    gtmClaimsReviewed: false,
  });

  return {
    title: "Workspace settings and launch limits",
    description:
      "Review mock-safe workspace setup, local CLI guidance, auth metadata, billing placeholders, and beta limits before external launch.",
    workspace: [
      {
        id: "workspace_mode",
        label: "Workspace mode",
        value: "Mock local preview",
        description: "No production workspace or customer data is connected from this UI preview.",
        badge: createBadge("mock-safe", "partial", "Workspace mode: mock-safe preview"),
      },
      {
        id: "route_contract",
        label: "Route contract",
        value: "8 approved top-level routes",
        description:
          "Dashboard, Websites, Workflows, Checks, Outputs, Analytics, Audit, Settings remain the only top-level routes.",
        badge: createBadge("stable", "ready_local", "Route contract stable"),
      },
    ],
    cliSetup: [
      {
        id: "cli_install",
        label: "CLI setup",
        value: "Guidance only",
        description:
          "CLI commands are copy guidance; the web preview never executes local commands.",
        badge: createBadge("local-first", "partial", "CLI setup is local-first guidance"),
      },
      {
        id: "local_mcp",
        label: "Local MCP",
        value: "Blocked until readiness blocker clears",
        description: "Local MCP remains before hosted publish and requires blocker review first.",
        badge: createBadge("gated", "blocked", "Local MCP is gated"),
      },
    ],
    authMetadata: [
      {
        id: "auth_shape",
        label: "Auth metadata",
        value: "Role/session notes only",
        description:
          "Store setup shape and required roles only; never render secrets, tokens, passwords, or raw credentials.",
        badge: createBadge("redacted", "partial", "Auth metadata redacted"),
      },
      {
        id: "secret_values",
        label: "Secret values",
        value: "Not collected",
        description:
          "Secret inputs stay outside this preview; audit events expose metadata keys only.",
        badge: createBadge("not rendered", "ready_local", "Secret values not rendered"),
      },
    ],
    billingLimits: [
      {
        id: "billing_status",
        label: "Billing status",
        value: "Placeholder only",
        description: "No invoice, entitlement, or charge is created from the preview.",
        badge: createBadge("placeholder", "partial", "Billing status placeholder"),
      },
      {
        id: "hosted_limits",
        label: "Hosted limits",
        value: "Hosted publish disabled",
        description:
          "Usage and billing gates must pass before hosted runtime controls can become active.",
        badge: createBadge("blocked", "blocked", "Hosted limits block publish"),
      },
    ],
    launchLimits: [
      "Mock-safe preview only; no production workspace, customer data, or external service calls.",
      "Local-first workflow remains required before hosted MCP publish is considered.",
      "Billing and hosted usage are placeholders; no charges, invoices, or entitlements are changed.",
      "No SOC 2, compliance certification, uptime, or production safety guarantee is claimed.",
    ],
    checklist,
    nextAction: createEmptyState({
      title: "Launch limits still need review",
      description:
        "Resolve hosted gates and review claim language before any external beta launch decision.",
      primaryAction: createAction("Review hosted gates", "primary", "/settings/hosted-mcp"),
      secondaryAction: createAction("Open audit trace", "link", "/audit"),
      iconLabel: "Settings launch limits",
    }),
  };
}

export function createAdminSurfacesViewModel(): AdminSurfacesViewModel {
  return {
    analytics: createDemoAnalyticsDashboardViewModel(),
    audit: createDemoAuditLogReviewViewModel(),
    settings: createSettingsDashboardViewModel(),
  };
}

export function createReadinessReportViewModel(input: {
  scan_id: string;
  status: ReadinessStatus;
  score: number;
  max_score: number;
  blockers: readonly string[];
  warnings: readonly string[];
  next_actions: readonly string[];
  artifact_previews?: readonly Parameters<typeof createArtifactPreviewViewModel>[0][];
  evidence_refs?: readonly ReadinessEvidenceRef[];
  limitations?: readonly string[];
}): ReadinessReportViewModel {
  return {
    scanId: input.scan_id,
    title: "Blocker-first readiness report",
    status: input.status,
    badge: createBadge(input.status, input.status, `Readiness status: ${input.status}`),
    scoreLabel: `${input.score}/${input.max_score}`,
    summary:
      input.blockers.length > 0
        ? "Resolve blockers before treating generated artifacts as agent-ready."
        : "No blockers found in this mock-safe report; review evidence before local MCP use.",
    blockers: input.blockers,
    blockerCards: input.blockers.map((blocker, index) =>
      buildBlockerCard(blocker, index, input.scan_id),
    ),
    warnings: input.warnings,
    evidenceRefs: input.evidence_refs ?? [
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
    limitations: input.limitations ?? [
      "Hosted MCP publish stays gated until scopes, audit, usage, and billing checks pass.",
      "Patch application is advisory in preview and requires explicit confirmation later.",
      "Evidence is mock-safe and redacted; it does not prove production readiness.",
    ],
    nextActions: input.next_actions.map((action, index) =>
      createAction(
        action,
        index === 0 ? "primary" : "secondary",
        `/scans/${input.scan_id}/report/actions/${index}`,
      ),
    ),
    artifactPreviews: (input.artifact_previews ?? []).map((preview) =>
      createArtifactPreviewViewModel(preview),
    ),
  };
}

export function createDemoReadinessReportViewModel(): ReadinessReportViewModel {
  return createReadinessReportViewModel({
    scan_id: "scan_lead_handoff",
    status: "partial",
    score: 68,
    max_score: 100,
    blockers: ["Browser verification needs a safe success signal"],
    warnings: ["Hosted MCP publish blocked until scopes, audit, usage, and billing gates pass"],
    next_actions: [
      "Resolve verification blocker",
      "Review generated artifacts",
      "Run local MCP after blocker clears",
    ],
    artifact_previews: [
      {
        artifact_id: "art_readiness_scan_lead_handoff",
        type: "readiness_report",
        version: "v1",
        readiness: "partial",
        summary: { kind: "readiness_report", score: 68, blocker_count: 1 },
      },
      {
        artifact_id: "art_openapi_scan_lead_handoff",
        type: "openapi_spec",
        version: "v1",
        readiness: "partial",
        summary: { path_count: 3, operation_count: 4, secrets_redacted: true },
      },
    ],
  });
}

export function createWebShell(activeRoute: ShellRouteId = "dashboard"): WebShellViewModel {
  const dashboard = createDashboardViewModel();

  return {
    descriptor: WEB_DESCRIPTOR,
    routes: createShellRoutes(activeRoute),
    activeRoute,
    header: {
      workspaceName: "Khanect Demo Workspace",
      environmentLabel: "Mock local preview",
      primaryAction: createAction("Try sample workflow", "primary", "/workflows/new"),
    },
    dashboard,
    workflowIntake: createWorkflowIntakeWizard(),
    scans: createScansViewModel(),
    readinessReport: createDemoReadinessReportViewModel(),
    artifacts: createArtifactsViewModel(),
    admin: createAdminSurfacesViewModel(),
    onboarding: {
      title: "How Khanect works",
      steps: createOnboardingSteps(),
      demoContracts: createDemoApiContracts(),
    },
    securityNotes: [
      "Mock contracts never call external websites or third-party APIs.",
      "Secret values are not rendered in dashboard, analytics, or audit state.",
      "Publish and hosted runtime actions stay disabled unless readiness, usage, audit, and billing gates pass.",
    ],
  };
}

function buildBlockerCard(title: string, index: number, scanId: string): ReadinessReportBlocker {
  const isFirst = index === 0;
  return {
    title,
    reason: isFirst
      ? "Browser verification stopped before any production mutation; evidence needs a safe success signal."
      : "Khanect keeps hosted and patch actions gated until this item is resolved.",
    nextAction: createAction(
      isFirst ? "Resolve verification blocker" : "Review blocker detail",
      isFirst ? "primary" : "outline",
      `/scans/${scanId}/report/blockers/${index}`,
    ),
  };
}

function artifactLabel(type: ArtifactType): string {
  if (type === "openapi_spec") return "OpenAPI";
  if (type === "mcp_bundle") return "MCP bundle";
  if (type === "generative_ui_examples") return "Generative UI";
  if (type === "readiness_report") return "Readiness report";
  return "Artifact";
}

function deriveTimelineState(
  currentStage: ScanStage,
  currentIndex: number,
  index: number,
): ScanStageTimelineItem["state"] {
  if (currentStage === "failed" && index === Math.max(currentIndex, 0)) return "failed";
  if (currentStage === "completed" || (currentIndex >= 0 && index < currentIndex))
    return "complete";
  if (index === currentIndex) return "current";
  return "upcoming";
}

function timelineStateDescription(state: ScanStageTimelineItem["state"]): string {
  switch (state) {
    case "complete":
      return "Evidence captured without secrets.";
    case "current":
      return "Current mock-safe scan stage.";
    case "failed":
      return "Needs safe recovery before report can change.";
    case "upcoming":
      return "Waiting for previous mock-safe stages.";
  }
}

function stagePercent(stage: ScanStage): number {
  const order: ScanStage[] = [
    "queued",
    "url_extracting",
    "repo_analyzing",
    "workflow_mapping",
    "openapi_generating",
    "mcp_generating",
    "patch_packaging",
    "browser_verifying",
    "report_generating",
    "completed",
    "failed",
  ];
  const index = order.indexOf(stage);
  if (index < 0) return 0;
  if (stage === "failed") return 100;
  return Math.round((index / (order.length - 2)) * 100);
}
