import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
const corePackage = '@bootsmonday/corncob-design-language';

const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));

describe('wrapper core version policy', () => {
  test('React and Vue require the current core package version', () => {
    const coreVersion = String(readJson('package.json').version).split('-')[0];
    const expectedRange = `^${coreVersion}`;

    expect(readJson('packages/react/package.json').peerDependencies.react).toBe('^19.0.0');
    expect(readJson('packages/react/package.json').peerDependencies['react-dom']).toBe('^19.0.0');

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
    const output = execFileSync(process.execPath, [path.join(root, 'scripts/sync-wrapper-core-peers.mjs'), '--check'], {
      cwd: root,
      encoding: 'utf8',
    });

    expect(output).toMatch(/Wrapper core peer ranges match/);
  });

  test('wrapper packages ship the same BSL-1.0 license as core', () => {
    const rootLicense = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');

    expect(readJson('packages/react/package.json').license).toBe('BSL-1.0');
    expect(readJson('packages/vue/package.json').license).toBe('BSL-1.0');
    expect(fs.readFileSync(path.join(root, 'packages/react/LICENSE'), 'utf8')).toBe(rootLicense);
    expect(fs.readFileSync(path.join(root, 'packages/vue/LICENSE'), 'utf8')).toBe(rootLicense);
  });
});
