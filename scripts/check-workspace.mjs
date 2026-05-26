#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const requiredRootFiles = ['package.json', 'pnpm-workspace.yaml', 'tsconfig.base.json'];
const requiredScripts = ['lint', 'test', 'build', 'typecheck'];
const requiredWorkspaceFiles = ['package.json', 'tsconfig.json', 'src/index.ts', 'src/index.test.ts', 'README.md'];
const roots = ['apps', 'packages'];
const errors = [];

for (const file of requiredRootFiles) {
  if (!existsSync(file)) errors.push(`Missing root file: ${file}`);
}

const rootPackage = JSON.parse(readFileSync('package.json', 'utf8'));
for (const script of requiredScripts) {
  if (!rootPackage.scripts?.[script]) errors.push(`Missing root script: ${script}`);
}

for (const root of roots) {
  if (!existsSync(root)) {
    errors.push(`Missing workspace root: ${root}`);
    continue;
  }
  for (const name of readdirSync(root)) {
    const dir = join(root, name);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of requiredWorkspaceFiles) {
      if (!existsSync(join(dir, file))) errors.push(`Missing ${file} in ${dir}`);
    }
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    for (const script of requiredScripts) {
      if (!pkg.scripts?.[script]) errors.push(`Missing ${script} script in ${dir}`);
    }
    const source = readFileSync(join(dir, 'src/index.ts'), 'utf8');
    if (/process\.env\.(?!KHANECT_MOCK_MODE)/.test(source)) {
      errors.push(`Unsafe direct environment access in ${dir}`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log(`Workspace check passed for ${roots.join(', ')}`);
