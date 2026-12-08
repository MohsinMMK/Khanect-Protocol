import type { M42FixtureRuntimeHandle, M42PinnedResolution } from "./types.js";

export type M42TransportStage =
  | "rate"
  | "dns"
  | "tcp"
  | "tls"
  | "headers"
  | "body_idle"
  | "body_complete"
  | "termination";

export interface M42MonotonicClock {
  nowMs(): number;
}
export interface M42TransportBudget {
  readonly startedAtMs: number;
  stageDeadline(stage: M42TransportStage): number;
  assert(stage: M42TransportStage): void;
}
export interface M42TransportRequest {
  readonly hostname: string;
  readonly pathAndQuery: string;
  readonly pinned: M42PinnedResolution;
  readonly bodyKind: "html" | "robots";
}
export interface M42RawResponse {
  readonly statusCode: number;
  readonly rawHeaders: readonly string[];
  readonly chunks: AsyncIterable<Uint8Array>;
  abort(): void;
}
/** Fixture-only injected adapter. Production adapter never accepts caller options. */
export interface M42TransportAdapter {
  request(
    request: M42TransportRequest,
    options: Readonly<Record<string, unknown>>,
  ): Promise<M42RawResponse>;
}
export interface M42FixtureTransportExecution {
  readonly runtime: M42FixtureRuntimeHandle;
  readonly adapter: M42TransportAdapter;
  readonly clock: M42MonotonicClock;
}
export interface M42TransientResponse {
  readonly statusCode: number;
  readonly headers: Readonly<Record<string, readonly string[]>>;
  readonly body: Uint8Array;
}
