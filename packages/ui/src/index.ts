export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

export type ComponentSize = "sm" | "md" | "lg";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive" | "link";

export type ButtonComponentVariant =
  | "default"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "link";

export const UI_DESCRIPTOR = {
  name: "@khanect/ui",
  summary: "shadcn monorepo UI package with semantic token contracts",
  layer: "frontend package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export const designTokens = {
  color: {
    background: "var(--background)",
    foreground: "var(--foreground)",
    card: "var(--card)",
    cardForeground: "var(--card-foreground)",
    primary: "var(--primary)",
    primaryForeground: "var(--primary-foreground)",
    secondary: "var(--secondary)",
    secondaryForeground: "var(--secondary-foreground)",
    muted: "var(--muted)",
    mutedForeground: "var(--muted-foreground)",
    destructive: "var(--destructive)",
    destructiveForeground: "var(--destructive-foreground)",
    border: "var(--border)",
    input: "var(--input)",
    ring: "var(--ring)",
  },
  radius: {
    sm: "var(--radius-sm)",
    md: "var(--radius-md)",
    lg: "var(--radius-lg)",
    xl: "var(--radius-xl)",
    hero: "var(--radius-2xl)",
  },
  spacing: {
    buttonGap: "0.5rem",
    fieldGap: "0.75rem",
    panelPadding: "1rem",
    sectionGap: "1.5rem",
    pageGap: "2rem",
    heroGap: "4rem",
  },
  typography: {
    body: "font-sans",
    heading: "font-heading",
    code: "font-mono",
  },
} as const;

export const statusToneClasses: Record<StatusTone, string> = {
  neutral: "border-border bg-muted text-muted-foreground",
  success: "border-primary/30 bg-primary/10 text-primary",
  warning: "border-ring/30 bg-muted text-foreground",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground",
};

export const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  link: "text-primary underline-offset-4 hover:underline",
};

export const actionToButtonVariant: Record<ButtonVariant, ButtonComponentVariant> = {
  primary: "default",
  secondary: "secondary",
  outline: "outline",
  ghost: "ghost",
  destructive: "destructive",
  link: "link",
};

export function mapActionVariantToButtonVariant(variant: ButtonVariant): ButtonComponentVariant {
  return actionToButtonVariant[variant];
}

export interface ActionViewModel {
  label: string;
  href?: string | undefined;
  variant: ButtonVariant;
  disabled?: boolean | undefined;
  ariaLabel: string;
}

export interface BadgeViewModel {
  label: string;
  tone: StatusTone;
  className: string;
  ariaLabel: string;
}

export interface CardViewModel {
  title: string;
  description?: string | undefined;
  tone: StatusTone;
  className: string;
  actions: readonly ActionViewModel[];
}

export interface EmptyStateViewModel {
  title: string;
  description: string;
  primaryAction: ActionViewModel;
  secondaryAction?: ActionViewModel | undefined;
  iconLabel: string;
}

export type KhanectDescriptor = typeof UI_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return UI_DESCRIPTOR;
}

export function statusToneFor(value: string): StatusTone {
  if (
    [
      "connected",
      "scan_ready",
      "ready_local",
      "ready_hosted",
      "completed",
      "active",
      "passed",
      "available",
    ].includes(value)
  ) {
    return "success";
  }

  if (["needs_setup", "queued", "running", "draft", "pending", "partial"].includes(value)) {
    return "warning";
  }

  if (["blocked", "failed", "cancelled", "disabled", "expired", "deleted"].includes(value)) {
    return "danger";
  }

  return "neutral";
}

export function createBadge(label: string, value: string, ariaContext = label): BadgeViewModel {
  const tone = statusToneFor(value);

  return {
    label,
    tone,
    className: statusToneClasses[tone],
    ariaLabel: `${ariaContext}: ${label}`,
  };
}

export function createAction(
  label: string,
  variant: ButtonVariant,
  href?: string,
  disabled = false,
): ActionViewModel {
  return {
    label,
    href,
    variant,
    disabled,
    ariaLabel: disabled ? `${label} unavailable` : label,
  };
}

export function createCard(options: {
  title: string;
  description?: string;
  status?: string;
  actions?: readonly ActionViewModel[];
}): CardViewModel {
  const tone = options.status ? statusToneFor(options.status) : "neutral";

  return {
    title: options.title,
    description: options.description,
    tone,
    className: `rounded-xl border ${statusToneClasses[tone]} p-4 shadow-sm`,
    actions: options.actions ?? [],
  };
}

export function createEmptyState(options: {
  title: string;
  description: string;
  primaryAction: ActionViewModel;
  secondaryAction?: ActionViewModel;
  iconLabel?: string;
}): EmptyStateViewModel {
  return {
    title: options.title,
    description: options.description,
    primaryAction: options.primaryAction,
    secondaryAction: options.secondaryAction,
    iconLabel: options.iconLabel ?? "Empty state illustration",
  };
}

export { Button, buttonVariants } from "./components/button";
export { cn } from "./lib/utils";
