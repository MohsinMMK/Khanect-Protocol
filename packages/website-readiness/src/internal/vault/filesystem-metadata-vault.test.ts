import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { once } from "node:events";
import canonicalize from "canonicalize";
import fc from "fast-check";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { FIXTURE_PROFILE } from "../../fixture-profile.js";
import { createFixtureReport } from "../../report.js";
import { FilesystemMetadataVault, type FilesystemFaultPoint } from "./filesystem-metadata-vault.js";

const context = new Uint8Array(32).fill(7);
const otherContext = new Uint8Array(32).fill(8);
const id = (c: string) => `evidence:sha256:${c.repeat(64)}`;
const assessment = `assessment:sha256:${"a".repeat(64)}`;
const inputFor = (c: string, extra: Record<string, unknown> = {}) => ({
  evidence_id: id(c),
  assessment_id: assessment,
  profile_id: "fixture-audit-v1",
  profile_version: 1,
  metadata_digest: `sha256:${c.repeat(64)}`,
  recorded_at: "2026-07-14T12:00:00.000Z",
  reason_codes: ["fixture_only"],
  parents: [],
  ...extra,
});
const rejection = {
  code: "invalid_value",
  path: "$.evidence_id",
  count: 1,
  recorded_at: "2026-07-14T12:00:00.000Z",
};

function root(): string {
  return realpathSync(mkdtempSync(join(realpathSync(tmpdir()), "khanect-vault-")));
}
function remove(path: string): void {
  rmSync(path, { recursive: true, force: true });
}
function recordPath(dir: string, tenant: string, c: string): string {
  return join(dir, "records", tenant, `${c.repeat(64)}.json`);
}
function regularFiles(path: string): string[] {
  if (!existsSync(path)) return [];
  const result: string[] = [];
  for (const entry of readdirSync(path)) {
    const child = join(path, entry);
    const stat = lstatSync(child);
    if (stat.isDirectory() && !stat.isSymbolicLink()) result.push(...regularFiles(child));
    else if (stat.isFile()) result.push(child);
  }
  return result;
}
function assertSafeError(action: () => unknown): void {
  assert.throws(action, (error: unknown) => {
    assert.ok(error instanceof WebsiteReadinessValidationError);
    assert.equal(error.message, `${error.code}:${error.path}`);
    assert.equal(error.stack, undefined);
    assert.equal(error.message.includes("khanect-vault-"), false);
    return true;
  });
}
function withRecord(run: (state: { dir: string; tenant: string; file: string }) => void): void {
  const dir = root();
  try {
    const record = new FilesystemMetadataVault(dir).append(context, inputFor("a"));
    const tenant = record.record.tenant_digest.slice("sha256:".length);
    run({ dir, tenant, file: recordPath(dir, tenant, "a") });
  } finally {
    remove(dir);
  }
}
function assertQuarantined(
  mutate: (file: string, state: { dir: string; tenant: string }) => Buffer,
): void {
  withRecord(({ dir, tenant, file }) => {
    const expected = mutate(file, { dir, tenant });
    assertSafeError(() => new FilesystemMetadataVault(dir).get(context, id("a")));
    assert.equal(existsSync(file), false);
    const files = regularFiles(join(dir, "quarantine", tenant));
    assert.equal(files.length, 1);
    assert.deepEqual(readFileSync(files[0]!), expected);
    assert.equal(lstatSync(files[0]!).mode & 0o777, 0o600);
  });
}

test("filesystem vault requires a pre-existing canonical private root", () => {
  const dir = root();
  try {
    assertSafeError(() => new FilesystemMetadataVault(join(dir, "missing")));
    assertSafeError(() => new FilesystemMetadataVault(`${dir}/../${dir.split("/").at(-1)}`));
    const link = `${dir}-link`;
    symlinkSync(dir, link);
    try {
      assertSafeError(() => new FilesystemMetadataVault(link));
      mkdirSync(join(dir, "child"), 0o700);
      assertSafeError(() => new FilesystemMetadataVault(join(link, "child")));
    } finally {
      rmSync(link, { force: true });
    }
    chmodSync(dir, 0o755);
    assertSafeError(() => new FilesystemMetadataVault(dir));
  } finally {
    chmodSync(dir, 0o700);
    remove(dir);
  }
});

test("filesystem vault persists canonical digest-only layout and restart parity", () => {
  const dir = root();
  try {
    const vault = new FilesystemMetadataVault(dir);
    const parent = vault.append(context, inputFor("f"));
    const child = vault.append(
      context,
      inputFor("0", {
        recorded_at: "2026-07-14T12:00:01.000Z",
        parents: [{ evidence_id: id("f"), record_digest: parent.record_digest }],
      }),
    );
    const tenant = parent.record.tenant_digest.slice("sha256:".length);
    const parentFile = recordPath(dir, tenant, "f");
    const bytes = readFileSync(parentFile);
    assert.equal(bytes.toString(), canonicalize(JSON.parse(bytes.toString())));
    assert.equal(lstatSync(dir).mode & 0o777, 0o700);
    for (const path of ["records", "rejections", "quarantine", `records/${tenant}`])
      assert.equal(lstatSync(join(dir, path)).mode & 0o777, 0o700);
    assert.equal(lstatSync(parentFile).mode & 0o777, 0o600);
    assert.equal(
      readdirSync(dirname(parentFile)).some((entry) => entry.startsWith(".tmp-")),
      false,
    );

    const restart = new FilesystemMetadataVault(dir);
    assert.deepEqual(restart.get(context, id("f")), parent);
    assert.deepEqual(restart.get(context, id("0")), child);
    assert.equal(restart.get(otherContext, id("f")), undefined);
    assert.throws(() => restart.append(context, inputFor("f")), /invalid_value:\$\.evidence_id/);

    const report = createFixtureReport({
      assessment_id: assessment,
      evaluated_at: "2026-07-14T12:00:00.000Z",
      evidence: FIXTURE_PROFILE.checks.map((check) => ({
        check_id: check.check_id,
        outcome: "pass" as const,
        captured_at: "2026-07-14T12:00:00.000Z",
      })),
    });
    assert.equal(
      restart.projectReport(context, id("f"), report.report).report.lineage_digest,
      parent.record_digest,
    );
  } finally {
    remove(dir);
  }
});

test("filesystem rejection persistence is tenant-bound and restart-validated", () => {
  const dir = root();
  try {
    const vault = new FilesystemMetadataVault(dir);
    vault.appendRejection(context, rejection);
    vault.appendRejection(otherContext, rejection);
    const tenants = readdirSync(join(dir, "rejections"));
    assert.equal(tenants.length, 2);
    assert.equal(regularFiles(join(dir, "rejections", tenants[0]!)).length, 1);
    assert.equal(regularFiles(join(dir, "rejections", tenants[1]!)).length, 1);
    new FilesystemMetadataVault(dir).list(context);
    new FilesystemMetadataVault(dir).list(otherContext);
  } finally {
    remove(dir);
  }
});

test("filesystem corrupt rejection evidence moves unchanged to private quarantine", () => {
  const dir = root();
  try {
    const vault = new FilesystemMetadataVault(dir);
    vault.appendRejection(context, rejection);
    const tenant = readdirSync(join(dir, "rejections"))[0]!;
    const file = regularFiles(join(dir, "rejections", tenant))[0]!;
    const value = JSON.parse(readFileSync(file, "utf8"));
    value.raw_secret = "raw-secret-canary";
    const bytes = Buffer.from(canonicalize(value)!);
    writeFileSync(file, bytes);
    assertSafeError(() => new FilesystemMetadataVault(dir).list(context));
    assert.equal(existsSync(file), false);
    const quarantined = regularFiles(join(dir, "quarantine", tenant));
    assert.equal(quarantined.length, 1);
    assert.deepEqual(readFileSync(quarantined[0]!), bytes);
  } finally {
    remove(dir);
  }
});

test("filesystem corrupt regular records move unchanged to private quarantine", () => {
  assertQuarantined((file) => {
    const value = JSON.parse(readFileSync(file, "utf8"));
    value.raw_secret = "https://example.test/raw-secret-canary";
    const bytes = Buffer.from(canonicalize(value)!);
    writeFileSync(file, bytes);
    return bytes;
  });
  assertQuarantined((file) => {
    const bytes = Buffer.from(JSON.stringify(JSON.parse(readFileSync(file, "utf8")), null, 2));
    writeFileSync(file, bytes);
    return bytes;
  });
  assertQuarantined((file) => {
    const bytes = Buffer.from('{"record":1,"record":2}');
    writeFileSync(file, bytes);
    return bytes;
  });
  assertQuarantined((file) => {
    const value = JSON.parse(readFileSync(file, "utf8"));
    value.record_digest = `sha256:${"0".repeat(64)}`;
    const bytes = Buffer.from(canonicalize(value)!);
    writeFileSync(file, bytes);
    return bytes;
  });
  assertQuarantined((file, { tenant }) => {
    const value = JSON.parse(readFileSync(file, "utf8"));
    value.record.tenant_digest = `sha256:${"0".repeat(64)}`;
    const bytes = Buffer.from(canonicalize(value)!);
    writeFileSync(file, bytes);
    assert.notEqual(tenant, "0".repeat(64));
    return bytes;
  });
  assertQuarantined((file) => {
    const moved = join(dirname(file), `${"b".repeat(64)}.json`);
    const bytes = readFileSync(file);
    renameSync(file, moved);
    return bytes;
  });
});

test("filesystem recovery quarantines bounded regular temp bytes and continues", () => {
  withRecord(({ dir, tenant, file }) => {
    const temp = join(dirname(file), `.tmp-${"b".repeat(64)}`);
    const bytes = Buffer.from("partial-secret-canary");
    writeFileSync(temp, bytes, { mode: 0o600 });
    assert.ok(new FilesystemMetadataVault(dir).get(context, id("a")));
    assert.equal(existsSync(temp), false);
    const quarantined = regularFiles(join(dir, "quarantine", tenant));
    assert.equal(quarantined.length, 1);
    assert.deepEqual(readFileSync(quarantined[0]!), bytes);
  });
});

test("filesystem refuses unsafe entries untouched instead of quarantining", async () => {
  const probes: Array<(state: { dir: string; tenant: string; records: string }) => () => void> = [
    ({ records }) => {
      const path = join(records, `${"b".repeat(64)}.json`);
      symlinkSync("/dev/null", path);
      return () => assert.equal(lstatSync(path).isSymbolicLink(), true);
    },
    ({ records }) => {
      const path = join(records, `.tmp-${"b".repeat(64)}`);
      symlinkSync("/dev/null", path);
      return () => assert.equal(lstatSync(path).isSymbolicLink(), true);
    },
    ({ records }) => {
      const path = join(records, `${"b".repeat(64)}.json`);
      mkdirSync(path, 0o700);
      return () => assert.equal(lstatSync(path).isDirectory(), true);
    },
    ({ records }) => {
      const source = join(records, `${"b".repeat(64)}.json`);
      const linked = join(records, `${"c".repeat(64)}.json`);
      writeFileSync(source, "{}", { mode: 0o600 });
      linkSync(source, linked);
      return () => assert.equal(lstatSync(source).nlink, 2);
    },
    ({ records }) => {
      const path = join(records, `${"b".repeat(64)}.json`);
      execFileSync("mkfifo", [path]);
      return () => assert.equal(lstatSync(path).isFIFO(), true);
    },
    ({ records }) => {
      const path = join(records, `${"b".repeat(64)}.json`);
      writeFileSync(path, "{}", { mode: 0o644 });
      return () => assert.equal(lstatSync(path).mode & 0o777, 0o644);
    },
    ({ records }) => {
      const path = join(records, `${"b".repeat(64)}.json`);
      writeFileSync(path, Buffer.alloc(1_048_577), { mode: 0o600 });
      return () => assert.equal(lstatSync(path).size, 1_048_577);
    },
  ];
  for (const probe of probes) {
    withRecord(({ dir, tenant, file }) => {
      const records = dirname(file);
      const verify = probe({ dir, tenant, records });
      assertSafeError(() => new FilesystemMetadataVault(dir).list(context));
      verify();
      assert.equal(regularFiles(join(dir, "quarantine", tenant)).length, 0);
    });
  }

  const dir = realpathSync(mkdtempSync("/tmp/k-"));
  const server = createServer();
  try {
    new FilesystemMetadataVault(dir);
    const tenantRecord = new FilesystemMetadataVault(dir).append(context, inputFor("a"));
    const tenant = tenantRecord.record.tenant_digest.slice("sha256:".length);
    const target = join(dir, "records", tenant, "x");
    server.listen(target);
    await once(server, "listening");
    assertSafeError(() => new FilesystemMetadataVault(dir).list(context));
    assert.equal(lstatSync(target).isSocket(), true);
    assert.equal(regularFiles(join(dir, "quarantine", tenant)).length, 0);
  } finally {
    server.close();
    if (server.listening) await once(server, "close");
    remove(dir);
  }
});

test("filesystem refuses managed-directory symlinks and bounded entry overflow", () => {
  const dir = root();
  const outside = root();
  try {
    symlinkSync(outside, join(dir, "records"));
    assertSafeError(() => new FilesystemMetadataVault(dir));
  } finally {
    remove(dir);
    remove(outside);
  }

  const crowded = root();
  try {
    const vault = new FilesystemMetadataVault(crowded);
    for (const c of ["a", "b", "c", "d"]) vault.append(context, inputFor(c));
    assertSafeError(() => new FilesystemMetadataVault(crowded, { maxEntries: 3 }).list(context));
    assert.equal(regularFiles(join(crowded, "quarantine")).length, 0);
  } finally {
    remove(crowded);
  }
});

test("filesystem atomic fault boundaries sanitize and leave no readable target or temp", () => {
  const points: FilesystemFaultPoint[] = [
    "after_open",
    "after_write",
    "after_file_fsync",
    "after_rename",
    "after_postcheck",
    "after_directory_fsync",
  ];
  for (const fault of points) {
    const dir = root();
    try {
      const vault = new FilesystemMetadataVault(dir, { fault });
      assertSafeError(() => vault.append(context, inputFor("a")));
      const clean = new FilesystemMetadataVault(dir);
      assert.equal(clean.get(context, id("a")), undefined);
      const files = regularFiles(join(dir, "records"));
      assert.equal(files.length, 0);
    } finally {
      remove(dir);
    }
  }

  const dir = root();
  try {
    const record = new FilesystemMetadataVault(dir, { maxWriteBytes: 1 }).append(
      context,
      inputFor("a"),
    );
    assert.deepEqual(new FilesystemMetadataVault(dir).get(context, id("a")), record);
  } finally {
    remove(dir);
  }
});

test("filesystem fixed-seed restart property preserves namespace and canonical bytes", () => {
  const result = fc.check(
    fc.property(
      fc.uint8Array({ minLength: 32, maxLength: 32 }),
      fc.constantFrom("a", "b", "c", "d", "e", "f"),
      (bytes, character) => {
        const dir = root();
        try {
          const tenant = Uint8Array.from(bytes);
          const other = Uint8Array.from(bytes);
          other[0] = other[0]! ^ 0xff;
          const stored = new FilesystemMetadataVault(dir).append(tenant, inputFor(character));
          const restarted = new FilesystemMetadataVault(dir);
          const file = regularFiles(join(dir, "records"))[0]!;
          return (
            restarted.get(tenant, id(character))?.record_digest === stored.record_digest &&
            restarted.get(other, id(character)) === undefined &&
            readFileSync(file, "utf8") === canonicalize(JSON.parse(readFileSync(file, "utf8"))) &&
            !readFileSync(file).includes(Buffer.from(tenant).toString("hex"))
          );
        } finally {
          remove(dir);
        }
      },
    ),
    { seed: 20260714, numRuns: 500 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 filesystem-vault=1`,
  );
}, 30_000);

test("filesystem never retains raw tenant scope or candidate canaries", () => {
  const dir = root();
  const raw = "raw-scope-secret-canary-12345678";
  const rawContext = Uint8Array.from(Buffer.from(raw));
  assert.equal(rawContext.byteLength, 32);
  try {
    const vault = new FilesystemMetadataVault(dir);
    vault.append(rawContext, inputFor("a"));
    assertSafeError(() => vault.append(rawContext, { ...inputFor("b"), assessment_id: raw }));
    for (const file of regularFiles(dir)) {
      assert.equal(relative(dir, file).includes(raw), false);
      assert.equal(readFileSync(file).includes(Buffer.from(raw)), false);
    }
  } finally {
    remove(dir);
  }
});
