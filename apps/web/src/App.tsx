import { AppShell, PageHeader } from "./components/shell-foundation";
import { createPreviewShell } from "./lib/preview-shell";
import { RoutePage } from "./routes/pages";

const shell = createPreviewShell();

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

function currentRouteId(): RouteId {
  if (typeof window === "undefined") {
    return "dashboard";
  }

  return resolveShellRouteId(window.location.pathname);
}

function routeById(routeId: RouteId): PreviewRoute {
  return shell.routes.find((route) => route.id === routeId) ?? shell.routes[0]!;
}

function headerForRoute(routeId: RouteId): PageHeaderModel {
  const route = routeById(routeId);

  if (routeId === "dashboard") {
    return {
      eyebrow: "Mock-safe local preview · no external services required",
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
      label: shell.scans.scanStates[0]?.nextAction.label ?? route.emptyState.primaryActionLabel,
      href: shell.scans.scanStates[0]?.nextAction.href ?? route.href,
      variant: "primary",
    },
    artifacts: {
      label: shell.artifacts.localMcp.nextAction.label,
      href: shell.artifacts.localMcp.nextAction.href,
      disabled: shell.artifacts.localMcp.nextAction.disabled,
      variant: "outline",
    },
    analytics: {
      label: shell.admin.analytics.emptyState.primaryAction.label,
      href: shell.admin.analytics.emptyState.primaryAction.href,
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
    eyebrow: `${route.label} · mock-safe route page`,
    title: route.label,
    subtitle: route.responsibility,
    action: actions[routeId] ?? defaultAction,
  };
}

export function App() {
  const activeRoute = currentRouteId();
  const header = headerForRoute(activeRoute);

  return (
    <AppShell
      environmentLabel={shell.header.environmentLabel}
      workspaceName={shell.header.workspaceName}
      productName="Khanect Protocol"
      routes={shell.routes}
      activeRoute={activeRoute}
    >
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        subtitle={header.subtitle}
        action={header.action}
      />
      <RoutePage routeId={activeRoute} />
    </AppShell>
  );
}
