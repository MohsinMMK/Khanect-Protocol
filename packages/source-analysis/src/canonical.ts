import { createHash } from "node:crypto";
import canonicalize from "canonicalize";
import { fail } from "./errors.js";

export function canonicalBytes(value: unknown): string {
  assertCanonicalValue(value, 0, { nodes: 0 });
  const bytes = canonicalize(value);
  if (typeof bytes !== "string") fail("invalid_state", "$.result");
  return bytes;
}

export function digestValue(domain: string, value: unknown): string {
  return `sha256:${createHash("sha256")
    .update(`${domain}\0`, "utf8")
    .update(canonicalBytes(value), "utf8")
    .digest("hex")}`;
}

function assertCanonicalValue(value: unknown, depth: number, state: { nodes: number }): void {
  state.nodes += 1;
  if (state.nodes > 100_000 || depth > 64) fail("invalid_state", "$.result");
  if (value === null || typeof value === "boolean" || typeof value === "string") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("invalid_state", "$.result");
    return;
  }
  if (!value || typeof value !== "object" || "toJSON" in value) fail("invalid_state", "$.result");
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) fail("invalid_state", "$.result");
      assertCanonicalValue(descriptor.value, depth + 1, state);
    }
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_state", "$.result");
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!("value" in descriptor)) fail("invalid_state", "$.result");
    assertCanonicalValue(descriptor.value, depth + 1, state);
  }
}
