import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { platform } from "node:os";
import { basename, extname, isAbsolute, join, normalize, parse, resolve } from "node:path";
import { TextDecoder } from "node:util";
import { redactSourcePath } from "@khanect/redaction";
import {
  classifySourceRelativePath,
  SOURCE_SCAN_LIMITS,
  type SourcePathBlockReason,
} from "@khanect/security";
import ts from "typescript";
import { digestValue } from "./canonical.js";
import { fail, safe } from "./errors.js";
import {
  SOURCE_ANALYSIS_KIND,
  SOURCE_ANALYSIS_SCHEMA_VERSION,
  SOURCE_DETECT_KIND,
  type AdapterProposal,
  type SourceAnalysisInput,
  type SourceAnalysisResult,
  type SourceBlockedEntry,
  type SourceCapability,
  type SourceDetectResult,
  type SourceDiagnostic,
  type SourceEvidence,
  type SourceEvidenceKind,
  type SourceFramework,
  type SourceMetadataSignal,
  type SourcePackageManager,
  type SourceRoute,
} from "./types.js";
import { types } from "node:util";
import type { Stats } from "node:fs";

interface ScannedFile {
  path: string;
  content: string;
  digest: string;
}

interface ScanState {
  files: ScannedFile[];
  blocked: SourceBlockedEntry[];
  blockedCount: number;
  observed: number;
  bytes: number;
  paths: Set<string>;
  packageManager: SourcePackageManager;
}

const TEXT_EXTENSIONS = new Set([
  ".astro",
  ".cjs",
  ".css",
  ".cts",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".mts",
  ".svelte",
  ".sql",
  ".toml",
  ".ts",
  ".tsx",
  ".vue",
  ".yaml",
  ".yml",
]);
const SCRIPT_EXTENSIONS = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]);
const METADATA_KEYS = new Set([
  "description",
  "metadata",
  "openGraph",
  "robots",
  "sitemap",
  "title",
  "twitter",
]);
const ROUTE_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const UTF8 = new TextDecoder("utf-8", { fatal: true });
const NOFOLLOW = constants.O_NOFOLLOW;
const DTO_ITEM_LIMIT = 1_000;

export function detectSourceRepository(input: SourceAnalysisInput): SourceDetectResult {
  const state = scanInput(input);
  return deepFreeze(buildDetect(state));
}

export function analyzeSourceRepository(input: SourceAnalysisInput): SourceAnalysisResult {
  const state = scanInput(input);
  const detect = buildDetect(state);
  const routes: SourceRoute[] = [];
  const metadata: SourceMetadataSignal[] = [];
  const evidence: SourceEvidence[] = [];
  const evidenceState = { dropped: false };
  const diagnostics: SourceDiagnostic[] = [];

  for (const file of state.files) {
    const extension = extname(file.path).toLowerCase();
    addPathEvidence(file, detect.framework, routes, metadata, evidence, evidenceState);
    if (!SCRIPT_EXTENSIONS.has(extension)) continue;
    const source = ts.createSourceFile(
      file.path,
      file.content,
      ts.ScriptTarget.Latest,
      true,
      scriptKind(extension),
    );
    const parseDiagnostics = (
      source as ts.SourceFile & { parseDiagnostics?: readonly ts.DiagnosticWithLocation[] }
    ).parseDiagnostics;
    for (const diagnostic of parseDiagnostics ?? []) {
      if (diagnostics.length >= SOURCE_SCAN_LIMITS.maxDiagnostics) break;
      const start = diagnostic.start ?? 0;
      const location = source.getLineAndCharacterOfPosition(start);
      diagnostics.push({
        path: file.path,
        code: diagnostic.code,
        category: diagnostic.category === ts.DiagnosticCategory.Error ? "error" : "warning",
        line: location.line + 1,
        character: location.character + 1,
      });
    }
    walkSyntax(source, file, routes, metadata, evidence, evidenceState);
    addEvidence(evidence, file, "syntax", null, "syntax_parsed", "high", evidenceState);
  }

  routes.sort(routeOrder);
  metadata.sort(metadataOrder);
  evidence.sort(evidenceOrder);
  diagnostics.sort(diagnosticOrder);
  const boundedRoutes = unique(routes, (item) => `${item.path}\0${item.route}\0${item.kind}`);
  const boundedMetadata = unique(metadata, (item) => `${item.path}\0${item.key}`);
  const boundedEvidence = unique(evidence, (item) => item.evidence_id);
  const limitations = [
    "local_source_only",
    "syntax_only",
    "no_source_execution",
    "no_import_resolution",
    "no_runtime_verification",
    "not_product_support",
    ...(boundedRoutes.length > DTO_ITEM_LIMIT ? ["routes_truncated"] : []),
    ...(boundedMetadata.length > DTO_ITEM_LIMIT ? ["metadata_truncated"] : []),
    ...(evidenceState.dropped ? ["evidence_truncated"] : []),
    ...(diagnostics.length > DTO_ITEM_LIMIT ||
    diagnostics.length >= SOURCE_SCAN_LIMITS.maxDiagnostics
      ? ["diagnostics_truncated"]
      : []),
    ...(state.blockedCount > state.blocked.length ? ["blocked_entries_truncated"] : []),
  ];
  const withoutDigest = {
    schema_version: SOURCE_ANALYSIS_SCHEMA_VERSION,
    kind: SOURCE_ANALYSIS_KIND,
    detect_digest: detect.result_digest,
    framework: detect.framework,
    package_manager: detect.package_manager,
    analyzed_files: state.files.map((file) => file.path),
    routes: boundedRoutes.slice(0, DTO_ITEM_LIMIT),
    metadata: boundedMetadata.slice(0, DTO_ITEM_LIMIT),
    evidence: boundedEvidence.slice(0, DTO_ITEM_LIMIT),
    diagnostics: diagnostics.slice(0, DTO_ITEM_LIMIT),
    blocked: detect.blocked,
    limitations,
  } satisfies Omit<SourceAnalysisResult, "result_digest">;
  return deepFreeze({
    ...withoutDigest,
    result_digest: digestValue("khanect.source-analysis.result.v1", withoutDigest),
  });
}

function scanInput(input: unknown): ScanState {
  if (types.isProxy(input) || !input || typeof input !== "object" || Array.isArray(input))
    fail("invalid_input", "$");
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) fail("invalid_input", "$");
  const descriptors = Object.getOwnPropertyDescriptors(input);
  if (Reflect.ownKeys(descriptors).length !== 1 || !("root" in descriptors))
    fail("invalid_input", "$");
  const descriptor = descriptors.root;
  if (!descriptor || !("value" in descriptor)) fail("invalid_input", "$.root");
  return scan(descriptor.value);
}

function scan(rootValue: unknown): ScanState {
  const root = validateRoot(rootValue);
  const state: ScanState = {
    files: [],
    blocked: [],
    blockedCount: 0,
    observed: 0,
    bytes: 0,
    paths: new Set(),
    packageManager: "unknown",
  };
  visit(root, "", state);
  state.files.sort((left, right) => ascii(left.path, right.path));
  state.blocked.sort(
    (left, right) => ascii(left.path, right.path) || ascii(left.reason, right.reason),
  );
  return state;
}

function validateRoot(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.includes("\0") ||
    !isAbsolute(value) ||
    parse(value).root === value ||
    normalize(value) !== value ||
    resolve(value) !== value
  )
    fail("invalid_root", "$.root");
  return safe("$.root", () => {
    const stat = lstatSync(value);
    if (!stat.isDirectory() || stat.isSymbolicLink() || realpathSync(value) !== value)
      fail("unsafe_root", "$.root");
    if (typeof process.getuid === "function" && stat.uid !== process.getuid())
      fail("unsafe_root", "$.root");
    if (platform() !== "win32" && (stat.mode & 0o022) !== 0) fail("unsafe_root", "$.root");
    return value;
  });
}

function visit(root: string, relativeDirectory: string, state: ScanState): void {
  const directory = relativeDirectory ? join(root, ...relativeDirectory.split("/")) : root;
  const directoryIdentity = stableDirectory(directory);
  const names = safe("$.root", () => readdirSync(directory)).sort(ascii);
  for (const name of names) {
    state.observed += 1;
    if (state.observed > SOURCE_SCAN_LIMITS.maxObservedEntries) fail("limit_exceeded", "$.entries");
    const rawRelative = relativeDirectory ? `${relativeDirectory}/${name}` : name;
    detectPackageManager(rawRelative, state);
    const decision = classifySourceRelativePath(rawRelative);
    if (!decision.allowed) {
      block(state, redactSourcePath(decision.path), mapPathReason(decision.reason));
      continue;
    }
    const normalizedPath = decision.path;
    if (state.paths.has(normalizedPath)) fail("invalid_state", "$.entries");
    state.paths.add(normalizedPath);
    const absolute = join(root, ...normalizedPath.split("/"));
    const stat = safe("$.root", () => lstatSync(absolute));
    if (stat.isSymbolicLink()) {
      block(state, redactSourcePath(normalizedPath), "symlink");
      continue;
    }
    if (typeof process.getuid === "function" && stat.uid !== process.getuid()) {
      block(state, redactSourcePath(normalizedPath), "wrong_owner");
      continue;
    }
    if (platform() !== "win32" && (stat.mode & 0o022) !== 0) {
      block(state, redactSourcePath(normalizedPath), "unsafe_mode");
      continue;
    }
    if (stat.isDirectory()) {
      visit(root, normalizedPath, state);
      continue;
    }
    if (!stat.isFile()) {
      block(state, redactSourcePath(normalizedPath), "non_regular");
      continue;
    }
    if (stat.nlink !== 1) {
      block(state, redactSourcePath(normalizedPath), "hardlink");
      continue;
    }
    if (!isSupportedText(normalizedPath)) {
      block(state, redactSourcePath(normalizedPath), "unsupported_extension");
      continue;
    }
    if (stat.size > SOURCE_SCAN_LIMITS.maxFileBytes) {
      block(state, redactSourcePath(normalizedPath), "file_too_large");
      continue;
    }
    if (state.files.length >= SOURCE_SCAN_LIMITS.maxAnalyzedEntries)
      fail("limit_exceeded", "$.entries");
    if (state.bytes + stat.size > SOURCE_SCAN_LIMITS.maxTotalBytes)
      fail("limit_exceeded", "$.bytes");
    const bytes = readRegularFile(absolute, stat);
    let content: string;
    try {
      content = UTF8.decode(bytes);
    } catch {
      block(state, redactSourcePath(normalizedPath), "invalid_utf8");
      continue;
    }
    if (content.includes("\0")) {
      block(state, redactSourcePath(normalizedPath), "nul_byte");
      continue;
    }
    state.bytes += bytes.byteLength;
    state.files.push({
      path: normalizedPath,
      content,
      digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
    });
  }
  stableDirectory(directory, directoryIdentity);
}

function stableDirectory(path: string, expected?: Stats): Stats {
  return safe("$.root", () => {
    const stat = lstatSync(path);
    if (
      !stat.isDirectory() ||
      stat.isSymbolicLink() ||
      realpathSync(path) !== path ||
      (typeof process.getuid === "function" && stat.uid !== process.getuid()) ||
      (platform() !== "win32" && (stat.mode & 0o022) !== 0) ||
      (expected !== undefined &&
        (stat.ino !== expected.ino ||
          stat.dev !== expected.dev ||
          stat.uid !== expected.uid ||
          stat.mode !== expected.mode))
    )
      fail("unsafe_root", "$.root");
    return stat;
  });
}

function readRegularFile(path: string, expected: Stats): Buffer {
  return safe("$.root", () => {
    if (NOFOLLOW === undefined) fail("unsafe_root", "$.root");
    const fd = openSync(path, constants.O_RDONLY | NOFOLLOW);
    try {
      const before = fstatSync(fd);
      if (
        !before.isFile() ||
        before.nlink !== 1 ||
        before.size !== expected.size ||
        before.ino !== expected.ino ||
        before.dev !== expected.dev ||
        (typeof process.getuid === "function" && before.uid !== process.getuid()) ||
        (platform() !== "win32" && (before.mode & 0o022) !== 0)
      )
        fail("unsafe_root", "$.root");
      const bytes = Buffer.alloc(expected.size);
      let offset = 0;
      while (offset < bytes.length) {
        const count = readSync(fd, bytes, offset, bytes.length - offset, offset);
        if (count <= 0) fail("filesystem_error", "$.root");
        offset += count;
      }
      const after = fstatSync(fd);
      if (
        after.size !== before.size ||
        after.mtimeMs !== before.mtimeMs ||
        after.ino !== before.ino ||
        after.dev !== before.dev
      )
        fail("unsafe_root", "$.root");
      return bytes;
    } finally {
      closeSync(fd);
    }
  });
}

function buildDetect(state: ScanState): SourceDetectResult {
  const framework = detectFramework(state);
  const capabilities = detectCapabilities(state);
  const repositoryDigest = digestValue(
    "khanect.source-analysis.repository.v1",
    state.files.map((file) => [file.path, file.digest]),
  );
  const adapterProposals: AdapterProposal[] =
    framework === "generic_js" || framework === "static_js" || framework === "legacy_js"
      ? []
      : [
          {
            adapter_id: `framework.${framework}`,
            framework,
            trust: "unsigned_advisory",
            reason_code: "framework_detected_no_trusted_adapter",
          },
        ];
  const withoutDigest = {
    schema_version: SOURCE_ANALYSIS_SCHEMA_VERSION,
    kind: SOURCE_DETECT_KIND,
    framework,
    package_manager: state.packageManager,
    capabilities,
    unsupported_enrichments: [
      "browser_runtime",
      "network_fetch",
      "project_config_execution",
      "runtime_routes",
      "trusted_adapter_not_run",
    ],
    adapter_proposals: adapterProposals,
    fingerprint: {
      observed_entries: state.observed,
      analyzed_files: state.files.length,
      analyzed_bytes: state.bytes,
      blocked_entries: state.blockedCount,
      repository_digest: repositoryDigest,
    },
    blocked: state.blocked.slice(0, DTO_ITEM_LIMIT),
  } satisfies Omit<SourceDetectResult, "result_digest">;
  return {
    ...withoutDigest,
    result_digest: digestValue("khanect.source-analysis.detect.v1", withoutDigest),
  };
}

function detectFramework(state: ScanState): SourceFramework {
  const paths = state.files.map((file) => file.path.toLowerCase());
  const packageFile = state.files.find((file) => file.path === "package.json");
  const packageNames = packageFile
    ? packageDependencyNames(packageFile.content)
    : new Set<string>();
  if (packageNames.has("next") || paths.some((path) => path.startsWith("next.config.")))
    return "nextjs";
  if (
    packageNames.has("@remix-run/react") ||
    paths.some((path) => path.startsWith("remix.config."))
  )
    return "remix";
  if (packageNames.has("astro") || paths.some((path) => path.startsWith("astro.config.")))
    return "astro";
  if (packageNames.has("nuxt") || paths.some((path) => path.startsWith("nuxt.config.")))
    return "nuxt";
  if (packageNames.has("@sveltejs/kit") || paths.some((path) => path.startsWith("svelte.config.")))
    return "sveltekit";
  if (packageNames.has("vite") || paths.some((path) => path.startsWith("vite.config.")))
    return "vite";
  if (paths.some((path) => /(^|\/)legacy(?:\.|\/)/.test(path))) return "legacy_js";
  if (paths.some((path) => path.endsWith(".html")) && !paths.includes("package.json"))
    return "static_js";
  return "generic_js";
}

function detectCapabilities(state: ScanState): SourceCapability[] {
  const set = new Set<SourceCapability>();
  for (const file of state.files) {
    const extension = extname(file.path).toLowerCase();
    if ([".js", ".jsx", ".mjs", ".cjs"].includes(extension)) set.add("javascript_syntax");
    if ([".ts", ".tsx", ".mts", ".cts"].includes(extension)) set.add("typescript_syntax");
    if (isRouteFile(file.path)) set.add("route_evidence");
    if (file.path === "package.json") set.add("package_manifest");
    if (extension === ".html") set.add("html_entry");
    if (/config\.|(^|\/)robots\.|(^|\/)sitemap\./i.test(file.path)) set.add("config_evidence");
    if (/metadata|layout|head|robots|sitemap/i.test(file.path)) set.add("metadata_evidence");
  }
  return [...set].sort(ascii);
}

function walkSyntax(
  source: ts.SourceFile,
  file: ScannedFile,
  routes: SourceRoute[],
  metadata: SourceMetadataSignal[],
  evidence: SourceEvidence[],
  evidenceState: { dropped: boolean },
): void {
  const visitNode = (node: ts.Node): void => {
    const symbol = declarationName(node);
    if (symbol && hasExportModifier(node)) {
      addEvidence(evidence, file, "export", symbol, "exported_symbol", "high", evidenceState);
      if (ROUTE_METHODS.has(symbol) && isRouteFile(file.path))
        routes.push({
          path: file.path,
          route: routeFromPath(file.path),
          kind: "api",
          confidence: "high",
        });
      if (METADATA_KEYS.has(symbol)) {
        metadata.push({ path: file.path, key: symbol, confidence: "high" });
        addEvidence(evidence, file, "metadata", symbol, "exported_metadata", "high", evidenceState);
      }
    }
    if (ts.isPropertyAssignment(node) || ts.isPropertySignature(node)) {
      const key = propertyName(node.name);
      if (key && METADATA_KEYS.has(key)) {
        metadata.push({ path: file.path, key, confidence: "medium" });
        addEvidence(evidence, file, "metadata", key, "metadata_property", "medium", evidenceState);
      }
    }
    ts.forEachChild(node, visitNode);
  };
  visitNode(source);
}

function addPathEvidence(
  file: ScannedFile,
  framework: SourceFramework,
  routes: SourceRoute[],
  metadata: SourceMetadataSignal[],
  evidence: SourceEvidence[],
  evidenceState: { dropped: boolean },
): void {
  if (file.path === "package.json")
    addEvidence(
      evidence,
      file,
      "package_manifest",
      null,
      "package_manifest",
      "high",
      evidenceState,
    );
  if (isFrameworkConfig(file.path))
    addEvidence(evidence, file, "config", null, `${framework}_config`, "high", evidenceState);
  if (file.path.endsWith(".html"))
    addEvidence(evidence, file, "html_entry", null, "html_entry", "high", evidenceState);
  if (isRouteFile(file.path)) {
    const kind = isApiRoute(file.path) ? "api" : "page";
    routes.push({ path: file.path, route: routeFromPath(file.path), kind, confidence: "medium" });
    addEvidence(evidence, file, "route", null, `${kind}_path`, "medium", evidenceState);
  }
  for (const key of ["robots", "sitemap"] as const) {
    if (new RegExp(`(^|/)${key}(\\.|/)`, "i").test(file.path)) {
      metadata.push({ path: file.path, key, confidence: "high" });
      addEvidence(evidence, file, "metadata", key, `${key}_path`, "high", evidenceState);
    }
  }
}

function addEvidence(
  evidence: SourceEvidence[],
  file: ScannedFile,
  kind: SourceEvidenceKind,
  symbol: string | null,
  detailCode: string,
  confidence: SourceEvidence["confidence"],
  evidenceState: { dropped: boolean },
): void {
  if (evidence.length >= DTO_ITEM_LIMIT) {
    evidenceState.dropped = true;
    return;
  }
  const identity = {
    kind,
    path: file.path,
    symbol,
    detail_code: detailCode,
    content_digest: file.digest,
  };
  evidence.push({
    evidence_id: digestValue("khanect.source-analysis.evidence.v1", identity).replace(
      "sha256:",
      "evidence:sha256:",
    ),
    kind,
    path: file.path,
    symbol,
    detail_code: detailCode,
    content_digest: file.digest,
    confidence,
  });
}

function block(state: ScanState, path: string, reason: SourceBlockedEntry["reason"]): void {
  state.blockedCount += 1;
  if (state.blocked.length < DTO_ITEM_LIMIT) state.blocked.push({ path, reason });
}

function mapPathReason(reason: SourcePathBlockReason | undefined): SourceBlockedEntry["reason"] {
  return reason ?? "invalid_path";
}

function detectPackageManager(path: string, state: ScanState): void {
  const name = basename(path).toLowerCase();
  const next: SourcePackageManager =
    name === "pnpm-lock.yaml"
      ? "pnpm"
      : name === "yarn.lock"
        ? "yarn"
        : name === "bun.lock" || name === "bun.lockb"
          ? "bun"
          : name === "package-lock.json"
            ? "npm"
            : "unknown";
  const order: SourcePackageManager[] = ["pnpm", "yarn", "bun", "npm", "unknown"];
  if (order.indexOf(next) < order.indexOf(state.packageManager)) state.packageManager = next;
}

function packageDependencyNames(content: string): Set<string> {
  try {
    const value = JSON.parse(content) as Record<string, unknown>;
    const names = new Set<string>();
    for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
      const record = value[field];
      if (record && typeof record === "object" && !Array.isArray(record))
        for (const key of Object.keys(record)) names.add(key);
    }
    return names;
  } catch {
    return new Set();
  }
}

function isSupportedText(path: string): boolean {
  return basename(path) === "package.json" || TEXT_EXTENSIONS.has(extname(path).toLowerCase());
}

function scriptKind(extension: string): ts.ScriptKind {
  if (extension === ".jsx") return ts.ScriptKind.JSX;
  if (extension === ".tsx") return ts.ScriptKind.TSX;
  if ([".ts", ".mts", ".cts"].includes(extension)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function declarationName(node: ts.Node): string | null {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isClassDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node) ||
    ts.isEnumDeclaration(node)
  )
    return node.name?.text ?? null;
  if (ts.isVariableStatement(node)) {
    const declaration = node.declarationList.declarations[0];
    return declaration && ts.isIdentifier(declaration.name) ? declaration.name.text : null;
  }
  return null;
}

function hasExportModifier(node: ts.Node): boolean {
  return Boolean(
    ts.canHaveModifiers(node) &&
    ts.getModifiers(node)?.some((item) => item.kind === ts.SyntaxKind.ExportKeyword),
  );
}

function propertyName(name: ts.PropertyName): string | null {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)
    ? name.text
    : null;
}

function isFrameworkConfig(path: string): boolean {
  return /^(?:next|vite|remix|astro|nuxt|svelte)\.config\.(?:js|cjs|mjs|ts|mts|cts)$/i.test(path);
}

function isRouteFile(path: string): boolean {
  return (
    /(^|\/)(?:app|pages|routes)\//.test(path) ||
    /(?:^|\/)route\.(?:js|jsx|ts|tsx)$/.test(path) ||
    /(?:^|\/)\+(?:page|server)\.(?:js|ts|svelte)$/.test(path)
  );
}

function isApiRoute(path: string): boolean {
  return /(^|\/)api\//.test(path) || /(?:^|\/)(?:route|\+server)\./.test(path);
}

function routeFromPath(path: string): string {
  let route = path
    .replace(/^src\//, "")
    .replace(/^(?:app|pages|routes)\//, "")
    .replace(/\/(?:page|route|index|\+page|\+server)\.[^.]+$/, "")
    .replace(/(?:page|route|index|\+page|\+server)\.[^.]+$/, "")
    .replace(/\.[^.]+$/, "")
    .replace(/\[\.\.\.([^\]]+)]/g, "*$1")
    .replace(/\[([^\]]+)]/g, ":$1")
    .replace(/\/+$/g, "");
  if (route.startsWith("api/")) route = route.replace(/^api\//, "api/");
  return `/${route}`.replace(/\/+/g, "/").replace(/\/$/, "") || "/";
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function unique<T>(values: readonly T[], identity: (value: T) => string): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = identity(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function routeOrder(left: SourceRoute, right: SourceRoute): number {
  return (
    ascii(left.route, right.route) || ascii(left.path, right.path) || ascii(left.kind, right.kind)
  );
}
function metadataOrder(left: SourceMetadataSignal, right: SourceMetadataSignal): number {
  return ascii(left.path, right.path) || ascii(left.key, right.key);
}
function evidenceOrder(left: SourceEvidence, right: SourceEvidence): number {
  return (
    ascii(left.path, right.path) ||
    ascii(left.kind, right.kind) ||
    ascii(left.evidence_id, right.evidence_id)
  );
}
function diagnosticOrder(left: SourceDiagnostic, right: SourceDiagnostic): number {
  return (
    ascii(left.path, right.path) ||
    left.line - right.line ||
    left.character - right.character ||
    left.code - right.code
  );
}
function ascii(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
