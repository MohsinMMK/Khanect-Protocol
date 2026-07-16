import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../errors.js";
import { M4_PROJECTION_LIMITS } from "./projection-types.js";
import {
  M4_TEMPLATE_MANIFEST_FOR_TEST,
  m4TemplateForTrustedCode,
  validateM4TemplateCatalogForTest,
  validateM4TemplateStringBoundForTest,
} from "./templates.js";

const expectedManifest = [
  [
    "finding",
    "evidence_unavailable",
    "m41c.finding.evidence-unavailable.v1",
    "Required evidence is unavailable.",
    "evidence_availability_review",
    "evidence_available",
    "after_evidence_update",
  ],
  [
    "finding",
    "manual_review_required",
    "m41c.finding.manual-review-required.v1",
    "Manual review is required.",
    "manual_review",
    "manual_review_complete",
    "after_manual_review",
  ],
  [
    "finding",
    "policy_limited",
    "m41c.finding.policy-limited.v1",
    "Assessment is limited by current policy.",
    "policy_scope_review",
    "policy_scope_confirmed",
    "after_policy_update",
  ],
  [
    "limitation",
    "no_live_verifier",
    "m41c.limitation.no-live-verifier.v1",
    "Live website verification is not available in this assessment.",
    "live_verifier_availability_review",
    "live_evidence_available",
    "when_live_verifier_available",
  ],
  [
    "limitation",
    "no_source_correlation",
    "m41c.limitation.no-source-correlation.v1",
    "This assessment does not identify a repository source location.",
    "source_context_review",
    "source_context_available",
    "after_source_context_update",
  ],
  [
    "limitation",
    "private_contract_only",
    "m41c.limitation.private-contract-only.v1",
    "This output is private contract evidence and is not a support claim.",
    "support_status_review",
    "support_status_explicit",
    "after_capability_update",
  ],
] as const;

function copyCatalog() {
  return M4_TEMPLATE_MANIFEST_FOR_TEST.map((entry) => ({
    kind: entry.kind,
    code: entry.code,
    template_id: entry.template_id,
    discovery_code: entry.discovery_code,
    desired_state_code: entry.desired_state_code,
    rerun_code: entry.rerun_code,
    text: entry.text,
  }));
}

function expectRejected(run: () => unknown): void {
  assert.throws(run, (error: unknown) => error instanceof WebsiteReadinessValidationError);
}

test("M4.1c catalog pins exact approved ASCII manifest and immutable lookup", () => {
  assert.equal(M4_TEMPLATE_MANIFEST_FOR_TEST.length, 6);
  assert.deepEqual(
    M4_TEMPLATE_MANIFEST_FOR_TEST.map((entry) => [
      entry.kind,
      entry.code,
      entry.template_id,
      entry.text,
      entry.discovery_code,
      entry.desired_state_code,
      entry.rerun_code,
    ]),
    expectedManifest,
  );
  for (const entry of M4_TEMPLATE_MANIFEST_FOR_TEST) {
    assert.equal(Object.isFrozen(entry), true);
    assert.equal(/^[\x20-\x7e]+$/.test(entry.text), true);
    assert.ok(Buffer.byteLength(entry.template_id, "utf8") <= M4_PROJECTION_LIMITS.templateIdBytes);
    assert.ok(Buffer.byteLength(entry.text, "utf8") <= M4_PROJECTION_LIMITS.textBytes);
    const lookedUp =
      entry.kind === "finding"
        ? m4TemplateForTrustedCode("finding", entry.code)
        : m4TemplateForTrustedCode("limitation", entry.code);
    assert.equal(lookedUp, entry);
  }
  assert.equal(Object.isFrozen(M4_TEMPLATE_MANIFEST_FOR_TEST), true);
  assert.throws(() => ((M4_TEMPLATE_MANIFEST_FOR_TEST[0]! as { text: string }).text = "changed"));
});

test("M4.1c catalog enforces N-1/N/N+1 item bounds and fails closed for unsafe rows", () => {
  assert.equal(validateM4TemplateCatalogForTest(copyCatalog()).length, M4_PROJECTION_LIMITS.items);
  const cases: unknown[] = [];
  const missing = copyCatalog();
  missing.pop();
  cases.push(missing);
  const tooMany = copyCatalog();
  tooMany.push({ ...tooMany[0]! });
  cases.push(tooMany);
  const mismatched = copyCatalog();
  mismatched[0]!.template_id = mismatched[1]!.template_id;
  cases.push(mismatched);
  const unsafe = copyCatalog();
  unsafe[0]!.text = "unsafe\ntext";
  cases.push(unsafe);
  const oversized = copyCatalog();
  oversized[0]!.text = "x".repeat(M4_PROJECTION_LIMITS.textBytes + 1);
  cases.push(oversized);
  const extra = copyCatalog();
  (extra[0]! as Record<string, unknown>).parameter = "no";
  cases.push(extra);
  cases.push(copyCatalog().reverse());
  const symbol = copyCatalog();
  Object.defineProperty(symbol, Symbol("catalog-canary"), {
    enumerable: true,
    value: "catalog-canary",
  });
  cases.push(symbol);
  for (const candidate of cases) expectRejected(() => validateM4TemplateCatalogForTest(candidate));
});

test("M4.1c template ID and text byte limits enforce N-1, N, and N+1", () => {
  for (const [kind, limit] of [
    ["template_id", M4_PROJECTION_LIMITS.templateIdBytes],
    ["text", M4_PROJECTION_LIMITS.textBytes],
  ] as const) {
    assert.equal(
      validateM4TemplateStringBoundForTest(kind, "x".repeat(limit - 1)).length,
      limit - 1,
    );
    assert.equal(validateM4TemplateStringBoundForTest(kind, "x".repeat(limit)).length, limit);
    expectRejected(() => validateM4TemplateStringBoundForTest(kind, "x".repeat(limit + 1)));
  }
});

test("M4.1c catalog validator rejects hostile catalogs before getter or proxy values leak", () => {
  const canary = "m41c-secret-canary";
  const getter = copyCatalog();
  let calls = 0;
  Object.defineProperty(getter[0], "text", {
    enumerable: true,
    get: () => {
      calls++;
      throw new Error(canary);
    },
  });
  const proxy = new Proxy(copyCatalog(), {
    ownKeys: () => {
      throw new Error(canary);
    },
  });
  expectRejected(() => validateM4TemplateCatalogForTest(getter));
  expectRejected(() => validateM4TemplateCatalogForTest(proxy));
  assert.equal(calls, 0);
});
