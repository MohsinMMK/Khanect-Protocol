export const HOSTED_RUNTIME_DESCRIPTOR = {
  name: "@khanect/hosted-runtime",
  summary: "hosted MCP runtime with kill switch, network policy, and secret manager",
  layer: "runtime app",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof HOSTED_RUNTIME_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return HOSTED_RUNTIME_DESCRIPTOR;
}

export {
  HostedRuntime,
  NetworkPolicy,
  SecretManager,
  type HostedRuntimeOptions,
  type HostedRuntimeSnapshot,
  type IssuedRequest,
  type KillSwitchEvent,
  type NetworkPolicyDecision,
  type RollbackEvidence,
  type SecretVersion,
} from "./isolation.js";
