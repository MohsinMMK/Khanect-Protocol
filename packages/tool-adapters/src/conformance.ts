import { executeTrustedAdapter } from "./runtime.js";
import type { ExecuteAdapterInput } from "./types.js";

export const ADAPTER_CONFORMANCE_CHECK_IDS = [
  "trust_approved",
  "first_execution_completed",
  "second_execution_completed",
  "deterministic_output_digest",
  "no_raw_stderr",
] as const;

export interface AdapterConformanceCheck {
  check_id: (typeof ADAPTER_CONFORMANCE_CHECK_IDS)[number];
  passed: boolean;
  reason_code: string;
}

export interface AdapterConformanceResult {
  passed: boolean;
  checks: readonly AdapterConformanceCheck[];
}

export async function runAdapterConformance(
  input: ExecuteAdapterInput,
): Promise<AdapterConformanceResult> {
  const first = await executeTrustedAdapter(input);
  const second = await executeTrustedAdapter(input);
  const checks: AdapterConformanceCheck[] = [
    {
      check_id: "trust_approved",
      passed: first.trust.status === "approved" && second.trust.status === "approved",
      reason_code: first.trust.reason_code,
    },
    {
      check_id: "first_execution_completed",
      passed: first.status === "completed",
      reason_code: first.reason_code,
    },
    {
      check_id: "second_execution_completed",
      passed: second.status === "completed",
      reason_code: second.reason_code,
    },
    {
      check_id: "deterministic_output_digest",
      passed:
        first.output_digest !== null &&
        second.output_digest !== null &&
        first.output_digest === second.output_digest,
      reason_code:
        first.output_digest === second.output_digest
          ? "adapter_output_deterministic"
          : "adapter_output_nondeterministic",
    },
    {
      check_id: "no_raw_stderr",
      passed: !("stderr" in first) && !("stderr" in second),
      reason_code: "adapter_raw_stderr_not_exposed",
    },
  ];
  return deepFreeze({ passed: checks.every((check) => check.passed), checks });
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
