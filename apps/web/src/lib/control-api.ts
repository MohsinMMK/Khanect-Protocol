import { controlFixtures, type ControlFixtures, type ControlShellFixture } from "./fixtures";

async function fixtureResponse<T>(value: T): Promise<T> {
  return structuredClone(value);
}

export async function fetchControlFixtures(): Promise<ControlFixtures> {
  return fixtureResponse(controlFixtures);
}

export async function fetchControlShell(): Promise<ControlShellFixture> {
  return fixtureResponse(controlFixtures.shell);
}

export async function fetchWebsites() {
  return fixtureResponse(controlFixtures.websites);
}

export async function fetchScans() {
  return fixtureResponse(controlFixtures.scans);
}

export async function fetchAuditEvents() {
  return fixtureResponse(controlFixtures.auditEvents);
}

export const controlQueryKeys = {
  all: ["control"] as const,
  shell: () => [...controlQueryKeys.all, "shell"] as const,
  fixtures: () => [...controlQueryKeys.all, "fixtures"] as const,
  websites: () => [...controlQueryKeys.all, "websites"] as const,
  scans: () => [...controlQueryKeys.all, "scans"] as const,
  auditEvents: () => [...controlQueryKeys.all, "audit-events"] as const,
};
