import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyzeSourceRepository } from "@khanect/source-analysis";
import fc from "fast-check";
import { test } from "vite-plus/test";
import { SIGNED_REGISTRY_CHAIN_FIXTURE } from "./fixtures/signed-registry-chain.js";
import {
  AdapterError,
  adapterManifestDigest,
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
  verifyAdapterExecutionContext,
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

function approved(runtime: "node" | "python" = "node") {
  const updates = [
    SIGNED_REGISTRY_CHAIN_FIXTURE.updates.approved,
  ] as unknown as SignedAdapterRegistry[];
  const registry = applySignedRegistryUpdate({ updates, minimum_sequence: 0, now: NOW });
  return {
    updates,
    registry,
    signedUpdate: updates[0]!,
    signedManifest: SIGNED_REGISTRY_CHAIN_FIXTURE.manifests[
      runtime
    ] as unknown as SignedAdapterManifest,
  };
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

test("rooted signed update chain enforces signature, strict sequence, expiry, rollback, and rejects self-authored roots", () => {
  const state = approved();
  assert.equal(state.registry.sequence, 1);
  assert.equal(validateAdapterRegistry(state.registry).approvals.length, 2);
  assert.throws(
    () =>
      applySignedRegistryUpdate({
        updates: [state.signedUpdate, state.signedUpdate],
        minimum_sequence: 0,
        now: NOW,
      }),
    AdapterError,
  );
  assert.throws(
    () =>
      applySignedRegistryUpdate({
        updates: [{ ...state.signedUpdate, signature: "A".repeat(86) }],
        minimum_sequence: 0,
        now: NOW,
      }),
    AdapterError,
  );
  assert.throws(
    () =>
      applySignedRegistryUpdate({
        updates: state.updates,
        minimum_sequence: 0,
        now: "2031-01-01T00:00:00.000Z",
      }),
    AdapterError,
  );
  const attacker = keyPair();
  const selfAuth: AdapterRegistryDocument = {
    ...state.signedUpdate.registry,
    sequence: 1,
    keys: [
      {
        ...state.signedUpdate.registry.keys[0]!,
        key_id: "attacker-key",
        public_key_pem: pem(attacker.publicKey),
      },
    ],
  };
  const selfSigned = {
    registry: selfAuth,
    key_id: "attacker-key",
    signature: signature(adapterRegistrySigningBytes(selfAuth), attacker.privateKey),
  };
  assert.throws(
    () => applySignedRegistryUpdate({ updates: [selfSigned], minimum_sequence: 0, now: NOW }),
    AdapterError,
  );
  assert.throws(
    () => applySignedRegistryUpdate({ updates: state.updates, minimum_sequence: 2, now: NOW }),
    AdapterError,
  );
});

test("trust decisions use rooted chain approval, signature, empty deny-all, and revocation", () => {
  const state = approved();
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: state.signedManifest,
      updates: state.updates,
      minimum_sequence: 0,
      now: NOW,
    }).status,
    "approved",
  );
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: { ...state.signedManifest, signature: "A".repeat(86) },
      updates: state.updates,
      minimum_sequence: 0,
      now: NOW,
    }).status,
    "invalid_signature",
  );
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: state.signedManifest,
      updates: [],
      minimum_sequence: 0,
      now: NOW,
    }).status,
    "invalid_signature",
  );
  const revoked = [
    state.signedUpdate,
    SIGNED_REGISTRY_CHAIN_FIXTURE.updates.revoked_node,
  ] as unknown as SignedAdapterRegistry[];
  assert.equal(
    evaluateAdapterTrust({
      signed_manifest: state.signedManifest,
      updates: revoked,
      minimum_sequence: 0,
      now: "2026-07-16T12:00:00.000Z",
    }).status,
    "revoked",
  );
});

test("registry option wrappers reject accessors and proxies before getter execution", () => {
  const state = approved();
  let hits = 0;
  const updateOptions = { now: NOW } as Record<string, unknown>;
  Object.defineProperty(updateOptions, "updates", {
    enumerable: true,
    get: () => {
      hits += 1;
      return state.updates;
    },
  });
  assert.throws(() => applySignedRegistryUpdate(updateOptions as never), AdapterError);
  assert.equal(hits, 0);
  const trustOptions = { signed_manifest: state.signedManifest, updates: state.updates } as Record<
    string,
    unknown
  >;
  Object.defineProperty(trustOptions, "now", {
    enumerable: true,
    get: () => {
      hits += 1;
      return NOW;
    },
  });
  assert.throws(() => evaluateAdapterTrust(trustOptions as never), AdapterError);
  assert.equal(hits, 0);
  assert.throws(
    () =>
      evaluateAdapterTrust(
        new Proxy(
          {
            signed_manifest: state.signedManifest,
            updates: state.updates,
            minimum_sequence: 0,
            now: NOW,
          },
          {},
        ) as never,
      ),
    AdapterError,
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
        updates: state.updates,
        minimum_sequence: 0,
        project_root: root,
        input: analyzeSourceRepository({ root }),
        now: NOW,
        runner: {
          run(request) {
            captured = request;
            return Promise.resolve({
              artifact_digest: state.signedManifest.manifest.artifact_digest,
              request_digest: request.request_digest,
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
      for (const status of ["revoked", "signed_unapproved", "registry_invalid"] as const)
        assert.equal(
          verifyAdapterExecutionResult({ ...result, trust: { ...result.trust, status } }),
          false,
        );
      assert.match(result.output_digest!, /^sha256:[a-f0-9]{64}$/);
      assert.equal(captured?.runtime, runtime);
      assert.match(captured?.request_digest ?? "", /^sha256:[a-f0-9]{64}$/);
      assert.equal(result.source_analysis_digest, analyzeSourceRepository({ root }).result_digest);
      const sameBytesOtherRoot = tempRoot();
      try {
        assert.equal(
          verifyAdapterExecutionContext(
            result,
            analyzeSourceRepository({ root }).result_digest,
            root,
          ),
          true,
        );
        assert.equal(
          verifyAdapterExecutionContext(
            result,
            analyzeSourceRepository({ root: sameBytesOtherRoot }).result_digest,
            sameBytesOtherRoot,
          ),
          false,
        );
      } finally {
        remove(sameBytesOtherRoot);
      }
      assert.equal(JSON.stringify(result).includes(root), false);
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
      updates: state.updates,
      minimum_sequence: 0,
      project_root: root,
      input: analyzeSourceRepository({ root }),
      now: NOW,
      runner: {
        run: (request) =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            request_digest: request.request_digest,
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
      updates: state.updates,
      minimum_sequence: 0,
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
        await invoke((request) =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            request_digest: request.request_digest,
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
        await invoke((request) =>
          Promise.resolve({
            artifact_digest: `sha256:${"0".repeat(64)}`,
            request_digest: request.request_digest,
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
        await invoke((request) =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            request_digest: request.request_digest,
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
        await invoke((request) =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            request_digest: request.request_digest,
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
        await invoke((request) =>
          Promise.resolve({
            artifact_digest: state.signedManifest.manifest.artifact_digest,
            request_digest: request.request_digest,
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
    const secretOutput = await invoke((request) =>
      Promise.resolve({
        artifact_digest: state.signedManifest.manifest.artifact_digest,
        request_digest: request.request_digest,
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
