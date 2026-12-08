import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import * as websiteReadiness from "../../index.js";
import { m4RecordDigest } from "../canonical.js";

test("M4.2 static verifier stays private and preserves M4.1 digest bytes", () => {
  assert.equal(
    Object.keys(websiteReadiness).some((key) => key.startsWith("M42")),
    false,
  );
  assert.equal(
    m4RecordDigest({
      record_kind: "website_readiness_m4_handoff",
      schema_version: 1,
      assessment_id: "m41a_11111111-1111-4111-8111-111111111111",
      target_ref: "m41t_22222222-2222-4222-8222-222222222222",
      created_at: "2026-07-15T12:00:00.000Z",
      finding_codes: ["evidence_unavailable", "policy_limited"],
      limitation_codes: ["no_live_verifier", "private_contract_only"],
    }),
    "sha256:7c679d3a64d10460a3a7322a6c14b3b5423ef9057c224db709bf1dbdbd18890f",
  );
});
