import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import { createM4HandoffProjectionPreview } from "./projection.js";
import { verifyM4HandoffEnvelope } from "./records.js";

const canary = "m41c-secret-canary-7b9e";

function issued() {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  return issueM4ReferencesForTest(() => values.shift() ?? "33333333-3333-4333-8333-333333333333");
}

function input(references = issued()) {
  return {
    references,
    created_at: "2026-07-16T12:00:00.000Z",
    finding_codes: ["evidence_unavailable"],
    limitation_codes: ["no_live_verifier"],
  };
}

function sanitizedReject(run: () => unknown): void {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof WebsiteReadinessValidationError);
  assert.equal(caught.message.includes(canary), false);
  assert.equal(caught.stack, undefined);
  assert.equal(Object.hasOwn(caught, "cause"), false);
}

test("M4.1c projection rejects hostile inputs without getter, trap, or canary output", () => {
  let getterCalls = 0;
  const getter = input();
  Object.defineProperty(getter, "created_at", {
    enumerable: true,
    get: () => {
      getterCalls++;
      throw new Error(canary);
    },
  });
  let traps = 0;
  const proxy = new Proxy(input(), {
    ownKeys: () => {
      traps++;
      throw new Error(canary);
    },
  });
  const symbol = { ...input(), [Symbol(canary)]: canary };
  const custom = Object.assign(Object.create({ inherited: canary }), input());
  const nullPrototype = Object.assign(Object.create(null), input());
  const sparse = input();
  sparse.finding_codes = [];
  sparse.finding_codes.length = 1;
  const extended = input();
  (extended.limitation_codes as string[] & { extra?: string }).extra = canary;
  for (const candidate of [getter, proxy, symbol, custom, nullPrototype, sparse, extended])
    sanitizedReject(() => createM4HandoffProjectionPreview(candidate));
  assert.equal(getterCalls, 0);
  assert.equal(traps, 0);
});

test("M4.1c projection rejects revoked proxies and forged or swapped reference handles", () => {
  const revoked = Proxy.revocable(input(), {});
  revoked.revoke();
  sanitizedReject(() => createM4HandoffProjectionPreview(revoked.proxy));
  const references = issued();
  sanitizedReject(() =>
    createM4HandoffProjectionPreview(
      input({
        assessment: references.target as unknown as typeof references.assessment,
        target: references.assessment as unknown as typeof references.target,
      }),
    ),
  );
  sanitizedReject(() => createM4HandoffProjectionPreview(input({ assessment: {}, target: {} })));
});

test("M4.1c projection is serialization-safe under Object and Array prototype toJSON pollution", () => {
  const objectToJson = Object.getOwnPropertyDescriptor(Object.prototype, "toJSON");
  const arrayToJson = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
  Object.defineProperty(Object.prototype, "toJSON", {
    configurable: true,
    value: () => canary,
  });
  Object.defineProperty(Array.prototype, "toJSON", {
    configurable: true,
    value: () => {
      throw new Error(canary);
    },
  });
  try {
    const preview = createM4HandoffProjectionPreview(input());
    const serialized = JSON.stringify(preview);
    assert.equal(serialized.includes(canary), false);
    assert.equal(preview.human_summary.includes(canary), false);
  } finally {
    if (objectToJson) Object.defineProperty(Object.prototype, "toJSON", objectToJson);
    else delete (Object.prototype as Record<string, unknown>).toJSON;
    if (arrayToJson) Object.defineProperty(Array.prototype, "toJSON", arrayToJson);
    else delete (Array.prototype as unknown as Record<string, unknown>).toJSON;
  }
});

test("M4.1c canonical record construction ignores inherited security-field setters", () => {
  const original = Object.getOwnPropertyDescriptor(Object.prototype, "assessment_id");
  let setterCalls = 0;
  let captured = "";
  Object.defineProperty(Object.prototype, "assessment_id", {
    configurable: true,
    set: (value: unknown) => {
      setterCalls++;
      captured = String(value);
    },
  });
  let serializedEnvelope = "";
  try {
    const preview = createM4HandoffProjectionPreview(input());
    serializedEnvelope = JSON.stringify(preview.envelope);
    assert.equal(setterCalls, 0);
    assert.equal(captured, "");
  } finally {
    if (original) Object.defineProperty(Object.prototype, "assessment_id", original);
    else delete (Object.prototype as Record<string, unknown>).assessment_id;
  }
  assert.equal(
    verifyM4HandoffEnvelope(JSON.parse(serializedEnvelope)).issuance_provenance,
    "unknown",
  );
});

test("M4.1c output contains no rejected input canary in values or error serialization", () => {
  const candidate = { ...input(), source_html: canary };
  sanitizedReject(() => createM4HandoffProjectionPreview(candidate));
  const preview = createM4HandoffProjectionPreview(input());
  assert.equal(JSON.stringify(preview).includes(canary), false);
  assert.equal(preview.human_summary.includes(canary), false);
});
