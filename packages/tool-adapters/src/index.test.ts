import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyzeSourceRepository } from "@khanect/source-analysis";
import fc from "fast-check";
import { test } from "vite-plus/test";
import {
  AdapterError,
  adapterManifestDigest,
  adapterManifestSigningBytes,
  adapterRegistrySigningBytes,
  applySignedRegistryUpdate,
  classifyUnsignedAdapter,
  describeToolAdapters,
  evaluateAdapterTrust,
  executeTrustedAdapter,
  parseUniqueJson,
  runAdapterConformance,
  validateAdapterManifest,
  validateAdapterRegistry,
  verifyAdapterExecutionResult,
  type AdapterCapability,
  type AdapterManifest,
  type AdapterRegistryDocument,
  type SandboxRunRequest,
  type SandboxRunResult,
  type SignedAdapterManifest,
  type SignedAdapterRegistry,
} from "./index.js";

const NOW = "2026-07-15T12:00:00.000Z";
const keyPair = () => generateKeyPairSync("ed25519");
const pem = (key: ReturnType<typeof keyPair>["publicKey"]) =>
  key.export({ type: "spki", format: "pem" }).toString();
const signature = (bytes: Uint8Array, key: ReturnType<typeof keyPair>["privateKey"]) =>
  sign(null, bytes, key).toString("base64url");

function manifest(
  runtime: AdapterManifest["runtime"] = "node",
  capabilities: readonly AdapterCapability[] = ["project_read"],
): AdapterManifest {
  return {
    schema_version: 1,
    adapter_id: "fixture.adapter",
    version: "1.2.3",
    runtime,
    entrypoint:
      runtime === "python"
        ? "adapter/main.py"
        : runtime === "node"
          ? "adapter/main.mjs"
          : "adapter/bin",
    artifact_digest: `sha256:${"a".repeat(64)}`,
    sbom_digest: `sha256:${"b".repeat(64)}`,
    capabilities,
    input_schema_id: "khanect.source-analysis.v1",
    output_schema_id: "khanect.adapter-output.v1",
    evidence_schema_id: "khanect.adapter-evidence.v1",
    budgets: {
      timeout_ms: 1_000,
      max_stdout_bytes: 16_384,
      max_stderr_bytes: 4_096,
      max_output_bytes: 16_384,
    },
    sandbox_mode: "injected",
    update_policy: "pinned_only",
    tool: {
      name: "fixture-tool",
      version: "2.3.4",
      license: "MIT",
      source_url: "https://example.test/fixture-tool",
      source_revision: "0123456789abcdef",
    },
  };
}

function approved(
  runtime: AdapterManifest["runtime"] = "node",
  capabilities: readonly AdapterCapability[] = ["project_read"],
) {
  const root = keyPair();
  const adapter = keyPair();
  const value = manifest(runtime, capabilities);
  const base: AdapterRegistryDocument = {
    schema_version: 1,
    sequence: 0,
    issued_at: "2026-01-01T00:00:00.000Z",
    expires_at: "2030-01-01T00:00:00.000Z",
    keys: [
      {
        key_id: "root-key",
        public_key_pem: pem(root.publicKey),
        not_before: "2026-01-01T00:00:00.000Z",
        not_after: "2030-01-01T00:00:00.000Z",
        revoked: false,
      },
    ],
    approvals: [],
  };
  const update: AdapterRegistryDocument = {
    schema_version: 1,
    sequence: 1,
    issued_at: "2026-07-15T00:00:00.000Z",
    expires_at: "2027-07-15T00:00:00.000Z",
    keys: [
      base.keys[0]!,
      {
        key_id: "signer-key",
        public_key_pem: pem(adapter.publicKey),
        not_before: "2026-01-01T00:00:00.000Z",
        not_after: "2030-01-01T00:00:00.000Z",
        revoked: false,
      },
    ],
    approvals: [
      {
        adapter_id: value.adapter_id,
        version: value.version,
        manifest_digest: adapterManifestDigest(value),
        artifact_digest: value.artifact_digest,
        allowed_capabilities: capabilities,
        status: "approved",
      },
    ],
  };
  const signedUpdate: SignedAdapterRegistry = {
    registry: update,
    key_id: "root-key",
    signature: signature(adapterRegistrySigningBytes(update), root.privateKey),
  };
  const registry = applySignedRegistryUpdate({ current: base, update: signedUpdate, now: NOW });
  const signedManifest: SignedAdapterManifest = {
    manifest: value,
    key_id: "signer-key",
    signature: signature(adapterManifestSigningBytes(value), adapter.privateKey),
  };
  return { root, adapter, base, update, signedUpdate, registry, signedManifest };
}

function tempRoot(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "khanect-adapter-")));
}

function remove(path: string): void {
  rmSync(path, { recursive: true, force: true });
}

test("tool-adapters descriptor remains private preview", () => {
  const descriptor = describeToolAdapters();
  assert.equal(descriptor.name, "@khanect/tool-adapters");
  assert.equal(descriptor.readiness, "not_supported");
});

test("closed manifest validation canonicalizes and rejects expanded permissions and hostile shapes", () => {
  const value = manifest();
  assert.deepEqual(validateAdapterManifest(value), value);
  assert.match(adapterManifestDigest(value), /^sha256:[a-f0-9]{64}$/);
  assert.equal(classifyUnsignedAdapter(value).status, "unsigned_advisory");
  assert.throws(() => validateAdapterManifest({ ...value, extra: true }), AdapterError);
  assert.throws(
    () => validateAdapterManifest({ ...value, entrypoint: "../escape.mjs" }),
    AdapterError,
  );
  assert.doesNotThrow(() =>
    validateAdapterManifest({ ...value, capabilities: ["network", "project_read"] }),
  );
  assert.throws(
    () => validateAdapterManifest({ ...value, capabilities: ["project_read", "network"] }),
    AdapterError,
  );
  assert.throws(() => validateAdapterManifest(new Proxy(value, {})), AdapterError);
  const accessor = { ...value } as Record<string, unknown>;
  Object.defineProperty(accessor, "adapter_id", { get: () => value.adapter_id, enumerable: true });
  assert.throws(() => validateAdapterManifest(accessor), AdapterError);
});

test("signed registry update enforces key, time, sequence, signature, and rollback", () => {
  const state = approved();
  assert.equal(state.registry.sequence, 1);
  assert.equal(validateAdapterRegistry(state.registry).approvals.length, 1);
  assert.throws(
    () =>
      applySignedRegistryUpdate({ current: state.registry, update: state.signedUpdate, now: NOW }),
    AdapterError,
  );
  assert.throws(
    () =>
      applySignedRegistryUpdate({
        current: state.base,
        update: { ...state.signedUpdate, signature: "A".repeat(86) },
        now: NOW,
      }),
    AdapterError,
  );
  assert.throws(
    () =>
      applySignedRegistryUpdate({
        current: state.base,
        update: state.signedUpdate,
        now: "2031-01-01T00:00:00.000Z",
      }),
    AdapterError,
  );
});

test("trust decisions bind signature, registry approval, runtime, revocation, and permission ceiling", () => {
  const state = approved();
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: state.signedManifest,
      registry: state.registry,
      now: NOW,
    }).status,
    "approved",
  );
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: { ...state.signedManifest, signature: "A".repeat(86) },
      registry: state.registry,
      now: NOW,
    }).status,
    "invalid_signature",
  );
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: state.signedManifest,
      registry: { ...state.registry, approvals: [] },
      now: NOW,
    }).status,
    "signed_unapproved",
  );
  const native = approved("native");
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: native.signedManifest,
      registry: native.registry,
      now: NOW,
    }).status,
    "unsupported_runtime",
  );
  const broad = approved("python", ["network", "project_read"]);
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: broad.signedManifest,
      registry: broad.registry,
      now: NOW,
    }).status,
    "permission_blocked",
  );
  const revoked = {
    ...state.registry,
    approvals: state.registry.approvals.map((item) => ({ ...item, status: "revoked" as const })),
  };
  assert.equal(
    evaluateAdapterTrust({ signed_manifest: state.signedManifest, registry: revoked, now: NOW })
      .status,
    "revoked",
  );
});

test("approved Node and Python adapters run only through injected deny-by-default sandbox contract", async () => {
  for (const runtime of ["node", "python"] as const) {
    const state = approved(runtime);
    const root = tempRoot();
    let captured: SandboxRunRequest | undefined;
    try {
      const result = await executeTrustedAdapter({
        signed_manifest: state.signedManifest,
        registry: state.registry,
        project_root: root,
        input: analyzeSourceRepository({ root }),
        now: NOW,
        runner: {
          run(request) {
            captured = request;
            return Promise.resolve({
              artifact_digest: state.signedManifest.manifest.artifact_digest,
              exit_code: 0,
              timed_out: false,
              stdout: Buffer.from(
                JSON.stringify({
                  schema_id: "khanect.adapter-output.v1",
                  evidence_schema_id: "khanect.adapter-evidence.v1",
                  result: {
                    evidence: [
                      {
                        evidence_id: `adapter-evidence:sha256:${"c".repeat(64)}`,
                        kind: "framework_signal",
                        path: "src/index.ts",
                        evidence_digest: `sha256:${"d".repeat(64)}`,
                        confidence: "high",
                      },
                    ],
                    findings: [
                      {
                        code: "framework_detected",
                        severity: "info",
                        evidence_id: `adapter-evidence:sha256:${"c".repeat(64)}`,
                      },
                    ],
                    limitations: ["fixture_only"],
                  },
                }),
              ),
              stderr: new Uint8Array(),
            });
          },
        },
      });
      assert.equal(result.status, "completed");
      assert.equal(result.reason_code, "adapter_completed");
      assert.equal(verifyAdapterExecutionResult(result), true);
      assert.equal(
        verifyAdapterExecutionResult({ ...result, output_digest: `sha256:${"0".repeat(64)}` }),
        false,
      );
      assert.match(result.output_digest!, /^sha256:[a-f0-9]{64}$/);
      assert.equal(captured?.runtime, runtime);
      assert.equal(captured?.sbom_digest, state.signedManifest.manifest.sbom_digest);
      assert.equal(captured?.project_root, root);
      assert.equal(captured?.network, false);
      assert.deepEqual(captured?.writable_paths, []);
      assert.equal(captured?.allow_child_process, false);
      assert.equal(captured?.environment.KHANECT_NETWORK, "denied");
      assert.equal(JSON.stringify(result).includes(root), false);
    } finally {
      remove(root);
    }
  }
});

test("conformance kit requires approved deterministic repeat execution", async () => {
  const state = approved();
  const root = tempRoot();
  try {
    const result = await runAdapterConformance({
      signed_manifest: state.signedManifest,
      registry: state.registry,
      project_root: root,
      input: analyzeSourceRepository({ root }),
      now: NOW,
      runner: {
        run: () =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            exit_code: 0,
            timed_out: false,
            stdout: Buffer.from(
              '{"schema_id":"khanect.adapter-output.v1","evidence_schema_id":"khanect.adapter-evidence.v1","result":{"evidence":[],"findings":[],"limitations":["fixture_only"]}}',
            ),
            stderr: new Uint8Array(),
          }),
      },
    });
    assert.equal(result.passed, true);
    assert.equal(result.checks.length, 5);
    assert.equal(Object.isFrozen(result), true);
  } finally {
    remove(root);
  }
});

test("runtime fails closed without sandbox and handles crash, timeout, exit, duplicate JSON, and schema mismatch", async () => {
  const state = approved();
  const root = tempRoot();
  const invoke = (run?: (request: SandboxRunRequest) => Promise<SandboxRunResult>) =>
    executeTrustedAdapter({
      signed_manifest: state.signedManifest,
      registry: state.registry,
      project_root: root,
      input: analyzeSourceRepository({ root }),
      now: NOW,
      ...(run ? { runner: { run } } : {}),
    });
  try {
    assert.equal((await invoke()).reason_code, "adapter_sandbox_runner_required");
    assert.equal(
      (await invoke(() => Promise.reject(new Error("native root leak")))).reason_code,
      "adapter_runner_failed",
    );
    assert.equal(
      (
        await invoke(() =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            exit_code: null,
            timed_out: true,
            stdout: new Uint8Array(),
            stderr: new Uint8Array(),
          }),
        )
      ).reason_code,
      "adapter_timeout",
    );
    assert.equal(
      (
        await invoke(() =>
          Promise.resolve({
            artifact_digest: `sha256:${"0".repeat(64)}`,
            exit_code: 0,
            timed_out: false,
            stdout: new Uint8Array(),
            stderr: new Uint8Array(),
          }),
        )
      ).reason_code,
      "adapter_runner_contract_invalid",
    );
    assert.equal(
      (
        await invoke(() =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            exit_code: 7,
            timed_out: false,
            stdout: new Uint8Array(),
            stderr: Buffer.from("secret-canary"),
          }),
        )
      ).reason_code,
      "adapter_nonzero_exit",
    );
    assert.equal(
      (
        await invoke(() =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            exit_code: 0,
            timed_out: false,
            stdout: Buffer.from(
              '{"schema_id":"khanect.adapter-output.v1","schema_id":"duplicate","evidence_schema_id":"khanect.adapter-evidence.v1","result":{"evidence":[],"findings":[],"limitations":[]}}',
            ),
            stderr: new Uint8Array(),
          }),
        )
      ).reason_code,
      "adapter_output_duplicate_key",
    );
    assert.equal(
      (
        await invoke(() =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            exit_code: 0,
            timed_out: false,
            stdout: Buffer.from(
              '{"schema_id":"wrong","evidence_schema_id":"khanect.adapter-evidence.v1","result":{"evidence":[],"findings":[],"limitations":[]}}',
            ),
            stderr: new Uint8Array(),
          }),
        )
      ).reason_code,
      "adapter_output_invalid_schema",
    );
    const secretOutput = await invoke(() =>
      Promise.resolve({
        artifact_digest: state.signedManifest.manifest.artifact_digest,
        exit_code: 0,
        timed_out: false,
        stdout: Buffer.from(
          JSON.stringify({
            schema_id: "khanect.adapter-output.v1",
            evidence_schema_id: "khanect.adapter-evidence.v1",
            result: {
              evidence: [
                {
                  evidence_id: `adapter-evidence:sha256:${"e".repeat(64)}`,
                  kind: "secret",
                  path: ".env/raw-secret-canary",
                  evidence_digest: `sha256:${"f".repeat(64)}`,
                  confidence: "high",
                },
              ],
              findings: [],
              limitations: [],
            },
          }),
        ),
        stderr: new Uint8Array(),
      }),
    );
    assert.equal(secretOutput.reason_code, "adapter_output_invalid_schema");
    assert.doesNotMatch(JSON.stringify(secretOutput), /raw-secret-canary/);
  } finally {
    remove(root);
  }
});

test("raw adapter output parser rejects duplicates, invalid UTF-8, and excessive bytes", () => {
  assert.throws(() => parseUniqueJson('{"a":1,"a":2}'), AdapterError);
  assert.throws(() => parseUniqueJson(Uint8Array.from([0xc3, 0x28])), AdapterError);
  assert.throws(() => parseUniqueJson(Buffer.alloc(1_048_577, 0x20)), AdapterError);
});

test("fixed-seed manifest mutation property always changes digest or becomes invalid", () => {
  const base = manifest();
  const baseDigest = adapterManifestDigest(base);
  const result = fc.check(
    fc.property(fc.stringMatching(/^[a-z][a-z0-9.-]{0,20}$/), (suffix) => {
      if (suffix === base.adapter_id) return true;
      try {
        return adapterManifestDigest({ ...base, adapter_id: suffix }) !== baseDigest;
      } catch (error) {
        return error instanceof AdapterError;
      }
    }),
    { seed: 20260715, numRuns: 500 },
  );
  assert.equal(
    result.failed,
    false,
    `property failed seed=${result.seed} path=${result.counterexamplePath ?? ""} fast-check=4.9.0 pure-rand=8.0.0 tool-adapters=1`,
  );
});
