import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, posix, relative, resolve, sep } from "node:path";

// ─── Public descriptor ────────────────────────────────────────────────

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

// ─── Public types ──────────────────────────────────────────────────────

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
  totals: { create: number; modify: number; bytes: number };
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

// ─── Safety constants ─────────────────────────────────────────────────

const MAX_TEXT_PAYLOAD_BYTES = 256 * 1024;
const CHECKSUM_PATTERN = /^sha256:[a-f0-9]{64}$/;
const SUPPORTED_OPERATIONS = new Set<PatchOperation>(["create", "modify"]);
const PROTECTED_FILE_NAMES = new Set([".npmrc", ".netrc", "id_rsa", "id_ed25519"]);
const PROTECTED_DIRECTORY_NAMES = new Set([".git", "node_modules", ".ssh"]);
const PROTECTED_PATH_PREFIXES = [".khanect/config", ".khanect/session"];
const SCHEMA_VERSION = "2026-05";

// ─── Safety error class ───────────────────────────────────────────────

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

// ─── Public hash helper ───────────────────────────────────────────────

export function hashPatchContent(content: string): PatchChecksum {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

// ─── Public: validate ─────────────────────────────────────────────────

export function validatePatchBundle(input: unknown): NormalizedPatchBundle {
  assertBundleEnvelope(input);
  const files = validateBundleFiles(input.files);
  assertNoAncestorDescendantCollisions(files);

  return {
    schema_version: SCHEMA_VERSION,
    artifact_id: input.artifact_id,
    ...(typeof input.created_at === "string" ? { created_at: input.created_at } : {}),
    ...(typeof input.summary === "string" ? { summary: input.summary } : {}),
    commands_after_apply: readStringArray(input.commands_after_apply),
    rollback: readStringArray(input.rollback),
    files,
  };
}

// ─── Public: preview ──────────────────────────────────────────────────

export function previewPatchBundle(input: unknown): PatchPreview {
  const bundle = validatePatchBundle(input);
  const totals = computeTotals(bundle.files);
  const rollbackGuidance =
    bundle.rollback.length > 0 ? bundle.rollback : buildDefaultRollbackGuidance(bundle.files);

  return {
    artifact_id: bundle.artifact_id,
    summary: bundle.summary ?? `Patch ${bundle.artifact_id}: ${bundle.files.length} file change(s)`,
    totals,
    files: bundle.files.map(projectPreviewFile),
    commands_after_apply: bundle.commands_after_apply,
    rollback_guidance: rollbackGuidance,
  };
}

// ─── Public: plan ─────────────────────────────────────────────────────

export async function planPatchWrites(input: unknown, targetRoot: string): Promise<PatchWritePlan> {
  const bundle = validatePatchBundle(input);
  const resolvedRoot = resolve(targetRoot);
  const rootRealPath = await realpath(resolvedRoot);

  const entries: PatchWritePlanEntry[] = [];
  for (const file of bundle.files) {
    const targetPath = resolve(resolvedRoot, file.normalized_path.split("/").join(sep));
    assertInsideRoot(resolvedRoot, targetPath, file.normalized_path);
    await assertNoSymlinkEscape(rootRealPath, targetPath, file.normalized_path);
    await assertTargetPreflight(file, targetPath);
    entries.push(toWritePlanEntry(file, targetPath));
  }

  return {
    targetRoot: resolvedRoot,
    entries,
    preview: previewPatchBundle(bundle),
  };
}

// ─── Public: apply ────────────────────────────────────────────────────

export async function applyPatchBundle(
  input: unknown,
  options: ApplyPatchOptions,
): Promise<ApplyPatchResult> {
  const dryRun = options.dryRun === true;

  // Safety gates run inside planPatchWrites BEFORE this check fires.
  // The confirmation check exists only to require explicit user intent
  // for destructive (non-dry-run) operations; it must never bypass safety.
  if (!dryRun && options.confirmed !== true) {
    throw new PatchSafetyError(
      "CONFIRMATION_REQUIRED",
      "Patch apply requires explicit confirmation. Re-run with --yes after preview.",
    );
  }

  const plan = await planPatchWrites(input, options.targetRoot);
  if (dryRun) {
    return {
      artifact_id: plan.preview.artifact_id,
      dry_run: true,
      wrote: [],
      preview: plan.preview,
      rollback_guidance: plan.preview.rollback_guidance,
    };
  }

  const completed = await executeWrites(plan.entries);
  return {
    artifact_id: plan.preview.artifact_id,
    dry_run: false,
    wrote: completed.map((entry) => entry.relativePath),
    preview: plan.preview,
    rollback_guidance: plan.preview.rollback_guidance,
  };
}

// ─── Public path utility (re-exported for callers) ────────────────────

export function normalizePatchPath(path: string): string {
  return normalizeRelativePath(path);
}

// ─── Validation: bundle envelope ──────────────────────────────────────

function assertBundleEnvelope(input: unknown): asserts input is PatchBundle {
  if (!isRecord(input))
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle must be a JSON object.");
  if (input.schema_version !== SCHEMA_VERSION)
    throw new PatchSafetyError(
      "INVALID_BUNDLE",
      `Patch bundle schema_version must be ${SCHEMA_VERSION}.`,
    );
  if (typeof input.artifact_id !== "string" || input.artifact_id.length === 0)
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle artifact_id is required.");
  if (!Array.isArray(input.files) || input.files.length === 0)
    throw new PatchSafetyError("INVALID_BUNDLE", "Patch bundle files must be a non-empty array.");
}

// ─── Validation: file entries ─────────────────────────────────────────

function validateBundleFiles(rawFiles: PatchBundleFile[]): NormalizedPatchFile[] {
  const seenPaths = new Set<string>();
  const seenCaseFolded = new Set<string>();
  const out: NormalizedPatchFile[] = [];

  rawFiles.forEach((rawFile, index) => {
    const normalized = validateBundleFile(
      rawFile as unknown as Record<string, unknown>,
      index,
      seenPaths,
      seenCaseFolded,
    );
    out.push(normalized);
  });

  return out;
}

function validateBundleFile(
  rawFile: Record<string, unknown>,
  index: number,
  seenPaths: Set<string>,
  seenCaseFolded: Set<string>,
): NormalizedPatchFile {
  const operation = readSupportedOperation(rawFile.operation, index);
  const normalizedPath = assertUniquePath(rawFile.path, index, seenPaths, seenCaseFolded);
  assertNotProtectedPath(normalizedPath);

  const content = assertSafeUtf8Payload(rawFile.content, rawFile.encoding, normalizedPath);
  const byteLength = Buffer.byteLength(content, "utf8");
  const checksum = assertPayloadChecksum(rawFile.checksum, content, normalizedPath);
  const expectedExistingChecksum = readOptionalChecksum(
    rawFile.expected_existing_checksum,
    normalizedPath,
  );

  assertModifyBaseline(operation, expectedExistingChecksum, normalizedPath);

  return {
    path: rawFile.path as string,
    operation,
    content,
    checksum,
    ...(expectedExistingChecksum === undefined
      ? {}
      : { expected_existing_checksum: expectedExistingChecksum }),
    encoding: "utf8",
    normalized_path: normalizedPath,
    byte_length: byteLength,
  };
}

function readSupportedOperation(value: unknown, index: number): PatchOperation {
  if (typeof value !== "string" || !SUPPORTED_OPERATIONS.has(value as PatchOperation)) {
    throw new PatchSafetyError(
      "UNSUPPORTED_OPERATION",
      "Only create and modify patch operations are supported locally.",
      { index, operation: value },
    );
  }
  return value as PatchOperation;
}

function assertUniquePath(
  rawPath: unknown,
  index: number,
  seenPaths: Set<string>,
  seenCaseFolded: Set<string>,
): string {
  if (typeof rawPath !== "string" || rawPath.length === 0)
    throw new PatchSafetyError("INVALID_BUNDLE", `Patch file entry ${index} requires a path.`, {
      index,
    });
  const normalized = normalizeRelativePath(rawPath);
  const caseFolded = normalized.toLowerCase();
  if (seenPaths.has(normalized) || seenCaseFolded.has(caseFolded)) {
    throw new PatchSafetyError("DUPLICATE_PATH", `Duplicate patch target path: ${normalized}`, {
      path: normalized,
    });
  }
  seenPaths.add(normalized);
  seenCaseFolded.add(caseFolded);
  return normalized;
}

function assertNotProtectedPath(normalizedPath: string): void {
  const lower = normalizedPath.toLowerCase();
  const segments = lower.split("/");
  const base = segments.at(-1) ?? lower;

  const matchesProtectedPrefix = PROTECTED_PATH_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`),
  );
  const hasProtectedSegment = segments.some(
    (segment) =>
      PROTECTED_DIRECTORY_NAMES.has(segment) || segment === ".env" || segment.startsWith(".env."),
  );

  if (PROTECTED_FILE_NAMES.has(base) || hasProtectedSegment || matchesProtectedPrefix) {
    throw new PatchSafetyError("PROTECTED_PATH", `Patch target is protected: ${normalizedPath}`, {
      path: normalizedPath,
    });
  }
}

function assertSafeUtf8Payload(rawContent: unknown, rawEncoding: unknown, path: string): string {
  if (typeof rawContent !== "string")
    throw new PatchSafetyError("UNSAFE_PAYLOAD", `Patch file ${path} content must be UTF-8 text.`, {
      path,
    });
  if (rawEncoding !== undefined && rawEncoding !== "utf8")
    throw new PatchSafetyError("UNSAFE_PAYLOAD", `Patch file ${path} encoding must be utf8.`, {
      path,
    });
  if (rawContent.includes("\u0000"))
    throw new PatchSafetyError("UNSAFE_PAYLOAD", `Patch file ${path} contains binary NUL bytes.`, {
      path,
    });
  const bytes = Buffer.byteLength(rawContent, "utf8");
  if (bytes > MAX_TEXT_PAYLOAD_BYTES)
    throw new PatchSafetyError(
      "UNSAFE_PAYLOAD",
      `Patch file ${path} exceeds ${MAX_TEXT_PAYLOAD_BYTES} bytes.`,
      { path, byteLength: bytes },
    );
  return rawContent;
}

function assertPayloadChecksum(rawChecksum: unknown, content: string, path: string): PatchChecksum {
  const expected = requireChecksum(rawChecksum, `Patch file ${path} checksum is invalid.`, path);
  const actual = hashPatchContent(content);
  if (expected !== actual) {
    throw new PatchSafetyError(
      "CHECKSUM_MISMATCH",
      `Patch file ${path} checksum does not match payload.`,
      { path, expected, actual },
    );
  }
  return expected;
}

function readOptionalChecksum(value: unknown, path: string): PatchChecksum | undefined {
  if (value === undefined) return undefined;
  return requireChecksum(value, `Patch file ${path} expected_existing_checksum is invalid.`, path);
}

function assertModifyBaseline(
  operation: PatchOperation,
  expectedExistingChecksum: PatchChecksum | undefined,
  path: string,
): void {
  if (operation === "modify" && expectedExistingChecksum === undefined) {
    throw new PatchSafetyError(
      "INVALID_BUNDLE",
      `Modify entry ${path} requires expected_existing_checksum.`,
      { path },
    );
  }
  if (operation === "create" && expectedExistingChecksum !== undefined) {
    throw new PatchSafetyError(
      "INVALID_BUNDLE",
      `Create entry ${path} must not include expected_existing_checksum.`,
      { path },
    );
  }
}

function assertNoAncestorDescendantCollisions(files: NormalizedPatchFile[]): void {
  const sorted = [...files].sort((left, right) =>
    left.normalized_path.toLowerCase().localeCompare(right.normalized_path.toLowerCase()),
  );
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index];
    const next = sorted[index + 1];
    if (!current || !next) continue;
    const currentLower = current.normalized_path.toLowerCase();
    const nextLower = next.normalized_path.toLowerCase();
    if (nextLower.startsWith(`${currentLower}/`)) {
      throw new PatchSafetyError(
        "DUPLICATE_PATH",
        `Patch target path conflicts with descendant target: ${current.normalized_path}`,
        { path: current.normalized_path, descendant: next.normalized_path },
      );
    }
  }
}

// ─── Filesystem safety assertions ─────────────────────────────────────

async function assertNoSymlinkEscape(
  rootRealPath: string,
  targetPath: string,
  patchPath: string,
): Promise<void> {
  const segments = patchPath.split("/");
  let current = rootRealPath;

  for (const part of segments.slice(0, -1)) {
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

function assertInsideRoot(root: string, targetPath: string, patchPath: string): void {
  const rootRelative = relative(root, targetPath);
  if (rootRelative.startsWith("..") || isAbsolute(rootRelative))
    throw new PatchSafetyError("OUT_OF_ROOT", `Patch target escapes root: ${patchPath}`, {
      path: patchPath,
    });
}

// ─── Filesystem writes + rollback ─────────────────────────────────────

async function executeWrites(
  entries: PatchWritePlanEntry[],
): Promise<Array<PatchWritePlanEntry & { previousContent: string | null }>> {
  const completed: Array<PatchWritePlanEntry & { previousContent: string | null }> = [];
  try {
    for (const entry of entries) {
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
  return completed;
}

async function rollbackCompletedWrites(
  entries: Array<PatchWritePlanEntry & { previousContent: string | null }>,
): Promise<void> {
  for (const entry of [...entries].reverse()) {
    try {
      if (entry.operation === "create") {
        await rm(entry.targetPath, { force: true });
      } else if (entry.previousContent !== null) {
        await writeFile(entry.targetPath, entry.previousContent, "utf8");
      }
    } catch {
      // Best-effort rollback. Caller receives APPLY_FAILED with completed write list.
    }
  }
}

// ─── View-model projections ───────────────────────────────────────────

function projectPreviewFile(file: NormalizedPatchFile): PatchPreview["files"][number] {
  return {
    path: file.normalized_path,
    operation: file.operation,
    bytes: file.byte_length,
    checksum: file.checksum,
    ...(file.expected_existing_checksum === undefined
      ? {}
      : { expected_existing_checksum: file.expected_existing_checksum }),
  };
}

function toWritePlanEntry(file: NormalizedPatchFile, targetPath: string): PatchWritePlanEntry {
  return {
    relativePath: file.normalized_path,
    targetPath,
    operation: file.operation,
    content: file.content,
    byteLength: file.byte_length,
    checksum: file.checksum,
    ...(file.expected_existing_checksum === undefined
      ? {}
      : { expectedExistingChecksum: file.expected_existing_checksum }),
  };
}

function computeTotals(files: NormalizedPatchFile[]): PatchPreview["totals"] {
  return files.reduce(
    (acc, file) => ({
      create: acc.create + (file.operation === "create" ? 1 : 0),
      modify: acc.modify + (file.operation === "modify" ? 1 : 0),
      bytes: acc.bytes + file.byte_length,
    }),
    { create: 0, modify: 0, bytes: 0 },
  );
}

function buildDefaultRollbackGuidance(files: NormalizedPatchFile[]): string[] {
  return files.map((file) =>
    file.operation === "create"
      ? `Remove generated file ${file.normalized_path}.`
      : `Restore ${file.normalized_path} from version control or backup matching ${file.expected_existing_checksum}.`,
  );
}

// ─── Small utility helpers ────────────────────────────────────────────

function normalizeRelativePath(path: string): string {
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

function requireChecksum(value: unknown, message: string, path: string): PatchChecksum {
  if (typeof value !== "string" || !CHECKSUM_PATTERN.test(value))
    throw new PatchSafetyError("INVALID_BUNDLE", message, { path });
  return value as PatchChecksum;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
