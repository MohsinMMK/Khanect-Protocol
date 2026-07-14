import { createHash } from "node:crypto";
import canonicalize from "canonicalize";
import {
  WEBSITE_READINESS_REPORT_RECORD_KIND,
  WEBSITE_READINESS_SCHEMA_VERSION,
  type WebsiteReadinessReportPayload,
} from "../domain.js";
import { WebsiteReadinessValidationError, fail } from "../errors.js";
import { validateWebsiteReadinessReportPayload } from "../validation.js";

const DOMAIN = `${WEBSITE_READINESS_REPORT_RECORD_KIND}\u0000${WEBSITE_READINESS_SCHEMA_VERSION}\u0000`;

export function canonicalizeReportPayload(value: unknown): string {
  try {
    const report = validateWebsiteReadinessReportPayload(value);
    const result = canonicalize(report);
    if (typeof result !== "string") fail("invalid_type", "$");
    return result;
  } catch (error) {
    if (error instanceof WebsiteReadinessValidationError) throw error;
    fail("invalid_type", "$");
  }
}

export function reportDigest(payload: WebsiteReadinessReportPayload): string {
  const digest = createHash("sha256")
    .update(DOMAIN, "utf8")
    .update(canonicalizeReportPayload(payload), "utf8")
    .digest("hex");
  return `sha256:${digest}`;
}
