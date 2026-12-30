#!/usr/bin/env node
/**
 * Keep React (and Vue) wrapper peer ranges aligned with the workspace core version.
 *
 * Policy: wrapper packages always require the current plain JS core version.
 * The published range is `^<core version>` with prerelease suffixes stripped.
 *
 * Usage:
 *   node scripts/sync-wrapper-core-peers.mjs          # write package.json + lockfile
 *   node scripts/sync-wrapper-core-peers.mjs --check  # fail if ranges drift
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE_PACKAGE = '@bootsmonday/corncob-design-language';
const WRAPPER_MANIFESTS = [
  'packages/react/package.json',
  'packages/vue/package.json',
];
const CORE_REF_FIELDS = ['peerDependencies', 'dependencies', 'devDependencies', 'optionalDependencies'];

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');

const readJson = (relativePath) => JSON.parse(readFileSync(path.join(repoRoot, relativePath), 'utf8'));

const writeJson = (relativePath, value) => {
  writeFileSync(path.join(repoRoot, relativePath), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
};

const coreVersion = String(readJson('package.json').version || '').split('-')[0];
if (!/^\d+\.\d+\.\d+$/.test(coreVersion)) {
  console.error(`Core package.json version must be x.y.z, got ${JSON.stringify(coreVersion)}`);
  process.exit(1);
}

const expectedRange = `^${coreVersion}`;
const mismatches = [];
let wroteManifest = false;

const currentCoreRefs = (manifest) => {
  const refs = [];
  for (const field of CORE_REF_FIELDS) {
    const range = manifest[field]?.[CORE_PACKAGE];
    if (typeof range === 'string') {
      refs.push({ field, range });
    }
  }
  return refs;
};

for (const relativePath of WRAPPER_MANIFESTS) {
  const manifest = readJson(relativePath);
  const refs = currentCoreRefs(manifest);

  if (refs.length === 0) {
    mismatches.push(`${relativePath} does not declare ${CORE_PACKAGE}`);
    continue;
  }

  let manifestChanged = false;
  for (const { field, range } of refs) {
    if (range !== expectedRange) {
      mismatches.push(`${relativePath} ${field}.${CORE_PACKAGE} is ${range}, expected ${expectedRange}`);
      if (!checkOnly) {
        manifest[field][CORE_PACKAGE] = expectedRange;
        manifestChanged = true;
      }
    }
  }

  if (!checkOnly && manifest.peerDependencies?.[CORE_PACKAGE] !== expectedRange) {
    manifest.peerDependencies = {
      ...manifest.peerDependencies,
      [CORE_PACKAGE]: expectedRange,
    };
    manifestChanged = true;
  }

  if (manifestChanged) {
    writeJson(relativePath, manifest);
    wroteManifest = true;
  }
}

if (checkOnly) {
  if (mismatches.length > 0) {
    console.error('Wrapper packages must require the current core version:');
    for (const mismatch of mismatches) {
      console.error(`- ${mismatch}`);
    }
    console.error('Run: npm run wrappers:sync-core');
    process.exit(1);
  }

  console.log(`Wrapper core peer ranges match ${expectedRange}.`);
  process.exit(0);
}

if (wroteManifest) {
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts'], {
    cwd: repoRoot,
    stdio: 'inherit',
  });
  console.log(`Synced wrapper core peer ranges to ${expectedRange}.`);
} else if (mismatches.length > 0) {
  console.error('Wrapper packages must require the current core version:');
  for (const mismatch of mismatches) {
    console.error(`- ${mismatch}`);
  }
  process.exit(1);
} else {
  console.log(`Wrapper core peer ranges already matched ${expectedRange}.`);
}
