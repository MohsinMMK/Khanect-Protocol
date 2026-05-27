import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, posix, relative, resolve, sep } from "node:path";

export const PATCHES_DESCRIPTOR = {
  name: "@khanect/patches",
  summary: "patch manifest helpers",
  layer: "local package",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof PATCHES_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return PATCHES_DESCRIPTOR;
}

export type PatchOperation = "create" | "modify";
export type PatchChecksum = `sha256:${string}`;

export interface PatchBundleFile {
  path: string;
  operation: PatchOperation;
  content: string;
  checksum: PatchChecksum;
  expected_existing_checksum?: PatchChecksum;
  encoding?: "utf8";
}

export interface PatchBundle {
  schema_version: "2026-05";
  artifact_id: string;
  created_at?: string;
  summary?: string;
  files: PatchBundleFile[];
  commands_after_apply?: string[];
  rollback?: string[];
}

export interface NormalizedPatchFile extends PatchBundleFile {
  normalized_path: string;
  byte_length: number;
}

export interface NormalizedPatchBundle {
  schema_version: "2026-05";
  artifact_id: string;
  created_at?: string;
  summary?: string;
  files: NormalizedPatchFile[];
  commands_after_apply: string[];
  rollback: string[];
}

export interface PatchPreview {
  artifact_id: string;
  summary: string;
  totals: {
    create: number;
    modify: number;
    bytes: number;
  };
  files: Array<{
    path: string;
    operation: PatchOperation;
    bytes: number;
    checksum: PatchChecksum;
    expected_existing_checksum?: PatchChecksum;
  }>;
  commands_after_apply: string[];
  rollback_guidance: string[];
}

export interface PatchWritePlanEntry {
  relativePath: string;
  targetPath: string;
  operation: PatchOperation;
  content: string;
  byteLength: number;
  checksum: PatchChecksum;
  expectedExistingChecksum?: PatchChecksum;
}

export interface PatchWritePlan {
  targetRoot: string;
  entries: PatchWritePlanEntry[];
  preview: PatchPreview;
}

export interface ApplyPatchOptions {
  targetRoot: string;
  dryRun?: boolean;
  confirmed?: boolean;
}

export interface ApplyPatchResult {
  artifact_id: string;
  dry_run: boolean;
  wrote: string[];
  preview: PatchPreview;
  rollback_guidance: string[];
}

const MAX_TEXT_PAYLOAD_BYTES = 256 * 1024;
const CHECKSUM_PATTERN = /^sha256:[a-f0-9]{64}$/;
const PROTECTED_FILE_NAMES = new Set([".npmrc", ".netrc", "id_rsa", "id_ed25519"]);
const PROTECTED_DIRECTORY_NAMES = new Set([".git", "node_modules", ".ssh"]);
const PROTECTED_PATHS = [".khanect/config", ".khanect/session"];

export type PatchSafetyErrorCode =
  | "INVALID_BUNDLE"
  | "UNSAFE_PATH"
  | "PROTECTED_PATH"
  | "UNSUPPORTED_OPERATION"
  | "UNSAFE_PAYLOAD"
  | "CHECKSUM_MISMATCH"
  | "DUPLICATE_PATH"
  | "OUT_OF_ROOT"
  | "TARGET_EXISTS"
  | "TARGET_MISSING"
  | "TARGET_CHECKSUM_MISMATCH"
  | "CONFIRMATION_REQUIRED"
  | "APPLY_FAILED";

export class PatchSafetyError extends Error {
  constructor(
    readonly code: PatchSafetyErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "PatchSafetyError";
  }
}

export function hashPatchContent(content: string): PatchChecksum {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

export function validatePatchBundle(input: unknown): NormalizedPatchBundle {
  if (!isRecord(input))
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle must be a JSON object.");
  if (input.schema_version !== "2026-05")
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle schema_version must be 2026-05.");
  if (typeof input.artifact_id !== "string" || input.artifact_id.length === 0)
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle artifact_id is required.");
  if (!Array.isArray(input.files) || input.files.length === 0)
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle files must be a non-empty array.");

  const seen = new Set<string>();
  const seenCaseFolded = new Set<string>();
  const files = input.files.map((rawFile, index): NormalizedPatchFile => {
    if (!isRecord(rawFile))
      throw new PatchSafetyError("INVALID_BUNDLE", `Patch file entry ${index} must be an object.`, {
        index,
      });
    const operation = rawFile.operation;
    if (operation !== "create" && operation !== "modify") {
      throw new PatchSafetyError(
        "UNSUPPORTED_OPERATION",
        "Only create and modify patch operations are supported locally.",
        { index, operation },
      );
    }
    if (typeof rawFile.path !== "string" || rawFile.path.length === 0)
      throw new PatchSafetyError("INVALID_BUNDLE", `Patch file entry ${index} requires a path.`, {
        index,
      });
    const normalizedPath = normalizePatchPath(rawFile.path);
    const caseFoldedPath = normalizedPath.toLowerCase();
    if (seen.has(normalizedPath) || seenCaseFolded.has(caseFoldedPath))
      throw new PatchSafetyError(
        "DUPLICATE_PATH",
        `Duplicate patch target path: ${normalizedPath}`,
        { path: normalizedPath },
      );
    seen.add(normalizedPath);
    seenCaseFolded.add(caseFoldedPath);
    assertNotProtectedPath(normalizedPath);

    if (typeof rawFile.content !== "string")
      throw new PatchSafetyError(
        "UNSAFE_PAYLOAD",
        `Patch file ${normalizedPath} content must be UTF-8 text.`,
        { path: normalizedPath },
      );
    if (rawFile.encoding !== undefined && rawFile.encoding !== "utf8")
      throw new PatchSafetyError(
        "UNSAFE_PAYLOAD",
        `Patch file ${normalizedPath} encoding must be utf8.`,
        { path: normalizedPath },
      );
    if (rawFile.content.includes("\u0000"))
      throw new PatchSafetyError(
        "UNSAFE_PAYLOAD",
        `Patch file ${normalizedPath} contains binary NUL bytes.`,
        { path: normalizedPath },
      );
    const byteLength = Buffer.byteLength(rawFile.content, "utf8");
    if (byteLength > MAX_TEXT_PAYLOAD_BYTES)
      throw new PatchSafetyError(
        "UNSAFE_PAYLOAD",
        `Patch file ${normalizedPath} exceeds ${MAX_TEXT_PAYLOAD_BYTES} bytes.`,
        { path: normalizedPath, byteLength },
      );

    const checksum = requireChecksum(
      rawFile.checksum,
      `Patch file ${normalizedPath} checksum is invalid.`,
      normalizedPath,
    );
    const actualChecksum = hashPatchContent(rawFile.content);
    if (checksum !== actualChecksum) {
      throw new PatchSafetyError(
        "CHECKSUM_MISMATCH",
        `Patch file ${normalizedPath} checksum does not match payload.`,
        { path: normalizedPath, expected: checksum, actual: actualChecksum },
      );
    }

    const expectedExistingChecksum =
      rawFile.expected_existing_checksum === undefined
        ? undefined
        : requireChecksum(
            rawFile.expected_existing_checksum,
            `Patch file ${normalizedPath} expected_existing_checksum is invalid.`,
            normalizedPath,
          );
    if (operation === "modify" && expectedExistingChecksum === undefined) {
      throw new PatchSafetyError(
        "INVALID_BUNDLE",
        `Modify entry ${normalizedPath} requires expected_existing_checksum.`,
        { path: normalizedPath },
      );
    }
    if (operation === "create" && expectedExistingChecksum !== undefined) {
      throw new PatchSafetyError(
        "INVALID_BUNDLE",
        `Create entry ${normalizedPath} must not include expected_existing_checksum.`,
        { path: normalizedPath },
      );
    }

    return {
      path: rawFile.path,
      operation,
      content: rawFile.content,
      checksum,
      ...(expectedExistingChecksum === undefined
        ? {}
        : { expected_existing_checksum: expectedExistingChecksum }),
      encoding: "utf8",
      normalized_path: normalizedPath,
      byte_length: byteLength,
    };
  });

  assertNoPathPrefixCollisions(files);

  return {
    schema_version: "2026-05",
    artifact_id: input.artifact_id,
    ...(typeof input.created_at === "string" ? { created_at: input.created_at } : {}),
    ...(typeof input.summary === "string" ? { summary: input.summary } : {}),
    commands_after_apply: readStringArray(input.commands_after_apply),
    rollback: readStringArray(input.rollback),
    files,
  };
}

export function previewPatchBundle(input: unknown): PatchPreview {
  const bundle = validatePatchBundle(input);
  const totals = bundle.files.reduce(
    (accumulator, file) => ({
      create: accumulator.create + (file.operation === "create" ? 1 : 0),
      modify: accumulator.modify + (file.operation === "modify" ? 1 : 0),
      bytes: accumulator.bytes + file.byte_length,
    }),
    { create: 0, modify: 0, bytes: 0 },
  );

  const rollbackGuidance =
    bundle.rollback.length > 0 ? bundle.rollback : buildRollbackGuidance(bundle.files);
  return {
    artifact_id: bundle.artifact_id,
    summary: bundle.summary ?? `Patch ${bundle.artifact_id}: ${bundle.files.length} file change(s)`,
    totals,
    files: bundle.files.map((file) => ({
      path: file.normalized_path,
      operation: file.operation,
      bytes: file.byte_length,
      checksum: file.checksum,
      ...(file.expected_existing_checksum === undefined
        ? {}
        : { expected_existing_checksum: file.expected_existing_checksum }),
    })),
    commands_after_apply: bundle.commands_after_apply,
    rollback_guidance: rollbackGuidance,
  };
}

export async function planPatchWrites(input: unknown, targetRoot: string): Promise<PatchWritePlan> {
  const bundle = validatePatchBundle(input);
  const root = resolve(targetRoot);
  const rootRealPath = await realpath(root);
  const entries: PatchWritePlanEntry[] = [];

  for (const file of bundle.files) {
    const targetPath = resolve(root, file.normalized_path.split("/").join(sep));
    assertInsideRoot(root, targetPath, file.normalized_path);
    await assertNoSymlinkEscape(rootRealPath, targetPath, file.normalized_path);
    await assertTargetPreflight(file, targetPath);
    entries.push({
      relativePath: file.normalized_path,
      targetPath,
      operation: file.operation,
      content: file.content,
      byteLength: file.byte_length,
      checksum: file.checksum,
      ...(file.expected_existing_checksum === undefined
        ? {}
        : { expectedExistingChecksum: file.expected_existing_checksum }),
    });
  }

  return { targetRoot: root, entries, preview: previewPatchBundle(bundle) };
}

export async function applyPatchBundle(
  input: unknown,
  options: ApplyPatchOptions,
): Promise<ApplyPatchResult> {
  const dryRun = options.dryRun === true;
  if (!dryRun && options.confirmed !== true) {
    throw new PatchSafetyError(
      "CONFIRMATION_REQUIRED",
      "Patch apply requires explicit confirmation. Re-run with --yes after preview.",
    );
  }

  const plan = await planPatchWrites(input, options.targetRoot);
  if (dryRun)
    return {
      artifact_id: plan.preview.artifact_id,
      dry_run: true,
      wrote: [],
      preview: plan.preview,
      rollback_guidance: plan.preview.rollback_guidance,
    };

  const completed: Array<PatchWritePlanEntry & { previousContent: string | null }> = [];
  try {
    for (const entry of plan.entries) {
      const previousContent =
        entry.operation === "modify" ? await readFile(entry.targetPath, "utf8") : null;
      await mkdir(dirname(entry.targetPath), { recursive: true });
      await writeFile(entry.targetPath, entry.content, "utf8");
      completed.push({ ...entry, previousContent });
    }
  } catch (error) {
    await rollbackCompletedWrites(completed);
    throw new PatchSafetyError(
      "APPLY_FAILED",
      error instanceof Error ? error.message : "Patch apply failed.",
      { wrote: completed.map((entry) => entry.relativePath) },
    );
  }

  return {
    artifact_id: plan.preview.artifact_id,
    dry_run: false,
    wrote: completed.map((entry) => entry.relativePath),
    preview: plan.preview,
    rollback_guidance: plan.preview.rollback_guidance,
  };
}

export function normalizePatchPath(path: string): string {
  const withForwardSlashes = path.replaceAll("\\", "/");
  if (isAbsolute(withForwardSlashes) || /^[A-Za-z]:\//.test(withForwardSlashes))
    throw new PatchSafetyError("UNSAFE_PATH", `Patch path must be relative: ${path}`, { path });
  const normalized = posix.normalize(withForwardSlashes);
  if (
    normalized === "." ||
    normalized.length === 0 ||
    normalized.startsWith("../") ||
    normalized === ".."
  )
    throw new PatchSafetyError("UNSAFE_PATH", `Patch path escapes target root: ${path}`, { path });
  if (normalized.endsWith("/"))
    throw new PatchSafetyError(
      "UNSAFE_PATH",
      `Patch path must target a file, not a directory: ${path}`,
      { path },
    );
  return normalized;
}

async function assertNoSymlinkEscape(
  rootRealPath: string,
  targetPath: string,
  patchPath: string,
): Promise<void> {
  const parts = patchPath.split("/");
  let current = rootRealPath;

  for (const part of parts.slice(0, -1)) {
    current = resolve(current, part);
    const info = await lstatIfExists(current);
    if (info === null) return;
    if (info.isSymbolicLink())
      throw new PatchSafetyError(
        "OUT_OF_ROOT",
        `Patch target uses symlink ancestor: ${patchPath}`,
        { path: patchPath },
      );
    if (!info.isDirectory())
      throw new PatchSafetyError(
        "UNSAFE_PATH",
        `Patch target ancestor is not a directory: ${patchPath}`,
        { path: patchPath },
      );
    const ancestorRealPath = await realpath(current);
    assertInsideRoot(rootRealPath, ancestorRealPath, patchPath);
  }

  const targetInfo = await lstatIfExists(targetPath);
  if (targetInfo?.isSymbolicLink())
    throw new PatchSafetyError("OUT_OF_ROOT", `Patch target is a symlink: ${patchPath}`, {
      path: patchPath,
    });
  if (targetInfo?.isFile() && targetInfo.nlink > 1)
    throw new PatchSafetyError(
      "OUT_OF_ROOT",
      `Patch target is hardlinked outside root risk: ${patchPath}`,
      { path: patchPath, nlink: targetInfo.nlink },
    );
  if (targetInfo !== null) {
    const targetRealPath = await realpath(targetPath);
    assertInsideRoot(rootRealPath, targetRealPath, patchPath);
  }
}

async function assertTargetPreflight(file: NormalizedPatchFile, targetPath: string): Promise<void> {
  const existing = await readTextIfExists(targetPath);
  if (file.operation === "create") {
    if (existing !== null)
      throw new PatchSafetyError(
        "TARGET_EXISTS",
        `Patch create target already exists: ${file.normalized_path}`,
        { path: file.normalized_path },
      );
    return;
  }

  if (existing === null)
    throw new PatchSafetyError(
      "TARGET_MISSING",
      `Patch modify target is missing: ${file.normalized_path}`,
      { path: file.normalized_path },
    );
  const existingChecksum = hashPatchContent(existing);
  if (existingChecksum !== file.expected_existing_checksum) {
    throw new PatchSafetyError(
      "TARGET_CHECKSUM_MISMATCH",
      `Patch modify target changed since bundle creation: ${file.normalized_path}`,
      {
        path: file.normalized_path,
        expected: file.expected_existing_checksum,
        actual: existingChecksum,
      },
    );
  }
}

async function lstatIfExists(path: string): Promise<Awaited<ReturnType<typeof lstat>> | null> {
  try {
    return await lstat(path);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

async function readTextIfExists(path: string): Promise<string | null> {
  try {
    const stats = await stat(path);
    if (!stats.isFile())
      throw new PatchSafetyError("UNSAFE_PATH", `Patch target is not a regular file: ${path}`, {
        path,
      });
    return await readFile(path, "utf8");
  } catch (error) {
    if (error instanceof PatchSafetyError) throw error;
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

function assertNoPathPrefixCollisions(files: NormalizedPatchFile[]): void {
  const sorted = [...files].sort((left, right) =>
    left.normalized_path.toLowerCase().localeCompare(right.normalized_path.toLowerCase()),
  );
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index];
    const next = sorted[index + 1];
    if (current === undefined || next === undefined) continue;
    const currentCaseFolded = current.normalized_path.toLowerCase();
    const nextCaseFolded = next.normalized_path.toLowerCase();
    if (nextCaseFolded.startsWith(`${currentCaseFolded}/`)) {
      throw new PatchSafetyError(
        "DUPLICATE_PATH",
        `Patch target path conflicts with descendant target: ${current.normalized_path}`,
        {
          path: current.normalized_path,
          descendant: next.normalized_path,
        },
      );
    }
  }
}

function assertNotProtectedPath(path: string): void {
  const lower = path.toLowerCase();
  const segments = lower.split("/");
  const base = segments.at(-1) ?? lower;
  const targetsProtectedPath = PROTECTED_PATHS.some(
    (protectedPath) => lower === protectedPath || lower.startsWith(`${protectedPath}/`),
  );
  const hasProtectedSegment = segments.some(
    (segment) =>
      PROTECTED_DIRECTORY_NAMES.has(segment) || segment === ".env" || segment.startsWith(".env."),
  );
  if (PROTECTED_FILE_NAMES.has(base) || hasProtectedSegment || targetsProtectedPath) {
    throw new PatchSafetyError("PROTECTED_PATH", `Patch target is protected: ${path}`, { path });
  }
}

function assertInsideRoot(root: string, targetPath: string, patchPath: string): void {
  const rootRelative = relative(root, targetPath);
  if (rootRelative.startsWith("..") || isAbsolute(rootRelative))
    throw new PatchSafetyError("OUT_OF_ROOT", `Patch target escapes root: ${patchPath}`, {
      path: patchPath,
    });
}

function requireChecksum(value: unknown, message: string, path: string): PatchChecksum {
  if (typeof value !== "string" || !CHECKSUM_PATTERN.test(value))
    throw new PatchSafetyError("INVALID_BUNDLE", message, { path });
  return value as PatchChecksum;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function buildRollbackGuidance(files: NormalizedPatchFile[]): string[] {
  return files.map((file) =>
    file.operation === "create"
      ? `Remove generated file ${file.normalized_path}.`
      : `Restore ${file.normalized_path} from version control or backup matching ${file.expected_existing_checksum}.`,
  );
}

async function rollbackCompletedWrites(
  entries: Array<PatchWritePlanEntry & { previousContent: string | null }>,
): Promise<void> {
  for (const entry of entries.reverse()) {
    try {
      if (entry.operation === "create") await rm(entry.targetPath, { force: true });
      else if (entry.previousContent !== null)
        await writeFile(entry.targetPath, entry.previousContent, "utf8");
    } catch {
      // Best-effort rollback. Caller receives APPLY_FAILED with completed write list.
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
