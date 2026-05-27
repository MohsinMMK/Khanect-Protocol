import type { EntityMap, EntityTable } from "./entities.js";
import { validateEntity } from "./validation.js";

export function serializeEntity<T extends EntityTable>(table: T, entity: EntityMap[T]): string {
  validateEntity(table, entity);
  return JSON.stringify(entity);
}

export function deserializeEntity<T extends EntityTable>(
  table: T,
  serialized: string,
): EntityMap[T] {
  return validateEntity(table, JSON.parse(serialized) as unknown);
}

export function cloneEntity<T extends EntityTable>(table: T, entity: EntityMap[T]): EntityMap[T] {
  return deserializeEntity(table, serializeEntity(table, entity));
}
