import { isIP } from "node:net";
import { fail } from "../../errors.js";
import { M42_LIMITS } from "./policy.js";
import type { M42SelectedTarget } from "./types.js";

const encoder = new TextEncoder();

function byteLength(value: string): number {
  return encoder.encode(value).byteLength;
}

function hasControl(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function assertHostname(hostname: string): void {
  if (hostname.length === 0 || byteLength(hostname) > M42_LIMITS.hostnameBytes)
    fail("invalid_value", "$.url.hostname");
  if (isIP(hostname) !== 0) fail("invalid_value", "$.url.hostname");
  const labels = hostname.split(".");
  for (const label of labels) {
    if (
      label.length === 0 ||
      byteLength(label) > M42_LIMITS.hostnameLabelBytes ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
    )
      fail("invalid_value", "$.url.hostname");
  }
}

/** Parse once. The resulting query is transient and never enters durable evidence. */
export function normalizeM42SelectedTarget(raw: string): M42SelectedTarget {
  if (typeof raw !== "string" || byteLength(raw) === 0 || byteLength(raw) > M42_LIMITS.rawUrlBytes)
    fail("invalid_value", "$.url");
  // ASCII-only Phase A avoids UTS-46/IDNA equivalence ambiguity before any resolver use.
  if (
    raw.trim() !== raw ||
    hasControl(raw) ||
    [...raw].some((character) => character.codePointAt(0)! > 0x7f)
  )
    fail("invalid_value", "$.url");
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    fail("invalid_value", "$.url");
  }
  if (parsed.protocol !== "https:") fail("invalid_value", "$.url.scheme");
  if (parsed.username || parsed.password) fail("invalid_value", "$.url.userinfo");
  if (parsed.hash) fail("invalid_value", "$.url.fragment");
  if (parsed.port !== "" && parsed.port !== "443") fail("invalid_value", "$.url.port");
  assertHostname(parsed.hostname);
  const normalizedUrl = parsed.toString();
  if (byteLength(normalizedUrl) > M42_LIMITS.serializedUrlBytes) fail("limit_exceeded", "$.url");
  const origin = parsed.origin;
  if (origin === "null") fail("invalid_value", "$.url");
  return Object.freeze({
    normalizedUrl,
    origin,
    hostname: parsed.hostname.toLowerCase(),
    pathAndQuery: `${parsed.pathname}${parsed.search}`,
  });
}

export function isM42SameOrigin(left: M42SelectedTarget, right: M42SelectedTarget): boolean {
  return left.origin === right.origin;
}
