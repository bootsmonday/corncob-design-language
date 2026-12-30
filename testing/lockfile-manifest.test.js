import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

const COMPARED_FIELDS = [
  'name',
  'version',
  'license',
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];

const MAP_FIELDS = new Set([
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
]);

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

const clone = (value) => JSON.parse(JSON.stringify(value));

const isEmptyMap = (value) => (
  value == null
  || (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)
);

const normalizeField = (field, value) => {
  if (MAP_FIELDS.has(field)) {
    if (isEmptyMap(value)) return {};
    return Object.fromEntries(
      Object.entries(value).sort(([left], [right]) => left.localeCompare(right)),
    );
  }

  return value ?? null;
};

const formatValue = (value) => (value === undefined ? 'undefined' : JSON.stringify(value));

const workspaceLabel = (lockPath) => (lockPath === '' ? 'root package' : lockPath);

const resolveWorkspacePaths = (rootDir, workspaces = []) => {
  const resolved = [];

  for (const workspace of workspaces) {
    if (!workspace.includes('*')) {
      resolved.push(workspace);
      continue;
    }

    if (workspace.endsWith('/*') && workspace.indexOf('*') === workspace.length - 1) {
      const parent = workspace.slice(0, -2);
      const parentDir = path.join(rootDir, parent);
      if (!fs.existsSync(parentDir)) {
        throw new Error(`workspace glob ${workspace} does not match an existing directory`);
      }

      for (const entry of fs.readdirSync(parentDir, { withFileTypes: true })) {
        if (entry.isDirectory() && fs.existsSync(path.join(parentDir, entry.name, 'package.json'))) {
          resolved.push(path.posix.join(parent, entry.name));
        }
      }
      continue;
    }

    throw new Error(`unsupported workspace pattern: ${workspace}`);
  }

  return resolved;
};

export const loadRepoLockfileState = (rootDir = root) => {
  const rootManifest = readJson(path.join(rootDir, 'package.json'));
  const lockfile = readJson(path.join(rootDir, 'package-lock.json'));
  const manifestsByLockPath = { '': rootManifest };

  for (const workspace of resolveWorkspacePaths(rootDir, rootManifest.workspaces || [])) {
    manifestsByLockPath[workspace] = readJson(path.join(rootDir, workspace, 'package.json'));
  }

  return { rootManifest, lockfile, manifestsByLockPath };
};

export const collectLockfileManifestDrift = ({ manifestsByLockPath, lockfile }) => {
  const drift = [];

  if (!lockfile || typeof lockfile !== 'object' || !lockfile.packages) {
    return ['lockfile is missing a packages map'];
  }

  for (const [lockPath, manifest] of Object.entries(manifestsByLockPath)) {
    const label = workspaceLabel(lockPath);
    const entry = lockfile.packages[lockPath];

    if (!entry) {
      drift.push(`${label}: lockfile is missing packages[${JSON.stringify(lockPath)}]`);
      continue;
    }

    if (entry.link) {
      drift.push(`${label}: lockfile entry is a link, expected a workspace package record`);
      continue;
    }

    for (const field of COMPARED_FIELDS) {
      const manifestValue = normalizeField(field, manifest[field]);
      const lockValue = normalizeField(field, entry[field]);

      if (JSON.stringify(manifestValue) === JSON.stringify(lockValue)) continue;

      if (!MAP_FIELDS.has(field)) {
        drift.push(
          `${label} ${field}: lockfile has ${formatValue(entry[field])}, manifest has ${formatValue(manifest[field])}`,
        );
        continue;
      }

      const keys = new Set([...Object.keys(manifestValue), ...Object.keys(lockValue)]);
      for (const key of [...keys].sort()) {
        if (manifestValue[key] !== lockValue[key]) {
          drift.push(
            `${label} ${field}.${key}: lockfile has ${formatValue(lockValue[key])}, manifest has ${formatValue(manifestValue[key])}`,
          );
        }
      }
    }
  }

  return drift;
};

describe('lockfile workspace manifests', () => {
  test('root and workspace lockfile entries match their package.json fields', () => {
    const { lockfile, manifestsByLockPath } = loadRepoLockfileState();
    const drift = collectLockfileManifestDrift({ manifestsByLockPath, lockfile });

    // Vue stays in this list: private packages remain workspaces, and the
    // lockfile still has to match packages/vue/package.json.
    expect(Object.keys(manifestsByLockPath).sort()).toEqual(['', 'packages/react', 'packages/vue']);
    expect(drift).toEqual([]);
    // npm does not copy `private` into this workspace lockfile entry. The
    // publish guard lives on packages/vue/package.json; this check still
    // requires the Vue workspace lockfile entry to exist and match.
    expect(manifestsByLockPath['packages/vue'].private).toBe(true);
  });

  test('fails when an in-memory lockfile has a mismatched React peer range', () => {
    const { lockfile, manifestsByLockPath } = loadRepoLockfileState();
    const mutated = clone(lockfile);
    mutated.packages['packages/react'].peerDependencies.react = '^19.2.4';
    mutated.packages['packages/react'].peerDependencies['react-dom'] = '^19.2.4';

    const drift = collectLockfileManifestDrift({
      manifestsByLockPath,
      lockfile: mutated,
    });

    expect(drift).toEqual([
      'packages/react peerDependencies.react: lockfile has "^19.2.4", manifest has "^19.0.0"',
      'packages/react peerDependencies.react-dom: lockfile has "^19.2.4", manifest has "^19.0.0"',
    ]);
  });

  test('fails when a workspace lockfile entry is missing, linked, or has a drifted license', () => {
    const { lockfile, manifestsByLockPath } = loadRepoLockfileState();

    const missing = clone(lockfile);
    delete missing.packages['packages/vue'];
    expect(collectLockfileManifestDrift({ manifestsByLockPath, lockfile: missing })).toEqual([
      'packages/vue: lockfile is missing packages["packages/vue"]',
    ]);

    const linked = clone(lockfile);
    linked.packages['packages/react'] = { resolved: 'packages/react', link: true };
    expect(collectLockfileManifestDrift({ manifestsByLockPath, lockfile: linked })).toEqual([
      'packages/react: lockfile entry is a link, expected a workspace package record',
    ]);

    const licensed = clone(lockfile);
    licensed.packages[''].license = 'MIT';
    expect(collectLockfileManifestDrift({ manifestsByLockPath, lockfile: licensed })).toEqual([
      'root package license: lockfile has "MIT", manifest has "BSL-1.0"',
    ]);
  });

  test('fails when dependency maps drift and treats a missing map as empty', () => {
    const manifestsByLockPath = {
      '': {
        name: 'fixture-root',
        version: '1.0.0',
        license: 'BSL-1.0',
        optionalDependencies: { fsevents: '^2.3.3' },
      },
    };
    const matchingLockfile = {
      packages: {
        '': {
          name: 'fixture-root',
          version: '1.0.0',
          license: 'BSL-1.0',
          optionalDependencies: { fsevents: '^2.3.3' },
        },
      },
    };

    expect(collectLockfileManifestDrift({
      manifestsByLockPath,
      lockfile: matchingLockfile,
    })).toEqual([]);

    const extraDep = clone(matchingLockfile);
    extraDep.packages[''].devDependencies = { eslint: '^10.17.0' };
    expect(collectLockfileManifestDrift({
      manifestsByLockPath,
      lockfile: extraDep,
    })).toEqual([
      'root package devDependencies.eslint: lockfile has "^10.17.0", manifest has undefined',
    ]);

    const missingOptional = clone(matchingLockfile);
    delete missingOptional.packages[''].optionalDependencies;
    expect(collectLockfileManifestDrift({
      manifestsByLockPath,
      lockfile: missingOptional,
    })).toEqual([
      'root package optionalDependencies.fsevents: lockfile has undefined, manifest has "^2.3.3"',
    ]);
  });
});
