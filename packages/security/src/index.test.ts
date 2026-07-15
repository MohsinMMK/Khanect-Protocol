import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  assertSafeUrl,
  classifySourceRelativePath,
  describeWorkspace,
  SOURCE_SCAN_LIMITS,
  UrlSafetyError,
  validateAddresses,
  validateResolvedAddress,
  validateUrl,
} from "./index.js";

test("@khanect/security exposes ready mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();
  assert.equal(descriptor.name, "@khanect/security");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("validateUrl accepts public http and https URLs on default ports", () => {
  assert.equal(validateUrl("https://example.com/").valid, true);
  assert.equal(validateUrl("https://example.com:443/path?x=1").valid, true);
  assert.equal(validateUrl("http://example.com/").valid, true);
  assert.equal(validateUrl("http://example.com:80/").valid, true);
});

test("validateUrl rejects non-http(s) protocols", () => {
  assert.equal(validateUrl("file:///etc/passwd").valid, false);
  assert.equal(validateUrl("file:///etc/passwd").code, "UNSAFE_PROTOCOL");
  assert.equal(validateUrl("gopher://example.com/").valid, false);
  assert.equal(validateUrl("javascript:alert(1)").valid, false);
  assert.equal(validateUrl("data:text/plain,hello").valid, false);
});

test("validateUrl rejects databases, infra, and remote-access ports", () => {
  assert.equal(validateUrl("https://example.com:22/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:3306/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:5432/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:6379/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:27017/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:3389/").code, "UNSAFE_PORT");
});

test("validateUrl rejects non-allowlist ports", () => {
  assert.equal(validateUrl("https://example.com:8080/").code, "UNSAFE_PORT");
  assert.equal(validateUrl("https://example.com:1234/").code, "UNSAFE_PORT");
});

test("validateUrl rejects literal loopback and private IPv4 hosts", () => {
  assert.equal(validateUrl("http://127.0.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://10.0.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://192.168.1.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://172.16.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://172.31.255.255/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://172.32.0.1/").valid, true); // just outside 172.16/12
  assert.equal(validateUrl("http://169.254.169.254/latest/meta-data/").code, "BLOCKED_HOSTNAME");
});

test("validateUrl rejects shared (RFC 6591) and link-local IPv4", () => {
  assert.equal(validateUrl("http://100.64.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://100.127.255.255/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://169.254.1.1/").code, "BLOCKED_IPV4_RANGE");
});

test("validateUrl rejects multicast, reserved, broadcast IPv4", () => {
  assert.equal(validateUrl("http://224.0.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://239.255.255.255/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://240.0.0.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://255.255.255.255/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://0.0.0.0/").code, "BLOCKED_IPV4_RANGE");
});

test("validateUrl rejects TEST-NET and benchmarking ranges", () => {
  assert.equal(validateUrl("http://192.0.2.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://198.51.100.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://203.0.113.1/").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateUrl("http://198.18.0.1/").code, "BLOCKED_IPV4_RANGE");
});

test("validateUrl rejects literal IPv6 loopback, link-local, ULA, multicast", () => {
  assert.equal(validateUrl("http://[::1]/").code, "BLOCKED_IPV6_RANGE");
  assert.equal(validateUrl("http://[::]/").code, "BLOCKED_IPV6_RANGE");
  assert.equal(validateUrl("http://[fe80::1]/").code, "BLOCKED_IPV6_RANGE");
  assert.equal(validateUrl("http://[fc00::1]/").code, "BLOCKED_IPV6_RANGE");
  assert.equal(validateUrl("http://[fd00::1]/").code, "BLOCKED_IPV6_RANGE");
  assert.equal(validateUrl("http://[ff02::1]/").code, "BLOCKED_IPV6_RANGE");
});

test("validateUrl rejects IPv4-mapped and 6to4 forms that embed private IPv4", () => {
  // ::ffff:127.0.0.1 is IPv4-mapped loopback
  assert.equal(validateUrl("http://[::ffff:127.0.0.1]/").code, "BLOCKED_IPV4_RANGE");
  // 2002:0a00:: (6to4) embeds 10.0.0.0
  assert.equal(validateUrl("http://[2002:0a00:0001::]/").code, "BLOCKED_IPV4_RANGE");
});

test("validateUrl rejects known cloud metadata endpoints", () => {
  assert.equal(validateUrl("http://metadata.google.internal/").code, "BLOCKED_HOSTNAME");
  assert.equal(validateUrl("http://metadata/").code, "BLOCKED_HOSTNAME");
});

test("validateUrl supports optional hostname allowlist", () => {
  const allow = new Set(["api.khanect.dev", "app.khanect.dev"]);
  assert.equal(validateUrl("https://api.khanect.dev/v1", { allowedHostnames: allow }).valid, true);
  assert.equal(
    validateUrl("https://evil.example.com/", { allowedHostnames: allow }).code,
    "BLOCKED_HOSTNAME",
  );
});

test("validateUrl supports custom protocol and port allowlists", () => {
  const result = validateUrl("ftp://example.com/", {
    allowedProtocols: new Set(["ftp:"]),
    allowedPorts: new Set([21]),
  });
  assert.equal(result.valid, true);
  assert.equal(
    validateUrl("ftp://example.com:22/", {
      allowedProtocols: new Set(["ftp:"]),
      allowedPorts: new Set([21]),
    }).code,
    "UNSAFE_PORT",
  );
});

test("validateUrl lowercases hostnames for allowlist/denylist checks", () => {
  assert.equal(validateUrl("http://LOCALHOST/").code, "BLOCKED_HOSTNAME");
  assert.equal(validateUrl("http://MetaData/").code, "BLOCKED_HOSTNAME");
});

test("validateUrl allows private addresses only with explicit override (test mode)", () => {
  assert.equal(validateUrl("http://10.0.0.1/", { allowPrivateAddresses: true }).valid, true);
  assert.equal(validateUrl("http://127.0.0.1/", { allowPrivateAddresses: true }).valid, true);
});

test("validateUrl rejects unparseable URLs", () => {
  assert.equal(validateUrl("not a url").code, "INVALID_URL");
  assert.equal(validateUrl("").code, "INVALID_URL");
});

test("validateResolvedAddress re-checks DNS resolution results", () => {
  assert.equal(validateResolvedAddress("93.184.216.34").valid, true);
  assert.equal(validateResolvedAddress("127.0.0.1").code, "BLOCKED_IPV4_RANGE");
  assert.equal(validateResolvedAddress("::1").code, "BLOCKED_IPV6_RANGE");
  // DNS rebinding defense: if a public hostname resolves to a private IP, reject
  assert.equal(validateResolvedAddress("10.0.0.1", false).code, "BLOCKED_IPV4_RANGE");
});

test("validateAddresses iterates over multiple resolved addresses", () => {
  const result = validateAddresses(["93.184.216.34", "10.0.0.1"]);
  assert.equal(result.valid, false);
  assert.equal(result.code, "BLOCKED_IPV4_RANGE");
  const safe = validateAddresses(["93.184.216.34", "8.8.8.8"]);
  assert.equal(safe.valid, true);
  assert.equal(safe.resolvedAddresses?.[0], "93.184.216.34");
  assert.equal(safe.resolvedAddresses?.[1], "8.8.8.8");
});

test("assertSafeUrl throws UrlSafetyError with code and message", () => {
  assert.throws(
    () => assertSafeUrl("http://127.0.0.1/", ["127.0.0.1"]),
    (error) => error instanceof UrlSafetyError && error.code === "BLOCKED_IPV4_RANGE",
  );
  assert.throws(
    () => assertSafeUrl("http://example.com/", ["10.0.0.1"]),
    (error) => error instanceof UrlSafetyError && error.code === "BLOCKED_IPV4_RANGE",
  );
  assert.throws(
    () => assertSafeUrl("file:///etc/passwd", []),
    (error) => error instanceof UrlSafetyError && error.code === "UNSAFE_PROTOCOL",
  );
});

test("assertSafeUrl passes for public URLs with public resolved addresses", () => {
  assert.doesNotThrow(() => assertSafeUrl("https://example.com/", ["93.184.216.34"]));
});

test("source path policy normalizes separators and blocks traversal and denied trees", () => {
  assert.deepEqual(classifySourceRelativePath("src\\app\\page.tsx"), {
    path: "src/app/page.tsx",
    allowed: true,
  });
  assert.equal(classifySourceRelativePath("../secret.ts").reason, "invalid_path");
  assert.equal(classifySourceRelativePath("src/../../secret.ts").reason, "invalid_path");
  assert.equal(classifySourceRelativePath("node_modules/pkg/index.js").reason, "dependency_tree");
  assert.equal(classifySourceRelativePath(".git/config").reason, "version_control");
  assert.equal(classifySourceRelativePath("dist/app.js").reason, "build_output");
  assert.equal(classifySourceRelativePath("pnpm-lock.yaml").reason, "lockfile_content");
  assert.equal(classifySourceRelativePath("fixtures/site.zip").reason, "archive_content");
});

test("source path policy redacts credential paths and enforces fixed bounds", () => {
  const credential = classifySourceRelativePath("config/.env.secret-canary");
  assert.equal(credential.reason, "credential_path");
  assert.equal(credential.path, "[REDACTED]");
  for (const path of [
    ".docker/config.json",
    ".netrc",
    ".envrc",
    ".ssh/id_ed25519",
    ".aws/credentials",
  ])
    assert.deepEqual(classifySourceRelativePath(path), {
      path: "[REDACTED]",
      allowed: false,
      reason: "credential_path",
    });
  assert.equal(classifySourceRelativePath("/absolute/file.ts").path, "[REDACTED]");
  assert.equal(
    classifySourceRelativePath(`src/${"x".repeat(SOURCE_SCAN_LIMITS.maxPathBytes)}.ts`).reason,
    "path_limit",
  );
  assert.equal(SOURCE_SCAN_LIMITS.maxAnalyzedEntries, 10_000);
  assert.equal(SOURCE_SCAN_LIMITS.maxFileBytes, 1_048_576);
  assert.equal(SOURCE_SCAN_LIMITS.maxTotalBytes, 67_108_864);
});
