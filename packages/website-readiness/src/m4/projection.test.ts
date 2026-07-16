import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { issueM4ReferencesForTest } from "./issuer.js";
import {
  createM4HandoffProjectionPreview,
  validateM4ProjectionByteBoundsForTest,
} from "./projection.js";
import { M4_PROJECTION_LIMITS } from "./projection-types.js";
import { verifyM4HandoffEnvelope } from "./records.js";

const findingCodes = ["evidence_unavailable", "manual_review_required", "policy_limited"] as const;
const limitationCodes = [
  "no_live_verifier",
  "no_source_correlation",
  "private_contract_only",
] as const;

const singletonGolden = readFileSync(
  new URL("../../../../fixtures/readiness/m4/projection-singleton.golden", import.meta.url),
  "utf8",
);
const allCodesGolden = readFileSync(
  new URL("../../../../fixtures/readiness/m4/projection-all.golden", import.meta.url),
  "utf8",
);

function issued(index = 0) {
  const values = [
    `${index.toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`,
    `${(index + 128).toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`,
  ];
  return issueM4ReferencesForTest(() => values.shift() ?? "20000000-0000-4000-8000-000000000000");
}

function input(findings: readonly string[], limitations: readonly string[], index = 0) {
  return {
    references: issued(index),
    created_at: "2026-07-16T12:00:00.000Z",
    finding_codes: findings,
    limitation_codes: limitations,
  };
}

function expectRejected(run: () => unknown): void {
  assert.throws(run, (error: unknown) => error instanceof WebsiteReadinessValidationError);
}

function permutations<T>(values: readonly T[]): T[][] {
  if (values.length < 2) return [[...values]];
  const result: T[][] = [];
  for (let index = 0; index < values.length; index++) {
    const head = values[index];
    if (head === undefined) continue;
    const tail = [...values.slice(0, index), ...values.slice(index + 1)];
    for (const rest of permutations(tail)) result.push([head, ...rest]);
  }
  return result;
}

function orderedSubsets<T>(values: readonly T[]): T[][] {
  const result: T[][] = [];
  for (let mask = 0; mask < 1 << values.length; mask++) {
    const subset = values.filter((_, bit) => Boolean(mask & (1 << bit)));
    result.push(...permutations(subset));
  }
  return result;
}

test("M4.1c projects every ordered finding/limitation subset canonically", () => {
  let index = 0;
  const findingInputs = orderedSubsets(findingCodes);
  const limitationInputs = orderedSubsets(limitationCodes);
  assert.equal(findingInputs.length, 16);
  assert.equal(limitationInputs.length, 16);
  for (const findings of findingInputs) {
    for (const limitations of limitationInputs) {
      const preview = createM4HandoffProjectionPreview(input(findings, limitations, index++));
      const expectedCodes = [...findings.slice().sort(), ...limitations.slice().sort()];
      assert.deepEqual(
        preview.items.map((item) => item.code),
        expectedCodes,
      );
      assert.equal(preview.human_summary, preview.items.map((item) => item.text).join("\n"));
      assert.equal(preview.human_summary.endsWith("\n"), false);
      assert.equal(preview.projection_version, 1);
    }
  }
  assert.equal(index, 256);
});

test("M4.1c singleton and all-code summaries are exact stable observation text", () => {
  const singleton = createM4HandoffProjectionPreview(input(["evidence_unavailable"], [], 1));
  assert.deepEqual(singleton.items, [
    {
      kind: "finding",
      code: "evidence_unavailable",
      template_id: "m41c.finding.evidence-unavailable.v1",
      discovery_code: "evidence_availability_review",
      desired_state_code: "evidence_available",
      rerun_code: "after_evidence_update",
      text: "Required evidence is unavailable.",
    },
  ]);
  assert.equal(singleton.human_summary, "Required evidence is unavailable.");
  assert.equal(JSON.stringify(singleton), singletonGolden);

  const all = createM4HandoffProjectionPreview(
    input([...findingCodes].reverse(), [...limitationCodes].reverse(), 2),
  );
  assert.equal(
    all.human_summary,
    [
      "Required evidence is unavailable.",
      "Manual review is required.",
      "Assessment is limited by current policy.",
      "Live website verification is not available in this assessment.",
      "This assessment does not identify a repository source location.",
      "This output is private contract evidence and is not a support claim.",
    ].join("\n"),
  );
  assert.equal(JSON.stringify(all), allCodesGolden);
});

test("M4.1c projection is permutation, locale, and timezone invariant and deeply frozen", () => {
  const first = createM4HandoffProjectionPreview(
    input(
      ["policy_limited", "evidence_unavailable"],
      ["private_contract_only", "no_live_verifier"],
      3,
    ),
  );
  const second = createM4HandoffProjectionPreview(
    input(
      ["evidence_unavailable", "policy_limited"],
      ["no_live_verifier", "private_contract_only"],
      4,
    ),
  );
  assert.deepEqual(
    first.items.map(
      ({ code, text, template_id, discovery_code, desired_state_code, rerun_code }) => ({
        code,
        text,
        template_id,
        discovery_code,
        desired_state_code,
        rerun_code,
      }),
    ),
    second.items.map(
      ({ code, text, template_id, discovery_code, desired_state_code, rerun_code }) => ({
        code,
        text,
        template_id,
        discovery_code,
        desired_state_code,
        rerun_code,
      }),
    ),
  );
  assert.equal(first.human_summary, second.human_summary);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.envelope), true);
  assert.equal(Object.isFrozen(first.envelope.record), true);
  assert.equal(Object.isFrozen(first.items), true);
  assert.equal(Object.isFrozen(first.items[0]), true);
  assert.throws(() => (first.items as unknown as { push: (value: unknown) => void }).push({}));
  assert.throws(() => ((first.items[0] as unknown as { text: string }).text = "changed"));
});

test("M4.1c serialized item and projection byte limits enforce N-1, N, and N+1", () => {
  validateM4ProjectionByteBoundsForTest(
    "i".repeat(M4_PROJECTION_LIMITS.itemBytes - 1),
    "p".repeat(M4_PROJECTION_LIMITS.projectionBytes - 1),
  );
  validateM4ProjectionByteBoundsForTest(
    "i".repeat(M4_PROJECTION_LIMITS.itemBytes),
    "p".repeat(M4_PROJECTION_LIMITS.projectionBytes),
  );
  expectRejected(() =>
    validateM4ProjectionByteBoundsForTest(
      "i".repeat(M4_PROJECTION_LIMITS.itemBytes + 1),
      "p".repeat(M4_PROJECTION_LIMITS.projectionBytes),
    ),
  );
  expectRejected(() =>
    validateM4ProjectionByteBoundsForTest(
      "i".repeat(M4_PROJECTION_LIMITS.itemBytes),
      "p".repeat(M4_PROJECTION_LIMITS.projectionBytes + 1),
    ),
  );
});

test("M4.1c output bytes are invariant across timezone and locale environments", () => {
  const script = `
    import { issueM4ReferencesForTest } from "./packages/website-readiness/src/m4/issuer.ts";
    import { createM4HandoffProjectionPreview } from "./packages/website-readiness/src/m4/projection.ts";
    const values = ["00000003-0000-4000-8000-000000000000", "00000083-0000-4000-8000-000000000000"];
    const references = issueM4ReferencesForTest(() => values.shift());
    const preview = createM4HandoffProjectionPreview({
      references,
      created_at: "2026-07-16T12:00:00.000Z",
      finding_codes: ["policy_limited", "evidence_unavailable"],
      limitation_codes: ["private_contract_only", "no_live_verifier"],
    });
    process.stdout.write(JSON.stringify(preview));
  `;
  const outputs = [
    ["UTC", "C"],
    ["America/Los_Angeles", "C"],
    ["Asia/Tokyo", "en_US.UTF-8"],
  ].map(([TZ, LANG]) => {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "--eval", script],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        env: { ...process.env, LANG, TZ },
      },
    );
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  });
  assert.equal(new Set(outputs).size, 1);
});

test("M4.1c accepts trusted builder input only, never wire verification or raw references", () => {
  const trusted = createM4HandoffProjectionPreview(input([], [], 5));
  const wire = verifyM4HandoffEnvelope(JSON.parse(JSON.stringify(trusted.envelope)));
  assert.equal(wire.issuance_provenance, "unknown");
  expectRejected(() => createM4HandoffProjectionPreview(wire));
  expectRejected(() => createM4HandoffProjectionPreview(trusted.envelope));
  expectRejected(() =>
    createM4HandoffProjectionPreview({
      references: {
        assessment: trusted.envelope.record.assessment_id,
        target: trusted.envelope.record.target_ref,
      },
      created_at: trusted.envelope.record.created_at,
      finding_codes: [],
      limitation_codes: [],
    }),
  );
});
