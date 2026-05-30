import type { CSSProperties, ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import {
  AnalyticsUpIcon,
  Audit01Icon,
  DashboardSquare03Icon,
  FileCodeIcon,
  Globe02Icon,
  ScanIcon,
  Settings02Icon,
  WorkflowSquare06Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { mapActionVariantToButtonVariant, statusToneFor, type ButtonVariant } from "@khanect/ui";
import { PAGE_MAX_WIDTH_CLASS } from "./page-frame";

import { Badge } from "@khanect/ui/components/badge";
import { Button, buttonVariants } from "@khanect/ui/components/button";
import { Card, CardContent } from "@khanect/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@khanect/ui/components/empty";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@khanect/ui/components/sidebar";
import { TooltipProvider } from "@khanect/ui/components/tooltip";
import { cn } from "@khanect/ui/lib/utils";

interface ShellAction {
  label: string;
  href?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  ariaLabel?: string;
}

interface ShellRoute {
  id: string;
  label: string;
  href: string;
  description: string;
}

const sidebarRouteGroups = [
  { label: "Start", routeIds: ["dashboard", "websites", "workflows"] },
  { label: "Build", routeIds: ["scans", "artifacts"] },
  { label: "Admin", routeIds: ["analytics", "audit", "settings"] },
] as const;

interface AppShellProps {
  environmentLabel: string;
  workspaceName: string;
  productName: string;
  routes: readonly ShellRoute[];
  activeRoute: string;
  children: ReactNode;
}

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ShellAction;
}

interface MetricCardProps {
  label: string;
  value: string;
  badge: string;
}

interface StatusBadgeProps {
  label: string;
  value?: string;
  ariaLabel?: string;
  className?: string;
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ShellAction;
}

interface ConfirmationActionModel {
  actionLabel: string;
  consequence: string;
  confirmLabel: string;
  cancelLabel: string;
  requiresExactConfirmation: boolean;
}

const statusToneClassNames = {
  neutral: "border-border bg-muted text-muted-foreground",
  success: "border-primary/30 bg-primary/10 text-primary",
  warning: "border-ring/30 bg-muted text-foreground",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground",
} as const;

const sidebarRouteIcons: Record<string, IconSvgElement> = {
  dashboard: DashboardSquare03Icon,
  websites: Globe02Icon,
  workflows: WorkflowSquare06Icon,
  scans: ScanIcon,
  artifacts: FileCodeIcon,
  analytics: AnalyticsUpIcon,
  audit: Audit01Icon,
  settings: Settings02Icon,
};

function KpLogoIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label="KP"
      className="size-9 shrink-0 rounded-xl shadow-sm ring-1 ring-sidebar-border group-data-[collapsible=icon]:size-8"
    >
      <rect width="48" height="48" rx="14" className="fill-sidebar-primary" />
      <path
        d="M14 14v20M14 24l9-10M14 24l10 10"
        className="stroke-sidebar-primary-foreground"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M30 14v20M30 14h5a6 6 0 0 1 0 12h-5"
        className="stroke-sidebar-primary-foreground"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function AppShell({
  environmentLabel,
  workspaceName,
  productName,
  routes,
  activeRoute,
  children,
}: AppShellProps) {
  return (
    <SidebarProvider
      defaultOpen={true}
      style={
        {
          "--sidebar-width": "18rem",
        } as CSSProperties
      }
    >
      <a
        href="#main-content"
        className="bg-background text-foreground ring-ring sr-only rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:ring-2 focus:outline-none"
      >
        Skip to main content
      </a>
      <TooltipProvider>
        <Sidebar aria-label="Workspace navigation" collapsible="icon">
          <SidebarHeader className="p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
            <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
              <KpLogoIcon />
              <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
                <p className="text-muted-foreground text-sm">{environmentLabel}</p>
                <p className="font-heading text-2xl font-semibold">{productName}</p>
                <p className="text-muted-foreground text-sm">{workspaceName}</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarNav routes={routes} activeRoute={activeRoute} />
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
      </TooltipProvider>

      <SidebarInset id="main-content" className="min-w-0 p-4 lg:p-6" aria-labelledby="page-title">
        <div className={`mx-auto grid w-full gap-4 ${PAGE_MAX_WIDTH_CLASS}`}>
          <div className="flex items-center">
            <SidebarTrigger aria-label="Toggle workspace navigation" />
          </div>
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function SidebarNav({ routes, activeRoute }: Pick<AppShellProps, "routes" | "activeRoute">) {
  const routeById = new Map(routes.map((route) => [route.id, route]));

  return (
    <nav aria-label="Workspace">
      {sidebarRouteGroups.map((group) => {
        const groupRoutes = group.routeIds.flatMap((routeId) => {
          const route = routeById.get(routeId);
          return route ? [route] : [];
        });

        return (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupRoutes.map((route) => {
                  const isActive = route.id === activeRoute;
                  const routeIcon = sidebarRouteIcons[route.id] ?? DashboardSquare03Icon;

                  return (
                    <SidebarMenuItem key={route.id}>
                      <SidebarMenuButton
                        render={<Link to={route.href} />}
                        isActive={isActive}
                        aria-current={isActive ? "page" : undefined}
                        aria-label={`${route.label} route`}
                        tooltip={route.label}
                        className="motion-safe:transition-colors"
                      >
                        <HugeiconsIcon icon={routeIcon} strokeWidth={2} aria-hidden="true" />
                        <span>{route.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
      })}
    </nav>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="sr-only">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="text-muted-foreground text-xs">{eyebrow}</p>
          <h1 id="page-title" className="font-heading text-3xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-sm">{subtitle}</p>
        </div>
        {action ? <ActionControl action={action} /> : null}
      </div>
    </header>
  );
}

export function ActionControl({ action }: { action: ShellAction }) {
  const variant = mapActionVariantToButtonVariant(action.variant ?? "primary");
  const ariaLabel = action.ariaLabel ?? action.label;

  if (action.href && !action.disabled) {
    return (
      <Link to={action.href} aria-label={ariaLabel} className={buttonVariants({ variant })}>
        {action.label}
      </Link>
    );
  }

  return (
    <Button variant={variant} disabled={action.disabled} aria-label={ariaLabel}>
      {action.label}
    </Button>
  );
}

export function MetricCard({ label, value, badge }: MetricCardProps) {
  return (
    <Card>
      <CardContent>
        <p className="text-muted-foreground text-sm">{label}</p>
        <p className="font-heading mt-2 text-2xl font-semibold">{value}</p>
        <StatusBadge label={badge} value={badge} className="mt-3" />
      </CardContent>
    </Card>
  );
}

export function StatusBadge({ label, value = label, ariaLabel, className }: StatusBadgeProps) {
  const tone = statusToneFor(value);

  return (
    <Badge
      variant={tone === "danger" ? "destructive" : tone === "neutral" ? "outline" : "secondary"}
      className={cn(statusToneClassNames[tone], className)}
      aria-label={ariaLabel ?? `Status: ${label}`}
    >
      {label}
    </Badge>
  );
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action ? (
        <EmptyContent>
          <ActionControl action={action} />
        </EmptyContent>
      ) : null}
    </Empty>
  );
}

export function createConfirmationActionModel(options: {
  actionLabel: string;
  consequence: string;
  confirmLabel?: string;
  cancelLabel?: string;
}): ConfirmationActionModel {
  return {
    actionLabel: options.actionLabel,
    consequence: options.consequence,
    confirmLabel: options.confirmLabel ?? options.actionLabel,
    cancelLabel: options.cancelLabel ?? "Cancel",
    requiresExactConfirmation: true,
  };
}
