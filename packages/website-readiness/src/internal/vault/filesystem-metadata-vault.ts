import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  opendirSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeSync,
  type Stats,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import canonicalize from "canonicalize";
import { fail, WebsiteReadinessValidationError } from "../../errors.js";
import { parseUniqueJson } from "../raw-json.js";
import {
  deriveTenantDigest,
  MemoryMetadataVault,
  type VaultAppendInput,
  type VaultListFilter,
  type VaultRecordEnvelope,
  type VaultRejectionInput,
  type VaultRejectionRecord,
} from "./memory-metadata-vault.js";

const MAX_FILE = 1_048_576;
const DEFAULT_MAX_ENTRIES = 4096;
const MODE_DIR = 0o700;
const MODE_FILE = 0o600;
const HEX = /^[a-f0-9]{64}$/;
const RECORD_KEYS = [
  "schema_version",
  "tenant_digest",
  "evidence_id",
  "assessment_id",
  "profile_id",
  "profile_version",
  "metadata_digest",
  "recorded_at",
  "reason_codes",
  "parents",
] as const;
const REJECTION_KEYS = ["code", "path", "count", "recorded_at"] as const;

export type FilesystemFaultPoint =
  | "after_open"
  | "after_write"
  | "after_file_fsync"
  | "after_rename"
  | "after_postcheck"
  | "after_directory_fsync";
export interface FilesystemVaultTestOptions {
  fault?: FilesystemFaultPoint;
  maxWriteBytes?: number;
  maxEntries?: number;
}
interface Candidate {
  entry: string;
  path: string;
  bytes: Buffer;
  parsed: Record<string, unknown>;
  record: Record<string, unknown>;
}

function safe<T>(path: string, fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", path);
  }
}
function owner(stat: Stats, path: string): void {
  if (typeof process.getuid === "function" && stat.uid !== process.getuid())
    fail("invalid_type", path);
}
function exactMode(stat: Stats, required: number, path: string): void {
  if ((stat.mode & 0o777) !== required) fail("invalid_type", path);
}
function exactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const actual = Object.keys(value);
  return actual.length === keys.length && actual.every((key) => keys.includes(key));
}
function canonical(value: unknown): Buffer {
  try {
    const text = canonicalize(value);
    if (typeof text !== "string") fail("invalid_type", "$");
    return Buffer.from(text, "utf8");
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    return fail("invalid_type", "$");
  }
}
function fsyncDirectory(path: string): void {
  const directoryFlag = typeof constants.O_DIRECTORY === "number" ? constants.O_DIRECTORY : 0;
  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  const fd = safe("$.vault", () => openSync(path, constants.O_RDONLY | directoryFlag | noFollow));
  try {
    safe("$.vault", () => fsyncSync(fd));
  } finally {
    safe("$.vault", () => closeSync(fd));
  }
}
function evidenceHex(record: VaultRecordEnvelope): string {
  return record.record.evidence_id.slice("evidence:sha256:".length);
}
function rejectionName(tenantDigest: string, bytes: Buffer): string {
  return createHash("sha256")
    .update("website_readiness_vault_rejection\0")
    .update(tenantDigest)
    .update("\0")
    .update(bytes)
    .digest("hex");
}

/** Package-private synchronous adapter for a trusted-owner, single-writer managed root. */
export class FilesystemMetadataVault {
  readonly #root: string;
  readonly #fault: FilesystemFaultPoint | undefined;
  readonly #maxWriteBytes: number;
  readonly #maxEntries: number;

  constructor(root: unknown, options: FilesystemVaultTestOptions = {}) {
    if (
      typeof root !== "string" ||
      !root.startsWith(sep) ||
      root.includes("\0") ||
      resolve(root) !== root ||
      !safe("$.root", () => existsSync(root))
    )
      fail("invalid_value", "$.root");
    if (
      typeof options !== "object" ||
      options === null ||
      Array.isArray(options) ||
      Object.keys(options).some((key) => !["fault", "maxWriteBytes", "maxEntries"].includes(key))
    )
      fail("invalid_value", "$.options");
    if (typeof constants.O_NOFOLLOW !== "number" || typeof constants.O_EXCL !== "number")
      fail("invalid_type", "$.platform");
    const real = safe("$.root", () => realpathSync(root));
    if (real !== root) fail("invalid_value", "$.root");
    this.#root = root;
    this.#fault = options.fault;
    this.#maxWriteBytes = options.maxWriteBytes ?? Number.MAX_SAFE_INTEGER;
    this.#maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    if (
      !Number.isSafeInteger(this.#maxWriteBytes) ||
      this.#maxWriteBytes < 1 ||
      !Number.isSafeInteger(this.#maxEntries) ||
      this.#maxEntries < 1
    )
      fail("invalid_value", "$.options");
    this.#verifyDirectory(root, "$.root");
    fsyncDirectory(root);
    this.#ensureLayout();
  }

  #inject(point: FilesystemFaultPoint): void {
    if (this.#fault === point) fail("invalid_type", "$.vault");
  }

  #contained(path: string): boolean {
    return path === this.#root || path.startsWith(`${this.#root}${sep}`);
  }

  #verifyDirectory(path: string, errorPath = "$.vault"): void {
    const stat = safe(errorPath, () => lstatSync(path));
    if (!stat.isDirectory() || stat.isSymbolicLink()) fail("invalid_type", errorPath);
    exactMode(stat, MODE_DIR, errorPath);
    owner(stat, errorPath);
    const real = safe(errorPath, () => realpathSync(path));
    if (real !== path || !this.#contained(real)) fail("invalid_type", errorPath);
  }

  #directory(path: string): void {
    if (!safe("$.vault", () => existsSync(path)))
      safe("$.vault", () => mkdirSync(path, { mode: MODE_DIR, recursive: false }));
    this.#verifyDirectory(path);
  }

  #readEntries(path: string): string[] {
    const handle = safe("$.vault", () => opendirSync(path));
    const result: string[] = [];
    try {
      for (;;) {
        const entry = safe("$.vault", () => handle.readSync());
        if (!entry) break;
        result.push(entry.name);
        if (result.length > this.#maxEntries) fail("limit_exceeded", "$.vault");
      }
    } finally {
      safe("$.vault", () => handle.closeSync());
    }
    return result.sort();
  }

  #ensureLayout(): void {
    const allowed = new Set(["records", "rejections", "quarantine"]);
    for (const entry of this.#readEntries(this.#root)) {
      if (!allowed.has(entry)) fail("invalid_type", "$.vault");
      this.#verifyDirectory(join(this.#root, entry));
    }
    for (const name of allowed) this.#directory(join(this.#root, name));
  }

  #tenantDirectory(kind: "records" | "rejections" | "quarantine", tenantHex: string): string {
    this.#ensureLayout();
    const parent = join(this.#root, kind);
    for (const entry of this.#readEntries(parent)) {
      if (!HEX.test(entry)) fail("invalid_type", "$.vault");
      this.#verifyDirectory(join(parent, entry));
    }
    const path = join(parent, tenantHex);
    this.#directory(path);
    return path;
  }

  #regular(path: string): Stats {
    const stat = safe("$.vault", () => lstatSync(path));
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1)
      fail("invalid_type", "$.vault");
    owner(stat, "$.vault");
    exactMode(stat, MODE_FILE, "$.vault");
    if (stat.size > MAX_FILE) fail("limit_exceeded", "$.vault");
    const real = safe("$.vault", () => realpathSync(path));
    if (real !== path || !this.#contained(real)) fail("invalid_type", "$.vault");
    return stat;
  }

  #quarantine(source: string, tenantHex: string, reason: string): void {
    this.#regular(source);
    const bytes = safe("$.vault", () => readFileSync(source));
    const directory = this.#tenantDirectory("quarantine", tenantHex);
    const name = createHash("sha256")
      .update("website_readiness_vault_quarantine\0")
      .update(reason)
      .update("\0")
      .update(basename(source))
      .update("\0")
      .update(bytes)
      .digest("hex");
    const target = join(directory, `${name}.json`);
    if (safe("$.vault", () => existsSync(target))) fail("invalid_type", "$.vault");
    safe("$.vault", () => renameSync(source, target));
    this.#regular(target);
    fsyncDirectory(dirname(source));
    fsyncDirectory(directory);
  }

  #scanQuarantine(directory: string): void {
    for (const entry of this.#readEntries(directory)) {
      if (!/^[a-f0-9]{64}\.json$/.test(entry)) fail("invalid_type", "$.vault");
      this.#regular(join(directory, entry));
    }
  }

  #scanDirectory(directory: string, tenantHex: string, kind: "record" | "rejection"): string[] {
    const entries: string[] = [];
    for (const entry of this.#readEntries(directory)) {
      const path = join(directory, entry);
      if (/^\.tmp-[a-f0-9]{64}$/.test(entry)) {
        this.#quarantine(path, tenantHex, "interrupted_temp");
        continue;
      }
      if (!/^[a-f0-9]{64}\.json$/.test(entry)) {
        this.#regular(path);
        this.#quarantine(path, tenantHex, `unexpected_${kind}`);
        fail("invalid_value", "$.vault");
      }
      this.#regular(path);
      entries.push(entry);
    }
    return entries;
  }

  #parseRecord(path: string, entry: string, tenantHex: string): Candidate {
    const bytes = safe("$.vault", () => readFileSync(path));
    try {
      const parsed = parseUniqueJson(bytes);
      if (!exactKeys(parsed, ["record", "record_digest"])) fail("invalid_value", "$");
      const record = parsed.record;
      if (!exactKeys(record, RECORD_KEYS)) fail("invalid_value", "$");
      if (
        record.tenant_digest !== `sha256:${tenantHex}` ||
        typeof record.evidence_id !== "string" ||
        record.evidence_id !== `evidence:sha256:${entry.slice(0, -5)}` ||
        !Array.isArray(record.parents)
      )
        fail("invalid_value", "$");
      for (const parent of record.parents)
        if (!exactKeys(parent, ["evidence_id", "record_digest"])) fail("invalid_value", "$");
      return { entry, path, bytes, parsed, record };
    } catch (error) {
      this.#quarantine(path, tenantHex, "corrupt_record");
      if (error instanceof WebsiteReadinessValidationError) throw error;
      return fail("invalid_json", "$");
    }
  }

  #loadRecords(context: unknown, directory: string, tenantHex: string): MemoryMetadataVault {
    const memory = new MemoryMetadataVault();
    const pending = new Map<string, Candidate>();
    for (const entry of this.#scanDirectory(directory, tenantHex, "record")) {
      const candidate = this.#parseRecord(join(directory, entry), entry, tenantHex);
      pending.set(candidate.record.evidence_id as string, candidate);
    }
    const loaded = new Set<string>();
    while (pending.size) {
      let progress = false;
      for (const [id, candidate] of pending) {
        const parents = candidate.record.parents as Record<string, unknown>[];
        if (!parents.every((parent) => loaded.has(parent.evidence_id as string))) continue;
        try {
          const rebuilt = memory.append(context, {
            evidence_id: candidate.record.evidence_id,
            assessment_id: candidate.record.assessment_id,
            profile_id: candidate.record.profile_id,
            profile_version: candidate.record.profile_version,
            metadata_digest: candidate.record.metadata_digest,
            recorded_at: candidate.record.recorded_at,
            reason_codes: candidate.record.reason_codes,
            parents: candidate.record.parents,
          });
          if (
            candidate.parsed.record_digest !== rebuilt.record_digest ||
            !candidate.bytes.equals(canonical(rebuilt))
          )
            fail("invalid_value", "$.record_digest");
          loaded.add(id);
          pending.delete(id);
          progress = true;
        } catch (error) {
          this.#quarantine(candidate.path, tenantHex, "invalid_record");
          if (error instanceof WebsiteReadinessValidationError) throw error;
          fail("invalid_value", "$.vault");
        }
      }
      if (!progress) {
        const candidate = pending.values().next().value as Candidate;
        this.#quarantine(candidate.path, tenantHex, "invalid_lineage");
        fail("invalid_value", "$.parents");
      }
    }
    return memory;
  }

  #loadRejections(
    context: unknown,
    directory: string,
    tenantDigest: string,
    tenantHex: string,
  ): void {
    for (const entry of this.#scanDirectory(directory, tenantHex, "rejection")) {
      const path = join(directory, entry);
      const bytes = safe("$.vault", () => readFileSync(path));
      try {
        const parsed = parseUniqueJson(bytes);
        if (!exactKeys(parsed, REJECTION_KEYS)) fail("invalid_value", "$");
        const validated = new MemoryMetadataVault().appendRejection(context, parsed);
        const normalized = canonical(validated);
        if (
          !bytes.equals(normalized) ||
          entry !== `${rejectionName(tenantDigest, normalized)}.json`
        )
          fail("invalid_value", "$");
      } catch (error) {
        this.#quarantine(path, tenantHex, "corrupt_rejection");
        if (error instanceof WebsiteReadinessValidationError) throw error;
        fail("invalid_value", "$.vault");
      }
    }
  }

  #state(context: unknown): {
    memory: MemoryMetadataVault;
    tenantDigest: string;
    tenantHex: string;
    records: string;
    rejections: string;
  } {
    const tenantDigest = deriveTenantDigest(context);
    const tenantHex = tenantDigest.slice("sha256:".length);
    const records = this.#tenantDirectory("records", tenantHex);
    const rejections = this.#tenantDirectory("rejections", tenantHex);
    const quarantine = this.#tenantDirectory("quarantine", tenantHex);
    this.#scanQuarantine(quarantine);
    const memory = this.#loadRecords(context, records, tenantHex);
    this.#loadRejections(context, rejections, tenantDigest, tenantHex);
    return { memory, tenantDigest, tenantHex, records, rejections };
  }

  #write(directory: string, name: string, value: unknown, duplicatePath: string): void {
    const destination = join(directory, `${name}.json`);
    if (safe("$.vault", () => existsSync(destination))) fail("invalid_value", duplicatePath);
    const tempName = createHash("sha256")
      .update("website_readiness_vault_temp\0")
      .update(name)
      .digest("hex");
    const temp = join(directory, `.tmp-${tempName}`);
    const bytes = canonical(value);
    let fd: number | undefined;
    let renamed = false;
    try {
      fd = safe("$.vault", () =>
        openSync(
          temp,
          constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
          MODE_FILE,
        ),
      );
      const opened = safe("$.vault", () => fstatSync(fd!));
      if (!opened.isFile() || opened.nlink !== 1) fail("invalid_type", "$.vault");
      owner(opened, "$.vault");
      exactMode(opened, MODE_FILE, "$.vault");
      this.#inject("after_open");
      let offset = 0;
      while (offset < bytes.length) {
        const length = Math.min(bytes.length - offset, this.#maxWriteBytes);
        const written = safe("$.vault", () => writeSync(fd!, bytes, offset, length));
        if (written <= 0) fail("invalid_type", "$.vault");
        offset += written;
      }
      this.#inject("after_write");
      safe("$.vault", () => fsyncSync(fd!));
      this.#inject("after_file_fsync");
      safe("$.vault", () => closeSync(fd!));
      fd = undefined;
      safe("$.vault", () => renameSync(temp, destination));
      renamed = true;
      this.#inject("after_rename");
      this.#regular(destination);
      this.#inject("after_postcheck");
      fsyncDirectory(directory);
      this.#inject("after_directory_fsync");
    } catch (error) {
      if (fd !== undefined)
        try {
          closeSync(fd);
        } catch {}
      try {
        const cleanup = renamed ? destination : temp;
        if (existsSync(cleanup)) unlinkSync(cleanup);
      } catch {}
      if (renamed)
        try {
          fsyncDirectory(directory);
        } catch {}
      if (error instanceof WebsiteReadinessValidationError) throw error;
      fail("invalid_type", "$.vault");
    }
  }

  append(context: unknown, input: unknown): VaultRecordEnvelope {
    const state = this.#state(context);
    const record = state.memory.append(context, input as VaultAppendInput);
    this.#write(state.records, evidenceHex(record), record, "$.evidence_id");
    return record;
  }

  appendRejection(context: unknown, input: unknown): VaultRejectionRecord {
    const state = this.#state(context);
    const rejection = state.memory.appendRejection(context, input as VaultRejectionInput);
    const bytes = canonical(rejection);
    this.#write(
      state.rejections,
      rejectionName(state.tenantDigest, bytes),
      rejection,
      "$.rejection",
    );
    return rejection;
  }

  get(context: unknown, evidenceId: unknown): VaultRecordEnvelope | undefined {
    return this.#state(context).memory.get(context, evidenceId);
  }

  list(context: unknown, filter: unknown = {}): VaultRecordEnvelope[] {
    return this.#state(context).memory.list(context, filter as VaultListFilter);
  }

  projectReport(context: unknown, evidenceId: unknown, report: unknown) {
    return this.#state(context).memory.projectReport(context, evidenceId, report);
  }
}
