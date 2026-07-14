import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { Link } from "@tanstack/react-router";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { validateSafeMetadata } from "@khanect/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@khanect/ui/components/accordion";
import { Alert, AlertDescription, AlertTitle } from "@khanect/ui/components/alert";
import { Badge } from "@khanect/ui/components/badge";
import { Button, buttonVariants } from "@khanect/ui/components/button";
import { CardDescription, CardTitle } from "@khanect/ui/components/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@khanect/ui/components/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@khanect/ui/components/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@khanect/ui/components/empty";
import { Checkbox } from "@khanect/ui/components/checkbox";
import { Input } from "@khanect/ui/components/input";
import { Label } from "@khanect/ui/components/label";
import { Progress, ProgressLabel, ProgressValue } from "@khanect/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@khanect/ui/components/select";
import { Skeleton } from "@khanect/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@khanect/ui/components/tabs";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@khanect/ui/components/table";
import { Textarea } from "@khanect/ui/components/textarea";

import { PageBody, PageIntro } from "../components/page-frame";
import { ActionControl, EmptyState, StatusBadge } from "../components/shell-foundation";
import { createArtifactMetadataRouteViewModel, createBackendReplacementSequence } from "../index";
import { adminResourceDashboardFromResponses } from "../lib/admin-adapter";
import { artifactPreviewCardsFromResources } from "../lib/artifacts-adapter";
import { createHostedMcpResourceSummary } from "../lib/mcp-servers-adapter";
import { createScanRunPayload } from "../lib/scans-adapter";
import { workflowInputFromIntakeDraft } from "../lib/workflows-adapter";
import {
  deriveDashboardContinue,
  deriveOnboardingChecklist,
  markOnboardingProgress,
  readOnboardingProgress,
  resetOnboardingProgress,
  type OnboardingProgress,
  type OnboardingProgressMarker,
} from "../lib/onboarding-progress";
import { createPreviewShell } from "../lib/preview-shell";
import {
  websitesAdapter,
  type WebsiteInput,
  type WebsiteReadiness,
  type WebsiteRecord,
  type WebsiteStatus,
} from "../lib/websites-adapter";

const shell = createPreviewShell();
const adminResourceDashboard = adminResourceDashboardFromResponses({
  analytics: {
    project_id: "proj_demo",
    generated_at: "2026-05-26T00:00:00.000Z",
    metrics: [
      {
        label: "Connected websites",
        value: 1,
        status: "ready_local",
        description: "Resource-backed activation endpoint for connected website counts.",
      },
      {
        label: "Completed scans",
        value: 1,
        status: "ready_local",
        description: "Resource-backed scan lifecycle metric.",
      },
    ],
    readiness_distribution: { ready_local: 1, partial: 2 },
    hosted_usage: { billable_calls: 0 },
    support_signals: {
      failed_scans: 0,
      policy_blocked_calls: 0,
      request_ids: ["req_resource_preview"],
    },
  },
  funnel: {
    project_id: "proj_demo",
    generated_at: "2026-05-26T00:00:00.000Z",
    stages: [
      {
        id: "artifact_review",
        label: "Artifacts reviewed",
        count: 5,
        dropoff_risk: "medium",
        next_action: "Review OpenAPI/MCP/report artifacts",
      },
    ],
  },
  auditEvents: [
    {
      id: "audit_resource_preview",
      action: "mcp_server.publish_blocked",
      resource_type: "mcp_server",
      severity: "info",
      request_id: "req_resource_preview",
      metadata: { redacted: true, source: "resource-bridge-preview" },
      created_at: "2026-05-26T00:00:00.000Z",
    },
  ],
  usageSummary: {
    billable_calls: 0,
    blocked_calls: 0,
    limit_status: "healthy",
  },
  usageEvents: [],
  billing: {
    plan: { name: "Free Developer" },
    usage: { limit_status: "healthy" },
    hosted_publish_entitled: false,
    latest_invoice: { status: "placeholder" },
  },
});

type PreviewShell = ReturnType<typeof createPreviewShell>;
type PreviewRoute = PreviewShell["routes"][number];
type RouteId = PreviewRoute["id"];

function getChecklistStatus(progress: OnboardingProgress, stepId: string, fallback: string) {
  return (
    deriveOnboardingChecklist(progress).find((checklistStep) => checklistStep.id === stepId)
      ?.status ?? fallback
  );
}

function getCompletedStepCount(progress: OnboardingProgress) {
  return deriveOnboardingChecklist(progress).filter((step) => step.status === "complete").length;
}

function getProgressValue(progress: OnboardingProgress) {
  return Math.round((getCompletedStepCount(progress) / shell.onboarding.steps.length) * 100);
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (["complete", "ready", "ready_local", "ready_hosted", "passed"].includes(status)) {
    return "default";
  }

  if (["current", "running", "partial", "available"].includes(status)) return "secondary";
  if (["blocked", "failed", "needs_setup"].includes(status)) return "destructive";
  return "outline";
}

function CompactStatusBadge({ status }: { status: string }) {
  return <Badge variant={statusVariant(status)}>{status.replaceAll("_", " ")}</Badge>;
}

function useOnboardingProgress(routeMarker?: OnboardingProgressMarker) {
  const [progress, setProgress] = useState<OnboardingProgress>(() => readOnboardingProgress());

  useEffect(() => {
    if (!routeMarker) return;
    setProgress((current) => markOnboardingProgress(routeMarker, current));
  }, [routeMarker]);

  function resetProgress() {
    setProgress(resetOnboardingProgress());
  }

  return { progress, resetProgress };
}

function SparseRoute({
  title,
  action,
  actionSlot,
  description,
  children,
}: {
  title: string;
  action?: Parameters<typeof ActionControl>[0]["action"];
  actionSlot?: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageIntro
        title={title}
        description={description}
        action={actionSlot ?? (action ? <ActionControl action={action} /> : null)}
      />
      <PageBody>{children}</PageBody>
    </>
  );
}

export function RoutePage({ routeId }: { routeId: RouteId }) {
  switch (routeId) {
    case "websites":
      return <WebsitesPage />;
    case "workflows":
      return <WorkflowsPage />;
    case "scans":
      return <ScansPage />;
    case "artifacts":
      return <ArtifactsPage />;
    case "analytics":
      return <AnalyticsPage />;
    case "audit":
      return <AuditPage />;
    case "settings":
      return <SettingsPage />;
    case "dashboard":
    default:
      return <DashboardPage />;
  }
}

function DashboardPage() {
  const { progress, resetProgress } = useOnboardingProgress();
  const continueState = deriveDashboardContinue(progress);
  const completedCount = getCompletedStepCount(progress);
  const progressValue = getProgressValue(progress);
  const connectedMetric = shell.dashboard.metrics.find(
    (metric) => metric.label === "Connected websites",
  );
  const readinessMetric = shell.dashboard.metrics.find(
    (metric) => metric.label === "Ready workflows",
  );
  const heroMetrics = [
    connectedMetric,
    readinessMetric,
    {
      label: "Readiness",
      value: shell.dashboard.readinessSummary.blockerLabel,
      badge: shell.dashboard.readinessSummary.status,
    },
  ].filter((metric): metric is { label: string; value: string; badge: string } => Boolean(metric));

  return (
    <SparseRoute
      title="Website → output"
      description="Clean control room for turning website work into reviewed, safe outputs."
      action={continueState.action}
    >
      <section
        aria-labelledby="product-story-heading"
        className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm"
      >
        <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="relative p-6 md:p-8">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.16),transparent_34rem)]" />
            <Badge variant="secondary" className="mb-5 w-fit">
              Local preview
            </Badge>
            <CardTitle id="product-story-heading" className="max-w-2xl text-3xl md:text-4xl">
              Build trusted outputs from website workflows.
            </CardTitle>
            <CardDescription className="mt-3 max-w-2xl text-base">
              Connect website, define workflow, run checks, then export output with review trail.
            </CardDescription>
            <div className="mt-6 flex flex-wrap gap-3">
              <ActionControl action={continueState.action} />
              <ActionControl
                action={{
                  label: shell.dashboard.readinessSummary.action.label,
                  href: shell.dashboard.readinessSummary.action.href,
                  variant: "outline",
                }}
              />
              <Button type="button" variant="ghost" onClick={resetProgress}>
                Reset demo
              </Button>
            </div>
          </div>

          <div className="border-border/60 bg-muted/30 p-6 md:p-8 lg:border-l">
            <p className="text-muted-foreground text-sm">Next best action</p>
            <h2 className="font-heading mt-2 text-2xl font-semibold">{continueState.title}</h2>
            <p className="text-muted-foreground mt-2 text-sm">{continueState.description}</p>
            <Progress value={progressValue} className="mt-6" aria-label="Activation progress">
              <ProgressLabel>{completedCount} of 4 complete</ProgressLabel>
              <ProgressValue>{progressValue}%</ProgressValue>
            </Progress>
          </div>
        </div>
      </section>

      <section aria-labelledby="dashboard-metrics-heading" className="grid gap-4 md:grid-cols-3">
        <h2 id="dashboard-metrics-heading" className="sr-only">
          Dashboard snapshot
        </h2>
        {heroMetrics.map((metric) => (
          <article
            key={metric.label}
            className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-muted-foreground text-sm">{metric.label}</p>
              <StatusBadge label={metric.badge} value={metric.badge} />
            </div>
            <p className="font-heading mt-3 text-3xl font-semibold">{metric.value}</p>
          </article>
        ))}
      </section>

      <section
        className="rounded-3xl border border-border/60 bg-card p-5 shadow-sm md:p-6"
        aria-labelledby="activation-heading"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-muted-foreground text-sm">Activation path</p>
            <h2 id="activation-heading" className="font-heading text-2xl font-semibold">
              Four steps to first output
            </h2>
          </div>
          <Badge variant="outline">{progressValue}% complete</Badge>
        </div>
        <ol className="mt-5 grid gap-3 md:grid-cols-4">
          {shell.onboarding.steps.map((step, index) => {
            const status = getChecklistStatus(progress, step.id, step.status);

            return (
              <li key={step.id} className="rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground text-xs">0{index + 1}</span>
                  <CompactStatusBadge status={status} />
                </div>
                <p className="mt-3 font-medium">{step.title}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="focus-heading" className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border/60 bg-muted/20 p-5">
          <p className="text-muted-foreground text-sm">Focus</p>
          <h2 id="focus-heading" className="font-heading mt-1 text-xl font-semibold">
            Keep path clear
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Main dashboard now shows only next action, activation progress, and workspace health.
          </p>
        </div>
        {shell.dashboard.cards.slice(0, 1).map((card) => (
          <article key={card.title} className="rounded-2xl border border-border/60 bg-card p-5">
            <p className="text-muted-foreground text-sm">Latest signal</p>
            <h3 className="font-heading mt-1 text-xl font-semibold">{card.title}</h3>
            <p className="text-muted-foreground mt-2 text-sm">{card.description}</p>
          </article>
        ))}
      </section>
    </SparseRoute>
  );
}

function ActivationChecklist({ progress }: { progress: OnboardingProgress }) {
  const completedCount = getCompletedStepCount(progress);
  const progressValue = getProgressValue(progress);

  return (
    <section
      className="border-border bg-muted/40 rounded-2xl border border-dashed p-4"
      aria-labelledby="activation-checklist-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Progress value={progressValue} aria-label="Activation progress" className="flex-1">
          <ProgressLabel id="activation-checklist-heading">Activation checklist</ProgressLabel>
          <ProgressValue>{completedCount}/4</ProgressValue>
        </Progress>
      </div>
      <ol className="mt-4 grid gap-2 md:grid-cols-4">
        {shell.onboarding.steps.map((step) => {
          const status = getChecklistStatus(progress, step.id, step.status);

          return (
            <li key={step.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">{step.title}</span>
              <CompactStatusBadge status={status} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const websiteStatuses: WebsiteStatus[] = [
  "needs_setup",
  "connected",
  "scan_ready",
  "blocked",
  "disabled",
];
const websiteReadinessStatuses: WebsiteReadiness[] = [
  "needs_setup",
  "blocked",
  "partial",
  "ready_local",
  "ready_hosted",
];

const metadataTemplate = {
  owner: "platform",
  source: "manual",
  notes: "Mock-safe website metadata.",
};

const emptyWebsiteForm: WebsiteInput = {
  name: "",
  url: "",
  status: "needs_setup",
  auth_required: false,
  repo_linked: false,
  readiness: "needs_setup",
  metadata: metadataTemplate,
};

const websiteQueryKeys = {
  all: ["websites"] as const,
  list: (includeArchived: boolean) => [...websiteQueryKeys.all, { includeArchived }] as const,
};

type WebsiteFormErrors = Partial<Record<"name" | "url" | "metadata", string>>;

function metadataTemplateJson() {
  return JSON.stringify(metadataTemplate, null, 2);
}

function parseMetadataJson(value: string): Record<string, unknown> {
  const parsed = JSON.parse(value) as unknown;
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Metadata JSON must be an object.");
  }
  return parsed as Record<string, unknown>;
}

function validateWebsiteForm(form: WebsiteInput, metadataJson: string) {
  const errors: WebsiteFormErrors = {};
  let normalizedUrl = "";
  let normalizedHost = "";
  let metadata: Record<string, unknown> | null = null;

  if (!form.name.trim()) errors.name = "Website name is required.";

  if (!form.url.trim()) {
    errors.url = "Website URL or domain is required.";
  } else {
    try {
      normalizedUrl = websitesAdapter.normalizeUrlPreview(form.url);
      normalizedHost = new URL(normalizedUrl).host.toLowerCase();
    } catch {
      errors.url = "Enter a valid http/https URL or bare domain, like example.com.";
    }
  }

  try {
    metadata = parseMetadataJson(metadataJson);
    validateSafeMetadata(metadata);
  } catch (caught) {
    errors.metadata = caught instanceof Error ? caught.message : "Metadata JSON is invalid.";
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    normalizedUrl,
    normalizedHost,
    metadata,
  };
}

const websiteMetadataSummaryKeys = ["owner", "source", "notes"] as const;

function websiteMetadataSummary(metadata: Record<string, unknown>) {
  return websiteMetadataSummaryKeys.flatMap((key) => {
    const value = metadata[key];
    return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
      ? [[key, String(value)] as const]
      : [];
  });
}

export function WebsiteDetailRoutePage({ websiteId }: { websiteId: string }) {
  const websiteQuery = useQuery({
    queryKey: [...websiteQueryKeys.all, "detail", websiteId],
    queryFn: () => websitesAdapter.getWebsite(websiteId),
  });

  if (websiteQuery.isLoading) {
    return <p className="text-muted-foreground text-sm">Loading website detail…</p>;
  }

  if (websiteQuery.isError || !websiteQuery.data) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Website unavailable</EmptyTitle>
          <EmptyDescription>
            This local preview could not find an active website with that identifier.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link to="/websites" className={buttonVariants({ variant: "outline" })}>
            Back to websites
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  const website = websiteQuery.data;
  const metadataSummary = websiteMetadataSummary(website.metadata);

  return (
    <SparseRoute
      title={website.name}
      description="Local mock-safe website resource detail. Edit remains a preview route."
      actionSlot={
        <Link
          to={`/websites/${website.id}/edit`}
          className={buttonVariants({ variant: "outline" })}
        >
          Edit preview
        </Link>
      }
    >
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="website-detail-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-sm">{website.normalized_host}</p>
            <h2 id="website-detail-heading" className="font-heading text-xl font-semibold">
              {website.url}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={website.status} value={website.status} />
            <StatusBadge label={website.readiness} value={website.readiness} />
            {website.deleted_at ? <StatusBadge label="archived" value="archived" /> : null}
          </div>
        </div>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Authentication</dt>
            <dd>{website.auth_required ? "required" : "not required"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Repository</dt>
            <dd>{website.repo_linked ? "linked" : "not linked"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Created</dt>
            <dd>{website.created_at}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Updated</dt>
            <dd>{website.updated_at}</dd>
          </div>
        </dl>
        {metadataSummary.length > 0 ? (
          <dl className="mt-5 grid gap-2 border-t border-border/60 pt-4 text-sm sm:grid-cols-3">
            {metadataSummary.map(([key, value]) => (
              <div key={key}>
                <dt className="text-muted-foreground">{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>
    </SparseRoute>
  );
}

function WebsitesPage() {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const listStatusRef = useRef<HTMLDivElement>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WebsiteInput>({ ...emptyWebsiteForm });
  const [metadataJson, setMetadataJson] = useState(metadataTemplateJson());
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Websites ready.");

  const validation = useMemo(() => validateWebsiteForm(form, metadataJson), [form, metadataJson]);
  const isMutating = useMutationState({ filters: { mutationKey: ["websites"] } }).length > 0;
  const adapterStatus = websitesAdapter.configurationMessage;

  const websitesQuery = useQuery({
    queryKey: websiteQueryKeys.list(includeArchived),
    queryFn: () => websitesAdapter.listWebsites({ include_archived: includeArchived }),
  });
  const websites = websitesQuery.data ?? [];
  const editingWebsite = useMemo(
    () => websites.find((website) => website.id === editingId) ?? null,
    [editingId, websites],
  );
  const visibleWebsites = websites.filter((website) => !website.deleted_at);
  const archivedWebsites = websites.filter((website) => website.deleted_at);

  const refreshWebsites = () => queryClient.invalidateQueries({ queryKey: websiteQueryKeys.all });

  const createWebsiteMutation = useMutation({
    mutationKey: ["websites", "create"],
    mutationFn: (input: WebsiteInput) => websitesAdapter.createWebsite(input),
    onSuccess: () => refreshWebsites(),
    onError: () => toast.error("Create failed"),
  });
  const updateWebsiteMutation = useMutation({
    mutationKey: ["websites", "update"],
    mutationFn: ({ id, input }: { id: string; input: WebsiteInput }) =>
      websitesAdapter.updateWebsite(id, input),
    onSuccess: () => refreshWebsites(),
    onError: () => toast.error("Save failed"),
  });
  const archiveWebsiteMutation = useMutation({
    mutationKey: ["websites", "archive"],
    mutationFn: (id: string) => websitesAdapter.archiveWebsite(id),
    onSuccess: () => refreshWebsites(),
    onError: () => toast.error("Archive failed"),
  });
  const restoreWebsiteMutation = useMutation({
    mutationKey: ["websites", "restore"],
    mutationFn: (id: string) => websitesAdapter.restoreWebsite(id),
    onSuccess: () => refreshWebsites(),
    onError: () => toast.error("Restore failed"),
  });

  function focusForm() {
    window.requestAnimationFrame(() => formRef.current?.querySelector("input")?.focus());
  }

  function focusListStatus() {
    window.requestAnimationFrame(() => listStatusRef.current?.focus());
  }

  function openCreateForm() {
    setIsFormOpen(true);
    setEditingId(null);
    setForm({ ...emptyWebsiteForm });
    setMetadataJson(metadataTemplateJson());
    setSubmitAttempted(false);
    setStatusMessage("Create website form opened.");
    focusForm();
  }

  function resetForm(status = "Website form reset to template.") {
    setEditingId(null);
    setForm({ ...emptyWebsiteForm });
    setMetadataJson(metadataTemplateJson());
    setSubmitAttempted(false);
    if (status) setStatusMessage(status);
  }

  function resetMetadataTemplate() {
    setMetadataJson(metadataTemplateJson());
    setStatusMessage("Metadata reset to template.");
  }

  function editWebsite(website: WebsiteRecord) {
    setIsFormOpen(true);
    setEditingId(website.id);
    setForm({
      name: website.name,
      url: website.url,
      status: website.status,
      auth_required: website.auth_required,
      repo_linked: website.repo_linked,
      readiness: website.readiness,
      metadata: website.metadata,
    });
    setMetadataJson(JSON.stringify(website.metadata, null, 2));
    setSubmitAttempted(false);
    setStatusMessage(`Editing ${website.name}.`);
    focusForm();
  }

  async function submitWebsite() {
    setSubmitAttempted(true);

    const currentForm = {
      ...form,
      name: formRef.current?.querySelector<HTMLInputElement>("#website-name")?.value ?? form.name,
      url: formRef.current?.querySelector<HTMLInputElement>("#website-url")?.value ?? form.url,
    };
    const currentMetadataJson =
      formRef.current?.querySelector<HTMLTextAreaElement>("#website-metadata")?.value ??
      metadataJson;
    const currentValidation = validateWebsiteForm(currentForm, currentMetadataJson);

    if (!currentValidation.isValid || !currentValidation.metadata) {
      const message = Object.values(currentValidation.errors).join(" ");
      setStatusMessage(`Website form has errors: ${message}`);
      toast.error("Check required fields", { description: message });
      return;
    }

    const input = { ...currentForm, metadata: currentValidation.metadata };
    if (editingId) {
      try {
        const updated = await updateWebsiteMutation.mutateAsync({
          id: editingId,
          input,
        });
        setStatusMessage(`${updated.name} updated.`);
        toast.success("Website saved", { description: updated.name });
        setIsFormOpen(false);
        resetForm(`${updated.name} updated.`);
        focusListStatus();
      } catch {
        setStatusMessage("Website save failed.");
      }
    } else {
      try {
        const created = await createWebsiteMutation.mutateAsync(input);
        setStatusMessage(`${created.name} created.`);
        toast.success("Website created", { description: created.name });
        setIsFormOpen(false);
        resetForm(`${created.name} created.`);
        focusListStatus();
      } catch {
        setStatusMessage("Website create failed.");
      }
    }
  }

  async function archiveWebsite(id: string) {
    try {
      const archived = await archiveWebsiteMutation.mutateAsync(id);
      setConfirmArchiveId(null);
      if (editingId === id) resetForm();
      setStatusMessage(`${archived.name} archived.`);
      toast.success("Website archived", { description: archived.name });
    } catch {
      setStatusMessage("Website archive failed.");
    }
  }

  async function restoreWebsite(id: string) {
    try {
      const restored = await restoreWebsiteMutation.mutateAsync(id);
      setConfirmRestoreId(null);
      setStatusMessage(`${restored.name} restored.`);
      toast.success("Website restored", { description: restored.name });
    } catch {
      setStatusMessage("Website restore failed.");
    }
  }

  const showFieldErrors = isFormOpen || submitAttempted;
  const nameError = showFieldErrors ? validation.errors.name : undefined;
  const urlError = showFieldErrors ? validation.errors.url : undefined;
  const metadataError = showFieldErrors ? validation.errors.metadata : undefined;
  const submitDisabled = !validation.isValid || isMutating;

  return (
    <SparseRoute
      title="Websites"
      description={shell.routes.find((route) => route.id === "websites")?.description}
      actionSlot={
        <Button
          type="button"
          onClick={openCreateForm}
          aria-expanded={isFormOpen}
          className="transition-transform hover:-translate-y-0.5 active:translate-y-px"
        >
          {isFormOpen && !editingId ? "Create form open" : "Create website"}
        </Button>
      }
    >
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="websites-heading">
        <div ref={listStatusRef} tabIndex={-1} role="status" aria-live="polite" className="sr-only">
          {statusMessage}
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-2">
            <h2 id="websites-heading" className="font-heading text-xl font-semibold">
              Websites to automate
            </h2>
            <p className="text-muted-foreground max-w-3xl text-sm">
              Add the app or page where a user task happens. Khanect uses this target before it can
              describe workflows, run checks, or generate outputs.
            </p>
            <p
              className="text-muted-foreground text-xs"
              data-websites-adapter-mode={websitesAdapter.mode}
            >
              {adapterStatus}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="border-border bg-background flex items-center gap-2 rounded-full border px-3 py-2 text-sm">
              <Checkbox
                id="show-archived"
                checked={includeArchived}
                onCheckedChange={(checked) => {
                  setIncludeArchived(checked);
                  setStatusMessage(
                    checked ? "Archived websites shown." : "Archived websites hidden.",
                  );
                }}
              />
              <Label htmlFor="show-archived">Show archived</Label>
            </div>
          </div>
        </div>

        {isFormOpen ? (
          <form
            ref={formRef}
            className="border-border bg-background mt-5 rounded-2xl border p-4 shadow-sm"
            aria-describedby="website-form-summary"
            onSubmit={(event) => {
              event.preventDefault();
              void submitWebsite();
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-heading text-lg font-semibold">
                  {editingWebsite ? `Edit ${editingWebsite.name}` : "Create website"}
                </h3>
                <p id="website-form-summary" className="text-muted-foreground text-sm">
                  Bare domains normalize to https. Metadata must be valid JSON object syntax.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>
                Collapse form
              </Button>
            </div>

            <Tabs defaultValue="basics" className="mt-4">
              <TabsList aria-label="Website form sections">
                <TabsTrigger value="basics">Basics</TabsTrigger>
                <TabsTrigger value="advanced">Advanced</TabsTrigger>
              </TabsList>
              <TabsContent value="basics" className="pt-4">
                <div className="grid gap-3 lg:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="website-name">Name</Label>
                    <Input
                      id="website-name"
                      required
                      value={form.name}
                      aria-invalid={nameError ? "true" : undefined}
                      aria-describedby="website-name-help website-name-error"
                      onChange={(event) => setForm({ ...form, name: event.currentTarget.value })}
                    />
                    <p id="website-name-help" className="text-muted-foreground text-xs">
                      Example: Acme CRM.
                    </p>
                    {nameError ? (
                      <p id="website-name-error" className="text-destructive text-xs">
                        {nameError}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="website-url">URL</Label>
                    <Input
                      id="website-url"
                      required
                      value={form.url}
                      placeholder="example.com"
                      aria-invalid={urlError ? "true" : undefined}
                      aria-describedby="website-url-preview website-url-error"
                      onChange={(event) => setForm({ ...form, url: event.currentTarget.value })}
                    />
                    <p id="website-url-preview" className="text-muted-foreground text-xs">
                      {validation.normalizedHost
                        ? `Host: ${validation.normalizedHost}`
                        : "Bare domains accepted."}
                    </p>
                    {urlError ? (
                      <p id="website-url-error" className="text-destructive text-xs">
                        {urlError}
                      </p>
                    ) : null}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="advanced" className="pt-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label>Status</Label>
                        <Select
                          value={form.status}
                          onValueChange={(value) =>
                            setForm({
                              ...form,
                              status: value as WebsiteStatus,
                            })
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {websiteStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-1.5">
                        <Label>Readiness</Label>
                        <Select
                          value={form.readiness}
                          onValueChange={(value) =>
                            setForm({
                              ...form,
                              readiness: value as WebsiteReadiness,
                            })
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {websiteReadinessStatuses.map((readiness) => (
                                <SelectItem key={readiness} value={readiness}>
                                  {readiness}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="website-auth-required"
                          checked={form.auth_required}
                          onCheckedChange={(checked) =>
                            setForm({
                              ...form,
                              auth_required: checked,
                            })
                          }
                        />
                        <Label htmlFor="website-auth-required">Auth required</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="website-repo-linked"
                          checked={form.repo_linked}
                          onCheckedChange={(checked) =>
                            setForm({
                              ...form,
                              repo_linked: checked,
                            })
                          }
                        />
                        <Label htmlFor="website-repo-linked">Repo linked</Label>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="website-metadata">Metadata JSON</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={resetMetadataTemplate}
                      >
                        Reset to template
                      </Button>
                    </div>
                    <Textarea
                      id="website-metadata"
                      value={metadataJson}
                      aria-invalid={metadataError ? "true" : undefined}
                      aria-describedby="website-metadata-help website-metadata-example website-metadata-error"
                      onChange={(event) => setMetadataJson(event.currentTarget.value)}
                      className="min-h-40 resize-y font-mono text-xs"
                    />
                    <p id="website-metadata-help" className="text-muted-foreground text-xs">
                      Non-secret object metadata only.
                    </p>
                    <Collapsible>
                      <CollapsibleTrigger
                        id="website-metadata-example"
                        className="text-primary text-xs font-medium underline-offset-4 hover:underline"
                      >
                        Metadata example
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <pre className="bg-muted text-muted-foreground mt-2 overflow-x-auto rounded-xl p-3 text-xs">
                          {metadataTemplateJson()}
                        </pre>
                      </CollapsibleContent>
                    </Collapsible>
                    {metadataError ? (
                      <p id="website-metadata-error" className="text-destructive text-xs">
                        {metadataError}
                      </p>
                    ) : null}
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitDisabled}
                onClick={() => void submitWebsite()}
                className={buttonVariants({
                  variant: "default",
                  className: "transition-transform hover:-translate-y-0.5 active:translate-y-px",
                })}
              >
                {isMutating ? "Saving…" : editingId ? "Save website" : "Create website"}
              </button>
              <Button type="button" variant="outline" onClick={() => resetForm()}>
                Reset form
              </Button>
            </div>
          </form>
        ) : null}

        <div className="mt-5 grid gap-4" aria-busy={websitesQuery.isLoading ? "true" : undefined}>
          <div className="text-muted-foreground flex flex-wrap gap-3 text-sm">
            <span>{visibleWebsites.length} visible</span>
            <span>{archivedWebsites.length} archived</span>
            <span>{websites.length} total shown</span>
          </div>
          {websitesQuery.isLoading ? (
            <div className="grid gap-3" aria-label="Loading websites">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : null}
          {websitesQuery.isError ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Websites unavailable</EmptyTitle>
                <EmptyDescription>Try again before starting a workflow.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}

          <div className="grid gap-4 md:hidden">
            {websites.map((website) => (
              <WebsiteCard
                key={website.id}
                website={website}
                confirmArchiveId={confirmArchiveId}
                confirmRestoreId={confirmRestoreId}
                onEdit={editWebsite}
                onStartArchive={setConfirmArchiveId}
                onArchive={(id) => void archiveWebsite(id)}
                onStartRestore={setConfirmRestoreId}
                onRestore={(id) => void restoreWebsite(id)}
              />
            ))}
          </div>

          <div className="border-border bg-background hidden rounded-2xl border md:block">
            <Table className="min-w-[52rem]">
              <TableCaption className="sr-only">
                Websites available for workflow automation
              </TableCaption>
              <TableHeader className="bg-muted/70 text-muted-foreground">
                <TableRow>
                  <TableHead>Website</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Readiness</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {websites.map((website) => (
                  <WebsiteTableRow
                    key={website.id}
                    website={website}
                    confirmArchiveId={confirmArchiveId}
                    confirmRestoreId={confirmRestoreId}
                    onEdit={editWebsite}
                    onStartArchive={setConfirmArchiveId}
                    onArchive={(id) => void archiveWebsite(id)}
                    onStartRestore={setConfirmRestoreId}
                    onRestore={(id) => void restoreWebsite(id)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          {websites.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{shell.dashboard.websitesEmptyState.title}</EmptyTitle>
                <EmptyDescription>
                  {shell.dashboard.websitesEmptyState.description}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <ActionControl
                  action={{
                    label: shell.dashboard.websitesEmptyState.action.label,
                    href: shell.dashboard.websitesEmptyState.action.href,
                    variant: "primary",
                  }}
                />
              </EmptyContent>
            </Empty>
          ) : null}
        </div>
      </section>
    </SparseRoute>
  );
}

interface WebsiteRecordActionsProps {
  website: WebsiteRecord;
  confirmArchiveId: string | null;
  confirmRestoreId: string | null;
  onEdit: (website: WebsiteRecord) => void;
  onStartArchive: (id: string | null) => void;
  onArchive: (id: string) => void;
  onStartRestore: (id: string | null) => void;
  onRestore: (id: string) => void;
}

function WebsiteActions({
  website,
  confirmArchiveId,
  confirmRestoreId,
  onEdit,
  onStartArchive,
  onArchive,
  onStartRestore,
  onRestore,
}: WebsiteRecordActionsProps) {
  if (website.deleted_at && confirmRestoreId === website.id) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={`Confirm restore ${website.name}`}
        onClick={() => onRestore(website.id)}
      >
        Confirm restore
      </Button>
    );
  }

  if (!website.deleted_at && confirmArchiveId === website.id) {
    return (
      <Button
        type="button"
        variant="destructive"
        size="sm"
        aria-label={`Confirm archive ${website.name}`}
        onClick={() => onArchive(website.id)}
      >
        Confirm archive
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${website.name}`}
        className={buttonVariants({
          variant: "outline",
          size: "sm",
          className: "transition-transform hover:-translate-y-0.5 active:translate-y-px",
        })}
      >
        Actions
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {website.deleted_at ? (
          <DropdownMenuItem onClick={() => onStartRestore(website.id)}>
            Restore {website.name}
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onClick={() => onEdit(website)}>Edit {website.name}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => onStartArchive(website.id)}>
              Archive {website.name}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function WebsiteCard(props: WebsiteRecordActionsProps) {
  const { website } = props;

  return (
    <article className="border-border bg-background rounded-xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          {website.deleted_at ? (
            <h3 className="font-medium">{website.name}</h3>
          ) : (
            <Link
              to={`/websites/${website.id}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              View details: {website.name}
            </Link>
          )}
          <p className="text-muted-foreground break-all text-sm">{website.url}</p>
          <p className="text-muted-foreground text-xs">Host: {website.normalized_host}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <StatusBadge label={website.status} value={website.status} />
          {website.deleted_at ? <StatusBadge label="archived" value="archived" /> : null}
        </div>
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Readiness</dt>
          <dd>{website.readiness}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Flags</dt>
          <dd>
            auth {website.auth_required ? "required" : "not required"} · repo{" "}
            {website.repo_linked ? "linked" : "not linked"}
          </dd>
        </div>
      </dl>
      <Collapsible>
        <div className="mt-3">
          <CollapsibleTrigger className="text-primary text-xs font-medium underline-offset-4 hover:underline">
            Metadata
          </CollapsibleTrigger>
          <CollapsibleContent>
            {websiteMetadataSummary(website.metadata).length > 0 ? (
              <dl className="bg-muted mt-2 grid gap-2 rounded-md p-3 text-xs">
                {websiteMetadataSummary(website.metadata).map(([key, value]) => (
                  <div key={key} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-muted-foreground mt-2 text-xs">No allowlisted metadata.</p>
            )}
          </CollapsibleContent>
        </div>
      </Collapsible>
      <div className="mt-4 flex flex-wrap gap-2">
        <WebsiteActions {...props} />
      </div>
    </article>
  );
}

function WebsiteTableRow(props: WebsiteRecordActionsProps) {
  const { website } = props;

  return (
    <TableRow className="align-top">
      <TableCell className="font-medium whitespace-normal">
        {website.deleted_at ? (
          <span>{website.name}</span>
        ) : (
          <Link to={`/websites/${website.id}`} className="underline-offset-4 hover:underline">
            View details: {website.name}
          </Link>
        )}
        <span className="text-muted-foreground block break-all text-xs">{website.url}</span>
        <span className="text-muted-foreground block text-xs">Host: {website.normalized_host}</span>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-2">
          <StatusBadge label={website.status} value={website.status} />
          {website.deleted_at ? <StatusBadge label="archived" value="archived" /> : null}
        </div>
      </TableCell>
      <TableCell>{website.readiness}</TableCell>
      <TableCell className="whitespace-normal">
        auth {website.auth_required ? "required" : "not required"}
        <br />
        repo {website.repo_linked ? "linked" : "not linked"}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-2">
          <WebsiteActions {...props} />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function GuidedWorkflowSamplePage() {
  const { progress } = useOnboardingProgress("visitedSampleWorkflow");

  return (
    <SparseRoute
      title="Review sample"
      description="Review the prefilled safe CRM task, then run checks."
      action={{
        label: shell.workflowIntake.reviewSummary.nextAction.label,
        href: shell.workflowIntake.reviewSummary.nextAction.href,
        disabled: shell.workflowIntake.reviewSummary.nextAction.disabled,
        variant: "primary",
      }}
    >
      <ActivationChecklist progress={progress} />
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="guided-workflow-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex max-w-3xl flex-col gap-2">
            <p className="text-muted-foreground text-sm">Sample workflow · Acme CRM</p>
            <h2 id="guided-workflow-heading" className="font-heading text-xl font-semibold">
              Sample workflow ready
            </h2>
            <p className="text-muted-foreground text-sm">
              Review the prefilled safe CRM task, then run checks.
            </p>
          </div>
        </div>
        <Accordion className="mt-5">
          <AccordionItem value="sample-details">
            <AccordionTrigger>Sample details</AccordionTrigger>
            <AccordionContent>
              <ul className="text-muted-foreground grid gap-2 text-sm">
                <li>• Website: Acme CRM at https://app.example.test</li>
                <li>• Task: create a safe lead handoff draft.</li>
                <li>• Inputs: synthetic lead data only.</li>
                <li>• Success: confirmation appears with a mock request ID.</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="safety-limits">
            <AccordionTrigger>Safety limits</AccordionTrigger>
            <AccordionContent>
              <p className="text-muted-foreground text-sm">
                No real messages, charges, deletes, production data changes, external scans, or
                backend calls run from this preview.
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>
      <WorkflowsPage embedded />
    </SparseRoute>
  );
}

function WorkflowsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const resourcePayload = workflowInputFromIntakeDraft(shell.workflowIntake.draftValues);
  const content = (
    <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="workflow-intake-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">Describe user tasks</p>
          <h2 id="workflow-intake-heading" className="font-heading text-xl font-semibold">
            {embedded ? "Sample fields" : shell.workflowIntake.title}
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            Prefilled fields show what Khanect needs before checks.
          </p>
        </div>
      </div>

      <ol className="mt-5 grid gap-4 lg:grid-cols-2">
        {shell.workflowIntake.steps.map((step, index) => (
          <li key={step.id} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-muted-foreground text-xs">Step {index + 1}</p>
                <h3 className="font-medium">{step.title}</h3>
              </div>
              <StatusBadge
                label={step.requiredFields.length > 0 ? "Required" : "Optional"}
                value={step.requiredFields.length > 0 ? "needs_setup" : "available"}
              />
            </div>
            <p className="text-muted-foreground mt-2 text-sm">{step.helperText}</p>
            {step.fields.length > 0 ? (
              <div className="mt-4 grid gap-3">
                {step.fields.map((field) => {
                  const fieldId = `workflow-${step.id}-${field.field}`;
                  const helperId = `${fieldId}-helper`;
                  const isMissingRequired =
                    shell.workflowIntake.reviewSummary.missingRequiredFields.includes(field.field);
                  const draftValue = shell.workflowIntake.draftValues[field.field] ?? "";

                  return (
                    <div key={field.field} className="grid gap-1.5">
                      <Label htmlFor={fieldId}>
                        {field.label}
                        {field.required ? " *" : ""}
                      </Label>
                      <Textarea
                        id={fieldId}
                        className="min-h-20 resize-none break-words whitespace-pre-wrap"
                        readOnly
                        required={field.required}
                        rows={draftValue.length > 80 ? 3 : 2}
                        aria-describedby={helperId}
                        aria-invalid={isMissingRequired ? "true" : undefined}
                        value={draftValue}
                        placeholder={field.required ? "Required draft field" : "Optional context"}
                      />
                      <p id={helperId} className="text-muted-foreground text-xs">
                        {field.helperText}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}
            <p className="text-muted-foreground mt-4 text-xs" role="note">
              {step.validationMessage}
            </p>
          </li>
        ))}
      </ol>

      <Collapsible>
        <div
          className="border-border bg-muted/40 mt-5 rounded-xl border border-dashed p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium">{shell.workflowIntake.reviewSummary.title}</h3>
            <CollapsibleTrigger className="text-primary text-sm font-medium underline-offset-4 hover:underline">
              Show review details
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent>
            <ul className="mt-3 grid gap-2 text-sm">
              {shell.workflowIntake.reviewSummary.definedItems.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              <span className="font-medium">Missing required fields:</span>{" "}
              {shell.workflowIntake.reviewSummary.missingRequiredFields.join(", ")}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              {shell.workflowIntake.reviewSummary.blockerCopy}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              {shell.workflowIntake.reviewSummary.mockSafeNotice}
            </p>
          </CollapsibleContent>
        </div>
      </Collapsible>

      <section
        className="border-border bg-background mt-5 rounded-xl border p-4"
        aria-labelledby="workflow-resource-bridge-heading"
      >
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">Resource bridge payload</p>
          <h3 id="workflow-resource-bridge-heading" className="font-heading text-lg font-semibold">
            Typed contract preview — fixture data only
          </h3>
          <p className="text-muted-foreground max-w-3xl text-sm">
            This synthetic intake demonstrates typed workflow payload mapping. It performs no
            runtime fetch, persistence, or workflow mutation.
          </p>
        </div>
        <dl className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="border-border rounded-lg border p-3">
            <dt className="text-muted-foreground text-xs">Entities</dt>
            <dd className="mt-1 text-sm font-medium">{resourcePayload.entities.length}</dd>
          </div>
          <div className="border-border rounded-lg border p-3">
            <dt className="text-muted-foreground text-xs">Forbidden actions</dt>
            <dd className="mt-1 text-sm font-medium">{resourcePayload.forbidden_actions.length}</dd>
          </div>
          <div className="border-border rounded-lg border p-3">
            <dt className="text-muted-foreground text-xs">Safe input shape</dt>
            <dd className="mt-1 text-sm font-medium">
              {Object.keys(resourcePayload.safe_inputs).join(", ")}
            </dd>
          </div>
        </dl>
      </section>
    </section>
  );

  if (embedded) return content;

  return (
    <SparseRoute
      title="Describe workflow"
      description={shell.routes.find((route) => route.id === "workflows")?.description}
      action={{
        label: shell.workflowIntake.reviewSummary.nextAction.label,
        href: shell.workflowIntake.reviewSummary.nextAction.href,
        disabled: shell.workflowIntake.reviewSummary.nextAction.disabled,
        variant: "primary",
      }}
    >
      {content}
    </SparseRoute>
  );
}

function ScansPage() {
  const { progress } = useOnboardingProgress("ranChecks");
  const scanRunPayload = createScanRunPayload("checks-page", "high");

  return (
    <SparseRoute
      title="Run checks"
      description={shell.routes.find((route) => route.id === "scans")?.description}
      action={{ label: "View outputs", href: "/artifacts", variant: "primary" }}
    >
      <ActivationChecklist progress={progress} />
      <Alert className="mt-6" aria-labelledby="sample-checks-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <AlertTitle id="sample-checks-heading">Checks passed</AlertTitle>
            <AlertDescription>Acme CRM sample is ready for outputs.</AlertDescription>
          </div>
        </div>
      </Alert>
      <section
        className="rounded-2xl bg-muted/30 p-5"
        aria-labelledby="scan-resource-contract-heading"
      >
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">Typed contract preview</p>
          <h2 id="scan-resource-contract-heading" className="font-heading text-xl font-semibold">
            Synthetic check payload
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            This fixture payload demonstrates the typed scan request shape only. It performs no
            runtime fetch, persistence, worker run, or mutation.
          </p>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <article className="border-border bg-background rounded-xl border p-4">
            <p className="text-muted-foreground text-xs">Mode</p>
            <p className="mt-1 font-medium">{scanRunPayload.mode}</p>
          </article>
          <article className="border-border bg-background rounded-xl border p-4">
            <p className="text-muted-foreground text-xs">Priority</p>
            <p className="mt-1 font-medium">{scanRunPayload.priority}</p>
          </article>
          <article className="border-border bg-background rounded-xl border p-4">
            <p className="text-muted-foreground text-xs">Source</p>
            <p className="mt-1 font-medium">{scanRunPayload.metadata.source}</p>
          </article>
        </div>
      </section>
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="scans-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Checks</p>
            <h2 id="scans-heading" className="font-heading text-xl font-semibold">
              {shell.scans.title}
            </h2>
            <p className="text-muted-foreground max-w-3xl text-sm">
              Review setup, safety, and evidence before outputs.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-3">
          {shell.scans.scanStates.map((scan) => (
            <article key={scan.id} className="border-border bg-background rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-medium">{scan.workflowName}</h3>
                  <p className="text-muted-foreground text-xs">
                    {scan.stage} · {scan.percent}% · {scan.retryCount} retries
                  </p>
                </div>
                <CompactStatusBadge status={scan.status} />
              </div>
              <Progress
                value={scan.percent}
                className="mt-3"
                aria-label={`${scan.workflowName} progress`}
              >
                <ProgressLabel>{scan.stage}</ProgressLabel>
                <ProgressValue>{scan.percent}%</ProgressValue>
              </Progress>
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionControl
                  action={{
                    label: scan.nextAction.label,
                    href: scan.nextAction.href,
                    disabled: scan.nextAction.disabled,
                    variant: scan.nextAction.variant,
                  }}
                />
                {scan.secondaryAction ? (
                  <ActionControl
                    action={{
                      label: scan.secondaryAction.label,
                      href: scan.secondaryAction.href,
                      disabled: scan.secondaryAction.disabled,
                      variant: scan.secondaryAction.variant,
                    }}
                  />
                ) : null}
              </div>
              <Accordion className="mt-4">
                <AccordionItem value="details">
                  <AccordionTrigger>Scan details</AccordionTrigger>
                  <AccordionContent>
                    <p className="text-muted-foreground text-sm">{scan.recoveryCopy}</p>
                    <ol
                      className="mt-4 grid gap-2"
                      aria-label={`${scan.workflowName} scan timeline`}
                    >
                      {scan.timeline.map((item) => (
                        <li
                          key={item.stage}
                          className="border-border rounded-lg border p-3 text-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{item.label}</span>
                            <CompactStatusBadge status={item.state} />
                          </div>
                          <p className="text-muted-foreground mt-1 text-xs">{item.description}</p>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-4 grid gap-2">
                      {scan.events.map((event) => (
                        <p key={event.id} className="text-muted-foreground text-xs">
                          <span className="font-medium">{event.level}</span> · {event.stage} ·{" "}
                          <span className="break-words">{event.message}</span>
                        </p>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </article>
          ))}
        </div>
      </section>

      <ReadinessReportSection />
    </SparseRoute>
  );
}

function ReadinessReportSection() {
  return (
    <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="readiness-report-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">Readiness Report</p>
          <h2 id="readiness-report-heading" className="font-heading text-xl font-semibold">
            {shell.readinessReport.title}
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            {shell.readinessReport.scoreLabel} · {shell.readinessReport.blockerCards.length} blocker
            to review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CompactStatusBadge status={shell.readinessReport.status} />
          <span className="text-sm font-medium">{shell.readinessReport.scoreLabel}</span>
        </div>
      </div>

      <Accordion className="mt-5">
        <AccordionItem value="blockers">
          <AccordionTrigger>Top blockers first</AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-3">
              {shell.readinessReport.blockerCards.map((blocker) => (
                <article key={blocker.title} className="border-border rounded-lg border p-3">
                  <h4 className="font-medium">{blocker.title}</h4>
                  <p className="text-muted-foreground mt-1 text-sm">{blocker.reason}</p>
                  <div className="mt-3">
                    <ActionControl
                      action={{
                        label: blocker.nextAction.label,
                        href: blocker.nextAction.href,
                        variant: blocker.nextAction.variant,
                      }}
                    />
                  </div>
                </article>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="evidence">
          <AccordionTrigger>Evidence and limitations</AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-3">
              {shell.readinessReport.evidenceRefs.map((evidence) => (
                <article key={evidence.label} className="border-border rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-medium">{evidence.label}</h4>
                    <CompactStatusBadge status={evidence.redacted ? "redacted" : "visible"} />
                  </div>
                  <p className="text-muted-foreground mt-1 break-all text-xs">{evidence.source}</p>
                  <p className="mt-2 text-sm">{evidence.validationResult}</p>
                </article>
              ))}
            </div>
            <ul className="text-muted-foreground mt-4 grid gap-2 text-sm">
              {shell.readinessReport.limitations.map((limitation) => (
                <li key={limitation}>• {limitation}</li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="report-outputs">
          <AccordionTrigger>Report outputs</AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-4 md:grid-cols-2">
              {shell.readinessReport.artifactPreviews.map((artifact) => (
                <article key={artifact.artifactId} className="border-border rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-medium">{artifact.title}</h3>
                    <CompactStatusBadge status={artifact.status} />
                  </div>
                  <dl className="mt-3 grid gap-2 text-sm">
                    {artifact.summaryItems.map((item) => (
                      <div key={item.label} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{item.label}</dt>
                        <dd className="break-words text-right font-medium">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}

export function ReadinessReportRoutePage() {
  const { progress } = useOnboardingProgress("ranChecks");

  return (
    <SparseRoute
      title="Readiness report"
      description="Review blockers, redacted evidence, and generated output previews for the sample workflow."
      action={{ label: "Review outputs", href: "/artifacts", variant: "primary" }}
    >
      <ActivationChecklist progress={progress} />
      <ReadinessReportSection />
    </SparseRoute>
  );
}

export function ArtifactMetadataRoutePage({ artifactId }: { artifactId: string }) {
  const model = createArtifactMetadataRouteViewModel(artifactId);

  if (model.emptyState) {
    return (
      <SparseRoute
        title="Artifact metadata"
        description={model.contextSummary}
        action={{
          label: model.backAction.label,
          href: model.backAction.href,
          variant: model.backAction.variant,
        }}
      >
        <Empty className="min-h-[calc(100svh-14rem)] justify-center rounded-2xl border border-border/60 bg-muted/20">
          <EmptyHeader>
            <EmptyTitle>{model.emptyState.title}</EmptyTitle>
            <EmptyDescription>{model.emptyState.description}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <ActionControl
              action={{
                label: model.emptyState.primaryAction.label,
                href: model.emptyState.primaryAction.href,
                variant: model.emptyState.primaryAction.variant,
              }}
            />
          </EmptyContent>
        </Empty>
      </SparseRoute>
    );
  }

  const artifact = model.artifact;

  return (
    <SparseRoute
      title={artifact?.title ?? "Artifact metadata"}
      description={model.contextSummary}
      action={{
        label: model.backAction.label,
        href: model.backAction.href,
        variant: model.backAction.variant,
      }}
    >
      {artifact ? (
        <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="artifact-detail-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground text-sm">Output metadata</p>
              <h2 id="artifact-detail-heading" className="font-heading text-xl font-semibold">
                {artifact.title}
              </h2>
              <p className="text-muted-foreground max-w-3xl text-sm">{artifact.safetyNote}</p>
            </div>
            <CompactStatusBadge status={artifact.status} />
          </div>

          <dl className="mt-5 grid gap-3 md:grid-cols-2">
            <div className="border-border bg-background rounded-xl border p-4">
              <dt className="text-muted-foreground text-sm">Artifact ID</dt>
              <dd className="mt-1 break-all font-medium">{artifact.artifactId}</dd>
            </div>
            <div className="border-border bg-background rounded-xl border p-4">
              <dt className="text-muted-foreground text-sm">Type</dt>
              <dd className="mt-1 font-medium">{artifact.type}</dd>
            </div>
            {artifact.summaryItems.map((item) => (
              <div key={item.label} className="border-border bg-background rounded-xl border p-4">
                <dt className="text-muted-foreground text-sm">{item.label}</dt>
                <dd className="mt-1 break-words font-medium">{item.value}</dd>
              </div>
            ))}
          </dl>

          <Alert className="mt-5">
            <AlertTitle>Mock-safe detail route</AlertTitle>
            <AlertDescription>{model.safetyCopy}</AlertDescription>
          </Alert>
        </section>
      ) : null}
    </SparseRoute>
  );
}

function ArtifactsPage() {
  const { progress } = useOnboardingProgress("viewedOutputs");
  const backendSequence = createBackendReplacementSequence();
  const persistedArtifactCards = artifactPreviewCardsFromResources([
    {
      artifact: {
        id: "art_openapi_scan_lead_handoff",
        project_id: "proj_demo",
        website_id: "web_acme_crm",
        workflow_id: "wf_lead_handoff",
        scan_id: "scan_lead_handoff",
        owner_user_id: "usr_demo",
        type: "openapi_spec",
        version: "v1",
        status: "available",
        validation_status: "passed",
        readiness: "ready_local",
        storage_key: "artifacts/scan_lead_handoff/openapi.json",
        checksum: "sha256:demo",
        size_bytes: 2400,
        content_type: "application/json",
        schema_version: "2026-05-26",
        source_artifact_id: null,
        metadata: { source: "resource-bridge-preview" },
        created_at: "2026-05-26T00:00:00.000Z",
        deleted_at: null,
        expires_at: null,
      },
      preview: {
        artifact_id: "art_openapi_scan_lead_handoff",
        type: "openapi_spec",
        version: "v1",
        content_type: "application/json",
        size_bytes: 2400,
        checksum: "sha256:demo",
        summary: { path_count: 3, operation_count: 5, title: "Lead handoff API" },
      },
    },
  ]);
  const hostedMcpResourceSummary = createHostedMcpResourceSummary(
    {
      id: "mcp_lead_handoff_preview",
      project_id: "proj_demo",
      website_id: "web_acme_crm",
      workflow_id: "wf_lead_handoff",
      artifact_id: "art_mcp_bundle_scan_lead_handoff",
      active_version: "v1",
      endpoint_url: null,
      status: "draft",
      scopes: ["crm:read"],
      readiness: "partial",
      label: "Lead handoff hosted MCP",
      published_at: null,
      paused_at: null,
      created_at: "2026-05-26T00:00:00.000Z",
      updated_at: "2026-05-26T00:00:00.000Z",
    },
    {
      project_id: "proj_demo",
      plan_id: "free",
      calls_used: 0,
      calls_limit: 0,
      events: [],
    },
  );

  return (
    <SparseRoute
      title="Review outputs"
      description={shell.routes.find((route) => route.id === "artifacts")?.description}
      action={{ label: "Back to dashboard", href: "/", variant: "outline" }}
    >
      <ActivationChecklist progress={progress} />
      <Alert className="mt-6" aria-labelledby="sample-outputs-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <AlertTitle id="sample-outputs-heading">Outputs ready</AlertTitle>
            <AlertDescription>Review generated files before using them locally.</AlertDescription>
          </div>
        </div>
      </Alert>
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="artifacts-heading">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">Outputs</p>
          <h2 id="artifacts-heading" className="font-heading text-xl font-semibold">
            {shell.artifacts.title}
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            Metadata-only outputs stay in local preview.
          </p>
        </div>

        <section
          className="border-border bg-background mt-5 rounded-xl border p-4"
          aria-labelledby="artifact-resource-bridge-heading"
        >
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Artifact resources</p>
            <h3
              id="artifact-resource-bridge-heading"
              className="font-heading text-lg font-semibold"
            >
              Typed contract preview — synthetic artifacts
            </h3>
            <p className="text-muted-foreground max-w-3xl text-sm">
              These fixture cards demonstrate typed artifact mapping only. This page performs no
              runtime fetch, persistence, download, or OpenAPI read.
            </p>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="grid gap-2">
              {[
                "/scans/scan_lead_handoff/artifacts",
                "/artifacts/art_openapi_scan_lead_handoff/preview",
                "/artifacts/art_openapi_scan_lead_handoff/download",
                "/artifacts/art_openapi_scan_lead_handoff/openapi",
              ].map((endpoint) => (
                <code
                  key={endpoint}
                  className="border-border bg-muted/60 block overflow-x-auto rounded-lg border px-3 py-2 text-xs"
                >
                  {endpoint}
                </code>
              ))}
            </div>
            {persistedArtifactCards.map((artifact) => (
              <article key={artifact.artifactId} className="border-border rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-medium">{artifact.title}</h4>
                  <CompactStatusBadge status={artifact.status} />
                </div>
                <dl className="mt-3 grid gap-2">
                  {artifact.summaryItems.map((item) => (
                    <div key={item.label} className="flex items-center justify-between gap-3">
                      <dt className="text-muted-foreground text-xs">{item.label}</dt>
                      <dd className="text-sm font-medium">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </section>

        <Tabs defaultValue={shell.artifacts.artifactPreviews[0]?.artifactId} className="mt-5">
          <TabsList aria-label="Output types" className="flex-wrap">
            {shell.artifacts.artifactPreviews.map((artifact) => (
              <TabsTrigger key={artifact.artifactId} value={artifact.artifactId}>
                {artifact.title.replace(" v1", "")}
              </TabsTrigger>
            ))}
          </TabsList>
          {shell.artifacts.artifactPreviews.map((artifact) => (
            <TabsContent key={artifact.artifactId} value={artifact.artifactId} className="pt-4">
              <article className="border-border bg-background rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium">{artifact.title}</h3>
                    <p className="text-muted-foreground mt-1 text-xs">metadata only</p>
                  </div>
                  <CompactStatusBadge status={artifact.status} />
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  {artifact.summaryItems.slice(0, 2).map((item) => (
                    <div key={item.label} className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">{item.label}</dt>
                      <dd className="break-words text-right font-medium">{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <Accordion className="mt-4">
                  <AccordionItem value="metadata">
                    <AccordionTrigger>Metadata and safety</AccordionTrigger>
                    <AccordionContent>
                      <dl className="grid gap-2 text-sm">
                        {artifact.summaryItems.slice(2).map((item) => (
                          <div key={item.label} className="flex justify-between gap-3">
                            <dt className="text-muted-foreground">{item.label}</dt>
                            <dd className="break-words text-right font-medium">{item.value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="text-muted-foreground mt-3 text-xs">{artifact.safetyNote}</p>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
                <div className="mt-4">
                  <ActionControl
                    action={{
                      label: artifact.action.label,
                      href: artifact.action.href,
                      disabled: artifact.action.disabled,
                      variant: "outline",
                    }}
                  />
                </div>
              </article>
            </TabsContent>
          ))}
        </Tabs>

        <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_1fr]">
          <Collapsible>
            <article className="border-border bg-background rounded-xl border p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-medium">{shell.artifacts.localMcp.title}</h3>
                <CollapsibleTrigger className="text-primary text-sm font-medium underline-offset-4 hover:underline">
                  Show commands
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent>
                <p className="text-muted-foreground mt-2 text-sm">
                  {shell.artifacts.localMcp.description}
                </p>
                <div className="mt-4 grid gap-3">
                  {shell.artifacts.localMcp.commands.map((command) => (
                    <div key={command.label} className="border-border rounded-lg border p-3">
                      <p className="text-sm font-medium">{command.label}</p>
                      <code className="bg-muted mt-2 block overflow-x-auto rounded-md px-3 py-2 text-xs">
                        {command.command}
                      </code>
                      <p className="text-muted-foreground mt-2 text-xs">{command.note}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <ActionControl
                    action={{
                      label: shell.artifacts.localMcp.nextAction.label,
                      href: shell.artifacts.localMcp.nextAction.href,
                      disabled: shell.artifacts.localMcp.nextAction.disabled,
                      variant: "outline",
                    }}
                  />
                </div>
              </CollapsibleContent>
            </article>
          </Collapsible>

          <Collapsible>
            <article className="border-border bg-background rounded-xl border p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-medium">{shell.artifacts.hostedMcp.title}</h3>
                <CollapsibleTrigger className="text-primary text-sm font-medium underline-offset-4 hover:underline">
                  Show gates
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent>
                <p className="text-muted-foreground mt-2 text-sm">
                  {shell.artifacts.hostedMcp.description}
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  {shell.artifacts.hostedMcp.disabledReason}
                </p>
                <ul className="mt-4 grid gap-2">
                  {shell.artifacts.hostedMcp.gates.map((gate) => (
                    <li key={gate.id} className="border-border rounded-lg border p-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{gate.label}</span>
                        <CompactStatusBadge status={gate.ready ? "ready" : "blocked"} />
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs">{gate.description}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionControl
                    action={{
                      label: shell.artifacts.hostedMcp.publishAction.action.label,
                      href: shell.artifacts.hostedMcp.publishAction.action.href,
                      disabled: shell.artifacts.hostedMcp.publishAction.action.disabled,
                      variant: "primary",
                    }}
                  />
                  {shell.artifacts.hostedMcp.riskyActions.slice(0, 2).map((confirmation) => (
                    <ActionControl
                      key={confirmation.action.label}
                      action={{
                        label: confirmation.action.label,
                        href: confirmation.action.href,
                        disabled: confirmation.action.disabled,
                        variant: confirmation.action.variant,
                      }}
                    />
                  ))}
                </div>
                <p className="text-muted-foreground mt-4 text-xs">
                  Confirmation required: {shell.artifacts.hostedMcp.publishAction.confirmLabel} ·{" "}
                  {shell.artifacts.hostedMcp.publishAction.consequence}
                </p>
              </CollapsibleContent>
            </article>
          </Collapsible>
        </div>

        <section
          className="border-border bg-background mt-5 rounded-xl border p-4"
          aria-labelledby="hosted-runtime-bridge-heading"
        >
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Hosted MCP resources</p>
            <h3 id="hosted-runtime-bridge-heading" className="font-heading text-lg font-semibold">
              Typed contract preview — hosted MCP
            </h3>
            <p className="text-muted-foreground max-w-3xl text-sm">
              This synthetic hosted-MCP summary demonstrates typed contract mapping only. It
              performs no runtime fetch, provisioning, publishing, pause, or usage mutation.
            </p>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Status</p>
              <p className="mt-1 text-sm font-medium">{hostedMcpResourceSummary.statusLabel}</p>
            </article>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Endpoint</p>
              <p className="mt-1 text-sm font-medium">
                {hostedMcpResourceSummary.endpointReady ? "ready" : "not provisioned"}
              </p>
            </article>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Scopes</p>
              <p className="mt-1 text-sm font-medium">{hostedMcpResourceSummary.scopeLabel}</p>
            </article>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Usage</p>
              <p className="mt-1 text-sm font-medium">{hostedMcpResourceSummary.usageLabel}</p>
            </article>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {[
              "/mcp-servers?project_id=proj_demo",
              "/mcp-servers/mcp_lead_handoff_preview/publish",
              "/mcp-servers/mcp_lead_handoff_preview/pause",
              "/mcp-servers/mcp_lead_handoff_preview/usage",
            ].map((endpoint) => (
              <code
                key={endpoint}
                className="border-border bg-muted/60 block overflow-x-auto rounded-lg border px-3 py-2 text-xs"
              >
                {endpoint}
              </code>
            ))}
          </div>
        </section>

        <section
          className="border-border bg-background mt-5 rounded-xl border p-4"
          aria-labelledby="backend-sequence-heading"
        >
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Next real backend pieces</p>
            <h3 id="backend-sequence-heading" className="font-heading text-lg font-semibold">
              Replace mock surfaces in order
            </h3>
            <p className="text-muted-foreground max-w-3xl text-sm">
              Keep the sample loop stable while replacing preview data with durable services one
              backend slice at a time.
            </p>
          </div>
          <ol className="mt-4 grid gap-3 lg:grid-cols-2">
            {backendSequence.map((step, index) => (
              <li key={step.id} className="border-border rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-muted-foreground text-xs">0{index + 1}</p>
                    <h4 className="font-medium">{step.title}</h4>
                  </div>
                  <CompactStatusBadge status="upcoming" />
                </div>
                <p className="text-muted-foreground mt-2 text-sm">{step.successSignal}</p>
                <p className="text-muted-foreground mt-2 text-xs">{step.guardrail}</p>
              </li>
            ))}
          </ol>
        </section>
      </section>
    </SparseRoute>
  );
}

function AnalyticsPage() {
  const analyticsRoute = shell.routes.find((route) => route.id === "analytics");
  const analyticsEmptyState = analyticsRoute?.emptyState ?? {
    title: "No analytics yet",
    description: "Create a readiness report before analytics can summarize activation.",
    primaryActionLabel: "Review readiness path",
  };

  return (
    <SparseRoute
      title="Track readiness"
      description={shell.routes.find((route) => route.id === "analytics")?.description}
      action={{ label: "Review checks", href: "/scans", variant: "outline" }}
    >
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="analytics-heading">
        <h2 id="analytics-heading" className="font-heading text-xl font-semibold">
          {shell.admin.analytics.title}
        </h2>
        <p className="text-muted-foreground mt-2 text-xs">
          Generated: {shell.admin.analytics.generatedAt}
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shell.admin.analytics.metricCards.map((metric) => (
            <article
              key={metric.title}
              className="border-border bg-background rounded-xl border p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">{metric.title}</h3>
                <StatusBadge label={metric.status} value={metric.status} />
              </div>
              <p className="text-muted-foreground mt-2 text-xs">{metric.description}</p>
            </article>
          ))}
        </div>
        {shell.admin.analytics.metricCards.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title={analyticsEmptyState.title}
              description={analyticsEmptyState.description}
              action={{
                label: analyticsEmptyState.primaryActionLabel,
                href: "/scans",
                variant: "outline",
              }}
            />
          </div>
        ) : null}
        <section
          className="border-border bg-background mt-5 rounded-xl border p-4"
          aria-labelledby="admin-resource-bridge-heading"
        >
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Resource bridge</p>
            <h3 id="admin-resource-bridge-heading" className="font-heading text-lg font-semibold">
              Typed contract preview — analytics
            </h3>
            <p className="text-muted-foreground max-w-3xl text-sm">
              These synthetic analytics cards demonstrate typed contract mapping only. They perform
              no runtime fetch, persistence, or live query.
            </p>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Activation endpoint</p>
              <code className="mt-1 block overflow-x-auto text-xs">
                /analytics/activation?project_id=proj_demo
              </code>
            </article>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Funnel endpoint</p>
              <code className="mt-1 block overflow-x-auto text-xs">
                /analytics/funnel?project_id=proj_demo
              </code>
            </article>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Resource metric</p>
              <p className="mt-1 text-sm font-medium">
                {adminResourceDashboard.analytics.metricCards[0]?.title}
              </p>
            </article>
          </div>
        </section>
      </section>
    </SparseRoute>
  );
}

function AuditPage() {
  return (
    <SparseRoute
      title="Trace changes"
      description={shell.routes.find((route) => route.id === "audit")?.description}
      action={{ label: "Settings", href: "/settings", variant: "outline" }}
    >
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="audit-heading">
        <h2 id="audit-heading" className="font-heading text-xl font-semibold">
          {shell.admin.audit.title}
        </h2>
        <p className="text-muted-foreground mt-2 text-xs">{shell.admin.audit.filterSummary}</p>
        <div className="border-border bg-background mt-5 overflow-hidden rounded-2xl border">
          <Table>
            <TableCaption>Redacted preview events only.</TableCaption>
            <TableHeader className="bg-muted/70 text-muted-foreground">
              <TableRow>
                <TableHead>Event</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Request</TableHead>
                <TableHead>Metadata</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shell.admin.audit.eventCards.map((event) => (
                <TableRow key={event.id}>
                  <TableCell>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-muted-foreground mt-1 text-xs">{event.description}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge label={event.badge.label} value={event.badge.tone} />
                  </TableCell>
                  <TableCell className="break-all text-xs">{event.requestIdLabel}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {event.metadataKeys.join(", ")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {shell.admin.audit.emptyState ? (
          <div className="mt-5">
            <EmptyState
              title={shell.admin.audit.emptyState.title}
              description={shell.admin.audit.emptyState.description}
              action={{
                label: shell.admin.audit.emptyState.action.label,
                href: shell.admin.audit.emptyState.action.href,
                variant: "outline",
              }}
            />
          </div>
        ) : null}
        <section
          className="border-border bg-background mt-5 rounded-xl border p-4"
          aria-labelledby="audit-resource-bridge-heading"
        >
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">Resource bridge</p>
            <h3 id="audit-resource-bridge-heading" className="font-heading text-lg font-semibold">
              Typed contract preview — redacted audit
            </h3>
            <p className="text-muted-foreground max-w-3xl text-sm">
              This synthetic audit view demonstrates a redacted typed contract only. It performs no
              runtime fetch, persistence, or audit hydration.
            </p>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr]">
            <code className="border-border bg-muted/60 block overflow-x-auto rounded-lg border px-3 py-2 text-xs">
              /audit/events?project_id=proj_demo
            </code>
            <article className="border-border rounded-xl border p-3">
              <p className="text-muted-foreground text-xs">Resource event</p>
              <p className="mt-1 text-sm font-medium">
                {adminResourceDashboard.audit.eventCards[0]?.title}
              </p>
            </article>
          </div>
        </section>
      </section>
    </SparseRoute>
  );
}

const settingsTabValues = ["workspace", "access", "launch"] as const;
type SettingsTabValue = (typeof settingsTabValues)[number];

function isSettingsTabValue(value: string | null): value is SettingsTabValue {
  return settingsTabValues.includes(value as SettingsTabValue);
}

function readSettingsTabFromUrl(): SettingsTabValue {
  if (typeof window === "undefined") {
    return "workspace";
  }

  const tab = new URLSearchParams(window.location.search).get("tab");
  return isSettingsTabValue(tab) ? tab : "workspace";
}

function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTabValue>(readSettingsTabFromUrl);

  useEffect(() => {
    const handlePopState = () => setActiveTab(readSettingsTabFromUrl());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleTabChange = (value: string) => {
    if (!isSettingsTabValue(value)) {
      return;
    }

    setActiveTab(value);
    const url = new URL(window.location.href);
    if (value === "workspace") {
      url.searchParams.delete("tab");
    } else {
      url.searchParams.set("tab", value);
    }
    window.history.replaceState(null, "", url);
  };

  return (
    <SparseRoute
      title="Configure workspace"
      description={shell.routes.find((route) => route.id === "settings")?.description}
      action={{
        label: shell.admin.settings.nextAction.action.label,
        href: shell.admin.settings.nextAction.action.href,
        variant: "outline",
      }}
    >
      <section className="rounded-2xl bg-muted/30 p-5" aria-labelledby="settings-heading">
        <h2 id="settings-heading" className="font-heading text-xl font-semibold">
          {shell.admin.settings.title}
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">{shell.admin.settings.description}</p>
        <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-5 flex-col">
          <TabsList aria-label="Settings groups" className="flex-wrap">
            <TabsTrigger value="workspace">Workspace</TabsTrigger>
            <TabsTrigger value="access">Access</TabsTrigger>
            <TabsTrigger value="launch">Launch gates</TabsTrigger>
          </TabsList>
          <TabsContent value="workspace" className="pt-5">
            <div className="grid gap-4 lg:grid-cols-2">
              {[...shell.admin.settings.workspace, ...shell.admin.settings.cliSetup].map((item) => (
                <article
                  key={item.id}
                  className="border-border bg-background rounded-xl border p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-medium">{item.label}</h3>
                    <StatusBadge label={item.badge.label} value={item.badge.tone} />
                  </div>
                  <p className="mt-2 text-sm">{item.value}</p>
                  <p className="text-muted-foreground mt-1 text-xs">{item.description}</p>
                </article>
              ))}
            </div>
          </TabsContent>
          <TabsContent value="access" className="pt-5">
            <div className="grid gap-4 lg:grid-cols-2">
              {[...shell.admin.settings.authMetadata, ...shell.admin.settings.billingLimits].map(
                (item) => (
                  <article
                    key={item.id}
                    className="border-border bg-background rounded-xl border p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-medium">{item.label}</h3>
                      <StatusBadge label={item.badge.label} value={item.badge.tone} />
                    </div>
                    <p className="mt-2 text-sm">{item.value}</p>
                    <p className="text-muted-foreground mt-1 text-xs">{item.description}</p>
                  </article>
                ),
              )}
            </div>
            <section
              className="border-border bg-background mt-5 rounded-xl border p-4"
              aria-labelledby="billing-resource-bridge-heading"
            >
              <div className="flex flex-col gap-2">
                <p className="text-muted-foreground text-sm">Resource bridge</p>
                <h3
                  id="billing-resource-bridge-heading"
                  className="font-heading text-lg font-semibold"
                >
                  Typed contract preview — billing
                </h3>
                <p className="text-muted-foreground max-w-3xl text-sm">
                  These synthetic usage and billing cards demonstrate typed contract mapping only.
                  They perform no runtime fetch, persistence, invoice, or entitlement change.
                </p>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <code className="border-border bg-muted/60 block overflow-x-auto rounded-lg border px-3 py-2 text-xs">
                  /usage/summary?project_id=proj_demo
                </code>
                <code className="border-border bg-muted/60 block overflow-x-auto rounded-lg border px-3 py-2 text-xs">
                  /billing/subscription?project_id=proj_demo
                </code>
                <article className="border-border rounded-xl border p-3">
                  <p className="text-muted-foreground text-xs">Resource billing</p>
                  <p className="mt-1 text-sm font-medium">
                    {adminResourceDashboard.billingPlanLabel} ·{" "}
                    {adminResourceDashboard.billingUsageLabel}
                  </p>
                </article>
              </div>
            </section>
          </TabsContent>
          <TabsContent value="launch" className="pt-5">
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
              <article className="border-border bg-background rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-medium">{shell.admin.settings.checklist.title}</h3>
                  <StatusBadge
                    label={shell.admin.settings.checklist.launchGateBadge.label}
                    value={shell.admin.settings.checklist.launchGateBadge.tone}
                  />
                </div>
                <div className="mt-4 grid gap-3">
                  {shell.admin.settings.checklist.sections.map((section) => (
                    <div key={section.title} className="border-border rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">{section.title}</p>
                        <StatusBadge label={section.status} value={section.status} />
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs">{section.description}</p>
                    </div>
                  ))}
                </div>
              </article>

              <article className="border-border bg-background rounded-xl border p-4">
                <h3 className="font-medium">Launch limits</h3>
                <ul className="text-muted-foreground mt-3 grid gap-2 text-sm">
                  {shell.admin.settings.launchLimits.map((limit) => (
                    <li key={limit}>• {limit}</li>
                  ))}
                </ul>
                <div className="mt-4">
                  <EmptyState
                    title={shell.admin.settings.nextAction.title}
                    description={shell.admin.settings.nextAction.description}
                    action={{
                      label: shell.admin.settings.nextAction.action.label,
                      href: shell.admin.settings.nextAction.action.href,
                      variant: "outline",
                    }}
                  />
                </div>
              </article>
            </div>
          </TabsContent>
        </Tabs>
      </section>
    </SparseRoute>
  );
}
