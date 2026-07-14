import { lazy, Suspense } from "react";

import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  RouterProvider,
  createRoute,
  createRootRoute,
  createRouter,
  type RouterHistory,
  useLocation,
} from "@tanstack/react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@khanect/ui/components/breadcrumb";
import { buttonVariants } from "@khanect/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@khanect/ui/components/empty";
import { Toaster } from "sonner";

import { PageFrame, PageIntro } from "./components/page-frame";
import { fetchControlShell, controlQueryKeys } from "./lib/control-api";
import { type ShellRouteId, controlFixtures } from "./lib/fixtures";
import { MockAuthProvider, useMockAuth } from "./lib/mock-auth";
import { createControlQueryClient } from "./lib/query-client";
import { createPreviewShell } from "./lib/preview-shell";

const AppShell = lazy(() =>
  import("./components/shell-foundation").then((module) => ({ default: module.AppShell })),
);
const RoutePage = lazy(() =>
  import("./routes/pages").then((module) => ({ default: module.RoutePage })),
);
const GuidedWorkflowSamplePage = lazy(() =>
  import("./routes/pages").then((module) => ({ default: module.GuidedWorkflowSamplePage })),
);
const WebsiteDetailRoutePage = lazy(() =>
  import("./routes/pages").then((module) => ({ default: module.WebsiteDetailRoutePage })),
);
const ReadinessReportRoutePage = lazy(() =>
  import("./routes/pages").then((module) => ({ default: module.ReadinessReportRoutePage })),
);
const ArtifactMetadataRoutePage = lazy(() =>
  import("./routes/pages").then((module) => ({ default: module.ArtifactMetadataRoutePage })),
);

const shell = createPreviewShell();
const queryClient = createControlQueryClient();

type PreviewShell = ReturnType<typeof createPreviewShell>;
type PreviewRoute = PreviewShell["routes"][number];
type RouteId = PreviewRoute["id"];

type PageHeaderModel = {
  eyebrow: string;
  title: string;
  subtitle: string;
  action: {
    label: string;
    href?: string;
    disabled?: boolean;
    variant?: "primary" | "outline" | "secondary" | "ghost" | "destructive" | "link";
  };
};

export function resolveShellRouteId(pathname: string, routes = shell.routes): RouteId {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const exactRoute = routes.find((route) => route.href === normalizedPath);

  if (exactRoute) {
    return exactRoute.id;
  }

  const parentRoute = routes
    .filter((route) => route.href !== "/")
    .find((route) => normalizedPath.startsWith(`${route.href}/`));

  return parentRoute?.id ?? "dashboard";
}

function routeById(routeId: RouteId): PreviewRoute {
  return shell.routes.find((route) => route.id === routeId) ?? shell.routes[0]!;
}

function headerForRoute(routeId: RouteId): PageHeaderModel {
  const route = routeById(routeId);

  if (routeId === "dashboard") {
    return {
      eyebrow: "Product path · website to checked output",
      title: shell.dashboard.title,
      subtitle: shell.dashboard.subtitle,
      action: {
        label: shell.header.primaryAction.label,
        href: shell.header.primaryAction.href,
        variant: "primary",
      },
    };
  }

  const defaultAction = {
    label: route.emptyState.primaryActionLabel,
    href: route.href,
    variant: "outline" as const,
  };

  const actions: Partial<Record<RouteId, PageHeaderModel["action"]>> = {
    websites: {
      label: shell.dashboard.websitesEmptyState.action.label,
      href: shell.dashboard.websitesEmptyState.action.href,
      variant: "primary",
    },
    workflows: {
      label: shell.workflowIntake.reviewSummary.nextAction.label,
      href: shell.workflowIntake.reviewSummary.nextAction.href,
      disabled: shell.workflowIntake.reviewSummary.nextAction.disabled,
      variant: "primary",
    },
    scans: {
      label: "View outputs",
      href: "/artifacts",
      variant: "primary",
    },
    artifacts: {
      label: "Back to dashboard",
      href: "/",
      variant: "outline",
    },
    analytics: {
      label: route.emptyState.primaryActionLabel,
      href: "/scans",
      variant: "outline",
    },
    audit: {
      label:
        shell.admin.audit.emptyState?.primaryAction.label ?? route.emptyState.primaryActionLabel,
      href: shell.admin.audit.emptyState?.primaryAction.href ?? route.href,
      variant: "outline",
    },
    settings: {
      label: shell.admin.settings.nextAction.action.label,
      href: shell.admin.settings.nextAction.action.href,
      variant: "outline",
    },
  };

  return {
    eyebrow:
      route.id === "analytics" || route.id === "audit" || route.id === "settings"
        ? "Admin area"
        : "Product step",
    title: route.label,
    subtitle: route.responsibility,
    action: actions[routeId] ?? defaultAction,
  };
}

function PageBreadcrumbs({
  activeRoute,
  currentLabel,
}: {
  activeRoute: RouteId;
  currentLabel?: string;
}) {
  const route = routeById(activeRoute);
  const isDashboard = activeRoute === "dashboard";
  const hasCurrentLabel = Boolean(currentLabel && currentLabel !== route.label);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {isDashboard && !hasCurrentLabel ? (
            <BreadcrumbPage>Dashboard</BreadcrumbPage>
          ) : (
            <BreadcrumbLink render={<Link to="/" />}>Dashboard</BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {!isDashboard ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {hasCurrentLabel ? (
                <BreadcrumbLink render={<Link to={route.href} />}>{route.label}</BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{route.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </>
        ) : null}
        {hasCurrentLabel ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{currentLabel}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function LoadingState() {
  return <p className="text-muted-foreground p-6 text-sm">Loading mock-safe control data…</p>;
}

function ErrorState() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Preview data unavailable</EmptyTitle>
        <EmptyDescription>
          Typed fixture adapters failed to resolve. No backend or external network call was
          attempted.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function useControlShellQuery() {
  return useQuery({
    queryKey: controlQueryKeys.shell(),
    queryFn: fetchControlShell,
    initialData: controlFixtures.shell,
  });
}

function ShellLayout() {
  const location = useLocation();
  const { data, isError, isLoading } = useControlShellQuery();
  const activeRoute = resolveShellRouteId(location.pathname, data.routes);

  return (
    <Suspense fallback={<LoadingState />}>
      <AppShell
        environmentLabel={data.header.environmentLabel}
        workspaceName={data.header.workspaceName}
        productName="Khanect Protocol"
        routes={data.routes}
        activeRoute={activeRoute}
      >
        {isLoading ? <LoadingState /> : null}
        {isError ? <ErrorState /> : <Outlet />}
      </AppShell>
    </Suspense>
  );
}

function LazyRouteFallback() {
  return <p className="text-muted-foreground p-6 text-sm">Loading route…</p>;
}

function TopLevelRoutePage({ routeId }: { routeId: ShellRouteId }) {
  return (
    <PageFrame>
      <PageBreadcrumbs activeRoute={routeId} />
      <Suspense fallback={<LazyRouteFallback />}>
        <RoutePage routeId={routeId} />
      </Suspense>
    </PageFrame>
  );
}

function PlaceholderRoutePage({
  activeRoute,
  title,
}: {
  activeRoute: ShellRouteId;
  title: string;
}) {
  const auth = useMockAuth();
  const header = headerForRoute(activeRoute);

  return (
    <PageFrame>
      <PageBreadcrumbs activeRoute={activeRoute} currentLabel={title} />
      <PageIntro
        title={title}
        description={`${header.title} is ready for real data when its endpoint lands.`}
        action={
          <Link to={routeById(activeRoute).href} className={buttonVariants({ variant: "outline" })}>
            Back to section
          </Link>
        }
      />
      <Empty className="min-h-[calc(100svh-14rem)] justify-center rounded-2xl border border-border/60 bg-muted/20">
        <EmptyHeader>
          <EmptyTitle>Preview route</EmptyTitle>
          <EmptyDescription>
            Signed in as {auth.user.name} for {auth.workspace.name}. No backend call runs here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </PageFrame>
  );
}

function WebsiteDetailRoute() {
  const location = useLocation();
  const websiteId = location.pathname.split("/").filter(Boolean).at(-1) ?? "";

  return (
    <PageFrame>
      <PageBreadcrumbs activeRoute="websites" currentLabel="Website detail" />
      <Suspense fallback={<LazyRouteFallback />}>
        <WebsiteDetailRoutePage websiteId={websiteId} />
      </Suspense>
    </PageFrame>
  );
}

function ArtifactDetailRoute() {
  const location = useLocation();
  const artifactId = location.pathname.split("/").filter(Boolean).at(-1) ?? "";

  return (
    <PageFrame>
      <PageBreadcrumbs activeRoute="artifacts" currentLabel="Artifact metadata" />
      <Suspense fallback={<LazyRouteFallback />}>
        <ArtifactMetadataRoutePage artifactId={artifactId} />
      </Suspense>
    </PageFrame>
  );
}

function ReadinessReportRoute() {
  return (
    <PageFrame>
      <PageBreadcrumbs activeRoute="scans" currentLabel="Readiness report" />
      <Suspense fallback={<LazyRouteFallback />}>
        <ReadinessReportRoutePage />
      </Suspense>
    </PageFrame>
  );
}

const rootRoute = createRootRoute({ component: ShellLayout });

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <TopLevelRoutePage routeId="dashboard" />,
});

const websitesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "websites",
  component: () => <TopLevelRoutePage routeId="websites" />,
});

const workflowsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "workflows",
  component: () => <TopLevelRoutePage routeId="workflows" />,
});

const scansRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "scans",
  component: () => <TopLevelRoutePage routeId="scans" />,
});

const artifactsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "artifacts",
  component: () => <TopLevelRoutePage routeId="artifacts" />,
});

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "analytics",
  component: () => <TopLevelRoutePage routeId="analytics" />,
});

const auditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "audit",
  component: () => <TopLevelRoutePage routeId="audit" />,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "settings",
  component: () => <TopLevelRoutePage routeId="settings" />,
});

const fallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "$",
  component: () => <TopLevelRoutePage routeId="dashboard" />,
});

const placeholderRoutes = [
  createRoute({
    getParentRoute: () => rootRoute,
    path: "login",
    component: () => <PlaceholderRoutePage activeRoute="settings" title="Mock login" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "websites/new",
    component: () => <PlaceholderRoutePage activeRoute="websites" title="Connect website" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "websites/$websiteId",
    component: WebsiteDetailRoute,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "websites/$websiteId/edit",
    component: () => <PlaceholderRoutePage activeRoute="websites" title="Edit website" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "workflows/new",
    component: () => (
      <PageFrame>
        <PageBreadcrumbs activeRoute="workflows" currentLabel="Try sample workflow" />
        <Suspense fallback={<LazyRouteFallback />}>
          <GuidedWorkflowSamplePage />
        </Suspense>
      </PageFrame>
    ),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "workflows/$workflowId",
    component: () => <PlaceholderRoutePage activeRoute="workflows" title="Workflow detail" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "workflows/$workflowId/edit",
    component: () => <PlaceholderRoutePage activeRoute="workflows" title="Edit workflow" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "scans/new",
    component: () => <PlaceholderRoutePage activeRoute="scans" title="Create scan" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "scans/$scanId",
    component: () => <PlaceholderRoutePage activeRoute="scans" title="Scan detail" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "scans/$scanId/report",
    component: ReadinessReportRoute,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "scans/$scanId/report/blockers/$blockerIndex",
    component: () => <PlaceholderRoutePage activeRoute="scans" title="Report blocker" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "artifacts/$artifactId",
    component: ArtifactDetailRoute,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "artifacts/$artifactId/download",
    component: () => <PlaceholderRoutePage activeRoute="artifacts" title="Artifact download" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "analytics/events",
    component: () => <PlaceholderRoutePage activeRoute="analytics" title="Usage events" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "audit/$eventId",
    component: () => <PlaceholderRoutePage activeRoute="audit" title="Audit event" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "settings/setup",
    component: () => <PlaceholderRoutePage activeRoute="settings" title="Local setup" />,
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "settings/hosted-mcp",
    component: () => <PlaceholderRoutePage activeRoute="settings" title="Hosted MCP" />,
  }),
];

export const routeTree = rootRoute.addChildren([
  dashboardRoute,
  websitesRoute,
  workflowsRoute,
  scansRoute,
  artifactsRoute,
  analyticsRoute,
  auditRoute,
  settingsRoute,
  ...placeholderRoutes,
  fallbackRoute,
]);

export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    ...(history ? { history } : {}),
  });
}

export const router = createAppRouter();

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MockAuthProvider>
        <RouterProvider router={router} />
        <Toaster richColors position="bottom-right" />
      </MockAuthProvider>
    </QueryClientProvider>
  );
}
