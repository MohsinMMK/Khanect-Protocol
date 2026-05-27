import {
  cloneEntity,
  validateEntity,
  type EntityMap,
  type EntityTable,
  type KhanectId,
} from "@khanect/shared";

export interface TenantContext {
  ownerUserId: KhanectId<"user">;
  projectId?: KhanectId<"project">;
}

export interface ListOptions<T extends EntityTable> {
  filter?: Partial<EntityMap[T]>;
}

export class TenantAccessError extends Error {
  constructor(message = "Tenant boundary violation") {
    super(message);
    this.name = "TenantAccessError";
  }
}

const TABLES: EntityTable[] = [
  "users",
  "projects",
  "websites",
  "repositories",
  "workflows",
  "scans",
  "scan_events",
  "artifacts",
  "oauth_connections",
  "mcp_servers",
  "usage_events",
  "billing_accounts",
  "audit_logs",
];

export class InMemoryKhanectStore {
  #tables: { [T in EntityTable]: Map<string, EntityMap[T]> };

  constructor(seed?: Partial<{ [T in EntityTable]: EntityMap[T][] }>) {
    this.#tables = Object.fromEntries(TABLES.map((table) => [table, new Map()])) as {
      [T in EntityTable]: Map<string, EntityMap[T]>;
    };

    for (const table of TABLES) {
      for (const record of seed?.[table] ?? []) {
        this.upsertUnchecked(table, record as EntityMap[typeof table]);
      }
    }
  }

  create<T extends EntityTable>(
    context: TenantContext,
    table: T,
    record: EntityMap[T],
  ): EntityMap[T] {
    const validated = validateEntity(table, record);
    this.assertVisible(context, validated as VisibilityRecord);
    this.table(table).set(validated.id, cloneEntity(table, validated));
    return cloneEntity(table, validated);
  }

  update<T extends EntityTable>(
    context: TenantContext,
    table: T,
    id: EntityMap[T]["id"],
    patch: Partial<EntityMap[T]>,
  ): EntityMap[T] {
    const existing = this.get(context, table, id);
    if (!existing) throw new TenantAccessError(`${table} record unavailable for tenant`);
    const next = validateEntity(table, { ...existing, ...patch, id: existing.id });
    this.assertVisible(context, next as VisibilityRecord);
    this.table(table).set(String(id), cloneEntity(table, next));
    return cloneEntity(table, next);
  }

  get<T extends EntityTable>(
    context: TenantContext,
    table: T,
    id: EntityMap[T]["id"],
  ): EntityMap[T] | undefined {
    const record = this.table(table).get(String(id));
    if (!record || !this.isVisible(context, record as VisibilityRecord)) return undefined;
    return cloneEntity(table, record);
  }

  list<T extends EntityTable>(
    context: TenantContext,
    table: T,
    options: ListOptions<T> = {},
  ): EntityMap[T][] {
    return [...this.table(table).values()]
      .filter((record) => this.isVisible(context, record as VisibilityRecord))
      .filter((record) => matchesFilter(record, options.filter))
      .map((record) => cloneEntity(table, record));
  }

  delete<T extends EntityTable>(context: TenantContext, table: T, id: EntityMap[T]["id"]): boolean {
    const existing = this.get(context, table, id);
    if (!existing) return false;
    return this.table(table).delete(String(id));
  }

  clear(): void {
    for (const table of TABLES) this.table(table).clear();
  }

  private upsertUnchecked<T extends EntityTable>(table: T, record: EntityMap[T]): void {
    const validated = validateEntity(table, record);
    this.table(table).set(validated.id, cloneEntity(table, validated));
  }

  private table<T extends EntityTable>(table: T): Map<string, EntityMap[T]> {
    return this.#tables[table] as Map<string, EntityMap[T]>;
  }

  private assertVisible(context: TenantContext, record: VisibilityRecord): void {
    if (!this.isVisible(context, record)) throw new TenantAccessError();
  }

  private isVisible(context: TenantContext, record: VisibilityRecord): boolean {
    const owner = record.owner_user_id ?? record.actor_user_id;
    const project = record.project_id;

    if (owner !== undefined && owner !== context.ownerUserId) return false;
    if (context.projectId && project !== undefined && project !== context.projectId) return false;
    if (!context.projectId && owner === undefined && project !== undefined) return false;
    return true;
  }
}

type VisibilityRecord = { owner_user_id?: unknown; project_id?: unknown; actor_user_id?: unknown };

function matchesFilter<T extends EntityTable>(
  record: EntityMap[T],
  filter?: Partial<EntityMap[T]>,
): boolean {
  if (!filter) return true;
  return Object.entries(filter).every(
    ([key, value]) => (record as unknown as Record<string, unknown>)[key] === value,
  );
}

export function createInMemoryKhanectStore(
  seed?: ConstructorParameters<typeof InMemoryKhanectStore>[0],
): InMemoryKhanectStore {
  return new InMemoryKhanectStore(seed);
}
