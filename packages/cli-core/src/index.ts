import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { chmodSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { homedir, platform, release } from "node:os";
import { createHash } from "node:crypto";
import {
  invokeRuntimeTool,
  listRuntimeTools,
  loadMcpRuntimeBundle,
  McpRuntimeError,
  type JsonObject,
} from "@khanect/mcp-runtime";
import { runLocalMcpServer } from "@khanect/mcp-server";
import { applyPatchBundle, PatchSafetyError, previewPatchBundle } from "@khanect/patches";
import {
  createFinalReleaseAudit,
  type FinalReleaseAuditSummary,
  type ReleaseAuditValidationEvidence,
} from "@khanect/readiness";
import {
  PersistenceAdapterError,
  PERSISTENCE_PROVIDERS,
  generatePersistenceProposal,
  type PersistenceProvider,
} from "@khanect/persistence-adapters";
import {
  SourceAnalysisError,
  analyzeSourceRepository,
  detectSourceRepository,
} from "@khanect/source-analysis";

export const CLI_CORE_DESCRIPTOR = {
  name: "@khanect/cli-core",
  summary: "CLI command primitives",
  layer: "local package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof CLI_CORE_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return CLI_CORE_DESCRIPTOR;
}

export interface CliOptions {
  argv: readonly string[];
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  now?: Date;
  mcpServerRunner?: (options: { bundlePath: string; cwd: string }) => Promise<void>;
}

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  json: boolean;
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

type CommandOutcome = {
  code?: string;
  message: string;
  data?: JsonValue;
  rawJson?: JsonValue;
  lines?: string[];
};

type ParsedArgs = {
  command: string[];
  flags: Map<string, string | boolean>;
};

interface CliContext {
  env: NodeJS.ProcessEnv;
  cwd: string;
  now: Date;
  mcpServerRunner?: (options: { bundlePath: string; cwd: string }) => Promise<void>;
}

interface SessionState {
  schema_version: "2026-05";
  profile: string;
  api_url: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
  token_storage: "mock-file-redacted";
  token_hint: "mock-token-redacted";
  created_at: string;
  updated_at: string;
}

interface ProjectLinkState {
  [key: string]: JsonValue;
  schema_version: "2026-05";
  project_id: string;
  website_id: string;
  default_url: string | null;
  api_url: string;
  repo_root: string;
  repo_fingerprint: string;
  framework: string;
  artifact_dir: string;
  created_at: string;
  updated_at: string;
}

const API_COMPATIBILITY = "2026-05";
const CLI_VERSION = "0.1.0-beta";
const DEFAULT_API_URL = "https://api.khanect.dev";
const DEFAULT_PROFILE = "default";
const REDACTED = "[redacted]";
const SENSITIVE_KEY_PATTERN = /(token|secret|password|cookie|authorization|key)/i;
const TOKEN_VALUE_PATTERN =
  /(Bearer\s+)?[A-Za-z0-9_-]{20,}\.[A-Za-z0-9._-]+|mock_[A-Za-z0-9_-]*token[A-Za-z0-9_-]*/gi;

export async function runKhanectCli(options: CliOptions): Promise<CliResult> {
  const env = options.env ?? process.env;
  const cwd = resolve(options.cwd ?? process.cwd());
  const now = options.now ?? new Date();
  const parsed = parseArgs(options.argv);
  const json = Boolean(parsed.flags.get("json"));

  try {
    const outcome = await executeCommand(parsed, {
      env,
      cwd,
      now,
      ...(options.mcpServerRunner === undefined
        ? {}
        : { mcpServerRunner: options.mcpServerRunner }),
    });
    return formatSuccess(outcome, json);
  } catch (error) {
    return formatError(error, json);
  }
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const command: string[] = [];
  const flags = new Map<string, string | boolean>();

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) continue;

    if (arg === "-y") {
      flags.set("yes", true);
      continue;
    }

    if (arg.startsWith("--")) {
      const rawFlag = arg.slice(2);
      const equalsIndex = rawFlag.indexOf("=");
      const rawKey = equalsIndex === -1 ? rawFlag : rawFlag.slice(0, equalsIndex);
      const inlineValue = equalsIndex === -1 ? undefined : rawFlag.slice(equalsIndex + 1);
      if (rawKey.length === 0) throw new CliError("INVALID_ARGS", "Empty flag name", 2);
      if (inlineValue !== undefined) {
        flags.set(rawKey, inlineValue);
        continue;
      }
      const next = argv[index + 1];
      if (next !== undefined && !next.startsWith("-")) {
        flags.set(rawKey, next);
        index += 1;
      } else {
        flags.set(rawKey, true);
      }
      continue;
    }

    command.push(arg);
  }

  return { command, flags };
}

type CommandHandler = (
  parsed: ParsedArgs,
  context: CliContext,
) => CommandOutcome | Promise<CommandOutcome>;

const COMMANDS: Record<string, CommandHandler> = {
  version: versionOutcome,
  opencli: openCliOutcome,
  doctor: doctorOutcome,
  login: loginOutcome,
  logout: logoutOutcome,
  whoami: whoamiOutcome,
  "project link": projectLinkOutcome,
  "project unlink": projectUnlinkOutcome,
  "mcp tools": mcpToolsOutcome,
  "mcp call": mcpCallOutcome,
  "mcp run": (parsed, context) =>
    parsed.command[2] !== undefined || parsed.flags.has("tool")
      ? mcpCallOutcome(parsed, context)
      : mcpRunServerOutcome(parsed, context),
  "patch preview": patchPreviewOutcome,
  "patch apply": patchApplyOutcome,
  "readiness detect": readinessDetectOutcome,
  "readiness analyze": readinessAnalyzeOutcome,
  "audit run": auditRunOutcome,
};

async function executeCommand(parsed: ParsedArgs, context: CliContext): Promise<CommandOutcome> {
  const [primary, secondary] = parsed.command;

  if (primary === undefined || primary === "help" || parsed.flags.has("help")) return helpOutcome();
  const key = [primary, secondary].filter(Boolean).join(" ");
  const handler = COMMANDS[key];
  if (handler) return await Promise.resolve(handler(parsed, context));

  throw new CliError("UNKNOWN_COMMAND", `Unsupported command: ${parsed.command.join(" ")}`, 2, {
    next_action: "Run khanect --help for supported mock commands.",
  });
}

function helpOutcome(): CommandOutcome {
  const commands = [
    "version",
    "opencli",
    "doctor",
    "login",
    "logout",
    "whoami",
    "project link",
    "project unlink",
    "patch preview",
    "patch apply",
    "mcp tools",
    "mcp call",
    "mcp run",
    "readiness detect",
    "readiness analyze",
    "audit run",
  ];
  return {
    message: "Khanect CLI mock-first foundation",
    data: { commands },
    lines: ["Khanect CLI mock-first foundation", `Commands: ${commands.join(", ")}`],
  };
}

function openCliOutcome(): CommandOutcome {
  return {
    message: "OpenCLI description",
    rawJson: buildOpenCliDescription(),
  };
}

function buildOpenCliDescription(): JsonObject {
  const globalOptions = [
    option("json", "Emit stable JSON output.", { recursive: true }),
    option("api-url", "Override API base URL for commands that read or write Khanect state.", {
      recursive: true,
      argument: "url",
    }),
    option("profile", "Use a named local profile.", {
      recursive: true,
      argument: "name",
    }),
    option("cwd", "Use another project directory.", {
      recursive: true,
      argument: "path",
    }),
    option("yes", "Accept safe confirmations where allowed.", {
      aliases: ["y"],
      recursive: true,
    }),
    option("help", "Show help.", { recursive: true }),
  ];

  return {
    opencli: "1.1.0",
    info: {
      title: "Khanect CLI",
      summary: "Developer bridge for Khanect project linking, patch safety, and local MCP.",
      version: CLI_VERSION,
    },
    conventions: {
      groupOptions: true,
      optionArgumentSeparator: " ",
    },
    command: {
      name: "khanect",
      description: "Mock-first Khanect developer CLI.",
      options: globalOptions,
      exitCodes: exitCodes(),
      commands: [
        command("version", "Print CLI version and API compatibility.", {
          examples: ["khanect version", "khanect version --json"],
        }),
        command("opencli", "Print this OpenCLI machine-readable command contract.", {
          examples: ["khanect opencli"],
        }),
        command("doctor", "Check local CLI environment, auth, and project link state.", {
          examples: ["khanect doctor", "khanect doctor --json"],
        }),
        command("login", "Create a mock local session without storing raw tokens.", {
          options: [
            option("api-url", "Override API base URL.", { argument: "url" }),
            option("profile", "Use a named local profile.", {
              argument: "name",
            }),
          ],
          examples: ["khanect login", "khanect login --api-url https://api.example.test"],
        }),
        command("logout", "Remove the local mock session.", {
          examples: ["khanect logout"],
        }),
        command("whoami", "Show the authenticated mock user and linked project summary.", {
          examples: ["khanect whoami --json"],
        }),
        command("project", "Manage local project linkage.", {
          commands: [
            command("link", "Link the current repository to a Khanect website/project.", {
              options: [
                option("website", "Website ID or URL to link.", {
                  argument: "web_id_or_url",
                }),
                option("project", "Override derived project ID.", {
                  argument: "project_id",
                }),
                option("framework", "Override detected framework.", {
                  argument: "name",
                }),
              ],
              examples: ["khanect project link --website web_123"],
            }),
            command("unlink", "Remove the local project link file.", {
              examples: ["khanect project unlink"],
            }),
          ],
        }),
        command("patch", "Preview and apply generated patch bundles.", {
          commands: [
            command("preview", "Preview generated patch effects without writes.", {
              arguments: [argument("artifact_id", "Patch artifact ID.", true)],
              examples: ["khanect patch preview art_patch_123 --json"],
            }),
            command("apply", "Apply generated patch after confirmation or dry-run safely.", {
              arguments: [argument("artifact_id", "Patch artifact ID.", true)],
              options: [
                option("dry-run", "Validate apply path without writing files."),
                option("yes", "Confirm patch apply.", { aliases: ["y"] }),
                option("confirm", "Confirm patch apply."),
              ],
              examples: [
                "khanect patch apply art_patch_123 --dry-run",
                "khanect patch apply art_patch_123 --yes",
              ],
            }),
          ],
        }),
        command("mcp", "Inspect and invoke generated local MCP bundle tools.", {
          exitCodes: exitCodes(),
          commands: [
            command("tools", "List tools from an MCP bundle.", {
              options: [
                option("bundle", "Path to MCP bundle JSON.", {
                  argument: "path",
                }),
              ],
              examples: ["khanect mcp tools --bundle .khanect/generated/mcp/art_mcp.json"],
            }),
            command("call", "Invoke one mock MCP bundle tool through local policy gates.", {
              arguments: [argument("tool", "Tool name.", true)],
              options: [
                option("bundle", "Path to MCP bundle JSON.", {
                  argument: "path",
                }),
                option("artifact", "Alias for bundle path.", {
                  argument: "path",
                }),
                option("input", "JSON object string passed to the tool.", {
                  argument: "json",
                }),
                option("confirm", "Confirm risky side effects."),
                option("yes", "Confirm risky side effects.", {
                  aliases: ["y"],
                }),
              ],
              examples: [
                'khanect mcp call crm_lookup_contact --bundle ./mock-mcp-bundle.json --input \'{"email":"a@example.com"}\'',
              ],
            }),
            command("run", "Start the official SDK-backed local MCP stdio server.", {
              arguments: [
                argument(
                  "tool",
                  "Optional legacy one-shot tool name; prefer mcp call for tool invocation.",
                  false,
                ),
              ],
              options: [
                option("bundle", "Path to MCP bundle JSON.", {
                  argument: "path",
                }),
                option("artifact", "Alias for bundle path.", {
                  argument: "path",
                }),
                option("input", "JSON object string passed to the tool.", {
                  argument: "json",
                }),
                option("confirm", "Confirm risky side effects."),
                option("yes", "Confirm risky side effects.", {
                  aliases: ["y"],
                }),
              ],
              examples: [
                "khanect mcp run --bundle ./mock-mcp-bundle.json",
                'khanect mcp run crm_lookup_contact --bundle ./mock-mcp-bundle.json --input \'{"email":"a@example.com"}\'',
              ],
            }),
          ],
        }),
        command("readiness", "Run private local Website Readiness source previews.", {
          commands: [
            command("detect", "Detect local repository source capabilities without execution.", {
              options: [
                option("root", "Canonical local repository root; defaults to command cwd.", {
                  argument: "path",
                }),
              ],
              examples: ["khanect readiness detect --json"],
            }),
            command(
              "analyze",
              "Analyze local JS/TS syntax and optionally generate a persistence proposal.",
              {
                options: [
                  option("root", "Canonical local repository root; defaults to command cwd.", {
                    argument: "path",
                  }),
                  option(
                    "provider",
                    "Generate static proposal for postgres, supabase, or convex.",
                    {
                      argument: "provider",
                    },
                  ),
                ],
                examples: [
                  "khanect readiness analyze --json",
                  "khanect readiness analyze --provider supabase --json",
                ],
              },
            ),
          ],
        }),
        command("audit", "Run the release-readiness audit against the workspace.", {
          commands: [
            command(
              "run",
              "Run lint/test/build, feed results into the release-readiness audit, and emit the launch decision.",
              {
                examples: ["khanect audit run", "khanect audit run --json"],
              },
            ),
          ],
        }),
      ],
    },
  };
}

function command(
  name: string,
  description: string,
  overrides: Record<string, JsonValue> = {},
): JsonObject {
  return {
    name,
    description,
    interactive: false,
    exitCodes: exitCodes(),
    ...overrides,
  };
}

function option(
  name: string,
  description: string,
  config: { aliases?: string[]; recursive?: boolean; argument?: string } = {},
): JsonObject {
  return {
    name,
    description,
    ...(config.aliases === undefined ? {} : { aliases: config.aliases }),
    ...(config.recursive === undefined ? {} : { recursive: config.recursive }),
    ...(config.argument === undefined
      ? {}
      : { arguments: [argument(config.argument, `${name} value.`, true)] }),
  };
}

function argument(name: string, description: string, required: boolean): JsonObject {
  return {
    name,
    description,
    required,
    arity: { minimum: 1, maximum: 1 },
  };
}

function exitCodes(): JsonObject[] {
  return [
    {
      code: 0,
      description: "Command completed or returned a policy envelope successfully.",
    },
    { code: 1, description: "Internal error." },
    {
      code: 2,
      description: "Invalid arguments, unsafe input, or confirmation required.",
    },
    { code: 3, description: "Authentication or local project link required." },
    {
      code: 4,
      description: "Artifact, runtime, policy, or safety check failed.",
    },
  ];
}

function versionOutcome(): CommandOutcome {
  const data = {
    cli_version: CLI_VERSION,
    api_compatibility: API_COMPATIBILITY,
    runtime: `node ${process.version}`,
    platform: `${platform()}-${process.arch}`,
    update_channel: "beta",
  };
  return {
    message: `Khanect CLI ${CLI_VERSION}`,
    data,
    lines: [
      `Khanect CLI ${CLI_VERSION}`,
      `API compatibility: ${API_COMPATIBILITY}`,
      `Runtime: ${data.runtime}`,
      `Platform: ${data.platform}`,
    ],
  };
}

async function doctorOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const session = await readJson<SessionState>(paths.sessionPath);
  const project = await readJson<ProjectLinkState>(paths.projectPath);
  const data = {
    cli_version: CLI_VERSION,
    api_compatibility: API_COMPATIBILITY,
    runtime: `node ${process.version}`,
    node_release: release(),
    config_home: paths.configHome,
    project_file: paths.projectPath,
    auth: session === null ? "missing" : "mock_authenticated",
    project_link: project === null ? "missing" : "linked",
    mock_mode: true,
  };
  return {
    message: "Doctor completed",
    data,
    lines: [
      "Doctor completed",
      `Auth: ${data.auth}`,
      `Project link: ${data.project_link}`,
      `Config: ${paths.configHome}`,
    ],
  };
}

async function loginOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string; now: Date },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const profile = readStringFlag(parsed, "profile") ?? DEFAULT_PROFILE;
  const apiUrl = sanitizeUrlForPersistence(readStringFlag(parsed, "api-url") ?? DEFAULT_API_URL);
  const timestamp = context.now.toISOString();
  const session: SessionState = {
    schema_version: API_COMPATIBILITY,
    profile,
    api_url: apiUrl,
    user: {
      id: "usr_mock_cli",
      email: "mock.user@khanect.local",
      name: "Mock Khanect User",
    },
    token_storage: "mock-file-redacted",
    token_hint: "mock-token-redacted",
    created_at: timestamp,
    updated_at: timestamp,
  };
  await writeJson(paths.sessionPath, session, true);

  return {
    message: "Mock login complete",
    data: {
      user: session.user,
      profile,
      api_url: apiUrl,
      token_storage: session.token_storage,
      token_hint: REDACTED,
    },
    lines: [
      "Mock login complete",
      `User: ${session.user.email}`,
      `Profile: ${profile}`,
      `Token storage: ${session.token_storage}`,
      `Token: ${REDACTED}`,
    ],
  };
}

async function logoutOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  await rm(paths.sessionPath, { force: true });
  return {
    message: "Logged out locally",
    data: { revoked_remote: false, local_only: true },
    lines: ["Logged out locally", "Remote revocation: skipped in mock mode"],
  };
}

async function whoamiOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const session = await readJson<SessionState>(paths.sessionPath);
  if (session === null) throw authRequiredError("Not logged in. Run khanect login.");
  const project = await readJson<ProjectLinkState>(paths.projectPath);
  return {
    message: `Authenticated as ${session.user.email}`,
    data: {
      user: session.user,
      api_url: session.api_url,
      profile: session.profile,
      token_storage: session.token_storage,
      token_hint: REDACTED,
      project:
        project === null
          ? null
          : { project_id: project.project_id, website_id: project.website_id },
    },
    lines: [
      `Authenticated as ${session.user.email}`,
      `API URL: ${session.api_url}`,
      `Profile: ${session.profile}`,
      `Token storage: ${session.token_storage}`,
    ],
  };
}

async function projectLinkOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string; now: Date },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const session = await readJson<SessionState>(paths.sessionPath);
  if (session === null)
    throw authRequiredError("Not logged in. Run khanect login before project link.");

  const websiteInput = readStringFlag(parsed, "website");
  if (websiteInput === undefined)
    throw new CliError("INVALID_ARGS", "Missing required --website <web_id|url> flag.", 2);

  const repoRoot = resolve(paths.commandCwd, readStringFlag(parsed, "repo-root") ?? ".");
  const projectId = readStringFlag(parsed, "project") ?? deriveProjectId(websiteInput);
  const websiteId = websiteInput.startsWith("web_") ? websiteInput : deriveWebsiteId(websiteInput);
  const defaultUrl =
    websiteInput.startsWith("http://") || websiteInput.startsWith("https://")
      ? sanitizeUrlForPersistence(websiteInput)
      : null;
  const framework = readStringFlag(parsed, "framework") ?? detectFramework(repoRoot);
  const timestamp = context.now.toISOString();
  const link: ProjectLinkState = {
    schema_version: API_COMPATIBILITY,
    project_id: projectId,
    website_id: websiteId,
    default_url: defaultUrl,
    api_url: sanitizeUrlForPersistence(readStringFlag(parsed, "api-url") ?? session.api_url),
    repo_root: ".",
    repo_fingerprint: fingerprint(repoRoot),
    framework,
    artifact_dir: ".khanect/generated",
    created_at: timestamp,
    updated_at: timestamp,
  };
  await writeJson(paths.projectPath, link, false);

  return {
    message: "Linked local repository to Khanect",
    data: {
      project: link,
      wrote: paths.projectPath,
      next_action: 'khanect scan create --name "Describe workflow"',
    },
    lines: [
      "Linked local repository to Khanect",
      `Project: ${link.project_id}`,
      `Website: ${link.website_id}${defaultUrl ? ` ${defaultUrl}` : ""}`,
      `Repo: ${repoRoot}`,
      `Framework: ${framework}`,
      `Wrote ${paths.projectPath}`,
      'Next: khanect scan create --name "Describe workflow"',
    ],
  };
}

async function projectUnlinkOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  await rm(paths.projectPath, { force: true });
  return {
    message: "Removed local project link",
    data: { removed: paths.projectPath, remote_unlinked: false },
    lines: ["Removed local project link", "Remote unlink: skipped in mock mode"],
  };
}

async function patchPreviewOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const artifactId = readPatchArtifactId(parsed);
  const bundle = await loadPatchBundle(artifactId, paths);
  try {
    const preview = previewPatchBundle(bundle);
    return {
      message: `Patch preview ${artifactId}`,
      data: preview as unknown as JsonValue,
      lines: formatPatchPreviewLines(preview),
    };
  } catch (error) {
    throw mapPatchError(error, artifactId);
  }
}

async function patchApplyOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const artifactId = readPatchArtifactId(parsed);
  const bundle = await loadPatchBundle(artifactId, paths);
  try {
    const result = await applyPatchBundle(bundle, {
      targetRoot: paths.commandCwd,
      dryRun: parsed.flags.has("dry-run"),
      confirmed: parsed.flags.has("yes") || parsed.flags.has("confirm"),
    });
    return {
      message: result.dry_run ? `Patch dry-run ${artifactId}` : `Patch applied ${artifactId}`,
      data: result as unknown as JsonValue,
      lines: [
        result.dry_run ? `Patch dry-run ${artifactId}` : `Patch applied ${artifactId}`,
        `Files: ${result.preview.files.length}`,
        ...(result.dry_run
          ? ["Writes: none (dry run)"]
          : result.wrote.map((path) => `Wrote: ${path}`)),
        "Rollback:",
        ...result.rollback_guidance.map((line) => `  ${line}`),
      ],
    };
  } catch (error) {
    throw mapPatchError(error, artifactId);
  }
}

async function loadPatchBundle(
  artifactId: string,
  paths: ReturnType<typeof resolvePaths>,
): Promise<unknown> {
  const project = await readJson<ProjectLinkState>(paths.projectPath);
  if (project === null)
    throw new CliError(
      "PROJECT_REQUIRED",
      "Local project is not linked. Run khanect project link first.",
      3,
      { next_action: "Run khanect project link --website <web_id|url>." },
    );
  const patchDir = resolve(paths.commandCwd, project.artifact_dir, "patches");
  const artifactPath = resolve(patchDir, `${artifactId}.json`);
  assertInsideDirectory(patchDir, artifactPath, artifactId);
  try {
    const bundle = JSON.parse(await readFile(artifactPath, "utf8")) as unknown;
    if (!isRecord(bundle) || bundle.artifact_id !== artifactId)
      throw new CliError(
        "ARTIFACT_ID_MISMATCH",
        `Patch bundle artifact_id must match requested artifact: ${artifactId}`,
        2,
      );
    return bundle;
  } catch (error) {
    if (error instanceof CliError) throw error;
    if (error instanceof SyntaxError)
      throw new CliError("INVALID_ARTIFACT", `Patch artifact ${artifactId} is not valid JSON.`, 2);
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      throw new CliError("ARTIFACT_NOT_FOUND", `Patch artifact not found: ${artifactId}`, 4, {
        next_action: `Create ${artifactPath} or run khanect patch preview with an existing artifact ID.`,
      });
    throw error;
  }
}

function readPatchArtifactId(parsed: ParsedArgs): string {
  const artifactId = parsed.command[2];
  if (artifactId === undefined || artifactId.length === 0)
    throw new CliError(
      "INVALID_ARGS",
      "Missing patch artifact ID. Use khanect patch preview <artifact_id>.",
      2,
    );
  if (
    !/^[A-Za-z0-9_-]+$/.test(artifactId) ||
    artifactId.endsWith(".json") ||
    artifactId.includes("..")
  ) {
    throw new CliError(
      "INVALID_ARTIFACT_ID",
      "Patch artifact ID must be an opaque ID, not a path.",
      2,
    );
  }
  return artifactId;
}

function readinessDetectOutcome(parsed: ParsedArgs, context: CliContext): CommandOutcome {
  assertReadinessCommandShape(parsed, false);
  try {
    const root = readinessRoot(parsed, context);
    const detection = detectSourceRepository({ root });
    return {
      message: "Private local Website Readiness detection preview",
      data: {
        support_status: "not_supported",
        detection: detection as unknown as JsonValue,
      },
      lines: [
        "Website Readiness detect preview (private, not_supported)",
        `Framework: ${detection.framework}`,
        `Package manager: ${detection.package_manager}`,
        `Analyzed files: ${detection.fingerprint.analyzed_files}`,
        `Blocked entries: ${detection.fingerprint.blocked_entries}`,
        `Digest: ${detection.result_digest}`,
      ],
    };
  } catch (error) {
    throw mapReadinessError(error);
  }
}

function readinessAnalyzeOutcome(parsed: ParsedArgs, context: CliContext): CommandOutcome {
  assertReadinessCommandShape(parsed, true);
  try {
    const root = readinessRoot(parsed, context);
    const analysis = analyzeSourceRepository({ root });
    const providerValue = optionalFlag(parsed, "provider");
    let proposal = null;
    if (providerValue !== undefined) {
      if (!PERSISTENCE_PROVIDERS.includes(providerValue as PersistenceProvider))
        throw new CliError("INVALID_PROVIDER", "invalid_input:$.provider", 2);
      proposal = generatePersistenceProposal({
        provider: providerValue as PersistenceProvider,
        source_analysis: analysis,
      });
    }
    return {
      message: "Private local Website Readiness analysis preview",
      data: {
        support_status: "not_supported",
        analysis: analysis as unknown as JsonValue,
        proposal: proposal as unknown as JsonValue,
      },
      lines: [
        "Website Readiness analyze preview (private, not_supported)",
        `Framework: ${analysis.framework}`,
        `Routes: ${analysis.routes.length}`,
        `Evidence: ${analysis.evidence.length}`,
        `Diagnostics: ${analysis.diagnostics.length}`,
        `Blocked entries: ${analysis.blocked.length}`,
        `Digest: ${analysis.result_digest}`,
        ...(proposal
          ? [
              `Persistence proposal: ${proposal.provider}`,
              `Proposal files: ${proposal.files.length}`,
              `Proposal digest: ${proposal.proposal_digest}`,
              "Automatic apply: disabled",
            ]
          : []),
      ],
    };
  } catch (error) {
    throw mapReadinessError(error);
  }
}

function readinessRoot(parsed: ParsedArgs, context: CliContext): string {
  const requested = optionalFlag(parsed, "root") ?? context.cwd;
  try {
    return realpathSync(resolve(context.cwd, requested));
  } catch {
    throw new CliError("READINESS_INVALID_ROOT", "invalid_root:$.root", 2);
  }
}

function optionalFlag(parsed: ParsedArgs, key: string): string | undefined {
  const value = parsed.flags.get(key);
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length === 0)
    throw new CliError("INVALID_ARGS", `invalid_value:$.flags.${key}`, 2);
  return value;
}

function assertReadinessCommandShape(parsed: ParsedArgs, allowProvider: boolean): void {
  if (parsed.command.length !== 2) throw new CliError("INVALID_ARGS", "invalid_value:$.command", 2);
  const allowed = new Set(["json", "root", ...(allowProvider ? ["provider"] : [])]);
  for (const key of parsed.flags.keys())
    if (!allowed.has(key)) throw new CliError("INVALID_ARGS", "unknown_field:$.flags", 2);
}

function mapReadinessError(error: unknown): CliError {
  if (error instanceof CliError) return error;
  if (error instanceof SourceAnalysisError) {
    const exitCode =
      error.code === "limit_exceeded" || error.code === "unsafe_root"
        ? 4
        : error.code === "filesystem_error" || error.code === "invalid_state"
          ? 1
          : 2;
    return new CliError(`READINESS_${error.code.toUpperCase()}`, error.message, exitCode);
  }
  if (error instanceof PersistenceAdapterError)
    return new CliError(
      `READINESS_${error.code.toUpperCase()}`,
      error.message,
      error.code === "invalid_state" ? 1 : 2,
    );
  return new CliError("READINESS_INTERNAL_ERROR", "invalid_state:$", 1);
}

async function auditRunOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  // Validation suite runs against the project root (process.cwd()), not the
  // per-command cwd which holds local state. Callers can override via KHANECT_AUDIT_CWD.
  // Callers can skip individual checks via KHANECT_AUDIT_SKIP=lint,test,build,smoke.
  const projectRoot = context.env.KHANECT_AUDIT_CWD ?? process.cwd();
  const skipEnv = context.env.KHANECT_AUDIT_SKIP ?? "";
  const skip = new Set(
    skipEnv
      .split(",")
      .map((name) => name.trim())
      .filter(
        (name): name is keyof ReleaseAuditValidationEvidence =>
          name === "lint" || name === "test" || name === "build" || name === "smoke",
      ),
  );
  const validation = await runValidationSuite(projectRoot, skip, context.env);
  const audit = createFinalReleaseAudit({ validation });
  return formatAuditOutcome(audit, validation, context);
}

async function runValidationSuite(
  cwd: string,
  skip: ReadonlySet<keyof ReleaseAuditValidationEvidence> = new Set(),
  env?: NodeJS.ProcessEnv,
): Promise<ReleaseAuditValidationEvidence> {
  const checks: Array<[keyof ReleaseAuditValidationEvidence, boolean]> = (
    await Promise.all([
      skip.has("lint")
        ? Promise.resolve<[keyof ReleaseAuditValidationEvidence, boolean]>(["lint", false])
        : runCheck("lint", ["exec", "vp", "lint"], cwd, env).then((ok) => ["lint", ok] as const),
      skip.has("test")
        ? Promise.resolve<[keyof ReleaseAuditValidationEvidence, boolean]>(["test", false])
        : runCheck("test", ["exec", "vp", "test"], cwd, env).then((ok) => ["test", ok] as const),
      skip.has("build")
        ? Promise.resolve<[keyof ReleaseAuditValidationEvidence, boolean]>(["build", false])
        : runCheck("build", ["exec", "vp", "build"], cwd, env).then((ok) => ["build", ok] as const),
    ])
  ).map((entry) => [entry[0], entry[1]] as [keyof ReleaseAuditValidationEvidence, boolean]);
  const result: Record<keyof ReleaseAuditValidationEvidence, "passed" | "failed" | "not_run"> = {
    lint: skip.has("lint")
      ? "not_run"
      : checks.find((c) => c[0] === "lint")![1]
        ? "passed"
        : "failed",
    test: skip.has("test")
      ? "not_run"
      : checks.find((c) => c[0] === "test")![1]
        ? "passed"
        : "failed",
    build: skip.has("build")
      ? "not_run"
      : checks.find((c) => c[0] === "build")![1]
        ? "passed"
        : "failed",
    smoke: "not_run",
  };
  if (
    skip.has("smoke") ||
    result.lint === "not_run" ||
    result.test === "not_run" ||
    result.build === "not_run"
  ) {
    result.smoke = "not_run";
  } else if (result.lint === "passed" && result.test === "passed" && result.build === "passed") {
    result.smoke = "passed";
  } else {
    result.smoke = "failed";
  }
  return result;
}

function runCheck(
  _label: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const child = spawn("pnpm", args, { cwd, stdio: "pipe", env: env ?? process.env });
    child.on("close", (code) => resolvePromise(code === 0));
    child.on("error", () => resolvePromise(false));
  });
}

function formatAuditOutcome(
  audit: FinalReleaseAuditSummary,
  validation: ReleaseAuditValidationEvidence,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): CommandOutcome {
  const lines = [
    `Release audit ${audit.launch_decision}`,
    `Validation: lint=${validation.lint} test=${validation.test} build=${validation.build} smoke=${validation.smoke}`,
    `Gates: ${audit.gates.filter((gate) => gate.status === "passed").length} passed, ${audit.gates.filter((gate) => gate.status === "warning").length} warning, ${audit.gates.filter((gate) => gate.status === "blocked").length} blocked`,
    `Blockers: ${audit.blockers.length}`,
    `Warnings: ${audit.warnings.length}`,
    `Next: khanect audit run --json | jq .launch_decision`,
  ];
  return {
    message: `Release audit ${audit.launch_decision}`,
    data: { audit, validation, workspace: context.cwd } as unknown as JsonValue,
    lines,
  };
}

function formatPatchPreviewLines(preview: ReturnType<typeof previewPatchBundle>): string[] {
  const creates = preview.files.filter((file) => file.operation === "create");
  const modifies = preview.files.filter((file) => file.operation === "modify");
  return [
    `Patch preview ${preview.artifact_id}`,
    preview.summary,
    `Creates: ${creates.length}`,
    ...creates.map((file) => `  ${file.path}`),
    `Modifies: ${modifies.length}`,
    ...modifies.map((file) => `  ${file.path}`),
    `Bytes: ${preview.totals.bytes}`,
    "Rollback:",
    ...preview.rollback_guidance.map((line) => `  ${line}`),
    `Next: khanect patch apply ${preview.artifact_id} --yes`,
  ];
}

function assertInsideDirectory(directory: string, file: string, artifactId: string): void {
  const directoryRelative = relative(directory, file);
  if (
    directoryRelative.startsWith("..") ||
    directoryRelative.length === 0 ||
    directoryRelative.startsWith("/") ||
    /^[A-Za-z]:/.test(directoryRelative)
  ) {
    throw new CliError(
      "INVALID_ARTIFACT_ID",
      `Patch artifact ID escapes artifact directory: ${artifactId}`,
      2,
    );
  }
}

function mapPatchError(error: unknown, artifactId: string): CliError {
  if (error instanceof PatchSafetyError) {
    const exitCode = error.code === "CONFIRMATION_REQUIRED" ? 2 : 4;
    return new CliError(error.code, error.message, exitCode, {
      next_action: `Run khanect patch preview ${artifactId} before applying.`,
    });
  }
  return error instanceof CliError
    ? error
    : new CliError(
        "PATCH_FAILED",
        error instanceof Error ? error.message : "Patch command failed.",
        1,
      );
}

async function mcpToolsOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const bundle = await loadCliBundle(parsed, paths.commandCwd);
  const tools = listRuntimeTools(bundle);
  return {
    message: `Loaded ${tools.length} local MCP tools`,
    data: { bundle: bundle.manifest, tools: tools as unknown as JsonValue },
    lines: [
      "Local MCP tools",
      ...tools.map(
        (tool) =>
          `${tool.name} — ${tool.side_effect}${tool.confirmation_required ? " (confirmation required)" : ""}`,
      ),
    ],
  };
}

async function mcpCallOutcome(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const toolName = parsed.command[2] ?? readStringFlag(parsed, "tool");
  if (toolName === undefined)
    throw new CliError(
      "INVALID_ARGS",
      "Missing MCP tool name. Use khanect mcp call <tool> --bundle <file>.",
      2,
    );
  const bundle = await loadCliBundle(parsed, paths.commandCwd);
  const input = parseInputJson(parsed);
  const envelope = await invokeCliRuntimeTool(bundle, {
    toolName,
    input,
    confirmed: parsed.flags.has("confirm") || parsed.flags.has("yes"),
  });
  const exitStatus = envelope.status === "success" ? "completed" : envelope.status;
  const outcome: CommandOutcome = {
    message: `MCP tool ${exitStatus}`,
    data: envelope as unknown as JsonValue,
    lines: [
      `MCP tool ${exitStatus}: ${toolName}`,
      `Request: ${envelope.meta.request_id}`,
      `Side effect: ${envelope.meta.side_effect}`,
      ...(envelope.error
        ? [
            `Policy: ${envelope.error.code} — ${envelope.error.message}`,
            `Next: ${envelope.error.next_action ?? "Review MCP policy."}`,
          ]
        : ["Mock invocation complete"]),
    ],
  };
  if (envelope.status !== "success" && envelope.error?.code !== undefined)
    outcome.code = envelope.error.code;
  return outcome;
}

async function mcpRunServerOutcome(
  parsed: ParsedArgs,
  context: CliContext,
): Promise<CommandOutcome> {
  const paths = resolvePaths(parsed, context);
  const bundlePath = readCliBundlePath(parsed);
  const bundle = await loadCliBundle(parsed, paths.commandCwd);
  const runner =
    context.mcpServerRunner ??
    (async (options: { bundlePath: string; cwd: string }) => {
      await runLocalMcpServer(options);
    });

  await runner({ bundlePath, cwd: paths.commandCwd });

  return {
    message: "Local MCP server exited",
    data: {
      mode: "stdio_server",
      bundle: bundle.manifest,
      bundle_path: bundlePath,
      tools: bundle.tools.length,
      status: "exited",
    },
    lines: ["Local MCP server exited", `Bundle: ${bundlePath}`, `Tools: ${bundle.tools.length}`],
  };
}

async function loadCliBundle(parsed: ParsedArgs, commandCwd: string) {
  const bundlePath = readCliBundlePath(parsed);
  try {
    return await loadMcpRuntimeBundle({ bundlePath, cwd: commandCwd });
  } catch (error) {
    throw mapRuntimeError(error);
  }
}

function readCliBundlePath(parsed: ParsedArgs): string {
  const bundlePath = readStringFlag(parsed, "bundle") ?? readStringFlag(parsed, "artifact");
  if (bundlePath === undefined)
    throw new CliError("INVALID_ARGS", "Missing --bundle <mcp-bundle.json> flag.", 2);
  return bundlePath;
}

async function invokeCliRuntimeTool(
  bundle: Awaited<ReturnType<typeof loadMcpRuntimeBundle>>,
  options: Parameters<typeof invokeRuntimeTool>[1],
) {
  try {
    return await invokeRuntimeTool(bundle, options);
  } catch (error) {
    throw mapRuntimeError(error);
  }
}

function mapRuntimeError(error: unknown): CliError {
  if (error instanceof McpRuntimeError)
    return new CliError(error.code, error.message, error.code === "UNSAFE_INPUT" ? 2 : 4);
  throw error;
}

function parseInputJson(parsed: ParsedArgs): JsonObject {
  const raw = readStringFlag(parsed, "input") ?? "{}";
  try {
    const parsedInput = JSON.parse(raw) as unknown;
    if (parsedInput === null || typeof parsedInput !== "object" || Array.isArray(parsedInput))
      throw new Error("object required");
    return parsedInput as JsonObject;
  } catch {
    throw new CliError("INVALID_INPUT", "--input must be a JSON object string.", 2);
  }
}

function resolvePaths(
  parsed: ParsedArgs,
  context: { env: NodeJS.ProcessEnv; cwd: string },
): {
  configHome: string;
  commandCwd: string;
  sessionPath: string;
  projectPath: string;
} {
  const configHome = resolve(context.env.KHANECT_CONFIG_HOME ?? join(homedir(), ".khanect"));
  const commandCwd = resolve(context.cwd, readStringFlag(parsed, "cwd") ?? ".");
  return {
    configHome,
    commandCwd,
    sessionPath: join(configHome, "session.json"),
    projectPath: join(commandCwd, ".khanect", "project.json"),
  };
}

function readStringFlag(parsed: ParsedArgs, key: string): string | undefined {
  const value = parsed.flags.get(key);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

async function writeJson(path: string, value: unknown, secretFile: boolean): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, {
    mode: secretFile ? 0o600 : 0o644,
  });
  if (secretFile) {
    try {
      chmodSync(path, 0o600);
    } catch {
      // Some filesystems ignore chmod; tests verify best-effort behavior where supported.
    }
  }
}

function formatSuccess(outcome: CommandOutcome, json: boolean): CliResult {
  if (outcome.rawJson !== undefined) {
    return { exitCode: 0, stdout: jsonOutput(redactJson(outcome.rawJson)), stderr: "", json: true };
  }
  if (json) {
    return {
      exitCode: 0,
      stdout: jsonOutput(
        redactJson({ ok: true, message: outcome.message, data: outcome.data ?? null }),
      ),
      stderr: "",
      json: true,
    };
  }
  return {
    exitCode: 0,
    stdout: `${redactText((outcome.lines ?? [outcome.message]).join("\n"))}\n`,
    stderr: "",
    json: false,
  };
}

function formatError(error: unknown, json: boolean): CliResult {
  const cliError =
    error instanceof CliError
      ? error
      : new CliError("INTERNAL_ERROR", error instanceof Error ? error.message : "Unknown error", 1);
  const body = {
    ok: false,
    error: {
      code: cliError.code,
      message: cliError.message,
      ...cliError.details,
    },
  };
  if (json) {
    return {
      exitCode: cliError.exitCode,
      stdout: "",
      stderr: jsonOutput(redactJson(body)),
      json: true,
    };
  }
  return {
    exitCode: cliError.exitCode,
    stdout: "",
    stderr: `${cliError.code}: ${redactText(cliError.message)}\n`,
    json: false,
  };
}

function jsonOutput(payload: unknown): string {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

function redactJson<T extends JsonValue | Record<string, unknown>>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => redactJson(item as JsonValue)) as T;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactJson(item as JsonValue),
    ]);
    return Object.fromEntries(entries) as T;
  }
  if (typeof value === "string") return redactText(value) as T;
  return value;
}

function redactText(value: string): string {
  return redactUrlQuerySecrets(value).replace(TOKEN_VALUE_PATTERN, REDACTED);
}

function redactUrlQuerySecrets(value: string): string {
  return value.replace(
    /([?&](?:token|secret|password|cookie|key|authorization)=)([^\s&#]+)/gi,
    `$1${REDACTED}`,
  );
}

function sanitizeUrlForPersistence(value: string): string {
  try {
    const url = new URL(value);
    for (const key of Array.from(url.searchParams.keys())) {
      if (SENSITIVE_KEY_PATTERN.test(key)) url.searchParams.set(key, REDACTED);
    }
    return url.toString();
  } catch {
    return redactUrlQuerySecrets(value);
  }
}

function deriveProjectId(input: string): string {
  if (input.startsWith("proj_")) return input;
  return `proj_${fingerprint(input).slice(0, 12)}`;
}

function deriveWebsiteId(input: string): string {
  if (input.startsWith("web_")) return input;
  return `web_${fingerprint(input).slice(0, 12)}`;
}

function fingerprint(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function detectFramework(repoRoot: string): string {
  const lower = repoRoot.toLowerCase();
  if (lower.includes("next")) return "next";
  if (lower.includes("vite")) return "vite-react";
  return "unknown";
}

function authRequiredError(message: string): CliError {
  return new CliError("AUTH_REQUIRED", message, 3, {
    next_action: "Run khanect login.",
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

class CliError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly exitCode: number,
    readonly details: Record<string, JsonValue> = {},
  ) {
    super(message);
  }
}
