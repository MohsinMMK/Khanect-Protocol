import { createPreviewShell } from "./preview-shell";

export type ControlShellFixture = ReturnType<typeof createPreviewShell>;
export type ShellRouteFixture = ControlShellFixture["routes"][number];
export type ShellRouteId = ShellRouteFixture["id"];
export type WebsiteFixture = ControlShellFixture["dashboard"]["websiteStates"][number];
export type ScanFixture = ControlShellFixture["scans"]["scanStates"][number];
export type ArtifactFixture = ControlShellFixture["artifacts"];
export type AuditEventFixture = ControlShellFixture["admin"]["audit"]["eventCards"][number];

export type ControlFixtures = {
  shell: ControlShellFixture;
  routes: readonly ShellRouteFixture[];
  websites: readonly WebsiteFixture[];
  scans: readonly ScanFixture[];
  artifacts: ArtifactFixture;
  auditEvents: readonly AuditEventFixture[];
};

const shell = createPreviewShell();

export const controlFixtures: ControlFixtures = {
  shell,
  routes: shell.routes,
  websites: shell.dashboard.websiteStates,
  scans: shell.scans.scanStates,
  artifacts: shell.artifacts,
  auditEvents: shell.admin.audit.eventCards,
};
