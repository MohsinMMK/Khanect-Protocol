import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import {
  chmodSync,
  existsSync,
  linkSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import fc from "fast-check";
import { test } from "vite-plus/test";
import {
  analyzeSourceRepository,
  canonicalSourceAnalysisResult,
  describeSourceAnalysis,
  detectSourceRepository,
  SourceAnalysisError,
  verifySourceAnalysisResult,
  verifySourceDetectResult,
} from "./index.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const FIXTURES = join(REPO_ROOT, "fixtures", "readiness", "sites");
const FIXTURE_MANIFEST = JSON.parse(readFileSync(join(FIXTURES, "manifest.json"), "utf8")) as {
  schema_version: 1;
  fixtures: Record<string, { framework: string; detect_digest: string; analysis_digest: string }>;
};

function root(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "khanect-source-")));
}

function remove(path: string): void {
  rmSync(path, { recursive: true, force: true });
}

function safeError(operation: () => unknown): SourceAnalysisError {
  let caught: unknown;
  try {
    operation();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof SourceAnalysisError);
  assert.deepEqual(Object.keys(caught).sort(), ["code", "path"]);
  assert.equal(caught.stack, undefined);
  assert.equal("cause" in caught, false);
  assert.doesNotMatch(caught.message, /private|var|tmp|Users|khanect-source/);
  return caught;
}

test("source-analysis descriptor remains private preview", () => {
  const descriptor = describeSourceAnalysis();
  assert.equal(descriptor.name, "@khanect/source-analysis");
  assert.equal(descriptor.readiness, "not_supported");
  assert.equal(descriptor.mockSafe, true);
});

test("eight offline fixture repositories detect deterministically", () => {
  const expected = {
    nextjs: "nextjs",
    vite: "vite",
    remix: "remix",
    astro: "astro",
    nuxt: "nuxt",
    sveltekit: "sveltekit",
    "static-js": "static_js",
    "legacy-js": "legacy_js",
  } as const;
  for (const [fixture, framework] of Object.entries(expected)) {
    const target = realpathSync(join(FIXTURES, fixture));
    const first = detectSourceRepository({ root: target });
    const second = detectSourceRepository({ root: target });
    const analysis = analyzeSourceRepository({ root: target });
    const golden = FIXTURE_MANIFEST.fixtures[fixture]!;
    assert.equal(first.framework, framework, fixture);
    assert.equal(golden.framework, framework, fixture);
    assert.equal(first.result_digest, golden.detect_digest, fixture);
    assert.equal(analysis.result_digest, golden.analysis_digest, fixture);
    assert.deepEqual(first, second, fixture);
    assert.match(first.result_digest, /^sha256:[a-f0-9]{64}$/);
    assert.equal(Object.isFrozen(first), true);
    assert.equal(first.unsupported_enrichments.includes("trusted_adapter_not_run"), true);
  }
});

test("syntax analysis emits sorted route, metadata, evidence, and closed diagnostics", () => {
  const result = analyzeSourceRepository({ root: realpathSync(join(FIXTURES, "nextjs")) });
  assert.equal(result.framework, "nextjs");
  assert.ok(result.routes.some((route) => route.path === "app/page.tsx" && route.route === "/"));
  assert.ok(result.metadata.some((item) => item.key === "metadata"));
  assert.ok(result.evidence.some((item) => item.kind === "syntax"));
  assert.deepEqual(result.analyzed_files, [...result.analyzed_files].sort());
  assert.ok(result.analyzed_files.includes("app/page.tsx"));
  assert.deepEqual(
    result.evidence.map((item) => item.path),
    result.evidence.map((item) => item.path).sort(),
  );
  assert.equal(result.limitations.includes("no_source_execution"), true);
  assert.equal(Object.isFrozen(result.evidence), true);
  assert.match(result.result_digest, /^sha256:[a-f0-9]{64}$/);
});

test("closed result validation rejects tamper, unknown fields, accessors, proxies, and inherited toJSON", () => {
  const root = realpathSync(join(FIXTURES, "vite"));
  const detect = detectSourceRepository({ root });
  const analysis = analyzeSourceRepository({ root });
  assert.equal(verifySourceDetectResult(detect), true);
  assert.equal(verifySourceAnalysisResult(analysis), true);
  const canonical = canonicalSourceAnalysisResult(analysis);
  assert.deepEqual(JSON.parse(canonical), analysis);
  assert.equal(canonicalSourceAnalysisResult(JSON.parse(canonical)), canonical);
  assert.equal(verifySourceAnalysisResult({ ...analysis, framework: "unknown-framework" }), false);
  assert.equal(verifySourceAnalysisResult({ ...analysis, extra: true }), false);
  assert.equal(
    verifySourceAnalysisResult({ ...analysis, result_digest: `sha256:${"0".repeat(64)}` }),
    false,
  );
  assert.equal(verifySourceAnalysisResult(new Proxy(analysis, {})), false);
  let hasHits = 0;
  const inheritedTrap = Object.create(
    new Proxy(
      {},
      {
        has: () => {
          hasHits += 1;
          return false;
        },
      },
    ),
  );
  Object.assign(inheritedTrap, analysis);
  assert.equal(verifySourceAnalysisResult(inheritedTrap), false);
  assert.equal(hasHits, 0);
  const accessor = { ...analysis } as Record<string, unknown>;
  Object.defineProperty(accessor, "framework", { get: () => "vite", enumerable: true });
  assert.equal(verifySourceAnalysisResult(accessor), false);
  Object.defineProperty(Object.prototype, "toJSON", {
    value: () => ({ polluted: true }),
    configurable: true,
  });
  try {
    assert.equal(verifySourceAnalysisResult(analysis), false);
  } finally {
    Reflect.deleteProperty(Object.prototype, "toJSON");
  }
});

test("denied credential and dependency content never enters output", () => {
  const dir = root();
  const canary = "raw-secret-canary-tenant-token";
  try {
    mkdirSync(join(dir, "src"));
    mkdirSync(join(dir, "node_modules"));
    writeFileSync(join(dir, ".env.production"), `API_TOKEN=${canary}`);
    writeFileSync(join(dir, "node_modules", "evil.js"), `throw new Error('${canary}')`);
    writeFileSync(join(dir, "src", "index.ts"), "export const title = 'safe';\n");
    const result = analyzeSourceRepository({ root: dir });
    const serialized = JSON.stringify(result);
    assert.doesNotMatch(serialized, new RegExp(canary));
    assert.doesNotMatch(serialized, /\.env\.production/);
    assert.ok(result.blocked.some((item) => item.reason === "credential_path"));
    assert.ok(result.blocked.some((item) => item.reason === "dependency_tree"));
  } finally {
    remove(dir);
  }
});

test("sensitive credential and canary path variants are denied before read and digest ignores content", () => {
  const dir = root();
  try {
    mkdirSync(join(dir, ".aws"));
    mkdirSync(join(dir, "nested"));
    writeFileSync(join(dir, "credentials.json"), "first-secret");
    writeFileSync(join(dir, "nested", "secrets.json"), "second-secret");
    writeFileSync(join(dir, ".aws", "credentials"), "third-secret");
    writeFileSync(join(dir, "raw-secret-canary.ts"), "export const token='fourth-secret';");
    writeFileSync(join(dir, "safe.ts"), "export const safe=true;");
    const first = analyzeSourceRepository({ root: dir });
    writeFileSync(join(dir, "credentials.json"), "changed-secret-value");
    const second = analyzeSourceRepository({ root: dir });
    const serialized = JSON.stringify([first, second]);
    assert.doesNotMatch(
      serialized,
      /credentials\.json|secrets\.json|raw-secret-canary|first-secret|changed-secret-value/,
    );
    assert.equal(first.detect_digest, second.detect_digest);
    assert.equal(first.result_digest, second.result_digest);
    assert.equal(first.blocked.filter((item) => item.reason === "credential_path").length, 4);
  } finally {
    remove(dir);
  }
});

test("bounded output truncates valid source repositories deterministically", () => {
  const dir = root();
  try {
    for (let index = 0; index < 1_500; index += 1)
      writeFileSync(
        join(dir, `${String(index).padStart(4, "0")}.ts`),
        "export const metadata = {};\n",
      );
    const result = analyzeSourceRepository({ root: dir });
    assert.equal(verifySourceAnalysisResult(result), true);
    assert.equal(result.metadata.length, 1_000);
    assert.equal(result.limitations.includes("metadata_truncated"), true);
    assert.equal(result.limitations.includes("evidence_truncated"), true);
  } finally {
    remove(dir);
  }
}, 30_000);

test("exact evidence bound does not claim truncation without a dropped attempt", () => {
  const dir = root();
  try {
    for (let index = 0; index < 1_000; index += 1)
      writeFileSync(join(dir, `${String(index).padStart(4, "0")}.ts`), "const value = true;\n");
    const result = analyzeSourceRepository({ root: dir });
    assert.equal(result.evidence.length, 1_000);
    assert.equal(result.limitations.includes("evidence_truncated"), false);
  } finally {
    remove(dir);
  }
}, 30_000);

test("duplicate evidence attempts cannot hide later unique evidence truncation", () => {
  const dir = root();
  try {
    writeFileSync(
      join(dir, "signals.ts"),
      `${Array.from({ length: 1_100 }, () => "const x = { title: 'same' };\n").join("")}export const finalSignal = true;\n`,
    );
    const result = analyzeSourceRepository({ root: dir });
    assert.equal(result.limitations.includes("evidence_truncated"), true);
    assert.equal(result.evidence.length < 1_000, true);
  } finally {
    remove(dir);
  }
});

test("source text is parsed but never evaluated", () => {
  const dir = root();
  try {
    const marker = join(dir, "executed-marker");
    writeFileSync(
      join(dir, "index.ts"),
      `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'bad'); export const title='safe';`,
    );
    const result = analyzeSourceRepository({ root: dir });
    assert.equal(result.framework, "generic_js");
    assert.equal(
      result.evidence.some((item) => item.kind === "syntax"),
      true,
    );
    assert.equal(existsSync(marker), false);
  } finally {
    remove(dir);
  }
});

test("symlink, hardlink, FIFO, and socket entries are refused without reads", async () => {
  const dir = realpathSync(mkdtempSync("/tmp/k-"));
  const server = createServer();
  try {
    const source = join(dir, "safe.ts");
    writeFileSync(source, "export const title='safe';\n");
    linkSync(source, join(dir, "hard.ts"));
    symlinkSync(source, join(dir, "link.ts"));
    execFileSync("mkfifo", [join(dir, "pipe.ts")]);
    const socket = join(dir, "x");
    server.listen(socket);
    await once(server, "listening");
    const result = detectSourceRepository({ root: dir });
    assert.ok(result.blocked.some((item) => item.reason === "hardlink"));
    assert.ok(result.blocked.some((item) => item.reason === "symlink"));
    assert.ok(result.blocked.filter((item) => item.reason === "non_regular").length >= 2);
    assert.equal(existsSync(join(dir, "link.ts")), true);
    assert.equal(existsSync(join(dir, "pipe.ts")), true);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    remove(dir);
  }
});

test("oversize, invalid UTF-8, and NUL files are bounded and excluded", () => {
  const dir = root();
  try {
    writeFileSync(join(dir, "large.ts"), Buffer.alloc(1_048_577, 0x61));
    writeFileSync(join(dir, "invalid.ts"), Buffer.from([0xc3, 0x28]));
    writeFileSync(join(dir, "nul.ts"), Buffer.from("export\0const x=1"));
    writeFileSync(join(dir, "source.zip"), Buffer.from("archive-canary"));
    writeFileSync(join(dir, "safe.ts"), "export const title='safe';\n");
    const result = detectSourceRepository({ root: dir });
    assert.ok(result.blocked.some((item) => item.reason === "file_too_large"));
    assert.ok(result.blocked.some((item) => item.reason === "invalid_utf8"));
    assert.ok(result.blocked.some((item) => item.reason === "nul_byte"));
    assert.ok(result.blocked.some((item) => item.reason === "archive_content"));
    assert.equal(result.fingerprint.analyzed_files, 1);
  } finally {
    remove(dir);
  }
});

test("root boundary rejects hostile input, filesystem volume roots, relative, noncanonical, symlinked, and writable roots", () => {
  safeError(() => detectSourceRepository({ root: "/" }));
  safeError(() => detectSourceRepository({ root: "." }));
  safeError(() => detectSourceRepository({ root: "/tmp", extra: true } as never));
  safeError(() => detectSourceRepository(new Proxy({ root: "/tmp" }, {}) as never));
  safeError(() =>
    detectSourceRepository(
      Object.defineProperty({}, "root", { get: () => "/tmp", enumerable: true }) as never,
    ),
  );
  const dir = root();
  const link = `${dir}-link`;
  try {
    symlinkSync(dir, link);
    safeError(() => detectSourceRepository({ root: link }));
    mkdirSync(join(dir, "child"));
    safeError(() => detectSourceRepository({ root: join(link, "child") }));
    chmodSync(join(dir, "child"), 0o777);
    const nested = detectSourceRepository({ root: dir });
    assert.ok(nested.blocked.some((item) => item.reason === "unsafe_mode"));
    chmodSync(join(dir, "child"), 0o700);
    chmodSync(dir, 0o777);
    safeError(() => detectSourceRepository({ root: dir }));
  } finally {
    remove(link);
    chmodSync(dir, 0o700);
    remove(dir);
  }
});

test("entry count refuses more than 10,000 analyzable files", () => {
  const dir = root();
  try {
    for (let index = 0; index <= 10_000; index += 1)
      writeFileSync(join(dir, `${String(index).padStart(5, "0")}.ts`), "");
    const error = safeError(() => detectSourceRepository({ root: dir }));
    assert.equal(error.code, "limit_exceeded");
    assert.equal(error.path, "$.entries");
  } finally {
    remove(dir);
  }
}, 30_000);

test("fixed-seed properties preserve digest mutation and separator-independent ordering", () => {
  const result = fc.check(
    fc.property(
      fc.array(fc.stringMatching(/^[a-z]{1,8}$/), { minLength: 1, maxLength: 8 }),
      (symbols) => {
        const dir = root();
        try {
          const unique = [...new Set(symbols)].sort();
          for (const symbol of unique)
            writeFileSync(
              join(dir, `${symbol}.ts`),
              `export const ${symbol} = ${JSON.stringify(symbol)};\n`,
            );
          const first = analyzeSourceRepository({ root: dir });
          const repeated = analyzeSourceRepository({ root: dir });
          if (unique.length === 0) return first.result_digest === repeated.result_digest;
          const target = join(dir, `${unique[0]}.ts`);
          writeFileSync(target, `${readFileSync(target, "utf8")}export const changed = true;\n`);
          const changed = analyzeSourceRepository({ root: dir });
          return (
            first.result_digest === repeated.result_digest &&
            first.result_digest !== changed.result_digest &&
            first.evidence.every(
              (item, index, values) => index === 0 || values[index - 1]!.path <= item.path,
            )
          );
        } finally {
          remove(dir);
        }
      },
    ),
    { seed: 20260715, numRuns: 100 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 source-analysis=1`,
  );
}, 30_000);
