import { createM42FixtureRuntimeForTest } from "./policy.js";
import type {
  M42DnsPrimitiveResult,
  M42FixtureExecution,
  M42Resolver,
  M42RuntimeEnvironment,
  M42ValidatedRuntimeProfile,
} from "./types.js";

export const M42_FIXTURE_RUNTIME: M42RuntimeEnvironment = Object.freeze({
  nodeVersion: "24.18.0",
  platform: "linux",
  osVersion: "24.04",
  kernelRelease: "6.8.0",
  libcVersion: "2.39",
  architecture: "arm64",
});

export const M42_FIXTURE_PROFILE: M42ValidatedRuntimeProfile = Object.freeze({
  nodeVersion: "24.18.0",
  platform: "linux",
  osVersion: "24.04",
  kernelRelease: "6.8.0",
  libcVersion: "2.39",
  architecture: "arm64",
  validationDate: "2026-07-16",
  evidenceDigest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
});

export function dnsResult(
  state: M42DnsPrimitiveResult["state"] = "answers",
  answers: readonly string[] = ["8.8.8.8"],
): M42DnsPrimitiveResult {
  return Object.freeze({
    state,
    answers: Object.freeze(state === "answers" ? [...answers] : []),
  });
}

export function scriptedResolver(
  cname: readonly M42DnsPrimitiveResult[],
  a: readonly M42DnsPrimitiveResult[],
  aaaa: readonly M42DnsPrimitiveResult[],
): M42Resolver {
  let cnameIndex = 0;
  let aIndex = 0;
  let aaaaIndex = 0;
  const next = (items: readonly M42DnsPrimitiveResult[], index: number): M42DnsPrimitiveResult => {
    const result = items[index];
    if (!result) throw new Error("fixture exhausted");
    return result;
  };
  return Object.freeze({
    async resolveCname(): Promise<M42DnsPrimitiveResult> {
      return next(cname, cnameIndex++);
    },
    async resolveA(): Promise<M42DnsPrimitiveResult> {
      return next(a, aIndex++);
    },
    async resolveAAAA(): Promise<M42DnsPrimitiveResult> {
      return next(aaaa, aaaaIndex++);
    },
  });
}

/** Fixture injection bundle deliberately has no OS DNS or socket implementation. */
export function fixtureExecution(
  resolver: M42Resolver,
  budget?: { consumeResolver(): void },
): M42FixtureExecution {
  return Object.freeze({
    runtime: createM42FixtureRuntimeForTest(),
    resolver,
    connector: Object.freeze({ fixtureOnly: true }),
    clock: Object.freeze({ nowMs: () => 0 }),
    budget: budget ?? Object.freeze({ consumeResolver: () => undefined }),
  });
}
