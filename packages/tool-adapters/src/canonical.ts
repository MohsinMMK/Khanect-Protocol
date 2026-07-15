import { createHash } from "node:crypto";
import { types } from "node:util";
import canonicalize from "canonicalize";
import { fail } from "./errors.js";

export function canonicalBytes(value: unknown): string {
  assertData(value, 0, { nodes: 0 });
  const result = canonicalize(value);
  if (typeof result !== "string") fail("invalid_input", "$");
  return result;
}

export function digestValue(domain: string, value: unknown): string {
  return `sha256:${createHash("sha256")
    .update(`${domain}\0`, "utf8")
    .update(canonicalBytes(value), "utf8")
    .digest("hex")}`;
}

export function assertData(value: unknown, depth: number, state: { nodes: number }): void {
  state.nodes += 1;
  if (state.nodes > 100_000 || depth > 64 || types.isProxy(value)) fail("limit_exceeded", "$");
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    if (value.length > 65_536 || hasLoneSurrogate(value)) fail("invalid_input", "$");
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("invalid_input", "$");
    return;
  }
  if (!value || typeof value !== "object") fail("invalid_input", "$");
  const prototype = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (prototype !== Array.prototype) fail("invalid_input", "$");
    if ("toJSON" in value) fail("invalid_input", "$");
    if (value.length > 10_000 || Reflect.ownKeys(value).length !== value.length + 1)
      fail("limit_exceeded", "$");
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) fail("invalid_input", "$");
      assertData(descriptor.value, depth + 1, state);
    }
    return;
  }
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_input", "$");
  if ("toJSON" in value) fail("invalid_input", "$");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).length > 128) fail("limit_exceeded", "$");
  for (const descriptor of Object.values(descriptors)) {
    if (!("value" in descriptor)) fail("invalid_input", "$");
    assertData(descriptor.value, depth + 1, state);
  }
}

function hasLoneSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const low = value.charCodeAt(index + 1);
      if (low < 0xdc00 || low > 0xdfff) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}
