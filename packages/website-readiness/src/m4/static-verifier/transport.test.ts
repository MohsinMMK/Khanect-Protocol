import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { WebsiteReadinessValidationError } from "../../errors.js";
import { createM42FixtureRuntimeForTest } from "./policy.js";
import {
  consumeM42TransportResponse,
  createM42TransportBudget,
  m42TlsOptions,
  requestM42FixtureTransport,
} from "./transport.js";
import type { M42RawResponse } from "./transport-types.js";

function rejected(run: () => unknown, path: string): void {
  assert.throws(
    run,
    (error: unknown) => error instanceof WebsiteReadinessValidationError && error.path === path,
  );
}
function clock(values: number[] = [0]): { nowMs(): number } {
  let index = 0;
  return { nowMs: () => values[Math.min(index++, values.length - 1)]! };
}
async function* chunks(...values: string[]): AsyncIterable<Uint8Array> {
  for (const value of values) yield new TextEncoder().encode(value);
}
function response(
  headers: readonly string[],
  body: AsyncIterable<Uint8Array> = chunks("ok"),
): M42RawResponse {
  return { statusCode: 200, rawHeaders: headers, chunks: body, abort: () => undefined };
}

test("M4.2 transport budget uses monotonic total and stage N-1/N/N+1 deadlines", () => {
  const budget = createM42TransportBudget(clock([0, 29_999, 30_000, 30_001]));
  assert.equal(budget.stageDeadline("headers"), 1);
  rejected(() => budget.assert("headers"), "$.deadline.headers");
  rejected(() => budget.assert("headers"), "$.deadline.headers");
});

test("M4.2 transport TLS options and fixture gate are closed", async () => {
  assert.deepEqual(m42TlsOptions("example.com"), {
    rejectUnauthorized: true,
    minVersion: "TLSv1.2",
    servername: "example.com",
    agent: false,
    keepAlive: false,
  });
  let calls = 0;
  const execution = {
    runtime: createM42FixtureRuntimeForTest(),
    clock: clock(),
    adapter: {
      async request() {
        calls++;
        return response(["content-type", "text/html", "content-encoding", "identity"]);
      },
    },
  };
  const result = await requestM42FixtureTransport(execution, {
    hostname: "example.com",
    pathAndQuery: "/",
    pinned: { hostname: "example.com", addresses: ["8.8.8.8"] },
    bodyKind: "robots",
  });
  assert.equal(calls, 1);
  assert.equal(new TextDecoder().decode(result.body), "ok");
  const hostile = {
    ...execution,
    adapter: {
      async request() {
        throw new Error("m42-secret-canary");
      },
    },
  };
  await assert.rejects(
    () =>
      requestM42FixtureTransport(hostile, {
        hostname: "canary.example",
        pathAndQuery: "/",
        pinned: { hostname: "canary.example", addresses: ["8.8.8.8"] },
        bodyKind: "robots",
      }),
    (error: unknown) =>
      error instanceof WebsiteReadinessValidationError && !error.message.includes("canary"),
  );
});

test("M4.2 transport rejects header count, encoding, declared length, body overflow, and aborts", async () => {
  await assert.rejects(
    () =>
      consumeM42TransportResponse(
        response(["content-encoding", "gzip"]),
        "robots",
        clock(),
        createM42TransportBudget(clock()),
      ),
    WebsiteReadinessValidationError,
  );
  let aborted = 0;
  const oversized = {
    ...response(["content-length", "512001"]),
    abort: () => {
      aborted++;
    },
  };
  await assert.rejects(
    () =>
      consumeM42TransportResponse(oversized, "robots", clock(), createM42TransportBudget(clock())),
    WebsiteReadinessValidationError,
  );
  assert.equal(aborted, 1);
  const many = Array.from({ length: 101 }, (_, index) => [`x${index}`, "v"]).flat();
  await assert.rejects(
    () =>
      consumeM42TransportResponse(
        response(many),
        "robots",
        clock(),
        createM42TransportBudget(clock()),
      ),
    WebsiteReadinessValidationError,
  );
});
