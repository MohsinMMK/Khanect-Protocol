export const M42_POLICY_ID = "m42-static-verifier-policy-v1" as const;
export const M42_RUNTIME_PROFILE_MAX_AGE_MS = 300_000 as const;

export interface M42RuntimeEnvironment {
  readonly nodeVersion: string;
  readonly platform: "darwin" | "linux" | string;
  readonly osVersion: string;
  readonly kernelRelease: string;
  readonly libcVersion: string | null;
  readonly architecture: "arm64" | "x64" | string;
}

/** Exact immutable tuple required before any DNS admission. */
export interface M42ValidatedRuntimeProfile {
  readonly nodeVersion: string;
  readonly platform: "darwin" | "linux";
  readonly osVersion: string;
  readonly kernelRelease: string;
  readonly libcVersion: string | null;
  readonly architecture: "arm64" | "x64";
  readonly validationDate: string;
  readonly evidenceDigest: string;
}

/** Transient normalized URL. Query remains transient and is never durable evidence. */
export interface M42SelectedTarget {
  readonly normalizedUrl: string;
  readonly origin: string;
  readonly hostname: string;
  readonly pathAndQuery: string;
}

/** Runtime-only capability; structural typing or serialized values never authorize a request. */
export interface M42AuthorizationHandle {
  readonly __m42_authorization_handle?: never;
}

/** Runtime-only selected target minted by trusted URL admission. */
export interface M42SelectedTargetHandle {
  readonly __m42_selected_target_handle?: never;
}

/** Private fixture capability. Never authorizes production DNS or sockets. */
export interface M42FixtureRuntimeHandle {
  readonly __m42_fixture_runtime_handle?: never;
}

export type M42DnsState = "answers" | "nodata" | "timeout" | "servfail";

export interface M42DnsPrimitiveResult {
  readonly state: M42DnsState;
  readonly answers: readonly string[];
}

/** Injected only. Policy owns CNAME/A/AAAA primitive count; Phase A has no OS DNS. */
export interface M42Resolver {
  resolveCname(hostname: string): Promise<M42DnsPrimitiveResult>;
  resolveA(hostname: string): Promise<M42DnsPrimitiveResult>;
  resolveAAAA(hostname: string): Promise<M42DnsPrimitiveResult>;
}

/** Test-only injection bundle. Connector is deliberately unused until later transport phase. */
export interface M42FixtureExecution {
  readonly runtime: M42FixtureRuntimeHandle;
  readonly resolver: M42Resolver;
  readonly connector: object;
  readonly clock: { nowMs(): number };
  readonly budget: { consumeResolver(): void };
}

export interface M42PinnedResolution {
  readonly hostname: string;
  readonly addresses: readonly string[];
}
