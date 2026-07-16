import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { m4RecordDigest } from "./canonical.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import {
  buildM4HandoffEnvelope,
  buildM4RejectionEnvelope,
  verifyM4HandoffEnvelope,
  verifyM4RejectionEnvelope,
} from "./records.js";

function expectRejected(run: () => unknown): void {
  assert.throws(run, (error: unknown) => error instanceof WebsiteReadinessValidationError);
}

function issued() {
  const values = ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"];
  return issueM4ReferencesForTest(() => values.shift() ?? "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
}

function rejectionInput(references: unknown) {
  return {
    references,
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count: 1,
  };
}

function input(references: unknown) {
  return {
    references,
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: [],
    limitation_codes: [],
  };
}

test("M4 issuer uses deterministic zero-argument UUID seam and field-specific grammars", () => {
  const references = issued();
  const envelope = buildM4HandoffEnvelope(input(references));
  assert.match(envelope.record.assessment_id, /^m41a_[0-9a-f-]{36}$/);
  assert.match(envelope.record.target_ref, /^m41t_[0-9a-f-]{36}$/);
  assert.notEqual(envelope.record.assessment_id, envelope.record.target_ref);
});

test("M4 wire validation has unknown issuance provenance and cannot become trusted construction", () => {
  const raw = {
    record_kind: "website_readiness_m4_handoff",
    schema_version: 1,
    assessment_id: "m41a_deadbeef-dead-4ead-8ead-deadbeefdead",
    target_ref: "m41t_cafebabe-cafe-4afe-8afe-cafebabecafe",
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: [],
    limitation_codes: [],
  };
  // A grammar-valid raw record verifies, but verification remains provenance-unknown.
  const wire = { record: raw, record_digest: m4RecordDigest(raw) };
  assert.equal(verifyM4HandoffEnvelope(wire).issuance_provenance, "unknown");
  expectRejected(() =>
    buildM4HandoffEnvelope(input({ assessment: raw.assessment_id, target: raw.target_ref })),
  );
});

test("M4 trusted rejection construction rejects raw, forged, swapped, and wire references", () => {
  const references = issued();
  const raw = {
    record_kind: "website_readiness_m4_rejection",
    schema_version: 1,
    assessment_id: "m41a_deadbeef-dead-4ead-8ead-deadbeefdead",
    target_ref: "m41t_cafebabe-cafe-4afe-8afe-cafebabecafe",
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count: 1,
  };
  const wire = { record: raw, record_digest: m4RecordDigest(raw) };
  assert.equal(verifyM4RejectionEnvelope(wire).issuance_provenance, "unknown");
  expectRejected(() => buildM4RejectionEnvelope(raw));
  expectRejected(() =>
    buildM4RejectionEnvelope(
      rejectionInput({ assessment: raw.assessment_id, target: raw.target_ref }),
    ),
  );
  expectRejected(() => buildM4RejectionEnvelope(rejectionInput({ assessment: {}, target: {} })));
  expectRejected(() =>
    buildM4RejectionEnvelope(
      rejectionInput({ assessment: references.target, target: references.assessment }),
    ),
  );
});

test("M4 trusted construction rejects plain, forged, and cross-kind reference handles", () => {
  const references = issued();
  expectRejected(() =>
    buildM4HandoffEnvelope(
      input({
        assessment: "m41a_aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        target: "m41t_bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      }),
    ),
  );
  expectRejected(() => buildM4HandoffEnvelope(input({ assessment: {}, target: {} })));
  expectRejected(() =>
    buildM4HandoffEnvelope(input({ assessment: references.target, target: references.assessment })),
  );
});
