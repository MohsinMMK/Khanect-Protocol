import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import canonicalize from "canonicalize";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { canonicalizeM4Record, m4RecordDigest } from "./canonical.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import {
  buildM4HandoffEnvelope,
  buildM4RejectionEnvelope,
  verifyM4HandoffEnvelope,
  verifyM4RejectionEnvelope,
} from "./records.js";
import { createM4RejectionRecord, projectM4HandoffRecord } from "./redaction.js";

const assessment_id = "m41a_11111111-1111-4111-8111-111111111111";
const target_ref = "m41t_22222222-2222-4222-8222-222222222222";

function issued() {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  return issueM4ReferencesForTest(() => values.shift() ?? "33333333-3333-4333-8333-333333333333");
}

function trustedInput() {
  return {
    references: issued(),
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: ["policy_limited", "evidence_unavailable"],
    limitation_codes: ["private_contract_only", "no_live_verifier"],
  };
}

function trustedRejectionInput() {
  return {
    references: issued(),
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count: 1,
  };
}

function rawHandoff() {
  return {
    record_kind: "website_readiness_m4_handoff",
    schema_version: 1,
    assessment_id,
    target_ref,
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: ["policy_limited", "evidence_unavailable"],
    limitation_codes: ["private_contract_only", "no_live_verifier"],
  };
}

function rawRejection() {
  return {
    record_kind: "website_readiness_m4_rejection",
    schema_version: 1,
    assessment_id,
    target_ref,
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count: 1,
  };
}

function expectCode(run: () => unknown, code: string, path: string): void {
  assert.throws(
    run,
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError &&
      error.code === code &&
      error.path === path,
  );
}

function independentDigest(record: object): string {
  const kind = (record as { record_kind: string }).record_kind;
  const bytes = canonicalize(record);
  if (typeof bytes !== "string") throw new Error("canonicalize fixture failed");
  return `sha256:${createHash("sha256")
    .update(`${kind}\u0000${1}\u0000`, "utf8")
    .update(bytes, "utf8")
    .digest("hex")}`;
}

test("M4 canonical bytes and SHA-256 frames are pinned independently for both record kinds", () => {
  const expectedHandoff =
    '{"assessment_id":"m41a_11111111-1111-4111-8111-111111111111","created_at":"2026-07-15T12:00:00.000Z","finding_codes":["evidence_unavailable","policy_limited"],"limitation_codes":["no_live_verifier","private_contract_only"],"record_kind":"website_readiness_m4_handoff","schema_version":1,"target_ref":"m41t_22222222-2222-4222-8222-222222222222"}';
  const expectedRejection =
    '{"assessment_id":"m41a_11111111-1111-4111-8111-111111111111","category":"prohibited_data","count":1,"record_kind":"website_readiness_m4_rejection","rejection_code":"prohibited_value","rejection_field":"target_ref","schema_version":1,"target_ref":"m41t_22222222-2222-4222-8222-222222222222"}';
  assert.equal(canonicalizeM4Record(rawHandoff()), expectedHandoff);
  assert.equal(
    m4RecordDigest(rawHandoff()),
    "sha256:7c679d3a64d10460a3a7322a6c14b3b5423ef9057c224db709bf1dbdbd18890f",
  );
  assert.equal(canonicalizeM4Record(rawRejection()), expectedRejection);
  assert.equal(
    m4RecordDigest(rawRejection()),
    "sha256:0b7b34019042d1f058bbb5caddd47b6bb0931adf374a7626f7210d1fd2f8b15a",
  );
});

test("trusted M4 handoff builder canonicalizes, freezes, and domain-frames digest", () => {
  const envelope = buildM4HandoffEnvelope(trustedInput());
  assert.deepEqual(envelope.record.finding_codes, ["evidence_unavailable", "policy_limited"]);
  assert.equal(Object.isFrozen(envelope), true);
  assert.equal(Object.isFrozen(envelope.record), true);
  assert.equal(Object.isFrozen(envelope.record.finding_codes), true);
  assert.equal(envelope.record_digest, independentDigest(envelope.record));
  assert.equal(
    verifyM4HandoffEnvelope(JSON.parse(JSON.stringify(envelope))).issuance_provenance,
    "unknown",
  );
});

test("both M4 record kinds use independently computed domain-separated digests", () => {
  const handoff = buildM4HandoffEnvelope(trustedInput());
  const rejection = buildM4RejectionEnvelope(trustedRejectionInput());
  assert.equal(rejection.record_digest, independentDigest(rejection.record));
  assert.notEqual(handoff.record_digest, rejection.record_digest);
  assert.equal(
    verifyM4RejectionEnvelope(JSON.parse(JSON.stringify(rejection))).issuance_provenance,
    "unknown",
  );
});

test("M4 digest changes for every meaning-changing field and tampered envelopes reject", () => {
  const envelope = buildM4HandoffEnvelope(trustedInput());
  const baseline = envelope.record_digest;
  const mutations = [
    { created_at: "2026-07-16T12:00:00.000Z" },
    { finding_codes: ["manual_review_required"] },
    { limitation_codes: ["no_source_correlation"] },
  ];
  for (const mutation of mutations) {
    const record = { ...envelope.record, ...mutation };
    assert.notEqual(m4RecordDigest(record), baseline);
  }
  const tampered = JSON.parse(JSON.stringify(envelope));
  tampered.record.finding_codes = ["manual_review_required"];
  expectCode(() => verifyM4HandoffEnvelope(tampered), "invalid_value", "$.record_digest");

  const rejection = buildM4RejectionEnvelope(trustedRejectionInput());
  const rejectionTampered = JSON.parse(JSON.stringify(rejection));
  rejectionTampered.record.count = 2;
  expectCode(
    () => verifyM4RejectionEnvelope(rejectionTampered),
    "invalid_value",
    "$.record_digest",
  );
});

test("M4 tamper matrix covers every mutable field and invalid discriminants", () => {
  const handoff = rawHandoff();
  const handoffDigest = m4RecordDigest(handoff);
  const handoffMutations = [
    { assessment_id: "m41a_33333333-3333-4333-8333-333333333333" },
    { target_ref: "m41t_44444444-4444-4444-8444-444444444444" },
    { created_at: "2026-07-16T12:00:00.000Z" },
    { finding_codes: ["manual_review_required"] },
    { limitation_codes: ["no_source_correlation"] },
  ];
  for (const mutation of handoffMutations) {
    const record = { ...handoff, ...mutation };
    assert.notEqual(m4RecordDigest(record), handoffDigest);
    expectCode(
      () => verifyM4HandoffEnvelope({ record, record_digest: handoffDigest }),
      "invalid_value",
      "$.record_digest",
    );
  }

  const rejection = rawRejection();
  const rejectionDigest = m4RecordDigest(rejection);
  const rejectionMutations = [
    { assessment_id: "m41a_33333333-3333-4333-8333-333333333333" },
    { target_ref: "m41t_44444444-4444-4444-8444-444444444444" },
    { rejection_code: "uncertain_value" },
    { category: "validation" },
    { rejection_field: "record_digest" },
    { count: 2 },
  ];
  for (const mutation of rejectionMutations) {
    const record = { ...rejection, ...mutation };
    assert.notEqual(m4RecordDigest(record), rejectionDigest);
    expectCode(
      () => verifyM4RejectionEnvelope({ record, record_digest: rejectionDigest }),
      "invalid_value",
      "$.record_digest",
    );
  }

  expectCode(
    () =>
      verifyM4HandoffEnvelope({
        record: { ...handoff, record_kind: "invalid" },
        record_digest: handoffDigest,
      }),
    "invalid_value",
    "$.record.record_kind",
  );
  expectCode(
    () =>
      verifyM4HandoffEnvelope({
        record: { ...handoff, schema_version: 2 },
        record_digest: handoffDigest,
      }),
    "unsupported_version",
    "$.record.schema_version",
  );
  expectCode(
    () =>
      verifyM4RejectionEnvelope({
        record: { ...rejection, record_kind: "invalid" },
        record_digest: rejectionDigest,
      }),
    "invalid_value",
    "$.record.record_kind",
  );
  expectCode(
    () =>
      verifyM4RejectionEnvelope({
        record: { ...rejection, schema_version: 2 },
        record_digest: rejectionDigest,
      }),
    "unsupported_version",
    "$.record.schema_version",
  );
});

test("M4 projection and rejection construction validate unknown values before fresh output", () => {
  const projected = projectM4HandoffRecord(rawHandoff());
  assert.notEqual(projected, rawHandoff());
  assert.deepEqual(projected.finding_codes, ["evidence_unavailable", "policy_limited"]);
  const rejection = createM4RejectionRecord(rawRejection());
  assert.deepEqual(Object.keys(rejection).sort(), [
    "assessment_id",
    "category",
    "count",
    "record_kind",
    "rejection_code",
    "rejection_field",
    "schema_version",
    "target_ref",
  ]);
  expectCode(
    () => createM4RejectionRecord({ ...rawRejection(), rejection_field: "arbitrary_path" }),
    "invalid_value",
    "$.rejection_field",
  );
});
