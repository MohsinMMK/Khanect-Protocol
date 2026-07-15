/**
 * URL safety validator. Prevents server-side request forgery (SSRF) by
 * rejecting URLs that target private, loopback, link-local, or otherwise
 * unsafe network destinations.
 *
 * Source: OWASP SSRF Prevention Cheat Sheet
 * https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
 *
 * Implemented controls:
 *   1. URL parse + protocol allowlist (http/https only)
 *   2. Port allowlist (default https 443, http 80; reject common attack ports)
 *   3. Hostname allowlist override (when configured)
 *   4. IPv4/IPv6 address classification: block private, loopback, link-local,
 *      multicast, reserved, unspecified, and IPv6 ULA ranges
 *   5. DNS resolution safety: reject if hostname resolves to any blocked range
 *   6. IPv4-mapped IPv6 (::ffff:0:0/96) and 6to4 (2002::/16) are normalized
 *      to their IPv4 form and re-evaluated
 *   7. Hostname lowercased before allowlist/denylist checks
 *   8. IDN/punycode normalization is delegated to caller; we do not silently
 *      decode internationalized labels
 *
 * Mock-first: this is a synchronous in-process validator that uses no
 * network I/O. Callers that need actual DNS resolution should pass the
 * resolved IP via `validateResolvedAddress`.
 */

import { isIP } from "node:net";

export const SECURITY_DESCRIPTOR = {
  name: "@khanect/security",
  summary: "URL safety + SSRF prevention",
  layer: "security package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof SECURITY_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return SECURITY_DESCRIPTOR;
}

export type UrlSafetyErrorCode =
  | "INVALID_URL"
  | "UNSAFE_PROTOCOL"
  | "UNSAFE_PORT"
  | "BLOCKED_HOSTNAME"
  | "BLOCKED_IPV4_RANGE"
  | "BLOCKED_IPV6_RANGE"
  | "DNS_RESOLVES_TO_BLOCKED"
  | "MALFORMED_HOST";

export interface UrlSafetyOptions {
  /** Allowlist of hostnames (exact match, lowercased). If set, all others are blocked. */
  allowedHostnames?: ReadonlySet<string>;
  /** Optional override of allowed protocols (default: http, https). */
  allowedProtocols?: ReadonlySet<string>;
  /** Optional override of allowed ports (default: 80, 443). */
  allowedPorts?: ReadonlySet<number>;
  /** When true, also allow private IPs (for tests; never in production). */
  allowPrivateAddresses?: boolean;
}

export interface UrlSafetyResult {
  valid: boolean;
  reason?: string;
  code?: UrlSafetyErrorCode;
  resolvedAddresses?: string[];
}

const DEFAULT_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const DEFAULT_PORTS: ReadonlySet<number> = new Set([80, 443]);
// Common attack/misuse ports that should never be reachable from a verification crawler.
const BLOCKED_PORTS: ReadonlySet<number> = new Set([
  22,
  23,
  25,
  53, // SSH, telnet, SMTP, DNS
  135,
  137,
  138,
  139, // NetBIOS
  445, // SMB
  1433,
  1434, // MSSQL
  3306, // MySQL
  3389, // RDP
  5432, // PostgreSQL
  5900, // VNC
  6379, // Redis
  9200,
  9300, // Elasticsearch
  11211, // Memcached
  27017, // MongoDB
]);

const BLOCKED_HOSTNAMES: ReadonlySet<string> = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254", // AWS / Azure / GCP metadata
]);

/**
 * Validate a URL string without DNS resolution. Use this for fast inline
 * checks before any network I/O happens.
 */
export function validateUrl(url: string, options: UrlSafetyOptions = {}): UrlSafetyResult {
  const protocols = options.allowedProtocols ?? DEFAULT_PROTOCOLS;
  const ports = options.allowedPorts ?? DEFAULT_PORTS;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { valid: false, reason: "URL is not parseable", code: "INVALID_URL" };
  }

  if (!protocols.has(parsed.protocol))
    return {
      valid: false,
      reason: `Protocol ${parsed.protocol} is not allowed (allowed: ${Array.from(protocols).join(", ")})`,
      code: "UNSAFE_PROTOCOL",
    };

  const port = parsed.port
    ? Number.parseInt(parsed.port, 10)
    : defaultPortForProtocol(parsed.protocol);
  if (BLOCKED_PORTS.has(port))
    return { valid: false, reason: `Port ${port} is blocked`, code: "UNSAFE_PORT" };
  if (!ports.has(port))
    return {
      valid: false,
      reason: `Port ${port} is not in the allowlist (allowed: ${Array.from(ports).join(", ")})`,
      code: "UNSAFE_PORT",
    };

  // Strip surrounding brackets for IPv6 literals: parsed.hostname returns "[::1]" etc.
  const rawHost = parsed.hostname;
  const host = (
    rawHost.startsWith("[") && rawHost.endsWith("]") ? rawHost.slice(1, -1) : rawHost
  ).toLowerCase();
  if (!host) return { valid: false, reason: "URL has no hostname", code: "MALFORMED_HOST" };

  if (options.allowedHostnames && !options.allowedHostnames.has(host))
    return {
      valid: false,
      reason: `Hostname ${host} is not in the allowlist`,
      code: "BLOCKED_HOSTNAME",
    };

  if (BLOCKED_HOSTNAMES.has(host))
    return { valid: false, reason: `Hostname ${host} is blocked`, code: "BLOCKED_HOSTNAME" };

  // If hostname is a literal IP, validate it directly.
  if (isIP(host) !== 0) {
    const addressResult = validateAddress(host, options.allowPrivateAddresses ?? false);
    if (!addressResult.valid) return addressResult;
    return { valid: true, resolvedAddresses: [host] };
  }

  // Hostname is a name (not an IP). Caller must resolve it and call
  // validateResolvedAddress before any network I/O.
  return { valid: true };
}

/**
 * Validate one or more resolved IP addresses (the result of DNS lookup).
 * Rejects any address in a private, loopback, link-local, or other
 * unsafe range per RFC 1918, RFC 6591, RFC 4193, and the OWASP SSRF
 * prevention cheat sheet.
 */
export function validateResolvedAddress(
  address: string,
  allowPrivateAddresses = false,
): UrlSafetyResult {
  return validateAddress(address, allowPrivateAddresses);
}

export function validateAddresses(
  addresses: readonly string[],
  allowPrivateAddresses = false,
): UrlSafetyResult {
  for (const address of addresses) {
    const result = validateAddress(address, allowPrivateAddresses);
    if (!result.valid) return result;
  }
  return { valid: true, resolvedAddresses: [...addresses] };
}

function validateAddress(address: string, allowPrivateAddresses: boolean): UrlSafetyResult {
  if (allowPrivateAddresses) return { valid: true };

  const family = isIP(address);
  if (family === 4) return validateIpv4(address);
  if (family === 6) return validateIpv6(address);
  return { valid: false, reason: `Address ${address} is not a valid IP`, code: "MALFORMED_HOST" };
}

function validateIpv4(address: string): UrlSafetyResult {
  const parts = address.split(".").map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255))
    return { valid: false, reason: `IPv4 ${address} is malformed`, code: "MALFORMED_HOST" };
  const [a, b] = parts as [number, number, number, number];

  // Per IANA + RFC 6890 special-purpose ranges (also covers RFC 1918 private).
  if (a === 0) return block("IPv4 0.0.0.0/8 is reserved", address, "BLOCKED_IPV4_RANGE"); // "this network"
  if (a === 10)
    return block("IPv4 10.0.0.0/8 is private (RFC 1918)", address, "BLOCKED_IPV4_RANGE");
  if (a === 100 && b >= 64 && b <= 127)
    return block("IPv4 100.64.0.0/10 is shared (RFC 6591)", address, "BLOCKED_IPV4_RANGE");
  if (a === 127) return block("IPv4 127.0.0.0/8 is loopback", address, "BLOCKED_IPV4_RANGE");
  if (a === 169 && b === 254)
    return block("IPv4 169.254.0.0/16 is link-local", address, "BLOCKED_IPV4_RANGE");
  if (a === 172 && b >= 16 && b <= 31)
    return block("IPv4 172.16.0.0/12 is private (RFC 1918)", address, "BLOCKED_IPV4_RANGE");
  if (a === 192 && b === 168)
    return block("IPv4 192.168.0.0/16 is private (RFC 1918)", address, "BLOCKED_IPV4_RANGE");
  if (a === 192 && b === 0 && parts[2] === 0)
    return block("IPv4 192.0.0.0/24 is IETF protocol assignments", address, "BLOCKED_IPV4_RANGE");
  if (a === 192 && b === 0 && parts[2] === 2)
    return block("IPv4 192.0.2.0/24 is TEST-NET-1", address, "BLOCKED_IPV4_RANGE");
  if (a === 198 && (b === 18 || b === 19))
    return block("IPv4 198.18.0.0/15 is benchmarking", address, "BLOCKED_IPV4_RANGE");
  if (a === 198 && b === 51 && parts[2] === 100)
    return block("IPv4 198.51.100.0/24 is TEST-NET-2", address, "BLOCKED_IPV4_RANGE");
  if (a === 203 && b === 0 && parts[2] === 113)
    return block("IPv4 203.0.113.0/24 is TEST-NET-3", address, "BLOCKED_IPV4_RANGE");
  if (a >= 224 && a <= 239)
    return block("IPv4 224.0.0.0/4 is multicast", address, "BLOCKED_IPV4_RANGE");
  if (a >= 240) return block("IPv4 240.0.0.0/4 is reserved", address, "BLOCKED_IPV4_RANGE");
  if (a === 255 && b === 255 && parts[2] === 255 && parts[3] === 255)
    return block("IPv4 255.255.255.255 is broadcast", address, "BLOCKED_IPV4_RANGE");
  return { valid: true };
}

function validateIpv6(address: string): UrlSafetyResult {
  // Normalize: strip zone IDs (e.g. fe80::1%eth0)
  const normalized = address.split("%")[0] ?? address;
  if (!normalized)
    return { valid: false, reason: "IPv6 has empty address", code: "MALFORMED_HOST" };

  // IPv4-mapped IPv6: ::ffff:a.b.c.d OR ::ffff:HHHH:HHHH (URL normalizes the dotted form to hex)
  const mappedMatch = normalized.match(/^::ffff:([0-9.]+)$/i);
  if (mappedMatch) return validateIpv4(mappedMatch[1]!);
  const mappedHexMatch = normalized.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (mappedHexMatch) {
    const high = Number.parseInt(mappedHexMatch[1]!.padStart(4, "0").slice(0, 4), 16);
    const low = Number.parseInt(mappedHexMatch[2]!.padStart(4, "0").slice(0, 4), 16);
    const ipv4 = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
    return validateIpv4(ipv4);
  }

  // 6to4: 2002:WWXX:YYZZ:...::/48 -> derive embedded IPv4.
  // URL normalizes the dotted-quad-in-IPv6 form to short hex (e.g. "2002:0a00:0001::" -> "2002:a00:1::").
  const sixToFourMatch = normalized.match(/^2002:([0-9a-f]{1,4}):([0-9a-f]{1,4}):/i);
  if (sixToFourMatch) {
    const high = Number.parseInt(sixToFourMatch[1]!.padStart(4, "0").slice(0, 4), 16);
    const low = Number.parseInt(sixToFourMatch[2]!.padStart(4, "0").slice(0, 4), 16);
    const ipv4 = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
    return validateIpv4(ipv4);
  }

  const lower = normalized.toLowerCase();

  // :: (unspecified)
  if (lower === "::") return block("IPv6 :: is unspecified", address, "BLOCKED_IPV6_RANGE");
  // ::1 (loopback)
  if (lower === "::1") return block("IPv6 ::1 is loopback", address, "BLOCKED_IPV6_RANGE");
  // fe80::/10 (link-local)
  if (
    lower.startsWith("fe8") ||
    lower.startsWith("fe9") ||
    lower.startsWith("fea") ||
    lower.startsWith("feb")
  )
    return block("IPv6 fe80::/10 is link-local", address, "BLOCKED_IPV6_RANGE");
  // fc00::/7 (unique local)
  if (lower.startsWith("fc") || lower.startsWith("fd"))
    return block("IPv6 fc00::/7 is unique local (RFC 4193)", address, "BLOCKED_IPV6_RANGE");
  // ff00::/8 (multicast)
  if (lower.startsWith("ff"))
    return block("IPv6 ff00::/8 is multicast", address, "BLOCKED_IPV6_RANGE");
  // 64:ff9b::/96 (NAT64 well-known prefix)
  if (lower.startsWith("64:ff9b:") || lower.startsWith("0064:ff9b:"))
    return block("IPv6 64:ff9b::/96 is NAT64 prefix", address, "BLOCKED_IPV6_RANGE");
  // 100::/64 (discard)
  if (lower.startsWith("100:") || lower.startsWith("0100:"))
    return block("IPv6 100::/64 is discard prefix", address, "BLOCKED_IPV6_RANGE");
  // 2001:db8::/32 (documentation)
  if (lower.startsWith("2001:db8:") || lower.startsWith("2001:0db8:"))
    return block("IPv6 2001:db8::/32 is documentation prefix", address, "BLOCKED_IPV6_RANGE");

  return { valid: true };
}

function block(reason: string, address: string, code: UrlSafetyErrorCode): UrlSafetyResult {
  return { valid: false, reason, code, resolvedAddresses: [address] };
}

const PROTOCOL_DEFAULT_PORTS: Record<string, number> = {
  "ftp:": 21,
  "ftps:": 990,
  "http:": 80,
  "https:": 443,
};

function defaultPortForProtocol(protocol: string): number {
  return PROTOCOL_DEFAULT_PORTS[protocol] ?? 0;
}

/**
 * Convenience: validate that a hostname is safe given a set of resolved
 * addresses. Use after DNS lookup, before opening a socket.
 */
export function assertSafeUrl(
  url: string,
  resolvedAddresses: readonly string[],
  options: UrlSafetyOptions = {},
): void {
  const urlResult = validateUrl(url, options);
  if (!urlResult.valid)
    throw new UrlSafetyError(urlResult.code ?? "INVALID_URL", urlResult.reason ?? "URL unsafe");
  const addressResult = validateAddresses(resolvedAddresses, options.allowPrivateAddresses);
  if (!addressResult.valid)
    throw new UrlSafetyError(
      addressResult.code ?? "BLOCKED_IPV4_RANGE",
      addressResult.reason ?? "Address unsafe",
    );
}

export class UrlSafetyError extends Error {
  constructor(
    readonly code: UrlSafetyErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "UrlSafetyError";
  }
}

export const SOURCE_SCAN_LIMITS = Object.freeze({
  maxAnalyzedEntries: 10_000,
  maxObservedEntries: 20_000,
  maxFileBytes: 1_048_576,
  maxTotalBytes: 67_108_864,
  maxDepth: 40,
  maxPathBytes: 512,
  maxDiagnostics: 1_000,
  maxEvidence: 10_000,
});

export type SourcePathBlockReason =
  | "dependency_tree"
  | "build_output"
  | "version_control"
  | "credential_path"
  | "lockfile_content"
  | "archive_content"
  | "invalid_path"
  | "path_limit";

export interface SourcePathDecision {
  path: string;
  allowed: boolean;
  reason?: SourcePathBlockReason;
}

const SOURCE_DENIED_DIRECTORY_NAMES = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "bower_components",
  "vendor",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
  ".output",
  ".svelte-kit",
  ".astro",
  ".turbo",
  ".cache",
  ".vite",
]);
const SOURCE_LOCKFILE_NAMES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
]);
const SOURCE_SENSITIVE_SEGMENT =
  /(?:credential|secret|canary|token|api[_-]?key|password|passwd|authorization|cookie)/i;
const SOURCE_CREDENTIAL_NAME =
  /^(?:\.env(?:\..*)?|\.envrc|\.netrc|\.npmrc|\.pypirc|id_(?:rsa|dsa|ecdsa|ed25519)|.*\.(?:pem|key|p12|pfx))$/i;
const SOURCE_CREDENTIAL_DIRECTORIES = new Set([".aws", ".docker", ".gnupg", ".kube", ".ssh"]);
const SOURCE_ARCHIVE_NAME = /\.(?:7z|bz2|gz|rar|tar|tgz|xz|zip)$/i;

/** Pure lexical policy. Callers still must use lstat/realpath and no-follow filesystem access. */
export function classifySourceRelativePath(value: unknown): SourcePathDecision {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0"))
    return { path: "[REDACTED]", allowed: false, reason: "invalid_path" };
  const normalized = value.replaceAll("\\", "/").replace(/^\.\//, "");
  const segments = normalized.split("/");
  if (
    normalized.startsWith("/") ||
    /^[A-Za-z]:\//.test(normalized) ||
    segments.some((segment) => segment === "" || segment === "." || segment === "..")
  )
    return { path: "[REDACTED]", allowed: false, reason: "invalid_path" };
  if (
    Buffer.byteLength(normalized, "utf8") > SOURCE_SCAN_LIMITS.maxPathBytes ||
    segments.length > SOURCE_SCAN_LIMITS.maxDepth
  )
    return { path: "[REDACTED]", allowed: false, reason: "path_limit" };
  const lower = segments.map((segment) => segment.toLowerCase());
  if (lower.some((segment) => [".git", ".hg", ".svn"].includes(segment)))
    return { path: normalized, allowed: false, reason: "version_control" };
  if (lower.some((segment) => SOURCE_DENIED_DIRECTORY_NAMES.has(segment))) {
    const dependency = lower.some((segment) =>
      ["node_modules", "bower_components", "vendor"].includes(segment),
    );
    return {
      path: normalized,
      allowed: false,
      reason: dependency ? "dependency_tree" : "build_output",
    };
  }
  if (
    lower.some((segment) => SOURCE_CREDENTIAL_DIRECTORIES.has(segment)) ||
    segments.some(
      (segment) => SOURCE_CREDENTIAL_NAME.test(segment) || SOURCE_SENSITIVE_SEGMENT.test(segment),
    )
  )
    return { path: "[REDACTED]", allowed: false, reason: "credential_path" };
  if (SOURCE_LOCKFILE_NAMES.has(lower.at(-1) ?? ""))
    return { path: normalized, allowed: false, reason: "lockfile_content" };
  if (SOURCE_ARCHIVE_NAME.test(lower.at(-1) ?? ""))
    return { path: normalized, allowed: false, reason: "archive_content" };
  return { path: normalized, allowed: true };
}
