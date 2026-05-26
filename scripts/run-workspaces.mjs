#!/usr/bin/env node
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = process.argv[2];
if (!script) {
  console.error('Usage: node scripts/run-workspaces.mjs <script>');
  process.exit(1);
}

const roots = ['packages', 'apps'];
const workspaceDirs = roots.flatMap((root) => {
  try {
    return readdirSync(root)
      .map((name) => join(root, name))
      .filter((path) => statSync(path).isDirectory());
  } catch (error) {
    return [];
  }
});

for (const dir of workspaceDirs) {
  const result = spawnSync('pnpm', ['--dir', dir, 'run', script], { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
