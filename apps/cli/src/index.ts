#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { runKhanectCli, type CliResult } from "@khanect/cli-core";

export const CLI_DESCRIPTOR = {
  name: "@khanect/cli",
  summary: "developer CLI",
  layer: "local app",
  readiness: "ready_local",
  mockSafe: true,
} as const;

export type KhanectDescriptor = typeof CLI_DESCRIPTOR;

export function describeWorkspace(): KhanectDescriptor {
  return CLI_DESCRIPTOR;
}

export async function runCli(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
): Promise<CliResult> {
  return runKhanectCli({ argv, env, cwd });
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<void> {
  const result = await runCli(argv);
  if (result.stdout.length > 0) process.stdout.write(result.stdout);
  if (result.stderr.length > 0) process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(invokedPath).href) {
  await main();
}
