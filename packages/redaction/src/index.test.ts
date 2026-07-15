import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  containsSensitiveKey,
  describeWorkspace,
  redactSensitiveText,
  redactSourcePath,
} from "./index.js";

test("@khanect/redaction exposes mock-safe workspace descriptor", () => {
  const descriptor = describeWorkspace();

  assert.equal(descriptor.name, "@khanect/redaction");
  assert.equal(descriptor.mockSafe, true);
  assert.equal(descriptor.readiness, "ready_local");
});

test("redaction removes bounded secret values and bearer credentials", () => {
  const value = redactSensitiveText(
    "token=raw-secret-canary Authorization: Bearer abc.def password=hunter2",
  );
  assert.doesNotMatch(value, /raw-secret-canary|abc\.def|hunter2/);
  assert.match(value, /\[REDACTED\]/);
  assert.equal(redactSensitiveText("abcdef", 3), "abc");
  assert.equal(redactSensitiveText({}), "[REDACTED]");
});

test("source path redaction removes credential-like segments", () => {
  assert.equal(redactSourcePath("src/.env.secret-canary/value.ts"), "src/[REDACTED]/value.ts");
  assert.equal(redactSourcePath("src\\api-token\\index.ts"), "src/[REDACTED]/index.ts");
  assert.equal(redactSourcePath("bad\0path"), "[REDACTED]");
  assert.equal(containsSensitiveKey("authorization_header"), true);
  assert.equal(containsSensitiveKey("ordinary-path"), false);
});
