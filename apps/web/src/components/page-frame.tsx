import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";
import { Tabs, TabsList, TabsTrigger } from "@khanect/ui/components/tabs";
import { cn } from "@khanect/ui/lib/utils";

export const PAGE_MAX_WIDTH_CLASS = "max-w-[90rem]";

interface PageFrameProps {
  children: ReactNode;
  className?: string;
}

interface PageIntroProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

interface PageSectionProps {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}

interface PageTabsNavItem {
  id: string;
  label: string;
  href: string;
}

export function PageFrame({ children, className }: PageFrameProps) {
  return (
    <div className={cn("mx-auto grid w-full gap-6", PAGE_MAX_WIDTH_CLASS, className)}>
      {children}
    </div>
  );
}

export function PageIntro({ title, description, action }: PageIntroProps) {
  return (
    <header className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center gap-2">
          <h1
            id="page-title"
            className="font-heading text-3xl font-semibold tracking-tight md:text-4xl"
          >
            {title}
          </h1>
        </div>
        {description ? (
          <p className="text-muted-foreground max-w-3xl text-sm">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex justify-start md:justify-end">{action}</div> : null}
    </header>
  );
}

export function PageTabsNav({ items, activeId }: { items: PageTabsNavItem[]; activeId: string }) {
  return (
    <Tabs value={activeId} className="min-w-0">
      <TabsList variant="line" aria-label="Workspace pages" className="max-w-full overflow-x-auto">
        {items.map((item) => (
          <TabsTrigger key={item.id} value={item.id} render={<Link to={item.href} />}>
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function PageBody({ children, className }: PageFrameProps) {
  return <div className={cn("grid gap-6 pb-10", className)}>{children}</div>;
}

export function PageGrid({ children, className }: PageFrameProps) {
  return <div className={cn("grid gap-6 lg:grid-cols-12", className)}>{children}</div>;
}

export function PageSection({ children, className, labelledBy }: PageSectionProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn("rounded-2xl border border-border/60 bg-muted/20 p-5 shadow-sm", className)}
    >
      {children}
    </section>
  );
}

export function SectionHeader({ children, className }: PageFrameProps) {
  return (
    <div className={cn("grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start", className)}>
      {children}
    </div>
  );
}

export function SectionCopy({
  eyebrow,
  title,
  description,
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  id?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {eyebrow ? <p className="text-muted-foreground text-sm">{eyebrow}</p> : null}
      <h2 id={id} className="font-heading text-xl font-semibold">
        {title}
      </h2>
      {description ? (
        <p className="text-muted-foreground max-w-3xl text-sm">{description}</p>
      ) : null}
    </div>
  );
}

export function PageToolbar({ children, className }: PageFrameProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2 md:justify-end", className)}>
      {children}
    </div>
  );
}

export const SectionToolbar = PageToolbar;
