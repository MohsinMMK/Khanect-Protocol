export const ID_PREFIXES = {
  user: "usr_",
  project: "proj_",
  website: "web_",
  repository: "repo_",
  workflow: "wf_",
  scan: "scan_",
  scanEvent: "ev_",
  artifact: "art_",
  oauthConnection: "oauth_",
  mcpServer: "mcp_",
  usageEvent: "use_",
  billingAccount: "bill_",
  auditLog: "audit_",
} as const;

export type EntityKind = keyof typeof ID_PREFIXES;
export type IdPrefix = (typeof ID_PREFIXES)[EntityKind];
export type KhanectId<K extends EntityKind = EntityKind> = `${(typeof ID_PREFIXES)[K]}${string}`;

const ID_BODY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,127}$/;

export function isKhanectId<K extends EntityKind>(kind: K, value: unknown): value is KhanectId<K> {
  if (typeof value !== "string") return false;
  const prefix = ID_PREFIXES[kind];
  return value.startsWith(prefix) && ID_BODY_PATTERN.test(value.slice(prefix.length));
}

export function parseKhanectId<K extends EntityKind>(kind: K, value: unknown): KhanectId<K> {
  if (!isKhanectId(kind, value)) {
    throw new Error(`Invalid ${kind} id: expected prefix ${ID_PREFIXES[kind]}`);
  }
  return value;
}

export function createMockId<K extends EntityKind>(kind: K, suffix: string): KhanectId<K> {
  return parseKhanectId(kind, `${ID_PREFIXES[kind]}${suffix}`);
}
