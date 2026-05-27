import type { ReactNode } from "react";

import { mapActionVariantToButtonVariant, statusToneFor, type ButtonVariant } from "@khanect/ui";
import { Button, buttonVariants } from "@khanect/ui/components/button";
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
  action: ShellAction;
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

export function AppShell({
  environmentLabel,
  workspaceName,
  productName,
  routes,
  activeRoute,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <a
        href="#main-content"
        className="bg-background text-foreground ring-ring sr-only rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:ring-2 focus:outline-none"
      >
        Skip to main content
      </a>
      <div className="grid min-h-svh grid-cols-1 lg:grid-cols-[18rem_1fr]">
        <aside
          className="border-border bg-sidebar text-sidebar-foreground border-b p-6 lg:border-r lg:border-b-0"
          aria-label="Workspace navigation"
        >
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">{environmentLabel}</p>
            <p className="font-heading text-2xl font-semibold">{productName}</p>
            <p className="text-muted-foreground text-sm">{workspaceName}</p>
          </div>
          <SidebarNav routes={routes} activeRoute={activeRoute} />
        </aside>

        <main id="main-content" className="min-w-0 p-6 lg:p-10" aria-labelledby="page-title">
          {children}
        </main>
      </div>
    </div>
  );
}

export function SidebarNav({ routes, activeRoute }: Pick<AppShellProps, "routes" | "activeRoute">) {
  return (
    <nav className="mt-8 grid gap-2" aria-label="Workspace">
      {routes.map((route) => {
        const isActive = route.id === activeRoute;

        return (
          <a
            key={route.id}
            href={route.href}
            className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-lg px-3 py-2 text-sm motion-safe:transition-colors data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
            data-active={isActive}
            aria-current={isActive ? "page" : undefined}
            aria-label={`${route.label} route`}
          >
            <span className="font-medium">{route.label}</span>
            <span className="text-muted-foreground block text-xs">{route.description}</span>
          </a>
        );
      })}
    </nav>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="border-border bg-card text-card-foreground rounded-2xl border p-6 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <p className="text-muted-foreground text-sm">{eyebrow}</p>
          <h1 id="page-title" className="font-heading text-3xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground max-w-2xl">{subtitle}</p>
        </div>
        <ActionControl action={action} />
      </div>
    </header>
  );
}

export function ActionControl({ action }: { action: ShellAction }) {
  const variant = mapActionVariantToButtonVariant(action.variant ?? "primary");
  const ariaLabel = action.ariaLabel ?? action.label;

  if (action.href && !action.disabled) {
    return (
      <a href={action.href} aria-label={ariaLabel} className={buttonVariants({ variant })}>
        {action.label}
      </a>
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
    <article className="border-border bg-card rounded-xl border p-4 shadow-sm">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="font-heading mt-2 text-2xl font-semibold">{value}</p>
      <StatusBadge label={badge} value={badge} className="mt-3" />
    </article>
  );
}

export function StatusBadge({ label, value = label, ariaLabel, className }: StatusBadgeProps) {
  const tone = statusToneFor(value);

  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2.5 py-1 text-xs",
        statusToneClassNames[tone],
        className,
      )}
      aria-label={ariaLabel ?? `Status: ${label}`}
    >
      {label}
    </span>
  );
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="border-border bg-muted/40 rounded-xl border border-dashed p-4">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground mt-2 text-sm">{description}</p>
      {action ? (
        <div className="mt-4">
          <ActionControl action={action} />
        </div>
      ) : null}
    </div>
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
