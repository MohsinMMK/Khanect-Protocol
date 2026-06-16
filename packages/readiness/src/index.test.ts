import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import {
  createFinalReleaseAudit,
  createReadinessReport,
  describeWorkspace,
  evaluateReadiness,
  readinessReportToArtifactContent,
} from "./index.js";
import type { Artifact, Scan, ScanEvent } from "@khanect/shared";

const scan: Scan = {
  id: "scan_demo",
  project_id: "proj_demo",
  website_id: "web_demo",
  workflow_id: "wf_demo",
  owner_user_id: "usr_demo",
  repository_id: null,
  status: "completed",
  stage: "completed",
  readiness: "ready_local",
  mode: "full",
  priority: "normal",
  progress: { percent: 100 },
  failure: null,
  retry_count: 0,
  source_scan_id: null,
  worker_id: null,
  request_id: "req_demo",
  metadata: {},
  started_at: "2026-05-26T00:00:00.000Z",
  completed_at: "2026-05-26T00:01:00.000Z",
  created_at: "2026-05-26T00:00:00.000Z",
  updated_at: "2026-05-26T00:01:00.000Z",
};

function artifact(
  type: Artifact["type"],
  validation: Artifact["validation_status"] = "passed",
): Artifact {
  return {
    id: `art_${type}` as Artifact["id"],
    project_id: scan.project_id,
    website_id: scan.website_id,
    workflow_id: scan.workflow_id,
    scan_id: scan.id,
    owner_user_id: scan.owner_user_id,
    type,
    version: "v1",
    status: validation === "failed" ? "failed" : "available",
    validation_status: validation,
    readiness: validation === "passed" ? "ready_local" : "blocked",
    storage_key: `mock/${type}.json`,
    checksum: "sha256:test",
    size_bytes: 1,
    content_type: "application/json",
    schema_version: "v1",
    source_artifact_id: null,
    metadata: {},
    created_at: "2026-05-26T00:00:00.000Z",
    expires_at: null,
  };
}

const verificationEvent: ScanEvent = {
  id: "ev_verify",
  scan_id: scan.id,
  project_id: scan.project_id,
  website_id: scan.website_id,
  workflow_id: scan.workflow_id,
  stage: "browser_verifying",
  level: "info",
  event_type: "browser.verification_passed",
  message: "Verified safe browser behavior",
  metadata: {},
  duration_ms: 42,
  retry_count: 0,
  request_id: "req_demo",
  created_at: "2026-05-26T00:01:00.000Z",
};

test("@khanect/readiness exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/readiness");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("readiness scoring marks complete scan with core artifacts as local ready", () => {
  const evaluation = evaluateReadiness({
    scan,
    artifacts: [
      artifact("openapi_spec"),
      artifact("mcp_bundle"),
      artifact("generative_ui_examples"),
    ],
    events: [verificationEvent],
    generatedAt: "2026-05-26T00:02:00.000Z",
  });

  assert.equal(evaluation.status, "ready_local");
  assert.equal(evaluation.score, 100);
  assert.equal(evaluation.blockers.length, 0);
  assert.equal(
    evaluation.gates.every((gate) => gate.status === "passed"),
    true,
  );
});

test("readiness scoring maps missing and failed evidence to blockers and actions", () => {
  const failedScan = {
    ...scan,
    status: "failed",
    stage: "failed",
    readiness: "blocked",
  } satisfies Scan;
  const evaluation = evaluateReadiness({
    scan: failedScan,
    artifacts: [artifact("openapi_spec"), artifact("mcp_bundle", "failed")],
    generatedAt: "2026-05-26T00:02:00.000Z",
  });

  assert.equal(evaluation.status, "partial");
  assert.ok(evaluation.score <= 69);
  assert.ok(evaluation.blockers.some((blocker) => blocker.includes("Scan failed")));
  assert.ok(
    evaluation.next_actions.some((action) => action.includes("mcp_bundle validation failed")),
  );
});

test("readiness report serializes deterministic artifact content with refs, commands, and safe latest events", () => {
  const secretEvent = {
    ...verificationEvent,
    message: "Browser failed with Authorization: Bearer mock_super_secret_token",
  } satisfies ScanEvent;
  const report = createReadinessReport({
    scan,
    artifacts: [artifact("openapi_spec"), artifact("mcp_bundle")],
    events: [secretEvent],
    generatedAt: "2026-05-26T00:02:00.000Z",
  });
  const content = readinessReportToArtifactContent(report);
  const serialized = JSON.stringify(content);

  assert.equal(report.kind, "khanect.readiness_report");
  assert.equal(report.confidence, "high");
  assert.equal(report.artifacts[0]?.href, "/artifacts/art_openapi_spec");
  assert.ok(
    report.generated_commands.includes(
      "khanect mcp call <tool_name> --bundle .khanect/generated/mcp-bundle.json --input '{}'",
    ),
  );
  assert.equal(
    report.generated_commands.some((command) => /mcp run --scan/.test(command)),
    false,
  );
  assert.equal(report.evidence.artifact_counts.openapi_spec, 1);
  assert.equal(report.evidence.latest_events[0]?.event_type, "browser.verification_passed");
  assert.equal(serialized.includes("mock_super_secret_token"), false);
  assert.equal(serialized.includes("Bearer mock_"), false);
  assert.equal(content.kind, "khanect.readiness_report");
});

test("final release audit blocks launch when TP-016 patch safety is skipped", () => {
  const audit = createFinalReleaseAudit({
    generatedAt: "2026-05-26T00:03:00.000Z",
    dependencyExceptions: [
      {
        task_id: "TP-016",
        title: "Patch packaging and local apply safety",
        status: "skipped",
        impact:
          "Safe local patch apply, dirty-file checks, checksums, and rollback evidence are not implemented.",
        required_before_release: true,
      },
    ],
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
  });

  assert.equal(audit.kind, "khanect.final_release_audit");
  assert.equal(audit.launch_decision, "not_release_ready");
  assert.ok(audit.blockers.some((blocker) => blocker.includes("TP-016")));
  assert.equal(audit.validation.lint, "passed");
  assert.equal(audit.gates.find((gate) => gate.id === "patch_apply_safety")?.status, "blocked");
  assert.ok(audit.next_actions.some((action) => action.includes("TP-016")));
});

test("final release audit can produce warning-only beta foundation decision", () => {
  const audit = createFinalReleaseAudit({
    gateOverrides: {
      patch_apply_safety: "passed",
      validation_gate: "passed",
      non_destructive_verification: "passed",
      hosted_runtime_controls: "passed",
      docs_support: "warning",
    },
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
  });

  assert.equal(audit.launch_decision, "beta_foundation_ready_with_warnings");
  assert.equal(audit.blockers.length, 0);
  assert.ok(
    audit.warnings.some((warning) => warning.includes("Docs, support, and compliance posture")),
  );
});

test("final release audit returns release_ready only when every gate and validation pass", () => {
  const audit = createFinalReleaseAudit({
    gateOverrides: {
      non_destructive_verification: "passed",
      patch_apply_safety: "passed",
      hosted_runtime_controls: "passed",
      docs_support: "passed",
      validation_gate: "passed",
    },
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
  });

  assert.equal(audit.launch_decision, "release_ready");
  assert.equal(audit.blockers.length, 0);
  assert.equal(audit.warnings.length, 0);
  assert.equal(
    audit.gates.every((gate) => gate.status === "passed"),
    true,
  );
});

test("final release audit blocks when validation fails or is omitted", () => {
  const omitted = createFinalReleaseAudit({
    gateOverrides: { patch_apply_safety: "passed" },
  });
  const failed = createFinalReleaseAudit({
    gateOverrides: { patch_apply_safety: "passed" },
    validation: {
      lint: "passed",
      test: "failed",
      build: "passed",
      smoke: "passed",
    },
  });

  assert.equal(omitted.launch_decision, "not_release_ready");
  assert.equal(omitted.validation.test, "not_run");
  assert.equal(omitted.gates.find((gate) => gate.id === "validation_gate")?.status, "blocked");
  assert.equal(failed.launch_decision, "not_release_ready");
  assert.equal(failed.gates.find((gate) => gate.id === "validation_gate")?.status, "blocked");
});

test("validation gate auto-passes when all four validation fields are passed (no override needed)", () => {
  const audit = createFinalReleaseAudit({
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
  });

  assert.equal(audit.gates.find((gate) => gate.id === "validation_gate")?.status, "passed");
  assert.equal(audit.validation.lint, "passed");
  assert.equal(audit.validation.test, "passed");
  assert.equal(audit.validation.build, "passed");
  assert.equal(audit.validation.smoke, "passed");
});

test("validation gate stays blocked when any single validation field is not_run", () => {
  const audit = createFinalReleaseAudit({
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "not_run",
    },
  });

  assert.equal(audit.gates.find((gate) => gate.id === "validation_gate")?.status, "blocked");
});

test("final release audit blocks unsupported production and compliance claims without evidence", () => {
  const audit = createFinalReleaseAudit({
    gateOverrides: {
      patch_apply_safety: "passed",
      validation_gate: "passed",
      non_destructive_verification: "passed",
      hosted_runtime_controls: "passed",
    },
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
    claimedCapabilities: ["SOC 2 certified", "production hosted runtime safe"],
  });

  assert.equal(audit.launch_decision, "not_release_ready");
  assert.ok(audit.unsupported_claims.some((claim) => claim.includes("SOC 2")));
  assert.ok(
    audit.blockers.some(
      (blocker) => blocker.includes("Unsupported") || blocker.includes("certification"),
    ),
  );
});

test("patch_apply_safety gate default references the packages/patches test coverage and is passed", () => {
  const audit = createFinalReleaseAudit({
    gateOverrides: { patch_apply_safety: "passed", validation_gate: "passed" },
    validation: {
      lint: "passed",
      test: "passed",
      build: "passed",
      smoke: "passed",
    },
  });
  const patchGate = audit.gates.find((gate) => gate.id === "patch_apply_safety");

  assert.ok(patchGate, "patch_apply_safety gate must be present in the audit");
  assert.equal(patchGate?.status, "passed");
  assert.match(patchGate?.evidence ?? "", /packages\/patches\/src\/index\.test\.ts/);
  assert.ok(
    audit.warnings.every((warning) => !warning.includes("patch packaging and local apply safety")),
    "patch_apply_safety gate must not appear in warnings when passed",
  );
});

test("security.txt follows RFC 9116 disclosure metadata requirements", () => {
  const securityTxt = readFileSync("public/.well-known/security.txt", "utf8");
  const fields = new Map<string, string[]>();
  for (const line of securityTxt.split("\n")) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const [rawName, ...rawValue] = line.split(":");
    const name = rawName?.trim();
    const value = rawValue.join(":").trim();
    if (!name || !value) continue;
    fields.set(name, [...(fields.get(name) ?? []), value]);
  }

  assert.match(securityTxt, /Format: RFC 9116/);
  assert.ok(fields.get("Contact")?.some((value) => value.startsWith("mailto:security@")));
  assert.ok(fields.get("Canonical")?.includes("https://khanect.dev/.well-known/security.txt"));
  assert.ok(fields.get("Policy")?.includes("https://khanect.dev/security/policy"));
  assert.ok(fields.get("Preferred-Languages")?.includes("en"));
  const expires = fields.get("Expires")?.[0];
  assert.ok(expires, "Expires field is required by RFC 9116");
  assert.ok(Date.parse(expires) > Date.parse("2026-06-15T00:00:00.000Z"));
});
