#!/usr/bin/env node
/**
 * Keep React (and Vue) wrapper peer ranges aligned with the workspace core version.
 * Vue is private and unpublished, but it remains a workspace wrapper and is still synced.
 *
 * Policy: wrapper packages always require the current plain JS core version.
 * The published range is `^<core version>` with prerelease suffixes stripped.
 *
 * Usage:
 *   node scripts/sync-wrapper-core-peers.mjs          # write package.json + lockfile
 *   node scripts/sync-wrapper-core-peers.mjs --check  # fail if ranges drift
 *   node scripts/sync-wrapper-core-peers.mjs --root <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE_PACKAGE = '@bootsmonday/corncob-design-language';
// Vue stays in this list even though packages/vue is private. Private only
// blocks npm publish; the unpublished stub is still a workspace package, and
// docs plus the release workflows still expect its core peer range to match.
const WRAPPER_MANIFESTS = [
  'packages/react/package.json',
  'packages/vue/package.json',
];
const OTHER_CORE_REF_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'];

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const rootFlagIndex = args.indexOf('--root');
const repoRoot = rootFlagIndex >= 0
  ? path.resolve(args[rootFlagIndex + 1] || '')
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (rootFlagIndex >= 0 && !args[rootFlagIndex + 1]) {
  console.error('Usage: node scripts/sync-wrapper-core-peers.mjs [--check] [--root <dir>]');
  process.exit(1);
}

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

for (const relativePath of WRAPPER_MANIFESTS) {
  const manifest = readJson(relativePath);
  const peerRange = manifest.peerDependencies?.[CORE_PACKAGE];
  let manifestChanged = false;

  if (peerRange !== expectedRange) {
    mismatches.push(
      peerRange
        ? `${relativePath} peerDependencies.${CORE_PACKAGE} is ${peerRange}, expected ${expectedRange}`
        : `${relativePath} peerDependencies.${CORE_PACKAGE} is missing, expected ${expectedRange}`,
    );

    if (!checkOnly) {
      manifest.peerDependencies = {
        ...manifest.peerDependencies,
        [CORE_PACKAGE]: expectedRange,
      };
      manifestChanged = true;
    }
  }

  for (const field of OTHER_CORE_REF_FIELDS) {
    const range = manifest[field]?.[CORE_PACKAGE];
    if (typeof range !== 'string' || range === expectedRange) {
      continue;
    }

    mismatches.push(`${relativePath} ${field}.${CORE_PACKAGE} is ${range}, expected ${expectedRange}`);
    if (!checkOnly) {
      manifest[field][CORE_PACKAGE] = expectedRange;
      manifestChanged = true;
    }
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
} else {
  console.log(`Wrapper core peer ranges already matched ${expectedRange}.`);
}
