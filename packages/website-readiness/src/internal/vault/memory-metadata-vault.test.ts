import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fc from "fast-check";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { createFixtureReport } from "../../report.js";
import { FIXTURE_PROFILE } from "../../fixture-profile.js";
import { MemoryMetadataVault } from "./memory-metadata-vault.js";
const context = new Uint8Array(32).fill(7);
const id = (c: string) => `evidence:sha256:${c.repeat(64)}`;
const assessment = (c: string) => `assessment:sha256:${c.repeat(64)}`;
const base = {
  evidence_id: id("a"),
  assessment_id: assessment("a"),
  profile_id: "fixture-audit-v1",
  profile_version: 1,
  metadata_digest: `sha256:${"a".repeat(64)}`,
  recorded_at: "2026-07-14T12:00:00.000Z",
  reason_codes: ["fixture_only"],
  parents: [],
};

test("tenant digest uses exact raw trusted-context framing without scope retention", () => {
  const expected = `sha256:${createHash("sha256").update("tenant_scope\u0000").update("1").update("\u0000").update(context).digest("hex")}`;
  const record = new MemoryMetadataVault().append(context, base);
  assert.equal(record.record.tenant_digest, expected);
  assert.equal(JSON.stringify(record).includes(Buffer.from(context).toString("hex")), false);
});
test("vault contexts, clone isolation, ordered parents and filters are strict", () => {
  const vault = new MemoryMetadataVault(),
    a = vault.append(context, base),
    b = vault.append(context, {
      ...base,
      evidence_id: id("b"),
      metadata_digest: `sha256:${"b".repeat(64)}`,
    });
  const c = vault.append(context, {
    ...base,
    evidence_id: id("c"),
    metadata_digest: `sha256:${"c".repeat(64)}`,
    recorded_at: "2026-07-14T12:00:01.000Z",
    parents: [
      { evidence_id: id("b"), record_digest: b.record_digest },
      { evidence_id: id("a"), record_digest: a.record_digest },
    ],
  });
  assert.deepEqual(
    c.record.parents.map((p) => p.evidence_id),
    [id("a"), id("b")],
  );
  assert.equal(vault.get(new Uint8Array(32).fill(8), id("a")), undefined);
  assert.deepEqual(
    vault.list(context, { profile_id: "fixture-audit-v1" }).map((x) => x.record.evidence_id),
    [id("a"), id("b"), id("c")],
  );
  const copy = vault.get(context, id("a"))!;
  copy.record.reason_codes.push("gate_fail");
  assert.deepEqual(vault.get(context, id("a"))!.record.reason_codes, ["fixture_only"]);
  assert.throws(() => vault.list(context, { unknown: "x" }), /unknown_field:\$\.filter/);
});
test("vault rejects hostile contexts, content, lineage, paths and identity mismatch without leakage", () => {
  const vault = new MemoryMetadataVault(),
    canary = "https://user@example.com/token?secret=canary";
  for (const x of [
    new Uint8Array(31),
    new Proxy(context, {}),
    new (class X extends Uint8Array {})(32),
    new Proxy(context, {
      getPrototypeOf() {
        throw Error(canary);
      },
    }),
  ])
    assert.throws(() => vault.list(x), /invalid_(value|type):\$\.tenant_context/);
  for (const input of [
    { ...base, evidence_id: canary },
    { ...base, assessment_id: "secret-data" },
    { ...base, reason_codes: ["fixture_only", "fixture_only"] },
    {
      ...base,
      parents: [
        { evidence_id: id("a"), record_digest: `sha256:${"a".repeat(64)}` },
        { evidence_id: id("a"), record_digest: `sha256:${"a".repeat(64)}` },
      ],
    },
  ])
    assert.throws(
      () => vault.append(context, input),
      (e: unknown) => e instanceof WebsiteReadinessValidationError && !e.message.includes(canary),
    );
  assert.throws(
    () =>
      vault.appendRejection(context, {
        code: "invalid_value",
        path: "$.raw_url_secret_canary",
        count: 1,
        recorded_at: base.recorded_at,
      }),
    /invalid_value:\$\.path/,
  );
});
test("vault normalizes two-parent permutations to the same envelope and digest", () => {
  const build = (reverse: boolean) => {
    const vault = new MemoryMetadataVault();
    const a = vault.append(context, base);
    const b = vault.append(context, {
      ...base,
      evidence_id: id("b"),
      metadata_digest: `sha256:${"b".repeat(64)}`,
    });
    const parentList = [
      { evidence_id: id("a"), record_digest: a.record_digest },
      { evidence_id: id("b"), record_digest: b.record_digest },
    ];
    return vault.append(context, {
      ...base,
      evidence_id: id("c"),
      metadata_digest: `sha256:${"c".repeat(64)}`,
      parents: reverse ? parentList.reverse() : parentList,
    });
  };
  assert.deepEqual(build(false), build(true));
});

test("vault rejects duplicate, missing, mismatched, and cross-tenant lineage", () => {
  const vault = new MemoryMetadataVault();
  const root = vault.append(context, base);
  assert.throws(() => vault.append(context, base), /invalid_value:\$\.evidence_id/);
  const child = (recordDigest: string) => ({
    ...base,
    evidence_id: id("b"),
    metadata_digest: `sha256:${"b".repeat(64)}`,
    parents: [{ evidence_id: id("a"), record_digest: recordDigest }],
  });
  assert.throws(
    () => vault.append(context, child(`sha256:${"0".repeat(64)}`)),
    /invalid_value:\$\.parents/,
  );
  assert.throws(
    () =>
      vault.append(context, {
        ...child(root.record_digest),
        parents: [{ evidence_id: id("f"), record_digest: root.record_digest }],
      }),
    /invalid_value:\$\.parents/,
  );
  assert.throws(
    () => vault.append(new Uint8Array(32).fill(8), child(root.record_digest)),
    /invalid_value:\$\.parents/,
  );
});

test("vault enforces bounds, deterministic ties, filters, and clone isolation", () => {
  const vault = new MemoryMetadataVault();
  const appendInput = {
    ...base,
    reason_codes: ["fixture_only"],
    parents: [] as { evidence_id: string; record_digest: string }[],
  };
  const stored = vault.append(context, appendInput);
  appendInput.reason_codes[0] = "gate_fail";
  const returned = vault.get(context, id("a"))!;
  returned.record.reason_codes.push("gate_error");
  returned.record_digest = `sha256:${"0".repeat(64)}`;
  assert.deepEqual(vault.get(context, id("a")), stored);
  assert.equal("record_digest" in stored.record, false);

  vault.append(context, {
    ...base,
    evidence_id: id("b"),
    assessment_id: assessment("b"),
    metadata_digest: `sha256:${"b".repeat(64)}`,
  });
  assert.deepEqual(
    vault.list(context).map((entry) => entry.record.evidence_id),
    [id("a"), id("b")],
  );
  assert.deepEqual(
    vault
      .list(context, {
        assessment_id: assessment("b"),
        profile_id: "fixture-audit-v1",
      })
      .map((entry) => entry.record.evidence_id),
    [id("b")],
  );
  const listCopy = vault.list(context);
  listCopy[0]!.record.reason_codes.length = 0;
  assert.deepEqual(vault.get(context, id("a"))!.record.reason_codes, ["fixture_only"]);

  assert.throws(
    () =>
      vault.append(context, {
        ...base,
        evidence_id: id("c"),
        reason_codes: Array(2049).fill("fixture_only"),
      }),
    /limit_exceeded:\$\.reason_codes/,
  );
  assert.throws(
    () =>
      vault.append(context, {
        ...base,
        evidence_id: id("c"),
        parents: Array(257).fill({ evidence_id: id("a"), record_digest: stored.record_digest }),
      }),
    /limit_exceeded:\$\.parents/,
  );
  assert.throws(
    () =>
      vault.appendRejection(context, {
        code: "invalid_value",
        path: `$${".parents".repeat(130)}`,
        count: 1,
        recorded_at: base.recorded_at,
      }),
    /invalid_value:\$\.path/,
  );
});

test("vault rejects revoked contexts and raw-scope or identifying metadata without retention", () => {
  const vault = new MemoryMetadataVault();
  const revoked = Proxy.revocable(context, {});
  revoked.revoke();
  assert.throws(
    () => vault.list(revoked.proxy),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError &&
      error.message === "invalid_value:$.tenant_context" &&
      error.stack === undefined,
  );
  const scopeHex = Buffer.from(context).toString("hex");
  for (const candidate of [scopeHex, "probe-4f72c10a", "credential:abc123", "ssn:123456"]) {
    assert.throws(
      () => vault.append(context, { ...base, assessment_id: candidate }),
      (error: unknown) =>
        error instanceof WebsiteReadinessValidationError &&
        error.message === "invalid_value:$.assessment_id" &&
        !error.message.includes(candidate) &&
        error.stack === undefined,
    );
  }
});

test("vault report projection requires stored report identity", () => {
  const vault = new MemoryMetadataVault(),
    record = vault.append(context, base);
  const report = createFixtureReport({
    assessment_id: base.assessment_id,
    evaluated_at: base.recorded_at,
    evidence: FIXTURE_PROFILE.checks.map((check) => ({
      check_id: check.check_id,
      outcome: "pass" as const,
      captured_at: base.recorded_at,
    })),
  });
  const returnedRecord = vault.get(context, id("a"))!;
  returnedRecord.record_digest = `sha256:${"0".repeat(64)}`;
  assert.equal(
    vault.projectReport(context, id("a"), report.report).report.lineage_digest,
    record.record_digest,
  );
  assert.throws(
    () =>
      vault.projectReport(context, id("a"), { ...report.report, assessment_id: assessment("b") }),
    /invalid_value:\$\.assessment_id/,
  );
  assert.throws(
    () => vault.projectReport(context, id("a"), { ...report.report, profile_id: "other" }),
    /invalid_value:\$\.profile_id/,
  );
  assert.throws(
    () => vault.projectReport(context, id("a"), { ...report.report, profile_version: 2 }),
    /invalid_value:\$\.profile_version/,
  );
});
test("vault canonicalization rejects inherited toJSON pollution without executing it", () => {
  const prior = Object.getOwnPropertyDescriptor(Object.prototype, "toJSON");
  let called = false;
  Object.defineProperty(Object.prototype, "toJSON", {
    configurable: true,
    value() {
      called = true;
      throw Error("raw-secret-canary");
    },
  });
  try {
    assert.throws(
      () => new MemoryMetadataVault().append(context, base),
      (error: unknown) =>
        error instanceof WebsiteReadinessValidationError &&
        error.message === "invalid_type:$" &&
        error.stack === undefined,
    );
    assert.equal(called, false);
  } finally {
    if (prior) Object.defineProperty(Object.prototype, "toJSON", prior);
    else delete (Object.prototype as { toJSON?: unknown }).toJSON;
  }
});

test("vault fixed-seed invalid property remains sanitized", () => {
  const result = fc.check(
    fc.property(fc.constantFrom("", "canary", "secret", "url/x"), (bad) => {
      try {
        new MemoryMetadataVault().append(context, { ...base, evidence_id: bad });
        return false;
      } catch (e) {
        return (
          e instanceof WebsiteReadinessValidationError &&
          e.message === `${e.code}:${e.path}` &&
          e.stack === undefined
        );
      }
    }),
    { seed: 20260714, numRuns: 500 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 vault=1`,
  );
});

test("vault fixed-seed valid tenant and acyclic record sequences preserve namespace invariants", () => {
  const result = fc.check(
    fc.property(
      fc.array(fc.integer({ min: 0, max: 255 }), { minLength: 32, maxLength: 32 }),
      fc.integer({ min: 1, max: 8 }),
      (bytes, count) => {
        const vault = new MemoryMetadataVault();
        const tenant = Uint8Array.from(bytes);
        let parent: { evidence_id: string; record_digest: string } | undefined;
        for (let index = 0; index < count; index++) {
          const char = index.toString(16);
          const record = vault.append(tenant, {
            ...base,
            evidence_id: id(char),
            metadata_digest: `sha256:${char.repeat(64)}`,
            recorded_at: `2026-07-14T12:00:0${index}.000Z`,
            parents: parent ? [parent] : [],
          });
          parent = { evidence_id: id(char), record_digest: record.record_digest };
        }
        const listed = vault.list(tenant);
        const other = vault.list(new Uint8Array(32).fill(255));
        return (
          listed.length === count &&
          other.length === 0 &&
          listed.every(
            (item) =>
              vault.get(tenant, item.record.evidence_id)?.record_digest === item.record_digest,
          )
        );
      },
    ),
    { seed: 20260714, numRuns: 500 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 vault=1`,
  );
});
