import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { HostedRuntime, NetworkPolicy, SecretManager, describeWorkspace } from "./index.js";

function fixedNow(iso = "2026-05-26T00:00:00.000Z"): () => Date {
  return () => new Date(iso);
}

function makeFixedId(): () => string {
  let i = 0;
  return () => `id_${(++i).toString(36)}`;
}

test("@khanect/hosted-runtime exposes ready mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();
  assert.equal(descriptor.name, "@khanect/hosted-runtime");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("NetworkPolicy blocks private/loopback targets by default (OWASP SSRF)", () => {
  const policy = new NetworkPolicy(new Set(), fixedNow());
  assert.equal(policy.decide("https://example.com/").allowed, true);
  assert.equal(policy.decide("http://10.0.0.1/").allowed, false);
  assert.equal(policy.decide("http://169.254.169.254/latest/meta-data/").allowed, false);
  assert.equal(policy.decide("http://127.0.0.1/").allowed, false);
});

test("NetworkPolicy enforces host allowlist when set", () => {
  const policy = new NetworkPolicy(new Set(["api.khanect.dev"]), fixedNow());
  assert.equal(policy.decide("https://api.khanect.dev/v1").allowed, true);
  assert.equal(policy.decide("https://evil.example.com/").allowed, false);
});

test("NetworkPolicy version increments on host allowlist mutation", () => {
  const policy = new NetworkPolicy(new Set(), fixedNow());
  const v0 = policy.getVersion();
  policy.addAllowedHostname("api.khanect.dev");
  policy.addAllowedHostname("app.khanect.dev");
  assert.equal(policy.getVersion(), v0 + 2);
  policy.removeAllowedHostname("api.khanect.dev");
  assert.equal(policy.getVersion(), v0 + 3);
});

test("NetworkPolicy returns descriptive reason on block", () => {
  const policy = new NetworkPolicy(new Set(["api.khanect.dev"]), fixedNow());
  const decision = policy.decide("https://attacker.com/");
  assert.equal(decision.allowed, false);
  assert.match(decision.reason, /allowlist/);
  assert.match(decision.decisionAt, /^2026-05-26/);
});

test("SecretManager stores, retrieves, and lists versions monotonically", () => {
  const sm = new SecretManager(fixedNow(), makeFixedId());
  sm.set("api_key", "v1", "alice");
  sm.set("api_key", "v2", "bob");
  sm.set("api_key", "v3", "alice");
  assert.equal(sm.get("api_key"), "v3");
  const versions = sm.listVersions("api_key");
  assert.equal(versions.length, 3);
  assert.equal(versions[0]?.version, 1);
  assert.equal(versions[2]?.version, 3);
  assert.equal(versions[2]?.actor, "alice");
});

test("SecretManager rollback to earlier version produces evidence and new monotonic version", () => {
  const sm = new SecretManager(fixedNow(), makeFixedId());
  sm.set("api_key", "good_value", "alice");
  sm.set("api_key", "bad_value", "bob");
  const evidence = sm.rollback("api_key", 1, "oncall");
  assert.ok(evidence);
  assert.equal(evidence?.fromVersion, 2);
  assert.equal(evidence?.toVersion, 1);
  assert.equal(evidence?.performedBy, "oncall");
  // After rollback, the head version is v3 (monotonic), but its value
  // is the known-good v1 value.
  assert.equal(sm.get("api_key"), "good_value");
  const versions = sm.listVersions("api_key");
  assert.equal(versions.length, 3);
  assert.equal(versions[2]?.value, "good_value");
  assert.match(versions[2]?.actor ?? "", /rollback-to-v1/);
});

test("SecretManager returns undefined when getting a missing name", () => {
  const sm = new SecretManager();
  assert.equal(sm.get("does_not_exist"), undefined);
});

test("HostedRuntime defaults to operational and accepts requests", () => {
  const runtime = new HostedRuntime();
  assert.equal(runtime.isPaused(), false);
  const req = runtime.issueRequest({ toolName: "crm_create_contact", callerId: "alice" });
  assert.equal(req.outcome, "success");
});

test("HostedRuntime kill switch: pause blocks all new requests, resume re-enables", () => {
  const runtime = new HostedRuntime({ now: fixedNow() });
  const pauseEvent = runtime.pause("oncall", "drill: testing kill switch");
  assert.equal(pauseEvent.action, "pause");
  assert.equal(runtime.isPaused(), true);
  const blocked = runtime.issueRequest({ toolName: "crm_create_contact", callerId: "alice" });
  assert.equal(blocked.outcome, "rejected_paused");
  assert.match(blocked.detail, /paused/);
  const resume = runtime.resume("oncall", "drill complete");
  assert.equal(resume.action, "resume");
  assert.ok(resume.drillDurationMs !== undefined);
  assert.equal(runtime.isPaused(), false);
  const afterResume = runtime.issueRequest({ toolName: "crm_create_contact", callerId: "alice" });
  assert.equal(afterResume.outcome, "success");
});

test("HostedRuntime kill switch drill duration is recorded and non-negative", () => {
  let nowMs = 0;
  const runtime = new HostedRuntime({ now: () => new Date(nowMs) });
  runtime.pause("oncall", "drill");
  nowMs = 3500; // 3.5s elapsed
  const resume = runtime.resume("oncall", "complete");
  assert.equal(resume.drillDurationMs, 3500);
});

test("HostedRuntime rejects requests with disallowed network targets via policy", () => {
  const policy = new NetworkPolicy(new Set(), fixedNow());
  const runtime = new HostedRuntime({ now: fixedNow(), networkPolicy: policy });
  const allowed = runtime.issueRequest({
    toolName: "fetch_url",
    callerId: "alice",
    target: "https://example.com/",
  });
  assert.equal(allowed.outcome, "success");
  const blocked = runtime.issueRequest({
    toolName: "fetch_url",
    callerId: "alice",
    target: "http://10.0.0.1/admin",
  });
  assert.equal(blocked.outcome, "rejected_policy");
  assert.match(blocked.detail, /private/);
});

test("HostedRuntime snapshot reports all audit counters and policy version", () => {
  const policy = new NetworkPolicy(new Set(), fixedNow());
  const runtime = new HostedRuntime({ now: fixedNow(), networkPolicy: policy });
  runtime.issueRequest({ toolName: "t1", callerId: "alice" });
  // Operational request with disallowed target -> rejected by policy
  runtime.issueRequest({ toolName: "t2-policy", callerId: "alice", target: "http://10.0.0.1/" });
  runtime.pause("oncall", "drill");
  // Paused requests are rejected as paused regardless of target
  runtime.issueRequest({ toolName: "t3", callerId: "alice" });
  runtime.issueRequest({ toolName: "t4", callerId: "alice", target: "https://example.com/" });
  runtime.resume("oncall", "drill complete");
  const snap = runtime.snapshot();
  assert.equal(snap.status, "operational");
  assert.equal(snap.issuedRequestCount, 4);
  assert.equal(snap.rejectedWhilePaused, 2);
  assert.equal(snap.rejectedByPolicy, 1);
  assert.equal(snap.killSwitchEventCount, 2);
  assert.equal(snap.networkPolicyVersion, 1);
});

test("HostedRuntime rollback evidence is recorded and retrievable", () => {
  const sm = new SecretManager(fixedNow(), makeFixedId());
  const runtime = new HostedRuntime({ now: fixedNow(), secretManager: sm });
  sm.set("api_key", "good", "alice");
  sm.set("api_key", "compromised", "bob");
  const evidence = runtime.rollbackSecret("api_key", 1, "oncall");
  assert.ok(evidence);
  const stored = runtime.getRollbackEvidence();
  assert.equal(stored.length, 1);
  assert.equal(stored[0]?.resource, "api_key");
  assert.equal(stored[0]?.fromVersion, 2);
  assert.equal(stored[0]?.toVersion, 1);
});

test("HostedRuntime kill switch event log captures both actions in order", () => {
  const runtime = new HostedRuntime({ now: fixedNow() });
  runtime.pause("alice", "incident: suspicious token usage");
  runtime.resume("alice", "false alarm");
  runtime.pause("bob", "second drill");
  const events = runtime.getKillSwitchEvents();
  assert.equal(events.length, 3);
  assert.equal(events[0]?.action, "pause");
  assert.equal(events[0]?.reason, "incident: suspicious token usage");
  assert.equal(events[1]?.action, "resume");
  assert.equal(events[2]?.actor, "bob");
});
