import https, { type RequestOptions } from "node:https";
import tls from "node:tls";
import { WebsiteReadinessValidationError, fail } from "../../errors.js";
import { assertM42GloballyReachable } from "./ip-policy.js";
import { acquireM42RateForTest } from "./rate.js";
import {
  M42_LIMITS,
  assertM42FixtureRuntimeForTest,
  assertM42NoAmbientOverrides,
  assertM42RuntimeAuthorized,
} from "./policy.js";
import type { M42RuntimeEnvironment } from "./types.js";
import type {
  M42FixtureTransportExecution,
  M42MonotonicClock,
  M42RawResponse,
  M42TransportAdapter,
  M42TransportBudget,
  M42TransportRequest,
  M42TransportStage,
  M42TransientResponse,
} from "./transport-types.js";

const encoder = new TextEncoder();
const STAGES: Record<M42TransportStage, number> = {
  rate: M42_LIMITS.rateAcquireMs,
  dns: M42_LIMITS.dnsDeadlineMs,
  tcp: M42_LIMITS.tcpDeadlineMs,
  tls: M42_LIMITS.tlsDeadlineMs,
  headers: M42_LIMITS.headersDeadlineMs,
  body_idle: M42_LIMITS.bodyIdleDeadlineMs,
  body_complete: M42_LIMITS.bodyCompleteDeadlineMs,
  termination: M42_LIMITS.terminationDeadlineMs,
};

export function createM42TransportBudget(clock: M42MonotonicClock): M42TransportBudget {
  const startedAtMs = clock.nowMs();
  if (!Number.isSafeInteger(startedAtMs) || startedAtMs < 0) fail("invalid_value", "$.clock");
  const remaining = () => startedAtMs + M42_LIMITS.totalDeadlineMs - clock.nowMs();
  return Object.freeze({
    startedAtMs,
    stageDeadline: (stage: M42TransportStage) => Math.min(STAGES[stage], remaining()),
    assert: (stage: M42TransportStage) => {
      if (remaining() <= 0 || Math.min(STAGES[stage], remaining()) <= 0)
        fail("limit_exceeded", `$.deadline.${stage}`);
    },
  });
}

export function m42TlsOptions(hostname: string): Readonly<Record<string, unknown>> {
  return Object.freeze({
    rejectUnauthorized: true,
    minVersion: "TLSv1.2",
    servername: hostname,
    agent: false,
    keepAlive: false,
  });
}

function headerBytes(value: string): number {
  return encoder.encode(value).byteLength;
}
function validateHeaders(raw: readonly string[]): Readonly<Record<string, readonly string[]>> {
  if (!Array.isArray(raw) || raw.length % 2 !== 0 || raw.length / 2 > M42_LIMITS.responseHeaders)
    fail("invalid_value", "$.response.headers");
  let total = 0;
  const result: Record<string, string[]> = Object.create(null);
  for (let index = 0; index < raw.length; index += 2) {
    const name = raw[index];
    const value = raw[index + 1];
    if (
      typeof name !== "string" ||
      typeof value !== "string" ||
      headerBytes(name) > M42_LIMITS.responseHeaderNameBytes ||
      headerBytes(value) > M42_LIMITS.responseHeaderValueBytes
    )
      fail("limit_exceeded", "$.response.headers");
    total += headerBytes(name) + headerBytes(value) + 4;
    if (total > M42_LIMITS.responseHeaderBytes) fail("limit_exceeded", "$.response.headers");
    (result[name.toLowerCase()] ??= []).push(value);
  }
  if (total + 2 > M42_LIMITS.responseHeaderBytes) fail("limit_exceeded", "$.response.headers");
  const encoding = result["content-encoding"];
  if (encoding && (encoding.length !== 1 || encoding[0] !== "identity"))
    fail("invalid_value", "$.response.content_encoding");
  delete result["set-cookie"];
  const length = result["content-length"];
  if (
    length &&
    (length.length !== 1 ||
      !/^(0|[1-9][0-9]*)$/.test(length[0]!) ||
      Number(length[0]) > Number.MAX_SAFE_INTEGER)
  )
    fail("invalid_value", "$.response.content_length");
  return Object.freeze(
    Object.fromEntries(Object.entries(result).map(([key, value]) => [key, Object.freeze(value)])),
  );
}

function bodyLimit(kind: M42TransportRequest["bodyKind"]): number {
  return kind === "html" ? M42_LIMITS.htmlWireBodyBytes : M42_LIMITS.robotsWireBodyBytes;
}

export async function consumeM42TransportResponse(
  response: M42RawResponse,
  bodyKind: M42TransportRequest["bodyKind"],
  clock: M42MonotonicClock,
  budget: M42TransportBudget,
): Promise<M42TransientResponse> {
  const limit = bodyLimit(bodyKind);
  let headers: Readonly<Record<string, readonly string[]>>;
  try {
    headers = validateHeaders(response.rawHeaders);
    const declared = headers["content-length"]?.[0];
    if (declared && Number(declared) > limit) fail("limit_exceeded", "$.response.content_length");
  } catch (error) {
    response.abort();
    throw error;
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const completeBy = clock.nowMs() + budget.stageDeadline("body_complete");
  let idleAt = clock.nowMs();
  try {
    for await (const chunk of response.chunks) {
      if (!(chunk instanceof Uint8Array)) fail("invalid_type", "$.response.body");
      if (clock.nowMs() > completeBy || clock.nowMs() - idleAt > budget.stageDeadline("body_idle"))
        fail("limit_exceeded", "$.deadline.body");
      idleAt = clock.nowMs();
      size += chunk.byteLength;
      if (size > limit) fail("limit_exceeded", "$.response.body");
      chunks.push(chunk);
    }
  } catch (error) {
    response.abort();
    throw error;
  }
  try {
    budget.assert("body_complete");
  } catch (error) {
    response.abort();
    throw error;
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return Object.freeze({ statusCode: response.statusCode, headers, body });
}

export async function requestM42FixtureTransport(
  execution: M42FixtureTransportExecution,
  request: M42TransportRequest,
): Promise<M42TransientResponse> {
  assertM42FixtureRuntimeForTest(execution.runtime);
  if (!execution.adapter || typeof execution.adapter.request !== "function")
    fail("invalid_type", "$.transport.adapter");
  const release = acquireM42RateForTest(`https://${request.hostname}`, execution.clock);
  try {
    const budget = createM42TransportBudget(execution.clock);
    budget.assert("headers");
    try {
      const response = await execution.adapter.request(request, m42TlsOptions(request.hostname));
      return await consumeM42TransportResponse(response, request.bodyKind, execution.clock, budget);
    } catch {
      fail("invalid_value", "$.transport");
    }
  } finally {
    release();
  }
}

/** Production direct Node adapter. Runtime profile gate rejects before this path can open DNS/socket. */
export function createM42NodeHttpsAdapter(environment: M42RuntimeEnvironment): M42TransportAdapter {
  assertM42RuntimeAuthorized(environment);
  assertM42NoAmbientOverrides(process.env, process.execArgv);
  return Object.freeze({
    request(request: M42TransportRequest) {
      assertM42NoAmbientOverrides(process.env, process.execArgv);
      return new Promise<M42RawResponse>((resolve, reject) => {
        if (request.hostname !== request.pinned.hostname) {
          reject(new Error("invalid target binding"));
          return;
        }
        const address = request.pinned.addresses[0];
        if (!address) {
          reject(new Error("no pinned address"));
          return;
        }
        const parsed = assertM42GloballyReachable(address);
        const options: RequestOptions = {
          protocol: "https:",
          hostname: request.hostname,
          path: request.pathAndQuery,
          method: "GET",
          headers: {
            Host: request.hostname,
            "User-Agent": "KhanectWebsiteReadiness/0.1 (+https://khanect.com/verifier)",
            Accept: "text/html,application/xhtml+xml",
            "Accept-Encoding": "identity",
            Connection: "close",
          },
          lookup: (_host, _opts, callback) => callback(null, parsed.normalized, parsed.family),
          rejectUnauthorized: true,
          minVersion: "TLSv1.2",
          servername: request.hostname,
          agent: false,
          maxHeaderSize: M42_LIMITS.responseHeaderBytes,
        };
        const client = https.request(options, (incoming) => {
          const socket = incoming.socket as tls.TLSSocket;
          const remote = socket.remoteAddress;
          const port = socket.remotePort;
          try {
            if (
              !remote ||
              port !== 443 ||
              !request.pinned.addresses.some(
                (candidate: string) =>
                  assertM42GloballyReachable(candidate).key ===
                  assertM42GloballyReachable(remote).key,
              )
            )
              throw new Error("pinned peer mismatch");
          } catch {
            incoming.destroy();
            reject(new WebsiteReadinessValidationError("invalid_value", "$.transport.peer"));
            return;
          }
          resolve(
            Object.freeze({
              statusCode: incoming.statusCode ?? 0,
              rawHeaders: Object.freeze([...incoming.rawHeaders]),
              chunks: incoming,
              abort: () => incoming.destroy(),
            }),
          );
        });
        client.once("error", () =>
          reject(new WebsiteReadinessValidationError("invalid_value", "$.transport")),
        );
        client.end();
      });
    },
  });
}
