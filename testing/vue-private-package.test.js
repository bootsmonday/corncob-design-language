import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));

const runNpm = (args, cwd = root, extraEnv = {}) => {
  const result = spawnSync('npm', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv },
  });

  return {
    status: result.status ?? 1,
    output: `${result.stdout || ''}${result.stderr || ''}`,
  };
};

describe('private Vue workspace package', () => {
  jest.setTimeout(60000);

  test('stays in the workspace and is marked private', () => {
    const rootManifest = readJson('package.json');
    const vueManifest = readJson('packages/vue/package.json');

    expect(rootManifest.workspaces).toEqual(['packages/react', 'packages/vue']);
    expect(vueManifest.private).toBe(true);
    expect(vueManifest.name).toBe('@bootsmonday/corncob-design-language-vue');
    expect(readJson('packages/react/package.json').private).toBeUndefined();
    expect(rootManifest.private).toBeUndefined();
  });

  test('npm publish --workspaces --dry-run skips Vue and still packs core and React', () => {
    const result = runNpm([
      'publish',
      '--workspaces',
      '--include-workspace-root',
      '--dry-run',
      '--ignore-scripts',
    ]);

    expect(result.status).toBe(0);
    expect(result.output).toMatch(/Skipping workspace @bootsmonday\/corncob-design-language-vue, marked as private/);
    expect(result.output).toMatch(/\+ @bootsmonday\/corncob-design-language@/);
    expect(result.output).toMatch(/\+ @bootsmonday\/corncob-design-language-react@/);
    expect(result.output).not.toMatch(/\+ @bootsmonday\/corncob-design-language-vue@/);
  });

  test('a publish attempt of the Vue package is refused', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'corncob-vue-private-'));
    const vueCopy = path.join(tempRoot, 'vue');

    try {
      fs.cpSync(path.join(root, 'packages/vue'), vueCopy, { recursive: true });
      const result = runNpm(
        ['publish', '--ignore-scripts', '--//registry.npmjs.org/:_authToken=not-a-real-token'],
        vueCopy,
      );

      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(/EPRIVATE|marked as private/);
      expect(result.output).not.toMatch(/\+ @bootsmonday\/corncob-design-language-vue@/);
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
