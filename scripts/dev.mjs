#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';

const build = spawnSync('pnpm', ['run', 'build'], { stdio: 'inherit' });
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const children = [
  spawn('pnpm', ['--dir', 'apps/api', 'dev'], { stdio: 'inherit', env: process.env }),
  spawn('pnpm', ['--dir', 'apps/web', 'dev'], { stdio: 'inherit', env: process.env }),
];

let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(exitCode), 250).unref();
}

for (const child of children) {
  child.on('exit', (code, signal) => {
    if (stopping) return;
    console.error(`dev child exited (${signal ?? code ?? 'unknown'}); stopping remaining servers`);
    stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
