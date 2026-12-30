/**
 * @jest-environment node
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));

const runNpm = (args, cwd = root, extraEnv = {}) => new Promise((resolve) => {
  // spawn, not spawnSync: the mock registry lives in this process, and a
  // synchronous npm publish would block the event loop that has to answer it.
  const child = spawn('npm', args, {
    cwd,
    env: { ...process.env, ...extraEnv },
  });
  let stdout = '';
  let stderr = '';

  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  child.on('close', (status) => {
    resolve({
      status: status ?? 1,
      output: `${stdout}${stderr}`,
    });
  });
});

const startMockRegistry = async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ method: req.method, url: req.url });

    if (req.method === 'GET' || req.method === 'HEAD') {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"error":"not_found"}');
      return;
    }

    // Tests must never upload a tarball, even to this local mock.
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end('{"error":"publish_disabled_in_tests"}');
  });

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise((resolve, reject) => {
      server.closeAllConnections?.();
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
};

const registryEnv = (registryUrl) => ({
  npm_config_registry: registryUrl,
  'npm_config_@bootsmonday:registry': registryUrl,
});

const writeRequests = (registry) => registry.requests.filter((request) => (
  request.method !== 'GET' && request.method !== 'HEAD'
));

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

  test('npm publish --workspaces --dry-run skips Vue and still packs core and React', async () => {
    const registry = await startMockRegistry();

    try {
      const result = await runNpm([
        'publish',
        '--workspaces',
        '--include-workspace-root',
        '--dry-run',
        '--ignore-scripts',
      ], root, registryEnv(registry.url));

      expect(result.status === 0 ? 'ok' : result.output).toBe('ok');
      expect(result.output).toMatch(/Skipping workspace @bootsmonday\/corncob-design-language-vue, marked as private/);
      expect(result.output).toMatch(/\+ @bootsmonday\/corncob-design-language@/);
      expect(result.output).toMatch(/\+ @bootsmonday\/corncob-design-language-react@/);
      expect(result.output).not.toMatch(/\+ @bootsmonday\/corncob-design-language-vue@/);
      expect(writeRequests(registry)).toEqual([]);
    } finally {
      await registry.close();
    }
  });

  test('a publish attempt of the Vue package is refused', async () => {
    const registry = await startMockRegistry();
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'corncob-vue-private-'));
    const vueCopy = path.join(tempRoot, 'vue');

    try {
      fs.cpSync(path.join(root, 'packages/vue'), vueCopy, { recursive: true });
      const result = await runNpm(
        ['publish', '--ignore-scripts'],
        vueCopy,
        {
          ...registryEnv(registry.url),
          [`npm_config_${registry.url.replace(/^http:/, '')}/:_authToken`]: 'not-a-real-token',
        },
      );

      expect(result.status === 0 ? result.output : 'refused').toBe('refused');
      expect(result.output).toMatch(/EPRIVATE|marked as private/);
      expect(result.output).not.toMatch(/\+ @bootsmonday\/corncob-design-language-vue@/);
      expect(writeRequests(registry)).toEqual([]);
    } finally {
      await registry.close();
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
