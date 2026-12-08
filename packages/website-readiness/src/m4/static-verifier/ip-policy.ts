import { isIP } from "node:net";
import { fail } from "../../errors.js";
import { M42_IANA_PREFIX_RULES, type M42IanaPrefixRule } from "./iana-generated.js";

interface PrefixRule extends M42IanaPrefixRule {
  readonly family: 4 | 6;
  readonly network: bigint;
  readonly bits: number;
}

export interface M42IpAddress {
  readonly family: 4 | 6;
  readonly normalized: string;
  readonly key: string;
  readonly numeric: bigint;
}

function ipv4Numeric(value: string): bigint | null {
  const segments = value.split(".");
  if (segments.length !== 4) return null;
  let result = 0n;
  for (const segment of segments) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(segment)) return null;
    const byte = Number(segment);
    if (byte > 255) return null;
    result = (result << 8n) | BigInt(byte);
  }
  return result;
}

function ipv4Canonical(numeric: bigint): string {
  const parts: string[] = [];
  for (let shift = 24n; shift >= 0n; shift -= 8n) parts.push(String((numeric >> shift) & 0xffn));
  return parts.join(".");
}

function ipv6Groups(value: string): string[] | null {
  let input = value.toLowerCase();
  if (input.includes(".")) {
    const split = input.lastIndexOf(":");
    if (split < 0) return null;
    const tail = ipv4Numeric(input.slice(split + 1));
    if (tail === null) return null;
    input = `${input.slice(0, split)}:${((tail >> 16n) & 0xffffn).toString(16)}:${(tail & 0xffffn).toString(16)}`;
  }
  const parts = input.split("::");
  if (parts.length > 2) return null;
  const left = parts[0] === "" ? [] : parts[0]!.split(":");
  const right = parts.length === 1 || parts[1] === "" ? [] : parts[1]!.split(":");
  if ([...left, ...right].some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  if (parts.length === 1) return left.length === 8 ? left : null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return [...left, ...Array.from({ length: missing }, () => "0"), ...right];
}

function ipv6Numeric(value: string): bigint | null {
  const groups = ipv6Groups(value);
  if (!groups) return null;
  let result = 0n;
  for (const group of groups) result = (result << 16n) | BigInt(`0x${group}`);
  return result;
}

function ipv6Canonical(numeric: bigint): string {
  const groups: number[] = [];
  for (let shift = 112n; shift >= 0n; shift -= 16n)
    groups.push(Number((numeric >> shift) & 0xffffn));
  let bestStart = -1;
  let bestLength = 0;
  for (let index = 0; index < groups.length; ) {
    if (groups[index] !== 0) {
      index++;
      continue;
    }
    let end = index;
    while (end < groups.length && groups[end] === 0) end++;
    if (end - index > bestLength && end - index >= 2) {
      bestStart = index;
      bestLength = end - index;
    }
    index = end;
  }
  if (bestStart === 0 && bestLength === 8) return "::";
  const left = bestStart < 0 ? groups : groups.slice(0, bestStart);
  const right = bestStart < 0 ? [] : groups.slice(bestStart + bestLength);
  const leftText = left.map((group) => group.toString(16)).join(":");
  const rightText = right.map((group) => group.toString(16)).join(":");
  if (bestStart < 0) return leftText;
  if (leftText === "") return `::${rightText}`;
  if (rightText === "") return `${leftText}::`;
  return `${leftText}::${rightText}`;
}

export function parseM42IpAddress(value: string): M42IpAddress {
  const family = isIP(value);
  if (family === 4) {
    const numeric = ipv4Numeric(value);
    if (numeric === null) fail("invalid_value", "$.ip");
    const normalized = ipv4Canonical(numeric);
    return Object.freeze({ family: 4, normalized, key: `4:${numeric}`, numeric });
  }
  if (family === 6) {
    const numeric = ipv6Numeric(value);
    if (numeric === null) fail("invalid_value", "$.ip");
    const normalized = ipv6Canonical(numeric);
    return Object.freeze({ family: 6, normalized, key: `6:${numeric}`, numeric });
  }
  fail("invalid_value", "$.ip");
}

function parsePrefix(rule: M42IanaPrefixRule): PrefixRule {
  const [address, bitsText, extra] = rule.cidr.split("/");
  if (!address || !bitsText || extra !== undefined) throw new Error("invalid IANA prefix");
  const parsed = parseM42IpAddress(address);
  const bits = Number(bitsText);
  const maximum = parsed.family === 4 ? 32 : 128;
  if (!Number.isInteger(bits) || bits < 0 || bits > maximum) throw new Error("invalid IANA prefix");
  return Object.freeze({ ...rule, family: parsed.family, network: parsed.numeric, bits });
}

function matches(address: M42IpAddress, prefix: PrefixRule): boolean {
  if (address.family !== prefix.family) return false;
  const width = address.family === 4 ? 32 : 128;
  if (prefix.bits === 0) return true;
  const shift = BigInt(width - prefix.bits);
  return address.numeric >> shift === prefix.network >> shift;
}

/** Longest prefix wins; ADR transition/mapped rules win ties over registry rows. */
export const M42_LONGEST_PREFIX_POLICY: readonly PrefixRule[] = Object.freeze(
  M42_IANA_PREFIX_RULES.map(parsePrefix).sort((left, right) => {
    if (left.bits !== right.bits) return right.bits - left.bits;
    const leftPriority = left.source === "iana" ? 0 : 1;
    const rightPriority = right.source === "iana" ? 0 : 1;
    return rightPriority - leftPriority;
  }),
);

export function isM42GloballyReachable(value: string): boolean {
  let address: M42IpAddress;
  try {
    address = parseM42IpAddress(value);
  } catch {
    return false;
  }
  const match = M42_LONGEST_PREFIX_POLICY.find((prefix) => matches(address, prefix));
  return match ? match.globallyReachable : true;
}

export function assertM42GloballyReachable(value: string): M42IpAddress {
  const parsed = parseM42IpAddress(value);
  if (!isM42GloballyReachable(value)) fail("invalid_value", "$.ip_policy");
  return parsed;
}

export function compareM42IpAddresses(left: M42IpAddress, right: M42IpAddress): number {
  if (left.family !== right.family) return left.family === 4 ? -1 : 1;
  if (left.numeric === right.numeric) return 0;
  return left.numeric < right.numeric ? -1 : 1;
}
