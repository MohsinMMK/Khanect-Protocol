import assert from "node:assert/strict";
import { link, mkdir, mkdtemp, readFile, stat, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "vite-plus/test";
import {
  applyPatchBundle,
  describeWorkspace,
  hashPatchContent,
  PatchSafetyError,
  planPatchWrites,
  previewPatchBundle,
  validatePatchBundle,
} from "./index.js";

function createBundle(files: unknown[]) {
  return {
    schema_version: "2026-05",
    artifact_id: "art_patch_test",
    summary: "Fixture patch",
    files,
    commands_after_apply: ["pnpm test"],
  };
}

function createFile(path: string, content: string) {
  return { path, operation: "create", content, checksum: hashPatchContent(content) };
}

function modifyFile(path: string, before: string, after: string) {
  return {
    path,
    operation: "modify",
    content: after,
    checksum: hashPatchContent(after),
    expected_existing_checksum: hashPatchContent(before),
  };
}

async function tempRoot() {
  return mkdtemp(join(tmpdir(), "khanect-patches-"));
}

test("@khanect/patches exposes ready mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/patches");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("validates patch bundle, normalizes paths, previews changes, and rollback guidance", () => {
  const before = "export const value = 1;\n";
  const bundle = createBundle([
    createFile("src/generated/api.ts", "export const generated = true;\n"),
    modifyFile("src/existing.ts", before, "export const value = 2;\n"),
  ]);

  const normalized = validatePatchBundle(bundle);
  assert.deepEqual(
    normalized.files.map((file) => file.normalized_path),
    ["src/generated/api.ts", "src/existing.ts"],
  );

  const preview = previewPatchBundle(bundle);
  assert.equal(preview.artifact_id, "art_patch_test");
  assert.deepEqual(preview.totals, {
    create: 1,
    modify: 1,
    bytes:
      Buffer.byteLength("export const generated = true;\n") +
      Buffer.byteLength("export const value = 2;\n"),
  });
  assert.match(
    preview.rollback_guidance.join("\n"),
    /Remove generated file src\/generated\/api.ts/,
  );
  assert.match(preview.rollback_guidance.join("\n"), /Restore src\/existing.ts/);
  assert.deepEqual(preview.commands_after_apply, ["pnpm test"]);
});

test("blocks absolute paths, traversal, duplicate targets, protected paths, deletes, and unsafe payloads", () => {
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("/tmp/evil.ts", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("../evil.ts", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("a/", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([createFile("src/a.ts", "x"), createFile("src/../src/a.ts", "y")]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("A.txt", "x"), createFile("a.txt", "y")])),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("a/b.txt", "x"), createFile("A", "y")])),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".env", "SECRET=value")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("nested/.env.secret", "SECRET=value")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".git", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".ssh", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("node_modules", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".khanect/config", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([{ path: "src/a.ts", operation: "delete", checksum: hashPatchContent("") }]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "UNSUPPORTED_OPERATION",
  );
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([{ ...createFile("src/a.ts", "safe"), encoding: "base64" }]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PAYLOAD",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("src/a.ts", `safe\u0000unsafe`)])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PAYLOAD",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("src/a.ts", "x".repeat(256 * 1024 + 1))])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PAYLOAD",
  );
});

test("blocks payload checksum mismatch and missing modify baseline checksum", () => {
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([
          { ...createFile("src/a.ts", "safe"), checksum: hashPatchContent("different") },
        ]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "CHECKSUM_MISMATCH",
  );
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([
          {
            path: "src/a.ts",
            operation: "modify",
            content: "after",
            checksum: hashPatchContent("after"),
          },
        ]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "INVALID_BUNDLE",
  );
});

test("dry-run apply performs full preflight but writes nothing", async () => {
  const root = await tempRoot();
  const before = "before\n";
  await writeFile(join(root, "existing.txt"), before, "utf8");
  const bundle = createBundle([
    createFile("new.txt", "new\n"),
    modifyFile("existing.txt", before, "after\n"),
  ]);

  const result = await applyPatchBundle(bundle, { targetRoot: root, dryRun: true });

  assert.equal(result.dry_run, true);
  assert.deepEqual(result.wrote, []);
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), before);
  await assert.rejects(stat(join(root, "new.txt")));
});

test("confirmed apply writes create and modify entries after safe preflight", async () => {
  const root = await tempRoot();
  const before = "before\n";
  await writeFile(join(root, "existing.txt"), before, "utf8");
  const bundle = createBundle([
    createFile("nested/new.txt", "new\n"),
    modifyFile("existing.txt", before, "after\n"),
  ]);

  const result = await applyPatchBundle(bundle, { targetRoot: root, confirmed: true });

  assert.equal(result.dry_run, false);
  assert.deepEqual(result.wrote, ["nested/new.txt", "existing.txt"]);
  assert.equal(await readFile(join(root, "nested/new.txt"), "utf8"), "new\n");
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), "after\n");
});

test("apply requires explicit confirmation and --yes cannot bypass safety checks", async () => {
  const root = await tempRoot();
  const before = "safe\n";
  await writeFile(join(root, "existing.txt"), "dirty\n", "utf8");
  const bundle = createBundle([modifyFile("existing.txt", before, "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root }),
    (error) => error instanceof PatchSafetyError && error.code === "CONFIRMATION_REQUIRED",
  );
  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_CHECKSUM_MISMATCH",
  );
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), "dirty\n");
});

test("create-only and modify preflight block conflicts before any writes", async () => {
  const root = await tempRoot();
  await writeFile(join(root, "already.txt"), "existing\n", "utf8");
  const bundle = createBundle([
    createFile("first.txt", "should-not-write\n"),
    createFile("already.txt", "new\n"),
  ]);

  await assert.rejects(
    planPatchWrites(bundle, root),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_EXISTS",
  );
  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_EXISTS",
  );
  await assert.rejects(stat(join(root, "first.txt")));
  assert.equal(await readFile(join(root, "already.txt"), "utf8"), "existing\n");
});

test("ancestor and descendant target conflicts are rejected before filesystem changes", async () => {
  const root = await tempRoot();
  const bundle = createBundle([
    createFile("a/b.txt", "should-not-write\n"),
    createFile("a", "should-not-write\n"),
  ]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
  await assert.rejects(stat(join(root, "a")));
});

test("case-folded duplicate targets are rejected before filesystem changes", async () => {
  const root = await tempRoot();
  const bundle = createBundle([createFile("A.txt", "first\n"), createFile("a.txt", "second\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
  await assert.rejects(stat(join(root, "A.txt")));
  await assert.rejects(stat(join(root, "a.txt")));
});

test("trailing-slash directory-like target is rejected before filesystem changes", async () => {
  const root = await tempRoot();
  const bundle = createBundle([
    createFile("a/b.txt", "should-not-write\n"),
    createFile("a/", "should-not-write\n"),
  ]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
  await assert.rejects(stat(join(root, "a")));
});

test("create apply blocks symlink ancestors that escape target root", async () => {
  const root = await tempRoot();
  const outside = await tempRoot();
  await symlink(outside, join(root, "link"), "dir");
  const bundle = createBundle([createFile("link/escaped.txt", "escape\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "OUT_OF_ROOT",
  );
  await assert.rejects(stat(join(outside, "escaped.txt")));
});

test("modify apply blocks symlink target that escapes target root", async () => {
  const root = await tempRoot();
  const outside = await tempRoot();
  await mkdir(join(root, "safe"), { recursive: true });
  await writeFile(join(outside, "escaped.txt"), "before\n", "utf8");
  await symlink(join(outside, "escaped.txt"), join(root, "safe", "escaped.txt"));
  const bundle = createBundle([modifyFile("safe/escaped.txt", "before\n", "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "OUT_OF_ROOT",
  );
  assert.equal(await readFile(join(outside, "escaped.txt"), "utf8"), "before\n");
});

test("modify apply blocks hardlink targets that could mutate files outside root", async () => {
  const root = await tempRoot();
  const outside = await tempRoot();
  await writeFile(join(outside, "secret.txt"), "before\n", "utf8");
  await link(join(outside, "secret.txt"), join(root, "alias.txt"));
  const bundle = createBundle([modifyFile("alias.txt", "before\n", "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "OUT_OF_ROOT",
  );
  assert.equal(await readFile(join(outside, "secret.txt"), "utf8"), "before\n");
});

// =====================================================================
// Full coverage sweep - 12 PatchSafetyErrorCode tests + 7 behavioral tests
// Added 2026-06-15 per coverage sweep requirements
// =====================================================================

// ── 12 PatchSafetyErrorCode tests ───────────────────────────────────

test("INVALID_BUNDLE: null and non-object inputs rejected", () => {
  assert.throws(
    () => validatePatchBundle(null),
    (error) => error instanceof PatchSafetyError && error.code === "INVALID_BUNDLE",
  );
  assert.throws(
    () => validatePatchBundle("not an object"),
    (error) => error instanceof PatchSafetyError && error.code === "INVALID_BUNDLE",
  );
  assert.throws(
    () => validatePatchBundle(42),
    (error) => error instanceof PatchSafetyError && error.code === "INVALID_BUNDLE",
  );
});

test("UNSAFE_PATH: Windows-style absolute path rejected", () => {
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("C:/Windows/evil.ts", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile("\\evil.ts", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PATH",
  );
});

test("PROTECTED_PATH: protected file names like .npmrc and .khanect paths rejected", () => {
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".npmrc", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".netrc", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
  assert.throws(
    () => validatePatchBundle(createBundle([createFile(".khanect/session", "x")])),
    (error) => error instanceof PatchSafetyError && error.code === "PROTECTED_PATH",
  );
});

test("UNSUPPORTED_OPERATION: unknown operation name rejected", () => {
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([{ path: "src/a.ts", operation: "rename", checksum: hashPatchContent("") }]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "UNSUPPORTED_OPERATION",
  );
});

test("UNSAFE_PAYLOAD: non-string content rejected", () => {
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([
          { path: "src/a.ts", operation: "create", content: 42, checksum: "sha256:abc" },
        ]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "UNSAFE_PAYLOAD",
  );
});

test("CHECKSUM_MISMATCH: create with mismatched checksum rejected", () => {
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([
          {
            path: "src/a.ts",
            operation: "create",
            content: "safe",
            checksum: hashPatchContent("different"),
          },
        ]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "CHECKSUM_MISMATCH",
  );
});

test("DUPLICATE_PATH: case-folded duplicate paths rejected", () => {
  assert.throws(
    () =>
      validatePatchBundle(
        createBundle([createFile("Src/file.ts", "x"), createFile("src/file.ts", "y")]),
      ),
    (error) => error instanceof PatchSafetyError && error.code === "DUPLICATE_PATH",
  );
});

test("OUT_OF_ROOT: symlink ancestor escape rejected by planPatchWrites", async () => {
  const root = await tempRoot();
  const outside = await tempRoot();
  await symlink(outside, join(root, "link"), "dir");
  const bundle = createBundle([createFile("link/escaped.txt", "escape\n")]);

  await assert.rejects(
    planPatchWrites(bundle, root),
    (error) => error instanceof PatchSafetyError && error.code === "OUT_OF_ROOT",
  );
  // No files written to the escaped outside
  await assert.rejects(stat(join(outside, "escaped.txt")));
});

test("TARGET_EXISTS: create on existing path rejected and original preserved", async () => {
  const root = await tempRoot();
  await writeFile(join(root, "already.txt"), "existing\n", "utf8");
  const bundle = createBundle([createFile("already.txt", "new\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_EXISTS",
  );
  assert.equal(await readFile(join(root, "already.txt"), "utf8"), "existing\n");
});

test("TARGET_MISSING: modify on missing path rejected", async () => {
  const root = await tempRoot();
  const bundle = createBundle([modifyFile("missing.txt", "before\n", "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_MISSING",
  );
});

test("TARGET_CHECKSUM_MISMATCH: modify on dirty file rejected with original preserved", async () => {
  const root = await tempRoot();
  await writeFile(join(root, "existing.txt"), "dirty\n", "utf8");
  const bundle = createBundle([modifyFile("existing.txt", "safe\n", "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_CHECKSUM_MISMATCH",
  );
  // Dirty file must remain unchanged
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), "dirty\n");
});

test("CONFIRMATION_REQUIRED: apply without confirmed throws before preflight", async () => {
  const root = await tempRoot();
  const bundle = createBundle([createFile("new.txt", "new\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root }),
    (error) => error instanceof PatchSafetyError && error.code === "CONFIRMATION_REQUIRED",
  );
  // No writes performed
  await assert.rejects(stat(join(root, "new.txt")));
});

// ── 7 Behavioral tests ─────────────────────────────────────────────

test("planPatchWrites returns same entries as apply with no filesystem side effects", async () => {
  const root = await tempRoot();
  const before = "before\n";
  await writeFile(join(root, "existing.txt"), before, "utf8");
  const bundle = createBundle([
    createFile("nested/new.txt", "new\n"),
    modifyFile("existing.txt", before, "after\n"),
  ]);

  const plan = await planPatchWrites(bundle, root);
  assert.equal(plan.targetRoot, root);
  assert.equal(plan.entries.length, 2);
  assert.equal(plan.entries[0]!.relativePath, "nested/new.txt");
  assert.equal(plan.entries[0]!.targetPath, join(root, "nested", "new.txt"));
  assert.equal(plan.entries[0]!.operation, "create");
  assert.equal(plan.entries[1]!.relativePath, "existing.txt");
  assert.equal(plan.entries[1]!.operation, "modify");
  // No filesystem side effects
  await assert.rejects(stat(join(root, "nested", "new.txt")));
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), before);
});

test("dry-run apply performs full preflight but writes nothing", async () => {
  const root = await tempRoot();
  const before = "before\n";
  await writeFile(join(root, "existing.txt"), before, "utf8");
  const bundle = createBundle([
    createFile("new.txt", "new\n"),
    modifyFile("existing.txt", before, "after\n"),
  ]);

  const result = await applyPatchBundle(bundle, { targetRoot: root, dryRun: true });
  assert.equal(result.dry_run, true);
  assert.deepEqual(result.wrote, []);
  // Existing file content unchanged
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), before);
  // New file never created
  await assert.rejects(stat(join(root, "new.txt")));
});

test("confirmed apply still runs preflight first - dirty file rejected with confirmed:true", async () => {
  const root = await tempRoot();
  await writeFile(join(root, "existing.txt"), "dirty\n", "utf8");
  const bundle = createBundle([modifyFile("existing.txt", "safe\n", "after\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "TARGET_CHECKSUM_MISMATCH",
  );
  // Dirty file must remain unchanged
  assert.equal(await readFile(join(root, "existing.txt"), "utf8"), "dirty\n");
});

test("apply with confirmed:true plus symlink escape still throws OUT_OF_ROOT (no-bypass)", async () => {
  const root = await tempRoot();
  const outside = await tempRoot();
  await symlink(outside, join(root, "link"), "dir");
  const bundle = createBundle([createFile("link/escaped.txt", "escape\n")]);

  await assert.rejects(
    applyPatchBundle(bundle, { targetRoot: root, confirmed: true }),
    (error) => error instanceof PatchSafetyError && error.code === "OUT_OF_ROOT",
  );
  // No writes to outside
  await assert.rejects(stat(join(outside, "escaped.txt")));
});

test("rollback guidance contains per-file restore instructions for every entry", () => {
  const before = "export const value = 1;\n";
  const bundle = createBundle([
    createFile("src/generated/api.ts", "export const generated = true;\n"),
    createFile("src/generated/util.ts", "export const util = true;\n"),
    modifyFile("src/existing.ts", before, "export const value = 2;\n"),
  ]);
  const preview = previewPatchBundle(bundle);
  const joined = preview.rollback_guidance.join("\n");
  // One guidance line per file
  assert.equal(preview.rollback_guidance.length, 3);
  // Create entries get "Remove generated file" guidance
  assert.match(joined, /Remove generated file src\/generated\/api\.ts/);
  assert.match(joined, /Remove generated file src\/generated\/util\.ts/);
  // Modify entries get "Restore ... matching <checksum>" guidance
  assert.match(joined, /Restore src\/existing\.ts from version control or backup/);
  assert.match(joined, /sha256:[a-f0-9]{64}/);
});

test("hashPatchContent returns sha256:<64-hex> with known hash for known input", () => {
  const hash = hashPatchContent("hello world");
  assert.match(hash, /^sha256:[a-f0-9]{64}$/);
  // Known SHA-256 of "hello world"
  assert.equal(hash, "sha256:b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9");
  // Different input -> different hash
  assert.notEqual(hash, hashPatchContent("hello world!"));
});

test("describeWorkspace returns the full PATCHES_DESCRIPTOR object", () => {
  const descriptor = describeWorkspace();
  assert.equal(descriptor.name, "@khanect/patches");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
  assert.equal(descriptor.layer, "local package");
  assert.equal(typeof descriptor.summary, "string");
  assert.ok(descriptor.summary.length > 0);
});
