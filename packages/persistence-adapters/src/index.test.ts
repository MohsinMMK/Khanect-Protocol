import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSourceRepository } from "@khanect/source-analysis";
import fc from "fast-check";
import { test } from "vite-plus/test";
import {
  PersistenceAdapterError,
  canonicalPersistenceProposal,
  describePersistenceAdapters,
  detectPersistenceProviders,
  generatePersistenceProposal,
  verifyPersistenceProposal,
  type PersistenceProvider,
} from "./index.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const GOLDEN_DIGESTS = {
  postgres: "sha256:05b03a6651303248c2f1baa6b88c06d17a30bd19442b68dba58f735658de2cbd",
  supabase: "sha256:256966b2d8f66ff9c4d45af56aaea72e6e9508912922713200aecdd75278fc86",
  convex: "sha256:a6a98407eae0111b5251234a90959f3559a302f3274e25e885c303431316f2ee",
} as const;

function root(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "khanect-persistence-")));
}
function remove(path: string): void {
  rmSync(path, { recursive: true, force: true });
}
function fixture(provider: PersistenceProvider): string {
  const dir = root();
  if (provider === "postgres") {
    mkdirSync(join(dir, "prisma"));
    writeFileSync(
      join(dir, "prisma", "schema.prisma"),
      'datasource db { provider = "postgresql" }\n',
    );
  } else if (provider === "supabase") {
    mkdirSync(join(dir, "supabase"));
    writeFileSync(join(dir, "supabase", "config.toml"), 'project_id = "fixture"\n');
  } else {
    mkdirSync(join(dir, "convex"));
    writeFileSync(join(dir, "convex", "schema.ts"), "export const schema = {};\n");
  }
  return dir;
}

test("persistence adapter descriptor remains private preview", () => {
  const descriptor = describePersistenceAdapters();
  assert.equal(descriptor.name, "@khanect/persistence-adapters");
  assert.equal(descriptor.readiness, "not_supported");
});

test("provider detection consumes only validated source evidence", () => {
  for (const provider of ["postgres", "supabase", "convex"] as const) {
    const dir = fixture(provider);
    try {
      const detection = detectPersistenceProviders(analyzeSourceRepository({ root: dir }));
      assert.equal(detection.providers.includes(provider), true);
      assert.match(detection.detection_digest, /^sha256:[a-f0-9]{64}$/);
      assert.equal(JSON.stringify(detection).includes(dir), false);
    } finally {
      remove(dir);
    }
  }
});

test("blocked path truncation fails persistence collision checking closed", () => {
  const dir = root();
  try {
    for (let index = 0; index < 1_001; index += 1)
      writeFileSync(join(dir, `aaa-secret-${String(index).padStart(4, "0")}.ts`), "ignored");
    mkdirSync(join(dir, "khanect_readiness", "migrations"), { recursive: true });
    writeFileSync(join(dir, "khanect_readiness", "migrations", "0001_init.sql"), "existing");
    const analysis = analyzeSourceRepository({ root: dir });
    assert.equal(analysis.limitations.includes("blocked_entries_truncated"), true);
    const proposal = generatePersistenceProposal({
      provider: "postgres",
      source_analysis: analysis,
    });
    assert.ok(proposal.findings.some((finding) => finding.code === "collision_check_incomplete"));
  } finally {
    remove(dir);
  }
}, 30_000);

test("complete analyzed-file inventory catches every provider proposal target collision", () => {
  const targets: Record<PersistenceProvider, readonly string[]> = {
    postgres: [
      "khanect_readiness/migrations/0001_init.sql",
      "khanect_readiness/migrations/0001_rollback.sql",
    ],
    supabase: [
      "supabase/migrations/0001_khanect_readiness.sql",
      "supabase/migrations/0001_khanect_readiness_rollback.sql",
    ],
    convex: ["convex/khanect_readiness/schema.ts", "convex/khanect_readiness/ROLLBACK.md"],
  };
  for (const provider of ["postgres", "supabase", "convex"] as const) {
    for (const target of targets[provider]) {
      const dir = fixture(provider);
      try {
        mkdirSync(join(dir, ...target.split("/").slice(0, -1)), { recursive: true });
        writeFileSync(join(dir, target), "existing target");
        const proposal = generatePersistenceProposal({
          provider,
          source_analysis: analyzeSourceRepository({ root: dir }),
        });
        assert.ok(
          proposal.findings.some(
            (finding) => finding.code === "target_path_collision" && finding.path === target,
          ),
        );
      } finally {
        remove(dir);
      }
    }
  }
});

test("static provider proposal goldens and digests remain pinned", () => {
  for (const provider of ["postgres", "supabase", "convex"] as const) {
    const sourceRoot = realpathSync(
      join(REPO_ROOT, "fixtures", "readiness", "persistence", provider),
    );
    const actual = generatePersistenceProposal({
      provider,
      source_analysis: analyzeSourceRepository({ root: sourceRoot }),
    });
    const expected = JSON.parse(
      readFileSync(
        join(REPO_ROOT, "fixtures", "readiness", "persistence", "expected", `${provider}.json`),
        "utf8",
      ),
    );
    assert.deepEqual(actual, expected);
    assert.equal(actual.proposal_digest, GOLDEN_DIGESTS[provider]);
  }
});

test("static proposals are deterministic, namespaced, provider-specific, and non-applying", () => {
  for (const provider of ["postgres", "supabase", "convex"] as const) {
    const dir = fixture(provider);
    try {
      const before = readdirSync(dir, { recursive: true }).map(String).sort();
      const analysis = analyzeSourceRepository({ root: dir });
      const first = generatePersistenceProposal({ provider, source_analysis: analysis });
      const second = generatePersistenceProposal({ provider, source_analysis: analysis });
      assert.deepEqual(first, second);
      assert.equal(first.namespace, "khanect_readiness");
      assert.equal(first.automatic_apply, false);
      assert.equal(first.requires_human_review, true);
      assert.equal(first.detected_providers.includes(provider), true);
      assert.equal(first.files.length, 2);
      assert.ok(first.files.every((file) => file.content.includes("khanect_readiness")));
      assert.ok(first.files.every((file) => /^sha256:[a-f0-9]{64}$/.test(file.content_digest)));
      assert.equal(verifyPersistenceProposal(first), true);
      assert.equal(canonicalPersistenceProposal(first), canonicalPersistenceProposal(second));
      assert.deepEqual(readdirSync(dir, { recursive: true }).map(String).sort(), before);
      assert.equal(JSON.stringify(first).includes(dir), false);
    } finally {
      remove(dir);
    }
  }
});

test("proposal records target collisions without reading or overwriting target bytes", () => {
  const dir = fixture("supabase");
  const migrations = join(dir, "supabase", "migrations");
  const target = join(migrations, "0001_khanect_readiness.sql");
  const canary = "raw-customer-sql-canary";
  try {
    mkdirSync(migrations);
    writeFileSync(target, canary);
    const analysis = analyzeSourceRepository({ root: dir });
    const proposal = generatePersistenceProposal({
      provider: "supabase",
      source_analysis: analysis,
    });
    assert.ok(
      proposal.findings.some(
        (finding) =>
          finding.code === "target_path_collision" &&
          finding.path === "supabase/migrations/0001_khanect_readiness.sql",
      ),
    );
    assert.equal(JSON.stringify(proposal).includes(canary), false);
  } finally {
    remove(dir);
  }
});

test("undetected provider remains a review finding, never an automatic connection", () => {
  const dir = root();
  try {
    writeFileSync(join(dir, "index.ts"), "export const app = true;\n");
    const proposal = generatePersistenceProposal({
      provider: "postgres",
      source_analysis: analyzeSourceRepository({ root: dir }),
    });
    assert.deepEqual(proposal.detected_providers, []);
    assert.ok(proposal.findings.some((finding) => finding.code === "provider_not_detected"));
    assert.equal(proposal.automatic_apply, false);
  } finally {
    remove(dir);
  }
});

test("closed proposal validation detects field, content, digest, and prototype tampering", () => {
  const dir = fixture("convex");
  try {
    const proposal = generatePersistenceProposal({
      provider: "convex",
      source_analysis: analyzeSourceRepository({ root: dir }),
    });
    assert.equal(verifyPersistenceProposal({ ...proposal, extra: true }), false);
    assert.equal(
      verifyPersistenceProposal({ ...proposal, proposal_digest: `sha256:${"0".repeat(64)}` }),
      false,
    );
    assert.equal(
      verifyPersistenceProposal({
        ...proposal,
        files: [{ ...proposal.files[0]!, content: "DROP DATABASE customer;\n" }, proposal.files[1]],
      }),
      false,
    );
    assert.equal(verifyPersistenceProposal(new Proxy(proposal, {})), false);
    const accessor = { ...proposal } as Record<string, unknown>;
    Object.defineProperty(accessor, "provider", { get: () => "convex", enumerable: true });
    assert.equal(verifyPersistenceProposal(accessor), false);
  } finally {
    remove(dir);
  }
});

test("hostile inputs and unsupported providers fail with code/path-only errors", () => {
  const dir = root();
  try {
    const analysis = analyzeSourceRepository({ root: dir });
    for (const value of [
      { provider: "mysql", source_analysis: analysis },
      { provider: "postgres", source_analysis: { ...analysis, extra: true } },
      new Proxy({ provider: "postgres", source_analysis: analysis }, {}),
    ]) {
      assert.throws(
        () => generatePersistenceProposal(value),
        (error) =>
          error instanceof PersistenceAdapterError &&
          Object.keys(error).sort().join(",") === "code,path" &&
          error.stack === undefined,
      );
    }
  } finally {
    remove(dir);
  }
});

test("fixed-seed proposal properties bind provider and source digest", () => {
  const dir = fixture("postgres");
  try {
    const analysis = analyzeSourceRepository({ root: dir });
    const result = fc.check(
      fc.property(fc.constantFrom("postgres", "supabase", "convex"), (provider) => {
        const first = generatePersistenceProposal({ provider, source_analysis: analysis });
        const second = generatePersistenceProposal({ provider, source_analysis: analysis });
        return (
          first.proposal_digest === second.proposal_digest &&
          first.provider === provider &&
          verifyPersistenceProposal(first)
        );
      }),
      { seed: 20260715, numRuns: 500 },
    );
    assert.equal(
      result.failed,
      false,
      `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 persistence=1`,
    );
  } finally {
    remove(dir);
  }
});
