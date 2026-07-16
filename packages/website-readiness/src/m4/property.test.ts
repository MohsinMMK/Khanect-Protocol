import assert from "node:assert/strict";
import fc from "fast-check";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import { buildM4HandoffEnvelope, buildM4RejectionEnvelope } from "./records.js";
import { validateM4HandoffRecord, validateM4RejectionRecord } from "./validation.js";

const assessment_id = "m41a_11111111-1111-4111-8111-111111111111";
const target_ref = "m41t_22222222-2222-4222-8222-222222222222";

function check(property: fc.IProperty<unknown>): void {
  const result = fc.check(property, { seed: 20260716, numRuns: 200 });
  assert.equal(result.failed, false, `property failed seed=${result.seed} fixture=m4.1b`);
}

function rejected(run: () => unknown): boolean {
  try {
    run();
    return false;
  } catch (error) {
    return error instanceof WebsiteReadinessValidationError && error.stack === undefined;
  }
}

function rawHandoff(finding_codes: string[], limitation_codes: string[]) {
  return {
    record_kind: "website_readiness_m4_handoff",
    schema_version: 1,
    assessment_id,
    target_ref,
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes,
    limitation_codes,
  };
}

const trustedReferences = (() => {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  return issueM4ReferencesForTest(() => values.shift() ?? "33333333-3333-4333-8333-333333333333");
})();

function trustedRejection(count: number) {
  return {
    references: trustedReferences,
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count,
  };
}

function rawRejection(count: number) {
  return {
    record_kind: "website_readiness_m4_rejection",
    schema_version: 1,
    assessment_id,
    target_ref,
    rejection_code: "prohibited_value",
    category: "prohibited_data",
    rejection_field: "target_ref",
    count,
  };
}

test("M4 fixed-seed valid structured records are deterministic and field mutations change digest", () => {
  check(
    fc.property(
      fc.shuffledSubarray(["evidence_unavailable", "manual_review_required", "policy_limited"], {
        minLength: 0,
        maxLength: 3,
      }),
      fc.shuffledSubarray(["no_live_verifier", "no_source_correlation", "private_contract_only"], {
        minLength: 0,
        maxLength: 3,
      }),
      fc.integer({ min: 0, max: 1_000_000 }),
      (finding_codes, limitation_codes, count) => {
        const left = buildM4RejectionEnvelope(trustedRejection(count));
        const right = buildM4RejectionEnvelope(
          trustedRejection(count === 1_000_000 ? 0 : count + 1),
        );
        const handoff = validateM4HandoffRecord(rawHandoff(finding_codes, limitation_codes));
        const reordered = validateM4HandoffRecord(
          rawHandoff([...finding_codes].reverse(), [...limitation_codes].reverse()),
        );
        return (
          left.record_digest !== right.record_digest &&
          JSON.stringify(handoff) === JSON.stringify(reordered)
        );
      },
    ),
  );
});

test("M4 retained bounds use N-1/N/N+1 fixtures", () => {
  for (const count of [999_999, 1_000_000])
    assert.equal(validateM4RejectionRecord(rawRejection(count)).count, count);
  assert.equal(
    rejected(() => validateM4RejectionRecord(rawRejection(1_000_001))),
    true,
  );
  for (const length of [2, 3]) {
    const values = ["evidence_unavailable", "manual_review_required", "policy_limited"].slice(
      0,
      length,
    );
    assert.equal(validateM4HandoffRecord(rawHandoff(values, [])).finding_codes.length, length);
  }
  assert.equal(
    rejected(() =>
      validateM4HandoffRecord(
        rawHandoff(
          ["evidence_unavailable", "manual_review_required", "policy_limited", "policy_limited"],
          [],
        ),
      ),
    ),
    true,
  );
});

test("M4 trusted construction accepts issued handles only", () => {
  const values = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  const references = issueM4ReferencesForTest(
    () => values.shift() ?? "33333333-3333-4333-8333-333333333333",
  );
  const envelope = buildM4HandoffEnvelope({
    references,
    created_at: "2026-07-15T12:00:00.000Z",
    finding_codes: [],
    limitation_codes: [],
  });
  assert.match(envelope.record.assessment_id, /^m41a_/);
  assert.match(envelope.record.target_ref, /^m41t_/);
});
