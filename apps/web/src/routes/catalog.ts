import { createPreviewShell } from "../lib/preview-shell";

const previewShell = createPreviewShell();

export type TopLevelRouteId = (typeof previewShell.routes)[number]["id"];

export type AppRouteCatalogEntry = {
  id: string;
  path: string;
  label: string;
  parentId?: TopLevelRouteId;
  topLevel: boolean;
};

export const topLevelRouteIds = previewShell.routes.map((route) => route.id) as TopLevelRouteId[];

export const appRouteCatalog = [
  ...previewShell.routes.map((route) => ({
    id: route.id,
    path: route.href,
    label: route.label,
    parentId: route.id,
    topLevel: true,
  })),
  { id: "login", path: "/login", label: "Mock login", topLevel: false },
  {
    id: "websites.create",
    path: "/websites/new",
    label: "Connect website",
    parentId: "websites",
    topLevel: false,
  },
  {
    id: "websites.detail",
    path: "/websites/$websiteId",
    label: "Website detail",
    parentId: "websites",
    topLevel: false,
  },
  {
    id: "websites.edit",
    path: "/websites/$websiteId/edit",
    label: "Edit website",
    parentId: "websites",
    topLevel: false,
  },
  {
    id: "workflows.create",
    path: "/workflows/new",
    label: "Create workflow",
    parentId: "workflows",
    topLevel: false,
  },
  {
    id: "workflows.detail",
    path: "/workflows/$workflowId",
    label: "Workflow detail",
    parentId: "workflows",
    topLevel: false,
  },
  {
    id: "workflows.edit",
    path: "/workflows/$workflowId/edit",
    label: "Edit workflow",
    parentId: "workflows",
    topLevel: false,
  },
  {
    id: "scans.create",
    path: "/scans/new",
    label: "Create scan",
    parentId: "scans",
    topLevel: false,
  },
  {
    id: "scans.detail",
    path: "/scans/$scanId",
    label: "Scan detail",
    parentId: "scans",
    topLevel: false,
  },
  {
    id: "scans.report",
    path: "/scans/$scanId/report",
    label: "Readiness report",
    parentId: "scans",
    topLevel: false,
  },
  {
    id: "scans.report.blocker",
    path: "/scans/$scanId/report/blockers/$blockerIndex",
    label: "Report blocker",
    parentId: "scans",
    topLevel: false,
  },
  {
    id: "artifacts.detail",
    path: "/artifacts/$artifactId",
    label: "Artifact detail",
    parentId: "artifacts",
    topLevel: false,
  },
  {
    id: "artifacts.download",
    path: "/artifacts/$artifactId/download",
    label: "Artifact download",
    parentId: "artifacts",
    topLevel: false,
  },
  {
    id: "analytics.events",
    path: "/analytics/events",
    label: "Usage events",
    parentId: "analytics",
    topLevel: false,
  },
  {
    id: "audit.detail",
    path: "/audit/$eventId",
    label: "Audit event",
    parentId: "audit",
    topLevel: false,
  },
  {
    id: "settings.setup",
    path: "/settings/setup",
    label: "Local setup",
    parentId: "settings",
    topLevel: false,
  },
  {
    id: "settings.hostedMcp",
    path: "/settings/hosted-mcp",
    label: "Hosted MCP",
    parentId: "settings",
    topLevel: false,
  },
] as const satisfies readonly AppRouteCatalogEntry[];

export const topLevelRouteCatalog = appRouteCatalog.filter((route) => route.topLevel);

export function routeCatalogEntryForPath(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";

  return appRouteCatalog.find((route) => route.path === normalizedPath);
}
