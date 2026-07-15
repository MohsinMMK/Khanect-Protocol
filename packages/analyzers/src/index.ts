import { types } from "node:util";
import {
  analyzeSourceRepository,
  detectSourceRepository,
  type SourceAnalysisResult,
  type SourceDetectResult,
} from "@khanect/source-analysis";
import {
  verifyAdapterExecutionContext,
  verifyAdapterExecutionResult,
  type AdapterExecutionResult,
} from "@khanect/tool-adapters";

export const ANALYZERS_DESCRIPTOR = {
  name: "@khanect/analyzers",
  summary: "safe fixture-only URL and repository analyzer adapters",
  layer: "worker package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof ANALYZERS_DESCRIPTOR;

export type EvidenceConfidence = "high" | "medium" | "low";

export interface AnalyzerEvidenceRef {
  kind: string;
  source: string;
  selector?: string;
  confidence: EvidenceConfidence;
  detail?: string;
}

export interface SafetyBlock {
  code: string;
  message: string;
  evidence?: string;
}

export interface UrlExtractionFixture {
  startUrl: string;
  html: string;
  maxLinks?: number;
  allowedOrigins?: readonly string[];
  forbiddenActions?: readonly string[];
}

export interface UrlExtractionResult {
  startUrl: string;
  origin: string;
  title: string | null;
  headings: readonly string[];
  forms: readonly ExtractedForm[];
  links: readonly ExtractedLink[];
  buttons: readonly string[];
  statusMessages: readonly string[];
  evidence: readonly AnalyzerEvidenceRef[];
  safetyBlocks: readonly SafetyBlock[];
  confidence: EvidenceConfidence;
  safeCrawlLog: readonly string[];
}

export interface ExtractedForm {
  selector: string;
  method: string;
  action: string | null;
  inputs: readonly ExtractedInput[];
  buttons: readonly string[];
  blockedActions: readonly SafetyBlock[];
}

export interface ExtractedInput {
  name: string | null;
  type: string;
  label: string | null;
  valuePreview: string | null;
  redacted: boolean;
}

export interface ExtractedLink {
  href: string;
  text: string;
  sameOrigin: boolean;
  blocked: boolean;
  reason?: string;
}

export interface RepositoryAnalysisFixture {
  files: Readonly<Record<string, string>>;
  forbiddenPaths?: readonly string[];
}

export interface RepositoryAnalysisResult {
  framework: string;
  packageManager: string;
  fingerprint: {
    fileCount: number;
    analyzedFileCount: number;
    skippedFileCount: number;
  };
  routes: readonly RepoMapping[];
  apiHandlers: readonly RepoMapping[];
  schemas: readonly RepoMapping[];
  authGuards: readonly RepoMapping[];
  forms: readonly RepoMapping[];
  openApiClues: readonly RepoMapping[];
  evidence: readonly AnalyzerEvidenceRef[];
  skippedPaths: readonly SkippedPath[];
  warnings: readonly SafetyBlock[];
  confidence: EvidenceConfidence;
}

export interface RepoMapping {
  kind: string;
  path: string;
  symbol?: string;
  method?: string;
  route?: string;
  confidence: EvidenceConfidence;
}

export interface SkippedPath {
  path: string;
  reason: string;
}

export interface LocalSourceAnalysisOptions {
  root: string;
  adapter_result?: AdapterExecutionResult;
}

export class LocalSourceAnalysisError extends Error {
  readonly code = "invalid_input" as const;
  readonly path: string;

  constructor(path: string) {
    super(`invalid_input:${path}`);
    Object.defineProperties(this, {
      name: { value: "LocalSourceAnalysisError", enumerable: false },
      stack: { value: undefined, enumerable: false },
      toJSON: { value: undefined, enumerable: false },
    });
    this.path = path;
  }
}

export interface LocalSourceBridgeResult {
  detect: SourceDetectResult;
  analysis: SourceAnalysisResult;
  compatibility: RepositoryAnalysisResult;
}

export function analyzeLocalSourceRepository(
  options: LocalSourceAnalysisOptions,
): LocalSourceBridgeResult {
  const input = validateLocalSourceOptions(options);
  const detect = detectSourceRepository({ root: input.root });
  const analysis = analyzeSourceRepository({ root: input.root });
  const routes = analysis.routes
    .filter((route) => route.kind === "page")
    .map((route) => ({
      kind: "route",
      path: route.path,
      route: route.route,
      confidence: route.confidence,
    }));
  const apiHandlers = analysis.routes
    .filter((route) => route.kind === "api")
    .map((route) => ({
      kind: "api_handler",
      path: route.path,
      route: route.route,
      confidence: route.confidence,
    }));
  const evidence: AnalyzerEvidenceRef[] = analysis.evidence.map((item) => ({
    kind: `source.${item.kind}`,
    source: item.path,
    ...(item.symbol === null ? {} : { selector: item.symbol }),
    confidence: item.confidence,
    detail: item.detail_code,
  }));
  if (
    input.adapter_result?.status === "completed" &&
    input.adapter_result.output &&
    verifyAdapterExecutionContext(input.adapter_result, analysis.result_digest, input.root)
  )
    for (const item of input.adapter_result.output.result.evidence)
      evidence.push({
        kind: `adapter.${item.kind}`,
        source: item.path ?? `adapter:${input.adapter_result.trust.adapter_id}`,
        confidence: item.confidence,
        detail: item.evidence_id,
      });
  evidence.sort((left, right) =>
    left.source < right.source
      ? -1
      : left.source > right.source
        ? 1
        : left.kind < right.kind
          ? -1
          : left.kind > right.kind
            ? 1
            : 0,
  );
  const skippedPaths = analysis.blocked.map((item) => ({
    path: item.path,
    reason: item.reason,
  }));
  const warnings: SafetyBlock[] = [
    ...analysis.limitations.map((limitation) => ({
      code: limitation,
      message: "Local syntax evidence limitation.",
    })),
    ...(input.adapter_result &&
    (input.adapter_result.status !== "completed" ||
      !verifyAdapterExecutionContext(input.adapter_result, analysis.result_digest, input.root))
      ? [
          {
            code:
              input.adapter_result.status === "completed"
                ? "adapter_source_analysis_mismatch"
                : input.adapter_result.reason_code,
            message: "Adapter enrichment was not accepted as evidence.",
          },
        ]
      : []),
  ];
  const compatibility: RepositoryAnalysisResult = {
    framework: detect.framework,
    packageManager: detect.package_manager,
    fingerprint: {
      fileCount: detect.fingerprint.observed_entries,
      analyzedFileCount: detect.fingerprint.analyzed_files,
      skippedFileCount: detect.fingerprint.blocked_entries,
    },
    routes,
    apiHandlers,
    schemas: [],
    authGuards: [],
    forms: [],
    openApiClues: analysis.evidence
      .filter((item) => /openapi/i.test(item.path))
      .map((item) => ({
        kind: "openapi_clue",
        path: item.path,
        confidence: item.confidence,
      })),
    evidence,
    skippedPaths,
    warnings,
    confidence: evidence.length > 0 ? "high" : "low",
  };
  return deepFreezeBridge({ detect, analysis, compatibility });
}

function validateLocalSourceOptions(value: unknown): LocalSourceAnalysisOptions {
  if (types.isProxy(value) || !value || typeof value !== "object" || Array.isArray(value))
    throw new LocalSourceAnalysisError("$");
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some((key) => typeof key !== "string") ||
    !keys.includes("root") ||
    keys.some((key) => key !== "root" && key !== "adapter_result") ||
    Object.values(descriptors).some((descriptor) => !("value" in descriptor))
  )
    throw new LocalSourceAnalysisError("$");
  const input = value as LocalSourceAnalysisOptions;
  if (typeof input.root !== "string") throw new LocalSourceAnalysisError("$.root");
  if (input.adapter_result !== undefined && !verifyAdapterExecutionResult(input.adapter_result))
    throw new LocalSourceAnalysisError("$.adapter_result");
  return input;
}

function deepFreezeBridge<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreezeBridge(child);
  }
  return value;
}

const SECRET_KEY_RE =
  /(?:password|passwd|token|secret|api[_-]?key|cookie|session|authorization|auth)/i;
const SECRET_VALUE_RE =
  /(?:secret|token|api[_-]?key|password|session|bearer|authorization)[\w:=._-]*/i;
const DEFAULT_IGNORED_PATHS = [
  ".git/",
  "node_modules/",
  "dist/",
  "build/",
  "coverage/",
  ".next/",
  ".turbo/",
  ".cache/",
  ".env",
  "pnpm-lock.yaml",
  "package-lock.json",
  "yarn.lock",
] as const;
const ROUTE_EXTENSIONS = /\.(ts|tsx|js|jsx|py|rb|go|java|cs)$/i;

export function describeWorkspace(): KhanectDescriptor {
  return ANALYZERS_DESCRIPTOR;
}

export function extractUrlEvidence(fixture: UrlExtractionFixture): UrlExtractionResult {
  const blocks: SafetyBlock[] = [];
  const parsed = parseSafeUrl(fixture.startUrl, blocks);
  if (!parsed) {
    return {
      startUrl: sanitizeUrl(fixture.startUrl),
      origin: "",
      title: null,
      headings: [],
      forms: [],
      links: [],
      buttons: [],
      statusMessages: [],
      evidence: [],
      safetyBlocks: blocks,
      confidence: "low",
      safeCrawlLog: ["blocked_invalid_or_unsafe_start_url"],
    };
  }

  const allowedOrigins = new Set([parsed.origin, ...(fixture.allowedOrigins ?? [])]);
  const html = fixture.html;
  const title = firstMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const headings = [...html.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)]
    .map((match) => cleanText(match[1] ?? ""))
    .filter(Boolean);
  const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/gi)]
    .map((match) => cleanText(match[1] ?? ""))
    .filter(Boolean);
  const statusMessages = extractStatusMessages(html);
  const forms = extractForms(html, parsed, fixture.forbiddenActions ?? []);
  const links = extractLinks(html, parsed, allowedOrigins, fixture.maxLinks ?? 25);
  const evidence: AnalyzerEvidenceRef[] = [];

  if (title)
    evidence.push({
      kind: "page_title",
      source: parsed.href,
      selector: "title",
      confidence: "high",
      detail: cleanText(title),
    });
  headings.forEach((heading, index) =>
    evidence.push({
      kind: "heading",
      source: parsed.href,
      selector: `h${index + 1}`,
      confidence: "high",
      detail: heading,
    }),
  );
  forms.forEach((form) =>
    evidence.push({
      kind: "form",
      source: parsed.href,
      selector: form.selector,
      confidence: form.blockedActions.length ? "medium" : "high",
      detail: form.action ?? "same-page",
    }),
  );
  links
    .filter((link) => !link.blocked)
    .forEach((link) =>
      evidence.push({ kind: "link", source: link.href, confidence: "medium", detail: link.text }),
    );
  blocks.push(
    ...forms.flatMap((form) => form.blockedActions),
    ...links
      .filter((link) => link.blocked)
      .map((link) => ({
        code: "cross_origin_link_blocked",
        message: link.reason ?? "Link blocked by crawl boundary.",
        evidence: sanitizeUrl(link.href),
      })),
  );

  return {
    startUrl: parsed.href,
    origin: parsed.origin,
    title: title ? cleanText(title) : null,
    headings,
    forms,
    links,
    buttons,
    statusMessages,
    evidence,
    safetyBlocks: blocks,
    confidence: blocks.some((block) => block.code === "start_url_private_host") ? "low" : "high",
    safeCrawlLog: ["fixture_html_parsed", "no_network_fetch", "no_form_submit", "no_click_actions"],
  };
}

export function analyzeRepositoryFixture(
  fixture: RepositoryAnalysisFixture,
): RepositoryAnalysisResult {
  const forbiddenPaths = fixture.forbiddenPaths ?? [];
  const entries = Object.entries(fixture.files).sort(([a], [b]) => a.localeCompare(b));
  const skippedPaths: SkippedPath[] = [];
  const analyzed: Array<[string, string]> = [];

  for (const [rawPath, content] of entries) {
    const normalizedPath = normalizePath(rawPath);
    const skipReason = skippedReason(normalizedPath, forbiddenPaths);
    if (skipReason) skippedPaths.push({ path: redactPath(normalizedPath), reason: skipReason });
    else analyzed.push([normalizedPath, content]);
  }

  const routes: RepoMapping[] = [];
  const apiHandlers: RepoMapping[] = [];
  const schemas: RepoMapping[] = [];
  const authGuards: RepoMapping[] = [];
  const forms: RepoMapping[] = [];
  const openApiClues: RepoMapping[] = [];

  for (const [path, content] of analyzed) {
    if (isRoutePath(path))
      routes.push({ kind: "route", path, route: routeFromPath(path), confidence: "medium" });
    if (isApiHandler(path, content)) apiHandlers.push(...extractApiHandlers(path, content));
    if (isSchemaFile(path, content))
      schemas.push(
        withOptionalSymbol({ kind: "schema", path, confidence: "medium" }, firstSymbol(content)),
      );
    if (/(requireAuth|authGuard|withAuth|middleware|Authorization|Bearer)/.test(content))
      authGuards.push(
        withOptionalSymbol(
          { kind: "auth_guard", path, confidence: "medium" },
          firstSymbol(content),
        ),
      );
    if (/<form\b|useForm\(|Form\b/.test(content))
      forms.push(
        withOptionalSymbol({ kind: "form", path, confidence: "medium" }, firstSymbol(content)),
      );
    if (
      /openapi|swagger|OpenAPI/i.test(path) ||
      /openapi:\s*['"]?3\.|swagger:\s*['"]?2\./i.test(content)
    )
      openApiClues.push(
        withOptionalSymbol({ kind: "openapi", path, confidence: "high" }, firstSymbol(content)),
      );
  }

  const evidence: AnalyzerEvidenceRef[] = [
    ...routes,
    ...apiHandlers,
    ...schemas,
    ...authGuards,
    ...forms,
    ...openApiClues,
  ]
    .map((mapping) =>
      withOptionalEvidenceFields(
        {
          kind: mapping.kind,
          source: mapping.path,
          confidence: mapping.confidence,
        },
        mapping.symbol,
        mapping.route ?? mapping.method,
      ),
    )
    .sort((a, b) => a.source.localeCompare(b.source) || a.kind.localeCompare(b.kind));
  const warnings = skippedPaths.length
    ? [
        {
          code: "repo_paths_skipped",
          message: "Ignored or forbidden repository paths skipped without content analysis.",
          evidence: String(skippedPaths.length),
        },
      ]
    : [];

  return {
    framework: detectFramework(analyzed),
    packageManager: detectPackageManager(entries.map(([path]) => normalizePath(path))),
    fingerprint: {
      fileCount: entries.length,
      analyzedFileCount: analyzed.length,
      skippedFileCount: skippedPaths.length,
    },
    routes,
    apiHandlers,
    schemas,
    authGuards,
    forms,
    openApiClues,
    evidence,
    skippedPaths,
    warnings,
    confidence: evidence.length ? "high" : "low",
  };
}

function parseSafeUrl(input: string, blocks: SafetyBlock[]): URL | null {
  try {
    const url = new URL(input);
    if (!["https:", "http:"].includes(url.protocol)) {
      blocks.push({
        code: "start_url_invalid_scheme",
        message: "Only HTTP(S) URLs may be analyzed.",
        evidence: sanitizeUrl(input),
      });
      return null;
    }
    if (isPrivateOrLocalHost(url.hostname)) {
      blocks.push({
        code: "start_url_private_host",
        message: "Private, localhost, and metadata hosts are blocked for SSRF safety.",
        evidence: sanitizeUrl(input),
      });
      return null;
    }
    return new URL(sanitizeUrl(url.href));
  } catch {
    blocks.push({
      code: "start_url_invalid",
      message: "Start URL is not parseable.",
      evidence: sanitizeUrl(input),
    });
    return null;
  }
}

function extractForms(
  html: string,
  baseUrl: URL,
  forbiddenActions: readonly string[],
): ExtractedForm[] {
  return [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].map((match, index) => {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const method = (attr(attrs, "method") ?? "get").toLowerCase();
    const action = resolveFixtureUrl(attr(attrs, "action") ?? baseUrl.href, baseUrl);
    const inputs = extractInputs(body);
    const buttons = [...body.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/gi)]
      .map((button) => cleanText(button[1] ?? ""))
      .filter(Boolean);
    const blockedActions = destructiveBlocks([...buttons, action ?? "", ...forbiddenActions]);
    if (method !== "get")
      blockedActions.push({
        code: "form_submission_not_performed",
        message: "Non-GET form discovered but never submitted.",
        evidence: action ?? baseUrl.href,
      });
    return {
      selector: `form:nth-of-type(${index + 1})`,
      method,
      action,
      inputs,
      buttons,
      blockedActions,
    };
  });
}

function extractInputs(html: string): ExtractedInput[] {
  return [...html.matchAll(/<(input|textarea|select)\b([^>]*)>/gi)].map((match) => {
    const attrs = match[2] ?? "";
    const name = attr(attrs, "name") ?? attr(attrs, "id");
    const type = attr(attrs, "type") ?? match[1]?.toLowerCase() ?? "text";
    const value = attr(attrs, "value");
    const redacted = SECRET_KEY_RE.test(`${name ?? ""} ${type}`) || isSecretLikeValue(value);
    return {
      name: name ?? null,
      type,
      label: name ? humanize(name) : null,
      valuePreview: redacted ? "[REDACTED]" : (value ?? null),
      redacted,
    };
  });
}

function extractLinks(
  html: string,
  baseUrl: URL,
  allowedOrigins: ReadonlySet<string>,
  maxLinks: number,
): ExtractedLink[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].slice(0, maxLinks).map((match) => {
    const rawHref = attr(match[1] ?? "", "href") ?? "";
    const text = cleanText(match[2] ?? "");
    const href = resolveFixtureUrl(rawHref, baseUrl) ?? sanitizeUrl(rawHref);
    const parsed = safeUrlOrNull(href);
    const sameOrigin = parsed ? parsed.origin === baseUrl.origin : false;
    const allowed = parsed ? allowedOrigins.has(parsed.origin) : false;
    const privateHost = parsed ? isPrivateOrLocalHost(parsed.hostname) : false;
    const blocked = !parsed || privateHost || !allowed;
    const reason = blocked
      ? privateHost
        ? "Private host link blocked."
        : "Cross-origin or invalid link blocked by default."
      : undefined;
    return reason
      ? { href: parsed ? sanitizeUrl(parsed.href) : href, text, sameOrigin, blocked, reason }
      : { href: parsed ? sanitizeUrl(parsed.href) : href, text, sameOrigin, blocked };
  });
}

function extractStatusMessages(html: string): string[] {
  return [
    ...html.matchAll(
      /<(?:div|span|p)[^>]*(?:role=["']status["']|aria-live=["'][^"']+["']|class=["'][^"']*(?:status|alert|error|success)[^"']*["'])[^>]*>([\s\S]*?)<\/(?:div|span|p)>/gi,
    ),
  ]
    .map((match) => cleanText(match[1] ?? ""))
    .filter(Boolean);
}

function destructiveBlocks(values: readonly string[]): SafetyBlock[] {
  const forbidden =
    /(delete|destroy|remove|send|email|invite|charge|bill|subscribe|cancel|bulk|irreversible)/i;
  return values
    .filter((value) => forbidden.test(value))
    .map((value) => ({
      code: "destructive_action_blocked",
      message: "Destructive or forbidden action identified and blocked.",
      evidence: cleanText(value),
    }));
}

function skippedReason(path: string, forbiddenPaths: readonly string[]): string | null {
  if (/(^|\/)\.env[^/]*$/.test(path)) return "default_ignored_path";
  if (
    DEFAULT_IGNORED_PATHS.some(
      (ignored) => path === ignored || path.startsWith(ignored) || path.endsWith(`/${ignored}`),
    )
  )
    return "default_ignored_path";
  if (
    forbiddenPaths.some(
      (forbidden) =>
        path === normalizePath(forbidden) ||
        path.startsWith(`${normalizePath(forbidden).replace(/\/$/, "")}/`),
    )
  )
    return "caller_forbidden_path";
  if (SECRET_KEY_RE.test(path) && /(^|\/)\.env|secret|token|cookie/i.test(path))
    return "secret_like_path";
  return null;
}

function isRoutePath(path: string): boolean {
  return (
    ROUTE_EXTENSIONS.test(path) &&
    (/(^|\/)(pages|routes|app)\//.test(path) || /\broute\.(ts|js)$/.test(path))
  );
}

function isApiHandler(path: string, content: string): boolean {
  return (
    ROUTE_EXTENSIONS.test(path) &&
    (/(^|\/)(api|routes)\//.test(path) ||
      /\b(GET|POST|PUT|PATCH|DELETE)\s*\(/.test(content) ||
      /router\.(get|post|put|patch|delete)\s*\(/i.test(content))
  );
}

function extractApiHandlers(path: string, content: string): RepoMapping[] {
  const methods = new Set<string>();
  for (const match of content.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)\s*\(/g))
    methods.add(match[1] ?? "");
  for (const match of content.matchAll(/router\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"]+)/gi))
    methods.add((match[1] ?? "").toUpperCase());
  if (methods.size === 0) methods.add("GET");
  return [...methods]
    .filter(Boolean)
    .sort()
    .map((method) =>
      withOptionalSymbol(
        {
          kind: "api_handler",
          path,
          method,
          route: routeFromPath(path),
          confidence: "medium" as const,
        },
        firstSymbol(content),
      ),
    );
}

function withOptionalSymbol(
  mapping: Omit<RepoMapping, "symbol">,
  symbol: string | undefined,
): RepoMapping {
  return symbol ? { ...mapping, symbol } : mapping;
}

function withOptionalEvidenceFields(
  evidence: Omit<AnalyzerEvidenceRef, "selector" | "detail">,
  selector: string | undefined,
  detail: string | undefined,
): AnalyzerEvidenceRef {
  return {
    ...evidence,
    ...(selector ? { selector } : {}),
    ...(detail ? { detail } : {}),
  };
}

function isSchemaFile(path: string, content: string): boolean {
  return (
    /schema|validator|model|types?/.test(path) ||
    /z\.object|interface\s+\w+|type\s+\w+\s*=/.test(content)
  );
}

function detectFramework(files: readonly (readonly [string, string])[]): string {
  const names = files.map(([path]) => path).join("\n");
  const packageJson = files.find(([path]) => path === "package.json")?.[1] ?? "";
  if (/next\b/.test(packageJson) || /(^|\/)app\//.test(names) || /(^|\/)pages\//.test(names))
    return "nextjs_or_react";
  if (/vite\b|react\b/.test(packageJson)) return "vite_react";
  if (/fastapi|requirements\.txt/.test(`${packageJson}\n${names}`)) return "python_fastapi";
  if (/express\b/.test(packageJson)) return "node_express";
  return "unknown";
}

function detectPackageManager(paths: readonly string[]): string {
  if (paths.includes("pnpm-lock.yaml")) return "pnpm";
  if (paths.includes("yarn.lock")) return "yarn";
  if (paths.includes("package-lock.json")) return "npm";
  if (paths.includes("package.json")) return "npm_or_pnpm";
  if (paths.includes("requirements.txt")) return "pip";
  return "unknown";
}

function routeFromPath(path: string): string {
  return (
    "/" +
    path
      .replace(/\\/g, "/")
      .replace(/^src\//, "")
      .replace(/^(app|pages|routes|api)\//, "")
      .replace(/\/route\.(ts|js)$/, "")
      .replace(/\.(tsx|ts|jsx|js|py|rb|go|java|cs)$/, "")
      .replace(/index$/, "")
      .replace(/\[([^\]]+)\]/g, ":$1")
      .replace(/\/+/g, "/")
      .replace(/\/$/, "")
  );
}

function firstSymbol(content: string): string | undefined {
  return (
    firstMatch(
      content,
      /(?:export\s+)?(?:async\s+)?(?:function|class|interface|type|const)\s+(\w+)/,
    ) ?? undefined
  );
}

function resolveFixtureUrl(raw: string, baseUrl: URL): string | null {
  try {
    return sanitizeUrl(new URL(raw, baseUrl).href);
  } catch {
    return null;
  }
}

function safeUrlOrNull(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function sanitizeUrl(raw: string): string {
  try {
    const url = new URL(raw);
    for (const key of url.searchParams.keys()) {
      const value = url.searchParams.get(key) ?? "";
      if (SECRET_KEY_RE.test(key) || isSecretLikeValue(value))
        url.searchParams.set(key, "[REDACTED]");
    }
    return url.toString();
  } catch {
    return raw
      .replace(
        /((?:token|secret|api[_-]?key|password|session)[^=\s]*)=([^&\s]+)/gi,
        "$1=[REDACTED]",
      )
      .replace(SECRET_VALUE_RE, "[REDACTED]");
  }
}

function isPrivateOrLocalHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (/^(localhost|127\.|10\.|0\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.)/.test(host))
    return true;
  if (
    host === "::1" ||
    host.startsWith("fe80:") ||
    (host.includes(":") && (host.startsWith("fc") || host.startsWith("fd")))
  )
    return true;
  const mapped = host.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (mapped) return isPrivateOrLocalHost(mapped);
  const hexMapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (hexMapped) {
    const first = Number.parseInt(hexMapped[1] ?? "0", 16);
    const second = Number.parseInt(hexMapped[2] ?? "0", 16);
    const ipv4 = `${(first >> 8) & 255}.${first & 255}.${(second >> 8) & 255}.${second & 255}`;
    return isPrivateOrLocalHost(ipv4);
  }
  return false;
}

function isSecretLikeValue(value: string | null | undefined): boolean {
  return value ? SECRET_VALUE_RE.test(value) : false;
}

function redactPath(path: string): string {
  return path
    .split("/")
    .map((part) => (SECRET_KEY_RE.test(part) ? "[REDACTED]" : part))
    .join("/");
}

function attr(attrs: string, name: string): string | null {
  const match =
    attrs.match(new RegExp(`${name}\\s*=\\s*(["'])(.*?)\\1`, "i")) ??
    attrs.match(new RegExp(`${name}\\s*=\\s*([^\\s>]+)`, "i"));
  return match?.[2] ?? match?.[1] ?? null;
}

function firstMatch(input: string, regex: RegExp): string | null {
  const match = input.match(regex);
  return match?.[1] ? cleanText(match[1]) : null;
}

function cleanText(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function humanize(input: string): string {
  return input.replace(/[_-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "");
}
