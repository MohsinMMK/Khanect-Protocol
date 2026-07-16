import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { canonicalizeM4Record, m4RecordDigest } from "./canonical.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import {
  buildM4HandoffEnvelope,
  buildM4RejectionEnvelope,
  verifyM4HandoffEnvelope,
} from "./records.js";
import { createM4RejectionRecord } from "./redaction.js";
import {
  parseM4HandoffRecord,
  parseM4RejectionRecord,
  validateM4HandoffRecord,
  validateM4RejectionRecord,
} from "./validation.js";

const canary = "m41-secret-canary-7b9e";
const base = {
  record_kind: "website_readiness_m4_handoff",
  schema_version: 1,
  assessment_id: "m41a_11111111-1111-4111-8111-111111111111",
  target_ref: "m41t_22222222-2222-4222-8222-222222222222",
  created_at: "2026-07-15T12:00:00.000Z",
  finding_codes: ["evidence_unavailable"],
  limitation_codes: ["no_live_verifier"],
};
const rejection = {
  record_kind: "website_readiness_m4_rejection",
  schema_version: 1,
  assessment_id: base.assessment_id,
  target_ref: base.target_ref,
  rejection_code: "prohibited_value",
  category: "prohibited_data",
  rejection_field: "target_ref",
  count: 1,
};

function trustedHandoffInput() {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  return {
    references: issueM4ReferencesForTest(
      () => values.shift() ?? "33333333-3333-4333-8333-333333333333",
    ),
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: ["evidence_unavailable"],
    limitation_codes: ["no_live_verifier"],
  };
}

function trustedRejectionInput() {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  return {
    references: issueM4ReferencesForTest(
      () => values.shift() ?? "33333333-3333-4333-8333-333333333333",
    ),
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count: 1,
  };
}

function sanitizedRejectAt(run: () => unknown, path: string): void {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof WebsiteReadinessValidationError);
  assert.equal(caught.path, path);
  assert.equal(caught.message.includes(canary), false);
  assert.equal(caught.stack, undefined);
  assert.equal(Object.hasOwn(caught, "cause"), false);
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

test("M4 required fields and dense arrays ignore Object.prototype pollution without getter calls", () => {
  const inheritedDescriptor = Object.getOwnPropertyDescriptor(Object.prototype, "assessment_id");
  const inheritedIndex = Object.getOwnPropertyDescriptor(Object.prototype, "0");
  let calls = 0;
  Object.defineProperty(Object.prototype, "assessment_id", {
    configurable: true,
    get: () => {
      calls++;
      return canary;
    },
  });
  Object.defineProperty(Object.prototype, "0", {
    configurable: true,
    value: canary,
  });
  try {
    const missing = { ...base } as Record<string, unknown>;
    delete missing.assessment_id;
    sanitizedReject(() => validateM4HandoffRecord(missing));
    const sparseCodes: string[] = [];
    sparseCodes.length = 1;
    const sparse = { ...base, finding_codes: sparseCodes };
    sanitizedReject(() => validateM4HandoffRecord(sparse));
    assert.equal(calls, 0);
  } finally {
    if (inheritedDescriptor)
      Object.defineProperty(Object.prototype, "assessment_id", inheritedDescriptor);
    else delete (Object.prototype as Record<string, unknown>).assessment_id;
    if (inheritedIndex) Object.defineProperty(Object.prototype, "0", inheritedIndex);
    else delete (Object.prototype as Record<string, unknown>)["0"];
  }
});

test("M4 rejection construction rejects hostile inputs without direct getter or trap reads", () => {
  let getterCalls = 0;
  const getter = { ...rejection };
  Object.defineProperty(getter, "count", {
    enumerable: true,
    get: () => {
      getterCalls++;
      return canary;
    },
  });
  const throwingGetter = { ...rejection };
  Object.defineProperty(throwingGetter, "category", {
    enumerable: true,
    get: () => {
      getterCalls++;
      throw new Error(canary);
    },
  });
  let trapCalls = 0;
  const proxy = new Proxy(rejection, {
    get: () => {
      trapCalls++;
      return canary;
    },
  });
  const symbol = { ...rejection, [Symbol(canary)]: canary };
  const custom = Object.assign(Object.create({ inherited: canary }), rejection);
  const nullPrototype = Object.assign(Object.create(null), rejection);
  for (const candidate of [getter, throwingGetter, proxy, symbol, custom, nullPrototype])
    sanitizedReject(() => createM4RejectionRecord(candidate));
  assert.equal(getterCalls, 0);
  assert.equal(trapCalls, 0);
});

test("M4 canonicalization ignores returning and throwing inherited toJSON pollution", () => {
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
    const rawHandoff = validateM4HandoffRecord(base);
    const rawRejection = validateM4RejectionRecord(rejection);
    const outputs = [
      canonicalizeM4Record(rawHandoff),
      m4RecordDigest(rawHandoff),
      buildM4HandoffEnvelope(trustedHandoffInput()).record_digest,
      buildM4RejectionEnvelope(trustedRejectionInput()).record_digest,
      canonicalizeM4Record(rawRejection),
      m4RecordDigest(rawRejection),
    ];
    for (const output of outputs) assert.equal(output.includes(canary), false);
  } finally {
    if (objectToJson) Object.defineProperty(Object.prototype, "toJSON", objectToJson);
    else delete (Object.prototype as Record<string, unknown>).toJSON;
    if (arrayToJson) Object.defineProperty(Array.prototype, "toJSON", arrayToJson);
    else delete (Array.prototype as unknown as Record<string, unknown>).toJSON;
  }
});

test("M4 canonicalization ignores throwing Object and returning Array inherited toJSON", () => {
  const objectToJson = Object.getOwnPropertyDescriptor(Object.prototype, "toJSON");
  const arrayToJson = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
  Object.defineProperty(Object.prototype, "toJSON", {
    configurable: true,
    value: () => {
      throw new Error(canary);
    },
  });
  Object.defineProperty(Array.prototype, "toJSON", {
    configurable: true,
    value: () => canary,
  });
  try {
    const rawHandoff = validateM4HandoffRecord(base);
    const rawRejection = validateM4RejectionRecord(rejection);
    const outputs = [
      canonicalizeM4Record(rawHandoff),
      m4RecordDigest(rawHandoff),
      buildM4HandoffEnvelope(trustedHandoffInput()).record_digest,
      buildM4RejectionEnvelope(trustedRejectionInput()).record_digest,
      canonicalizeM4Record(rawRejection),
      m4RecordDigest(rawRejection),
    ];
    for (const output of outputs) assert.equal(output.includes(canary), false);
  } finally {
    if (objectToJson) Object.defineProperty(Object.prototype, "toJSON", objectToJson);
    else delete (Object.prototype as Record<string, unknown>).toJSON;
    if (arrayToJson) Object.defineProperty(Array.prototype, "toJSON", arrayToJson);
    else delete (Array.prototype as unknown as Record<string, unknown>).toJSON;
  }
});

test("M4 canonical APIs reject proxies before reflection traps", () => {
  let traps = 0;
  const proxy = new Proxy(base, {
    getOwnPropertyDescriptor: () => {
      traps++;
      throw new Error(canary);
    },
    ownKeys: () => {
      traps++;
      throw new Error(canary);
    },
  });
  sanitizedReject(() => canonicalizeM4Record(proxy));
  sanitizedReject(() => m4RecordDigest(proxy));
  assert.equal(traps, 0);
});

test("M4 revoked proxies reject before arrays/reflection with exact local paths", () => {
  const recordProxy = Proxy.revocable(base, {});
  recordProxy.revoke();
  sanitizedRejectAt(() => validateM4HandoffRecord(recordProxy.proxy), "$");

  const envelopeRecord = Proxy.revocable(base, {});
  envelopeRecord.revoke();
  sanitizedRejectAt(
    () =>
      verifyM4HandoffEnvelope({
        record: envelopeRecord.proxy,
        record_digest: "sha256:0000000000000000000000000000000000000000000000000000000000000000",
      }),
    "$.record",
  );

  const arrayProxy = Proxy.revocable(["evidence_unavailable"], {});
  arrayProxy.revoke();
  sanitizedRejectAt(
    () => validateM4HandoffRecord({ ...base, finding_codes: arrayProxy.proxy }),
    "$.finding_codes",
  );
  const limitationProxy = Proxy.revocable(["no_live_verifier"], {});
  limitationProxy.revoke();
  sanitizedRejectAt(
    () => validateM4HandoffRecord({ ...base, limitation_codes: limitationProxy.proxy }),
    "$.limitation_codes",
  );

  const elementProxy = Proxy.revocable({ value: canary }, {});
  elementProxy.revoke();
  sanitizedRejectAt(
    () => validateM4HandoffRecord({ ...base, finding_codes: [elementProxy.proxy] }),
    "$.finding_codes[0]",
  );
});

test("M4 raw JSON rejects duplicate/prohibited fields for handoff and rejection records", () => {
  const handoffDuplicate = `{"record_kind":"website_readiness_m4_handoff","record_kind":"${canary}"}`;
  const rejectionDuplicate = `{"record_kind":"website_readiness_m4_rejection","record_kind":"${canary}"}`;
  sanitizedReject(() => parseM4HandoffRecord(handoffDuplicate));
  sanitizedReject(() => parseM4RejectionRecord(rejectionDuplicate));
  sanitizedReject(() => validateM4HandoffRecord({ ...base, raw_html: canary }));
  sanitizedReject(() => validateM4RejectionRecord({ ...rejection, rejected_value: canary }));
  assert.equal(
    JSON.stringify(buildM4RejectionEnvelope(trustedRejectionInput())).includes(canary),
    false,
  );
});

test("M4 opaque-reference bound accepts N and rejects N-1/N+1", () => {
  assert.equal(validateM4HandoffRecord(base).assessment_id.length, 41);
  sanitizedReject(() =>
    validateM4HandoffRecord({ ...base, assessment_id: base.assessment_id.slice(0, -1) }),
  );
  sanitizedReject(() =>
    validateM4HandoffRecord({ ...base, assessment_id: `${base.assessment_id}x` }),
  );
});

test("M4 rejects sparse, extended, unsafe, and invalid timestamp values", () => {
  const sparse = ["evidence_unavailable"];
  sparse.length = 2;
  const extended = ["evidence_unavailable"] as string[] & { extra?: string };
  extended.extra = canary;
  sanitizedReject(() => validateM4HandoffRecord({ ...base, finding_codes: sparse }));
  sanitizedReject(() => validateM4HandoffRecord({ ...base, finding_codes: extended }));
  sanitizedReject(() => validateM4HandoffRecord({ ...base, schema_version: Number.NaN }));
  sanitizedReject(() => validateM4HandoffRecord({ ...base, created_at: "2026-07-15T12:00:00Z" }));
});
