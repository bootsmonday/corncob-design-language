import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
const corePackage = '@bootsmonday/corncob-design-language';
const scriptPath = path.join(root, 'scripts/sync-wrapper-core-peers.mjs');

const readJson = (relativePath, base = root) => JSON.parse(fs.readFileSync(path.join(base, relativePath), 'utf8'));

const writeJson = (base, relativePath, value) => {
  const destination = path.join(base, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
};

const runSync = (args, cwd = root) => execFileSync(process.execPath, [scriptPath, ...args], {
  cwd,
  encoding: 'utf8',
});

const runSyncAllowFailure = (args, cwd = root) => {
  try {
    return { status: 0, output: runSync(args, cwd) };
  } catch (error) {
    return {
      status: error.status ?? 1,
      output: `${error.stdout || ''}${error.stderr || ''}`,
    };
  }
};

const makeFixtureRoot = () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'corncob-wrapper-peer-'));
  writeJson(fixtureRoot, 'package.json', { name: 'fixture-root', version: '0.6.0' });
  writeJson(fixtureRoot, 'packages/react/package.json', {
    name: '@bootsmonday/corncob-design-language-react',
    peerDependencies: {
      [corePackage]: '^0.6.0',
      react: '^19.0.0',
    },
  });
  writeJson(fixtureRoot, 'packages/vue/package.json', {
    name: '@bootsmonday/corncob-design-language-vue',
    peerDependencies: {
      [corePackage]: '^0.6.0',
      vue: '^3.5.0',
    },
  });
  fs.writeFileSync(path.join(fixtureRoot, 'package-lock.json'), `${JSON.stringify({
    name: 'fixture-root',
    lockfileVersion: 3,
    packages: { '': { name: 'fixture-root', version: '0.6.0' } },
  }, null, 2)}\n`);
  return fixtureRoot;
};

describe('wrapper core version policy', () => {
  test('React and Vue require the current core package version', () => {
    const coreVersion = String(readJson('package.json').version).split('-')[0];
    const expectedRange = `^${coreVersion}`;

    expect(readJson('packages/react/package.json').peerDependencies.react).toBe('^19.0.0');
    expect(readJson('packages/react/package.json').peerDependencies['react-dom']).toBe('^19.0.0');
    // Vue is private, but it is still a workspace wrapper, so the same core
    // peer policy applies.
    expect(readJson('packages/vue/package.json').private).toBe(true);

    for (const relativePath of ['packages/react/package.json', 'packages/vue/package.json']) {
      const manifest = readJson(relativePath);
      expect(manifest.peerDependencies[corePackage]).toBe(expectedRange);

      for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
        if (manifest[field]?.[corePackage]) {
          expect(manifest[field][corePackage]).toBe(expectedRange);
        }
      }
    }
  });

  test('the sync check script accepts the current workspace manifests', () => {
    const output = runSync(['--check']);
    expect(output).toMatch(/Wrapper core peer ranges match/);
  });

  test('wrapper packages ship the same BSL-1.0 license as core', () => {
    const rootLicense = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');

    expect(readJson('packages/react/package.json').license).toBe('BSL-1.0');
    expect(readJson('packages/vue/package.json').license).toBe('BSL-1.0');
    expect(fs.readFileSync(path.join(root, 'packages/react/LICENSE'), 'utf8')).toBe(rootLicense);
    expect(fs.readFileSync(path.join(root, 'packages/vue/LICENSE'), 'utf8')).toBe(rootLicense);
  });

  test('--check fails when the peer is missing even if another field has the right range', () => {
    const fixtureRoot = makeFixtureRoot();

    try {
      writeJson(fixtureRoot, 'packages/react/package.json', {
        name: '@bootsmonday/corncob-design-language-react',
        dependencies: {
          [corePackage]: '^0.6.0',
        },
        peerDependencies: {
          react: '^19.0.0',
        },
      });

      const result = runSyncAllowFailure(['--check', '--root', fixtureRoot], fixtureRoot);
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/peerDependencies\.@bootsmonday\/corncob-design-language is missing/);
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  test('--check fails when the private Vue package peer range drifts', () => {
    const fixtureRoot = makeFixtureRoot();

    try {
      writeJson(fixtureRoot, 'packages/vue/package.json', {
        name: '@bootsmonday/corncob-design-language-vue',
        private: true,
        peerDependencies: {
          [corePackage]: '^0.5.0',
          vue: '^3.5.0',
        },
      });

      const result = runSyncAllowFailure(['--check', '--root', fixtureRoot], fixtureRoot);
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/packages\/vue\/package.json peerDependencies\.@bootsmonday\/corncob-design-language is \^0\.5\.0/);
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  test('--check fails when the peer range is wrong even if another field has the right range', () => {
    const fixtureRoot = makeFixtureRoot();

    try {
      writeJson(fixtureRoot, 'packages/react/package.json', {
        name: '@bootsmonday/corncob-design-language-react',
        dependencies: {
          [corePackage]: '^0.6.0',
        },
        peerDependencies: {
          [corePackage]: '^0.5.0',
          react: '^19.0.0',
        },
      });

      const result = runSyncAllowFailure(['--check', '--root', fixtureRoot], fixtureRoot);
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/peerDependencies\.@bootsmonday\/corncob-design-language is \^0\.5\.0/);
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  test('write mode adds a missing peer when no core references exist', () => {
    const fixtureRoot = makeFixtureRoot();

    try {
      writeJson(fixtureRoot, 'packages/react/package.json', {
        name: '@bootsmonday/corncob-design-language-react',
        peerDependencies: {
          react: '^19.0.0',
        },
      });

      const output = runSync(['--root', fixtureRoot], fixtureRoot);
      expect(output).toMatch(/Synced wrapper core peer ranges to \^0\.6\.0/);

      const reactManifest = readJson('packages/react/package.json', fixtureRoot);
      expect(reactManifest.peerDependencies[corePackage]).toBe('^0.6.0');
      expect(reactManifest.peerDependencies.react).toBe('^19.0.0');
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});
