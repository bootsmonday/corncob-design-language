const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  checkPagesForHydrationErrors,
  closeServer,
  collectIslandPages,
  isHydrationMessage,
  listen,
  serveDirectory,
} = require('./docs-hydration.js');

const writeFixtureSite = async ({ clientText }) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-hydration-'));
  const build = spawnSync(process.execPath, [
    path.resolve('testing/build-hydration-fixture.mjs'),
    directory,
    clientText,
  ], { encoding: 'utf8' });

  if (build.status !== 0) {
    throw new Error(build.stderr || build.stdout || 'Failed to build hydration fixture');
  }

  fs.writeFileSync(
    path.join(directory, 'index.html'),
    `<!doctype html>
<html lang="en">
  <body>
    <div id="root"><p>server</p></div>
    <script type="module" src="./hydrate.js"></script>
  </body>
</html>
`,
  );

  return directory;
};

describe('docs hydration checker', () => {
  jest.setTimeout(60000);

  test('recognizes React hydration console messages', () => {
    expect(isHydrationMessage('Minified React error #418; visit https://react.dev/errors/418')).toBe(true);
    expect(isHydrationMessage('Minified React error #423')).toBe(true);
    expect(isHydrationMessage('Minified React error #425')).toBe(true);
    expect(isHydrationMessage("Hydration failed because the server rendered HTML didn't match the client.")).toBe(true);
    expect(isHydrationMessage('A tree hydrated but some attributes of the server rendered HTML did not match the client properties.')).toBe(true);
    expect(isHydrationMessage('Corncob docs: client:load island did not report hydration: /src/components/react/api/BadgesExample.jsx')).toBe(true);
    expect(isHydrationMessage('Warning: something unrelated')).toBe(false);
  });

  test('collects only built pages that contain a React island', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-island-pages-'));
    fs.mkdirSync(path.join(directory, 'plain'), { recursive: true });
    fs.mkdirSync(path.join(directory, 'island'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'plain', 'index.html'), '<html><body>No island</body></html>');
    fs.writeFileSync(path.join(directory, 'island', 'index.html'), '<html><body><astro-island client="load"></astro-island></body></html>');

    expect(collectIslandPages(directory)).toEqual(['/island/']);
  });

  test('fails when no island pages are present', async () => {
    await expect(checkPagesForHydrationErrors({
      baseUrl: 'http://127.0.0.1:9',
      pages: [],
    })).rejects.toThrow('No docs pages with React islands were found.');
  });

  test('a matching fixture hydrates cleanly and a mismatched fixture fails', async () => {
    const cleanDir = await writeFixtureSite({ clientText: 'server' });
    const brokenDir = await writeFixtureSite({ clientText: 'client' });
    const cleanServer = serveDirectory(cleanDir);
    const brokenServer = serveDirectory(brokenDir);
    const cleanPort = await listen(cleanServer);
    const brokenPort = await listen(brokenServer);

    try {
      const cleanFailures = await checkPagesForHydrationErrors({
        baseUrl: `http://127.0.0.1:${cleanPort}`,
        pages: ['/'],
      });
      expect(cleanFailures).toEqual([]);

      const brokenFailures = await checkPagesForHydrationErrors({
        baseUrl: `http://127.0.0.1:${brokenPort}`,
        pages: ['/'],
      });
      expect(brokenFailures).toHaveLength(1);
      expect(brokenFailures[0].pagePath).toBe('/');
      expect(brokenFailures[0].messages.some(isHydrationMessage)).toBe(true);
    } finally {
      await closeServer(cleanServer);
      await closeServer(brokenServer);
    }
  });

  test('a missing hydration signal warning fails the check', async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-hydration-warning-'));
    fs.writeFileSync(
      path.join(directory, 'index.html'),
      `<!doctype html>
<html lang="en">
  <body>
    <script>
      console.warn('Corncob docs: client:load island did not report hydration: BareExample.jsx');
    </script>
  </body>
</html>
`,
    );
    const server = serveDirectory(directory);
    const port = await listen(server);

    try {
      const failures = await checkPagesForHydrationErrors({
        baseUrl: `http://127.0.0.1:${port}`,
        pages: ['/'],
      });
      expect(failures).toHaveLength(1);
      expect(failures[0].messages.some(isHydrationMessage)).toBe(true);
    } finally {
      await closeServer(server);
    }
  });
});
