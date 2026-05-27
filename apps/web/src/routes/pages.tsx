import { ActionControl, EmptyState, MetricCard, StatusBadge } from "../components/shell-foundation";
import { createPreviewShell } from "../lib/preview-shell";

const shell = createPreviewShell();

type PreviewShell = ReturnType<typeof createPreviewShell>;
type PreviewRoute = PreviewShell["routes"][number];
type RouteId = PreviewRoute["id"];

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
  const connectedMetric = shell.dashboard.metrics.find(
    (metric) => metric.label === "Connected websites",
  );
  const readinessMetric = shell.dashboard.metrics.find(
    (metric) => metric.label === "Ready workflows",
  );

  return (
    <>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {shell.dashboard.metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            badge={metric.badge}
          />
        ))}
      </div>

      <section
        className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
        aria-labelledby="next-action-heading"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">Next best action</p>
            <h2 id="next-action-heading" className="font-heading text-2xl font-semibold">
              {shell.dashboard.nextBestAction.title}
            </h2>
            <p className="text-muted-foreground max-w-3xl text-sm">
              {shell.dashboard.nextBestAction.description}
            </p>
          </div>
          <ActionControl
            action={{
              label: shell.dashboard.nextBestAction.action.label,
              href: shell.dashboard.nextBestAction.action.href,
              variant: "primary",
            }}
          />
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <section
          className="border-border bg-card rounded-2xl border p-6 shadow-sm"
          aria-labelledby="workspace-heading"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="workspace-heading" className="font-heading text-xl font-semibold">
                Workspace readiness
              </h2>
              <p className="text-muted-foreground text-sm">
                {connectedMetric?.value ?? "0"} connected website · {readinessMetric?.value ?? "0"}{" "}
                ready workflow · {shell.dashboard.readinessSummary.blockerLabel}
              </p>
            </div>
            <ActionControl
              action={{
                label: shell.dashboard.readinessSummary.action.label,
                href: shell.dashboard.readinessSummary.action.href,
                variant: "outline",
              }}
            />
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {shell.dashboard.cards.map((card) => (
              <article
                key={card.title}
                className="border-border bg-background rounded-xl border p-4"
              >
                <h3 className="font-medium">{card.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{card.description}</p>
              </article>
            ))}
          </div>
        </section>

        <OnboardingSection />
      </div>

      <section
        className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
        aria-labelledby="dashboard-route-pointers-heading"
      >
        <h2 id="dashboard-route-pointers-heading" className="font-heading text-xl font-semibold">
          App workflow sections
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          Each route now renders its own mock-safe page while preserving the same eight-route
          contract.
        </p>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {shell.routes
            .filter((route) => route.id !== "dashboard")
            .map((route) => (
              <a
                key={route.id}
                href={route.href}
                className="border-border bg-background hover:bg-muted rounded-xl border p-4 text-sm motion-safe:transition-colors"
              >
                <span className="font-medium">{route.label}</span>
                <span className="text-muted-foreground mt-2 block text-xs">
                  {route.description}
                </span>
              </a>
            ))}
        </div>
      </section>
    </>
  );
}

function OnboardingSection() {
  return (
    <section
      className="border-border bg-card rounded-2xl border p-6 shadow-sm"
      aria-labelledby="onboarding-heading"
    >
      <h2 id="onboarding-heading" className="font-heading text-xl font-semibold">
        {shell.onboarding.title}
      </h2>
      <ol className="mt-5 grid gap-3">
        {shell.onboarding.steps.map((step) => (
          <li key={step.id} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-medium">{step.title}</p>
              <StatusBadge label={step.status} value={step.status} />
            </div>
            <p className="text-muted-foreground mt-2 text-sm">{step.description}</p>
          </li>
        ))}
      </ol>
      <div className="mt-5">
        <EmptyState
          title="Preview contract available"
          description="The JSON model remains available through /dev-shell.json; health is available at /health. Both stay mock-safe."
        />
      </div>
    </section>
  );
}

function WebsitesPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="websites-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="websites-heading" className="font-heading text-xl font-semibold">
            Websites visible states
          </h2>
          <p className="text-muted-foreground text-sm">
            Connected, missing setup, and empty website states stay mock-safe until real
            integrations exist.
          </p>
        </div>
        <ActionControl
          action={{
            label: shell.dashboard.websitesEmptyState.action.label,
            href: shell.dashboard.websitesEmptyState.action.href,
            variant: "outline",
          }}
        />
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {shell.dashboard.websiteStates.map((website) => (
          <article key={website.id} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-medium">{website.title}</h3>
                <p className="text-muted-foreground break-all text-sm">{website.url}</p>
              </div>
              <StatusBadge label={website.status} value={website.status} />
            </div>
            <p className="text-muted-foreground mt-3 text-sm">{website.reason}</p>
            <p className="mt-3 text-sm">
              <span className="font-medium">Data needed:</span> {website.dataNeeded}
            </p>
            <div className="mt-4">
              <ActionControl
                action={{
                  label: website.action.label,
                  href: website.action.href,
                  variant: website.status === "scan_ready" ? "primary" : "outline",
                }}
              />
            </div>
          </article>
        ))}
      </div>
      <div className="mt-5">
        <EmptyState
          title={shell.dashboard.websitesEmptyState.title}
          description={shell.dashboard.websitesEmptyState.description}
          action={{
            label: shell.dashboard.websitesEmptyState.action.label,
            href: shell.dashboard.websitesEmptyState.action.href,
            variant: "outline",
          }}
        />
      </div>
    </section>
  );
}

function WorkflowsPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="workflow-intake-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Workflows guided intake</p>
          <h2 id="workflow-intake-heading" className="font-heading text-xl font-semibold">
            {shell.workflowIntake.title}
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            {shell.workflowIntake.description}
          </p>
          <p className="text-muted-foreground max-w-3xl text-sm">
            {shell.workflowIntake.mockSafeNotice}
          </p>
        </div>
        <ActionControl
          action={{
            label: shell.workflowIntake.reviewSummary.nextAction.label,
            href: shell.workflowIntake.reviewSummary.nextAction.href,
            disabled: shell.workflowIntake.reviewSummary.nextAction.disabled,
            variant: "primary",
          }}
        />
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
            <p className="text-muted-foreground mt-2 text-sm">{step.description}</p>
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
                      <label htmlFor={fieldId} className="text-sm font-medium">
                        {field.label}
                        {field.required ? " *" : ""}
                      </label>
                      <textarea
                        id={fieldId}
                        className="border-input bg-background ring-ring min-h-20 resize-none rounded-md border px-3 py-2 text-sm break-words whitespace-pre-wrap focus-visible:ring-2 focus-visible:outline-none"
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
            <p className="text-muted-foreground mt-4 text-sm" role="note">
              {step.validationMessage}
            </p>
          </li>
        ))}
      </ol>

      <div
        className="border-border bg-muted/40 mt-5 rounded-xl border border-dashed p-4"
        role="status"
        aria-live="polite"
      >
        <h3 className="font-medium">{shell.workflowIntake.reviewSummary.title}</h3>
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
      </div>
    </section>
  );
}

function ScansPage() {
  return (
    <>
      <section
        className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
        aria-labelledby="scans-heading"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">Scans</p>
            <h2 id="scans-heading" className="font-heading text-xl font-semibold">
              {shell.scans.title}
            </h2>
            <p className="text-muted-foreground max-w-3xl text-sm">{shell.scans.description}</p>
            <p className="text-muted-foreground max-w-3xl text-xs">
              Supported statuses: {shell.scans.supportedStatuses.join(", ")}
            </p>
          </div>
          <ActionControl
            action={{
              label: shell.scans.emptyState.action.label,
              href: shell.scans.emptyState.action.href,
              variant: "outline",
            }}
          />
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-3">
          {shell.scans.scanStates.map((scan) => (
            <article key={scan.id} className="border-border bg-background rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-medium">{scan.workflowName}</h3>
                  <p className="text-muted-foreground break-all text-xs">{scan.id}</p>
                </div>
                <StatusBadge label={scan.status} value={scan.status} />
              </div>
              <p className="text-muted-foreground mt-3 text-sm">{scan.recoveryCopy}</p>
              <div className="mt-3 text-sm">
                <span className="font-medium">Current stage:</span> {scan.stage} · {scan.percent}% ·{" "}
                {scan.retryCount} retries
              </div>
              <ol className="mt-4 grid gap-2" aria-label={`${scan.workflowName} scan timeline`}>
                {scan.timeline.map((item) => (
                  <li key={item.stage} className="border-border rounded-lg border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.label}</span>
                      <StatusBadge label={item.state} value={item.state} />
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
            </article>
          ))}
        </div>
      </section>

      <ReadinessReportSection />
    </>
  );
}

function ReadinessReportSection() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="readiness-report-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Readiness Report</p>
          <h2 id="readiness-report-heading" className="font-heading text-xl font-semibold">
            {shell.readinessReport.title}
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm">{shell.readinessReport.summary}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge label={shell.readinessReport.status} value={shell.readinessReport.status} />
          <span className="text-sm font-medium">{shell.readinessReport.scoreLabel}</span>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="border-border bg-background rounded-xl border p-4">
          <h3 className="font-medium">Top blockers first</h3>
          <div className="mt-3 grid gap-3">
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
        </div>

        <div className="border-border bg-background rounded-xl border p-4">
          <h3 className="font-medium">Evidence and limitations</h3>
          <div className="mt-3 grid gap-3">
            {shell.readinessReport.evidenceRefs.map((evidence) => (
              <article key={evidence.label} className="border-border rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-medium">{evidence.label}</h4>
                  <StatusBadge
                    label={evidence.redacted ? "redacted" : "visible"}
                    value={evidence.redacted ? "partial" : "ready_local"}
                  />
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
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {shell.readinessReport.artifactPreviews.map((artifact) => (
          <article
            key={artifact.artifactId}
            className="border-border bg-background rounded-xl border p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-medium">{artifact.title}</h3>
              <StatusBadge label={artifact.status} value={artifact.status} />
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
    </section>
  );
}

function ArtifactsPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="artifacts-heading"
    >
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">Artifacts and MCP</p>
        <h2 id="artifacts-heading" className="font-heading text-xl font-semibold">
          {shell.artifacts.title}
        </h2>
        <p className="text-muted-foreground max-w-3xl text-sm">{shell.artifacts.description}</p>
        <p className="text-muted-foreground max-w-3xl text-xs">
          {shell.artifacts.metadataOnlyNotice}
        </p>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shell.artifacts.artifactPreviews.map((artifact) => (
          <article
            key={artifact.artifactId}
            className="border-border bg-background rounded-xl border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-medium">{artifact.title}</h3>
                <p className="text-muted-foreground mt-1 text-xs">metadata only</p>
              </div>
              <StatusBadge label={artifact.status} value={artifact.status} />
            </div>
            <dl className="mt-3 grid gap-2 text-sm">
              {artifact.summaryItems.map((item) => (
                <div key={item.label} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd className="break-words text-right font-medium">{item.value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-muted-foreground mt-3 text-xs">{artifact.safetyNote}</p>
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
        ))}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_1fr]">
        <article className="border-border bg-background rounded-xl border p-4">
          <h3 className="font-medium">{shell.artifacts.localMcp.title}</h3>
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
        </article>

        <article className="border-border bg-background rounded-xl border p-4">
          <h3 className="font-medium">{shell.artifacts.hostedMcp.title}</h3>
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
                  <StatusBadge
                    label={gate.ready ? "ready" : "blocked"}
                    value={gate.ready ? "ready_local" : "blocked"}
                  />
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
        </article>
      </div>
    </section>
  );
}

function AnalyticsPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="analytics-heading"
    >
      <h2 id="analytics-heading" className="font-heading text-xl font-semibold">
        {shell.admin.analytics.title}
      </h2>
      <p className="text-muted-foreground mt-2 text-xs">
        Generated: {shell.admin.analytics.generatedAt}
      </p>
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shell.admin.analytics.metricCards.map((metric) => (
          <article key={metric.title} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">{metric.title}</h3>
              <StatusBadge label={metric.status} value={metric.status} />
            </div>
            <p className="text-muted-foreground mt-2 text-xs">{metric.description}</p>
          </article>
        ))}
      </div>
      <div className="mt-5">
        <EmptyState
          title={shell.admin.analytics.emptyState.title}
          description={shell.admin.analytics.emptyState.description}
          action={{
            label: shell.admin.analytics.emptyState.primaryAction.label,
            href: shell.admin.analytics.emptyState.primaryAction.href,
            variant: "outline",
          }}
        />
      </div>
    </section>
  );
}

function AuditPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="audit-heading"
    >
      <h2 id="audit-heading" className="font-heading text-xl font-semibold">
        {shell.admin.audit.title}
      </h2>
      <p className="text-muted-foreground mt-2 text-xs">{shell.admin.audit.filterSummary}</p>
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shell.admin.audit.eventCards.map((event) => (
          <article key={event.id} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">{event.title}</h3>
              <StatusBadge label={event.badge.label} value={event.badge.tone} />
            </div>
            <p className="text-muted-foreground mt-2 text-xs">{event.description}</p>
            <p className="mt-3 text-xs">
              <span className="font-medium">Request ID:</span>{" "}
              <span className="break-all">{event.requestIdLabel}</span>
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              Metadata keys only: {event.metadataKeys.join(", ")}
            </p>
          </article>
        ))}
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
    </section>
  );
}

function SettingsPage() {
  return (
    <section
      className="border-border bg-card mt-6 rounded-2xl border p-6 shadow-sm"
      aria-labelledby="settings-heading"
    >
      <h2 id="settings-heading" className="font-heading text-xl font-semibold">
        {shell.admin.settings.title}
      </h2>
      <p className="text-muted-foreground mt-2 text-sm">{shell.admin.settings.description}</p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {[
          ...shell.admin.settings.workspace,
          ...shell.admin.settings.cliSetup,
          ...shell.admin.settings.authMetadata,
          ...shell.admin.settings.billingLimits,
        ].map((item) => (
          <article key={item.id} className="border-border bg-background rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">{item.label}</h3>
              <StatusBadge label={item.badge.label} value={item.badge.tone} />
            </div>
            <p className="mt-2 text-sm">{item.value}</p>
            <p className="text-muted-foreground mt-1 text-xs">{item.description}</p>
          </article>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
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
    </section>
  );
}
