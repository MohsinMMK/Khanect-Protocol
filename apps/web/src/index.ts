import type { BillingSubscriptionMock, UsageSummary } from '@khanect/billing';
import type { ArtifactType, ReadinessStatus, ScanStage, ScanStatus, WebsiteStatus, WorkflowStatus } from '@khanect/shared';
import { createAction, createBadge, createCard, createEmptyState, type ActionViewModel, type BadgeViewModel, type CardViewModel, type EmptyStateViewModel } from '@khanect/ui';

export const WEB_DESCRIPTOR = {
  name: '@khanect/web',
  summary: 'mock-first dashboard web shell contracts',
  layer: 'control-plane app',
  readiness: 'needs_setup',
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof WEB_DESCRIPTOR;

export type ShellRouteId = 'dashboard' | 'websites' | 'workflows' | 'scans' | 'artifacts' | 'analytics' | 'audit' | 'settings';

export interface ShellRoute {
  id: ShellRouteId;
  label: string;
  href: string;
  icon: string;
  description: string;
  badge?: BadgeViewModel;
}

export interface WebsiteSummary {
  id: string;
  name: string;
  url: string;
  status: WebsiteStatus;
  latestScanStatus: ScanStatus;
  nextAction: string;
}

export interface WorkflowSummary {
  id: string;
  name: string;
  status: WorkflowStatus;
  readiness: ReadinessStatus;
  lastStage: ScanStage;
}

export interface WorkflowIntakeHint {
  field: 'name' | 'goal' | 'start_url' | 'entities' | 'safe_inputs' | 'auth_hints' | 'forbidden_actions' | 'success_signals';
  label: string;
  helperText: string;
  required: boolean;
}

export interface ScanProgressEventSummary {
  id: string;
  stage: ScanStage;
  level: 'debug' | 'info' | 'warning' | 'error';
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

export interface OnboardingStep {
  id: 'connect_website' | 'link_repo' | 'create_workflow' | 'review_report';
  title: string;
  description: string;
  status: 'complete' | 'current' | 'upcoming' | 'blocked';
  action: ActionViewModel;
}

export interface DemoApiContract {
  method: 'GET' | 'POST';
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
  websiteCards: readonly CardViewModel[];
  workflowCards: readonly CardViewModel[];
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
}

export interface ReadinessReportViewModel {
  scanId: string;
  title: string;
  badge: BadgeViewModel;
  scoreLabel: string;
  blockers: readonly string[];
  warnings: readonly string[];
  nextActions: readonly ActionViewModel[];
  artifactPreviews: readonly ArtifactPreviewViewModel[];
}

export interface HostedMcpServerViewModel {
  id: string;
  label: string;
  status: 'draft' | 'publishing' | 'active' | 'paused' | 'failed' | 'rolled_back' | 'archived';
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
  invoiceLabel: string;
  hostedPublishEntitled: boolean;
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
  onboarding: {
    title: string;
    steps: readonly OnboardingStep[];
    demoContracts: readonly DemoApiContract[];
  };
  securityNotes: readonly string[];
}

export const mockWebsites: readonly WebsiteSummary[] = [
  {
    id: 'site_acme_crm',
    name: 'Acme CRM',
    url: 'https://app.example.test',
    status: 'scan_ready',
    latestScanStatus: 'completed',
    nextAction: 'Create workflow scan for lead handoff',
  },
  {
    id: 'site_billing_demo',
    name: 'Billing Portal Demo',
    url: 'https://billing.example.test',
    status: 'needs_setup',
    latestScanStatus: 'queued',
    nextAction: 'Link local repository before scanning',
  },
] as const;

export const mockWorkflows: readonly WorkflowSummary[] = [
  {
    id: 'workflow_lead_handoff',
    name: 'Lead handoff to CRM',
    status: 'active',
    readiness: 'ready_local',
    lastStage: 'completed',
  },
  {
    id: 'workflow_invoice_followup',
    name: 'Invoice follow-up',
    status: 'draft',
    readiness: 'needs_setup',
    lastStage: 'queued',
  },
] as const;

export function describeWorkspace(): KhanectDescriptor {
  return WEB_DESCRIPTOR;
}

export function createShellRoutes(activeRoute: ShellRouteId): readonly ShellRoute[] {
  const routes: readonly Omit<ShellRoute, 'badge'>[] = [
    { id: 'dashboard', label: 'Dashboard', href: '/', icon: 'layout-dashboard', description: 'Overview and next action' },
    { id: 'websites', label: 'Websites', href: '/websites', icon: 'globe', description: 'Connected SaaS targets' },
    { id: 'workflows', label: 'Workflows', href: '/workflows', icon: 'workflow', description: 'Workflow scans and intake' },
    { id: 'scans', label: 'Scans', href: '/scans', icon: 'activity', description: 'Scan progress and logs' },
    { id: 'artifacts', label: 'Artifacts', href: '/artifacts', icon: 'package', description: 'OpenAPI, MCP, patches, reports' },
    { id: 'analytics', label: 'Analytics', href: '/analytics', icon: 'chart-line', description: 'Activation, readiness, hosted usage, and support signals' },
    { id: 'audit', label: 'Audit', href: '/audit', icon: 'shield-check', description: 'Redacted request ID and control-plane audit trail' },
    { id: 'settings', label: 'Settings', href: '/settings', icon: 'settings', description: 'Workspace and local setup' },
  ];

  return routes.map((route) => {
    if (route.id !== activeRoute) {
      return route;
    }

    return {
      ...route,
      badge: createBadge('Current', 'active', `${route.label} navigation`),
    };
  });
}

export function createDashboardViewModel(
  websites: readonly WebsiteSummary[] = mockWebsites,
  workflows: readonly WorkflowSummary[] = mockWorkflows,
): DashboardViewModel {
  const connectedWebsites = websites.filter((website) => website.status === 'connected' || website.status === 'scan_ready').length;
  const readyWorkflows = workflows.filter((workflow) => workflow.readiness === 'ready_local' || workflow.readiness === 'ready_hosted').length;
  const blockedItems = [...websites.map((website) => website.status), ...workflows.map((workflow) => workflow.status)].filter((status) => status === 'blocked').length;

  return {
    title: 'Agent-readiness dashboard',
    subtitle: 'Connect one workflow, generate safe artifacts, and move toward local MCP readiness.',
    metrics: [
      { label: 'Connected websites', value: String(connectedWebsites), badge: createBadge(`${connectedWebsites} ready`, connectedWebsites > 0 ? 'scan_ready' : 'needs_setup') },
      { label: 'Ready workflows', value: String(readyWorkflows), badge: createBadge(`${readyWorkflows} local-ready`, readyWorkflows > 0 ? 'ready_local' : 'needs_setup') },
      { label: 'Blocked items', value: String(blockedItems), badge: createBadge(`${blockedItems} blocked`, blockedItems > 0 ? 'blocked' : 'connected') },
    ],
    websiteCards: websites.map((website) =>
      createCard({
        title: website.name,
        description: `${website.url} · ${website.nextAction}`,
        status: website.status,
        actions: [createAction('View website', 'outline', `/websites/${website.id}`), createAction('Start scan', 'primary', `/websites/${website.id}/scans/new`, website.status !== 'scan_ready')],
      }),
    ),
    workflowCards: workflows.map((workflow) =>
      createCard({
        title: workflow.name,
        description: `${workflow.readiness} · latest stage ${workflow.lastStage}`,
        status: workflow.readiness,
        actions: [createAction('Open report', 'secondary', `/workflows/${workflow.id}/report`)],
      }),
    ),
    nextBestAction: createEmptyState({
      title: 'Create first workflow scan',
      description: 'Use safe mocks to map one high-value SaaS workflow before publishing any MCP surface.',
      primaryAction: createAction('Create workflow scan', 'primary', '/workflows/new'),
      secondaryAction: createAction('Read setup guide', 'link', '/settings/setup'),
      iconLabel: 'Workflow onboarding',
    }),
  };
}

export function createWorkflowIntakeHints(): readonly WorkflowIntakeHint[] {
  return [
    { field: 'name', label: 'Workflow name', helperText: 'Use product language customers recognize.', required: true },
    { field: 'goal', label: 'Business goal', helperText: 'Describe successful agent outcome, not raw endpoints.', required: true },
    { field: 'start_url', label: 'Start URL', helperText: 'Begin at safe workflow entrypoint.', required: true },
    { field: 'entities', label: 'Entities', helperText: 'List domain objects involved, such as lead or invoice.', required: false },
    { field: 'safe_inputs', label: 'Safe inputs', helperText: 'Use synthetic data only; secrets are rejected by API validation.', required: true },
    { field: 'auth_hints', label: 'Auth hints', helperText: 'Reference auth shape without raw credentials.', required: false },
    { field: 'forbidden_actions', label: 'Forbidden actions', helperText: 'Block destructive or production-impacting actions.', required: true },
    { field: 'success_signals', label: 'Success signals', helperText: 'Define evidence that proves workflow worked safely.', required: false },
  ];
}

export function createScanProgressSummary(scan: {
  id: string;
  workflow_id: string;
  status: ScanStatus;
  stage: ScanStage;
  retry_count: number;
  progress?: { percent?: unknown };
}, events: readonly ScanProgressEventSummary[] = []): ScanProgressSummary {
  const percent = typeof scan.progress?.percent === 'number' ? scan.progress.percent : stagePercent(scan.stage);
  return {
    id: scan.id,
    workflowId: scan.workflow_id,
    status: scan.status,
    stage: scan.stage,
    percent,
    retryCount: scan.retry_count,
    nextAction: scan.status === 'completed'
      ? createAction('Open readiness report', 'primary', `/scans/${scan.id}/report`)
      : createAction('Watch scan progress', 'outline', `/scans/${scan.id}`),
    events,
  };
}

export function createOnboardingSteps(): readonly OnboardingStep[] {
  return [
    {
      id: 'connect_website',
      title: 'Connect website',
      description: 'Add target URL and ownership context using mock-safe local data.',
      status: 'complete',
      action: createAction('Review websites', 'outline', '/websites'),
    },
    {
      id: 'link_repo',
      title: 'Link repository',
      description: 'Use CLI metadata or manual repo fingerprint before scan work starts.',
      status: 'current',
      action: createAction('View link instructions', 'primary', '/settings/setup'),
    },
    {
      id: 'create_workflow',
      title: 'Create workflow scan',
      description: 'Describe one product workflow and run safe analysis stages.',
      status: 'upcoming',
      action: createAction('Create workflow scan', 'secondary', '/workflows/new', true),
    },
    {
      id: 'review_report',
      title: 'Review readiness report',
      description: 'Inspect OpenAPI, MCP, patch, and verification artifacts before use.',
      status: 'upcoming',
      action: createAction('Open artifacts', 'secondary', '/artifacts', true),
    },
  ];
}

export function createDemoApiContracts(): readonly DemoApiContract[] {
  return [
    {
      method: 'POST',
      path: '/api/mock/websites',
      requestBody: { url: 'https://app.example.test', name: 'Acme CRM' },
      responseShape: { id: 'string', status: 'needs_setup | connected | scan_ready | blocked', nextAction: 'string' },
      mockOnly: true,
    },
    {
      method: 'POST',
      path: '/api/mock/workflows',
      requestBody: { websiteId: 'site_acme_crm', name: 'Lead handoff to CRM' },
      responseShape: { id: 'string', status: 'draft | scanning | active | blocked', readiness: 'ReadinessStatus' },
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
    .filter(([key, value]) => ['path_count', 'operation_count', 'tool_count', 'component_count', 'score', 'max_score', 'blocker_count', 'warning_count', 'kind', 'title'].includes(key) && value !== '' && value !== undefined)
    .map(([key, value]) => ({ label: key.replaceAll('_', ' '), value: String(value) }));
  const viewModel: ArtifactPreviewViewModel = {
    artifactId: input.artifact_id,
    type: input.type,
    title: `${label} ${input.version}`,
    status: input.readiness ?? 'partial',
    summaryItems,
    action: createAction('Open artifact', 'secondary', `/artifacts/${input.artifact_id}`),
  };
  if (summaryItems.length === 0) {
    viewModel.emptyState = createEmptyState({
      title: 'Preview unavailable',
      description: `${label} preview metadata is not available yet. Download remains disabled until artifact is regenerated.`,
      primaryAction: createAction('Regenerate artifact', 'secondary', `/artifacts/${input.artifact_id}/regenerate`, true),
      iconLabel: 'Artifact preview fallback',
    });
  }
  return viewModel;
}

export function createHostedMcpServerViewModel(input: {
  id: string;
  label: string;
  status: HostedMcpServerViewModel['status'];
  readiness: ReadinessStatus;
  endpoint_url: string | null;
}): HostedMcpServerViewModel {
  const canPublish = input.status === 'draft' && input.readiness === 'ready_hosted';
  const canPause = input.status === 'active';
  return {
    id: input.id,
    label: input.label,
    status: input.status,
    readiness: input.readiness,
    endpointLabel: input.endpoint_url ?? 'Endpoint not provisioned in mock preview',
    badge: createBadge(input.status, input.status === 'active' ? 'ready_hosted' : input.readiness, `Hosted MCP status: ${input.status}`),
    actions: [
      createAction('Publish hosted mock', 'primary', `/mcp-servers/${input.id}/publish`, !canPublish),
      createAction('Pause hosted mock', 'secondary', `/mcp-servers/${input.id}/pause`, !canPause),
      createAction('View usage', 'outline', `/mcp-servers/${input.id}/usage`),
    ],
  };
}

export function createBillingUsageDashboardViewModel(input: {
  subscription: BillingSubscriptionMock;
  servers?: readonly Parameters<typeof createHostedMcpServerViewModel>[0][];
  usage_events?: readonly { id: string; tool_name: string; outcome: string; billable: boolean }[];
}): BillingUsageDashboardViewModel {
  const usage: UsageSummary = input.subscription.usage;
  const usageLabel = `${usage.billable_calls}/${usage.plan.includedHostedCalls} included hosted calls used`;
  const serverCards = (input.servers ?? []).map((server) => {
    const vm = createHostedMcpServerViewModel(server);
    return createCard({
      title: vm.label,
      description: `${vm.status} · ${vm.endpointLabel}`,
      status: vm.status === 'active' ? 'ready_hosted' : vm.readiness,
      actions: vm.actions,
    });
  });
  return {
    title: 'Hosted MCP usage and billing',
    planName: input.subscription.plan.name,
    usageLabel,
    limitBadge: createBadge(usage.limit_status, usage.limit_status === 'exceeded' ? 'blocked' : usage.limit_status === 'warning' ? 'partial' : 'ready_hosted', `Usage limit status: ${usage.limit_status}`),
    invoiceLabel: `$${(input.subscription.latest_invoice.total_cents / 100).toFixed(2)} mock invoice · ${input.subscription.latest_invoice.status}`,
    hostedPublishEntitled: input.subscription.hosted_publish_entitled,
    serverCards,
    recentUsage: (input.usage_events ?? []).map((event) => ({
      id: event.id,
      label: `${event.tool_name} · ${event.outcome}`,
      badge: createBadge(event.billable ? 'Billable' : 'Not billable', event.billable ? 'ready_hosted' : 'partial'),
    })),
    nextAction: createEmptyState({
      title: input.subscription.hosted_publish_entitled ? 'Publish a ready hosted MCP workflow' : 'Upgrade required for hosted MCP',
      description: input.subscription.hosted_publish_entitled ? 'Only ready_hosted mock servers can be published; no infrastructure is provisioned.' : 'Free Developer includes local MCP only in mock billing.',
      primaryAction: createAction(input.subscription.hosted_publish_entitled ? 'Review hosted servers' : 'Review plan limits', 'primary', '/settings/billing'),
      iconLabel: 'Hosted MCP billing status',
    }),
  };
}

export function createAnalyticsDashboardViewModel(input: {
  generated_at: string;
  metrics: readonly AnalyticsMetricInput[];
  readiness_distribution: Record<string, number>;
  support_signals: { failed_scans: number; policy_blocked_calls: number; request_ids: readonly string[] };
  funnel_stages?: readonly { id: string; label: string; count: number; dropoff_risk: 'low' | 'medium' | 'high'; next_action: string }[];
}): AnalyticsDashboardViewModel {
  const metricCards = input.metrics.map((metric) => createCard({
    title: `${metric.label}: ${metric.value}`,
    description: metric.description,
    status: metric.status,
    actions: [createAction('Inspect metric', 'outline', `/analytics?metric=${encodeURIComponent(metric.label)}`)],
  }));
  const readinessCards = Object.entries(input.readiness_distribution).map(([status, count]) => createCard({
    title: `${status}: ${count}`,
    description: 'Workflow and scan readiness distribution for launch triage.',
    status,
    actions: [createAction('Filter readiness', 'outline', `/analytics/readiness/${status}`)],
  }));
  const supportRequestIds = input.support_signals.request_ids.join(', ') || 'No request IDs yet';
  return {
    title: 'Activation analytics',
    generatedAt: input.generated_at,
    metricCards,
    readinessCards,
    supportCard: createCard({
      title: `${input.support_signals.failed_scans} failed scans · ${input.support_signals.policy_blocked_calls} policy blocks`,
      description: `Recent support request IDs: ${supportRequestIds}`,
      status: input.support_signals.failed_scans > 0 ? 'blocked' : 'ready_local',
      actions: [createAction('Open support trace', 'primary', '/audit?source=analytics')],
    }),
    funnelCards: (input.funnel_stages ?? []).map((stage) => createCard({
      title: `${stage.label}: ${stage.count}`,
      description: `${stage.dropoff_risk} drop-off risk · ${stage.next_action}`,
      status: stage.dropoff_risk === 'high' ? 'blocked' : stage.dropoff_risk === 'medium' ? 'partial' : 'ready_local',
      actions: [createAction('Open funnel stage', 'outline', `/analytics/funnel/${stage.id}`)],
    })),
  };
}

export function createAuditLogReviewViewModel(input: {
  events: readonly { id: string; action: string; resource_type: string; severity: string; request_id?: string | null; metadata?: Record<string, unknown>; created_at: string }[];
  filterSummary?: string;
}): AuditLogReviewViewModel {
  const eventCards = input.events.map((event) => ({
    id: event.id,
    title: `${event.action} · ${event.resource_type}`,
    badge: createBadge(event.severity, event.severity, `Audit severity for ${event.action}`),
    description: `${event.created_at} · ${Object.keys(event.metadata ?? {}).length} redacted metadata fields`,
    requestIdLabel: event.request_id ?? 'No request ID',
    metadataKeys: Object.keys(event.metadata ?? {}).sort(),
  }));
  const viewModel: AuditLogReviewViewModel = {
    title: 'Audit trail review',
    filterSummary: input.filterSummary ?? 'Showing same-tenant redacted audit events',
    eventCards,
  };
  if (eventCards.length === 0) {
    return {
      ...viewModel,
      emptyState: createEmptyState({
        title: 'No audit events match filters',
        description: 'Try another request ID, action, severity, or project filter.',
        primaryAction: createAction('Clear filters', 'primary', '/audit'),
        iconLabel: 'Empty audit search',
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
    { title: 'Product path', description: 'Website → workflow scan → artifacts → local MCP story can repeat.', ready: input.localMcpReady, href: '/analytics/funnel/local_mcp' },
    { title: 'Hosted gates', description: 'Hosted publish requires ready_hosted, scopes, audit, usage, pause/rollback, and billing controls.', ready: input.hostedGatesReady, href: '/mcp-servers' },
    { title: 'Docs and onboarding', description: 'CLI install, local MCP, artifact preview, hosted publish, troubleshooting, and known limits are documented.', ready: input.docsReady, href: '/settings/docs' },
    { title: 'Support traceability', description: 'Support can search request IDs across scans, artifacts, usage, and audit events without secrets.', ready: input.supportReady, href: '/audit' },
    { title: 'GTM claim review', description: 'Marketing copy avoids unsupported production safety or compliance certification claims.', ready: input.gtmClaimsReviewed, href: '/settings/launch' },
  ];
  const readyCount = sections.filter((section) => section.ready).length;
  return {
    title: 'Beta launch checklist',
    launchGateBadge: createBadge(`${readyCount}/${sections.length} gates ready`, readyCount === sections.length ? 'ready_hosted' : 'partial', 'Beta launch readiness'),
    sections: sections.map((section) => createCard({
      title: section.title,
      description: section.description,
      status: section.ready ? 'ready_local' : 'blocked',
      actions: [createAction(section.ready ? 'Review evidence' : 'Resolve gate', section.ready ? 'outline' : 'primary', section.href)],
    })),
    supportReadiness: createEmptyState({
      title: input.supportReady ? 'Support traceability ready' : 'Support drill required',
      description: input.supportReady ? 'Request IDs, audit events, usage events, and failure taxonomy are linked for beta support.' : 'Run support request-ID drill before external beta.',
      primaryAction: createAction('Open audit trail', 'primary', '/audit'),
      secondaryAction: createAction('Review known limits', 'link', '/settings/launch/known-limits'),
      iconLabel: 'Beta support readiness',
    }),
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
}): ReadinessReportViewModel {
  return {
    scanId: input.scan_id,
    title: 'Readiness report',
    badge: createBadge(input.status, input.status, `Readiness status: ${input.status}`),
    scoreLabel: `${input.score}/${input.max_score}`,
    blockers: input.blockers,
    warnings: input.warnings,
    nextActions: input.next_actions.map((action, index) => createAction(action, index === 0 ? 'primary' : 'secondary', `/scans/${input.scan_id}/report/actions/${index}`, input.status === 'ready_hosted')),
    artifactPreviews: (input.artifact_previews ?? []).map((preview) => createArtifactPreviewViewModel(preview)),
  };
}

export function createWebShell(activeRoute: ShellRouteId = 'dashboard'): WebShellViewModel {
  return {
    descriptor: WEB_DESCRIPTOR,
    routes: createShellRoutes(activeRoute),
    activeRoute,
    header: {
      workspaceName: 'Khanect Demo Workspace',
      environmentLabel: 'Mock local preview',
      primaryAction: createAction('Create workflow scan', 'primary', '/workflows/new'),
    },
    dashboard: createDashboardViewModel(),
    onboarding: {
      title: 'Onboarding path to first local MCP workflow',
      steps: createOnboardingSteps(),
      demoContracts: createDemoApiContracts(),
    },
    securityNotes: [
      'Mock contracts never call external websites or third-party APIs.',
      'Secret values are not rendered in dashboard, analytics, or audit state.',
      'Publish and hosted runtime actions stay disabled unless readiness, usage, audit, and billing gates pass.',
    ],
  };
}

function artifactLabel(type: ArtifactType): string {
  if (type === 'openapi_spec') return 'OpenAPI';
  if (type === 'mcp_bundle') return 'MCP bundle';
  if (type === 'generative_ui_examples') return 'Generative UI';
  if (type === 'readiness_report') return 'Readiness report';
  return 'Artifact';
}

function stagePercent(stage: ScanStage): number {
  const order: ScanStage[] = ['queued', 'url_extracting', 'repo_analyzing', 'workflow_mapping', 'openapi_generating', 'mcp_generating', 'patch_packaging', 'browser_verifying', 'report_generating', 'completed', 'failed'];
  const index = order.indexOf(stage);
  if (index < 0) return 0;
  if (stage === 'failed') return 100;
  return Math.round((index / (order.length - 2)) * 100);
}
