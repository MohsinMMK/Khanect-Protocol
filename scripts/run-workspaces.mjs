#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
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

const workspaces = workspaceDirs.map((dir) => {
  const packageJsonPath = join(dir, 'package.json');
  const packageJson = existsSync(packageJsonPath)
    ? JSON.parse(readFileSync(packageJsonPath, 'utf8'))
    : {};
  return { dir, packageJson };
});

const workspaceByName = new Map(
  workspaces
    .filter((workspace) => typeof workspace.packageJson.name === 'string')
    .map((workspace) => [workspace.packageJson.name, workspace]),
);

const visitState = new Map();
const sortedWorkspaces = [];

function visit(workspace) {
  const state = visitState.get(workspace.dir);
  if (state === 'visiting') {
    console.error(`Workspace dependency cycle involving ${workspace.dir}`);
    process.exit(1);
  }
  if (state === 'visited') {
    return;
  }

  visitState.set(workspace.dir, 'visiting');
  const dependencies = {
    ...workspace.packageJson.dependencies,
    ...workspace.packageJson.devDependencies,
    ...workspace.packageJson.peerDependencies,
  };
  for (const dependencyName of Object.keys(dependencies)) {
    const dependencyWorkspace = workspaceByName.get(dependencyName);
    if (dependencyWorkspace) {
      visit(dependencyWorkspace);
    }
  }
  visitState.set(workspace.dir, 'visited');
  sortedWorkspaces.push(workspace);
}

for (const workspace of workspaces) {
  visit(workspace);
}

for (const { dir } of sortedWorkspaces) {
  const result = spawnSync('pnpm', ['--dir', dir, 'run', script], { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
