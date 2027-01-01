const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { checkPage, isHydrationMessage, withRestoredFile } = require('./nextjs-hydration.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function serveDirectory(rootDir) {
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.join(rootDir, relative);
    if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'content-type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
    server.on('error', reject);
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function writeHydrationFixture({ clientText, defineBeforeHydration }) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nextjs-hydration-fixture-'));
  const build = spawnSync(process.execPath, [
    path.resolve('testing/build-hydration-fixture.mjs'),
    directory,
    clientText,
  ], { encoding: 'utf8' });

  if (build.status !== 0) {
    throw new Error(build.stderr || build.stdout || 'Failed to build hydration fixture');
  }

  const earlyDefine = defineBeforeHydration
    ? `<script>customElements.define('corn-toast', class extends HTMLElement {});</script>`
    : '';

  fs.writeFileSync(
    path.join(directory, 'index.html'),
    `<!doctype html>
<html lang="en">
  <body>
    ${earlyDefine}
    <div id="root"><p>server</p></div>
    <script>
      window.__cornNextHydration = {
        definedDuringHydrationRender: null,
        definedAtLayoutEffect: null,
        hydrated: false,
      };
      const tags = ['corn-toast', 'corn-select', 'corn-button-bar', 'corn-tooltip', 'corn-expandable'];
      const defined = () => tags.filter((tag) => Boolean(customElements.get(tag)));
      window.__cornNextHydration.definedDuringHydrationRender = defined();
      window.__cornNextHydration.definedAtLayoutEffect = defined();
    </script>
    <script type="module" src="./hydrate.js"></script>
    <script type="module">
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      window.__cornNextHydration.hydrated = true;
    </script>
  </body>
</html>
`,
  );

  return directory;
}

describe('Next.js hydration checker', () => {
  jest.setTimeout(60000);

  test('recognizes React hydration console messages', () => {
    expect(isHydrationMessage('Minified React error #418; visit https://react.dev/errors/418')).toBe(true);
    expect(isHydrationMessage('Minified React error #423')).toBe(true);
    expect(isHydrationMessage('Minified React error #425')).toBe(true);
    expect(isHydrationMessage("Hydration failed because the server rendered HTML didn't match the client.")).toBe(true);
    expect(isHydrationMessage('A tree hydrated but some attributes of the server rendered HTML did not match the client properties.')).toBe(true);
    expect(isHydrationMessage('Warning: something unrelated')).toBe(false);
  });

  test('a matching fixture hydrates cleanly and a mismatched fixture fails', async () => {
    const cleanDir = await writeHydrationFixture({ clientText: 'server', defineBeforeHydration: false });
    const brokenDir = await writeHydrationFixture({ clientText: 'client', defineBeforeHydration: false });
    const cleanServer = serveDirectory(cleanDir);
    const brokenServer = serveDirectory(brokenDir);
    const cleanPort = await listen(cleanServer);
    const brokenPort = await listen(brokenServer);
    const browser = await chromium.launch();

    try {
      const clean = await checkPage({
        baseUrl: `http://127.0.0.1:${cleanPort}`,
        pagePath: '/',
        browser,
        expectRegistered: false,
      });
      expect(clean.failed).toBe(false);

      const broken = await checkPage({
        baseUrl: `http://127.0.0.1:${brokenPort}`,
        pagePath: '/',
        browser,
        expectRegistered: false,
      });
      expect(broken.failed).toBe(true);
      expect(broken.messages.some(isHydrationMessage)).toBe(true);
    } finally {
      await browser.close();
      await closeServer(cleanServer);
      await closeServer(brokenServer);
    }
  });

  test('fails when a corn-* element is registered before hydration', async () => {
    const directory = await writeHydrationFixture({ clientText: 'server', defineBeforeHydration: true });
    const server = serveDirectory(directory);
    const port = await listen(server);
    const browser = await chromium.launch();

    try {
      const result = await checkPage({
        baseUrl: `http://127.0.0.1:${port}`,
        pagePath: '/',
        browser,
        expectRegistered: false,
      });
      expect(result.failed).toBe(true);
      expect(result.messages.some((message) => (
        message.includes('defined at hydration time') && message.includes('corn-toast')
      ))).toBe(true);
    } finally {
      await browser.close();
      await closeServer(server);
    }
  });
});

describe('fixture lockfile restore', () => {
  function withTempLockfile(setup) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nextjs-hydration-lockfile-'));
    const lockfile = path.join(directory, 'package-lock.json');
    try {
      return setup(lockfile);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }

  test('restores the lockfile byte-for-byte after a successful install rewrite', () => {
    withTempLockfile((lockfile) => {
      const original = Buffer.from('{\n  "lockfileVersion": 3,\n  "integrity": "committed"\n}\n');
      fs.writeFileSync(lockfile, original);

      const result = withRestoredFile(lockfile, () => {
        fs.writeFileSync(lockfile, Buffer.from('{\n  "lockfileVersion": 3,\n  "integrity": "rewritten"\n}\n'));
        return 'installed';
      });

      expect(result).toBe('installed');
      expect(fs.readFileSync(lockfile).equals(original)).toBe(true);
    });
  });

  test('restores the lockfile and rethrows when install fails after rewriting it', () => {
    withTempLockfile((lockfile) => {
      const original = Buffer.from('{\n  "lockfileVersion": 3,\n  "integrity": "committed"\n}\n');
      fs.writeFileSync(lockfile, original);
      const installError = new Error('npm install failed');

      expect(() => {
        withRestoredFile(lockfile, () => {
          fs.writeFileSync(lockfile, Buffer.from('{\n  "lockfileVersion": 3,\n  "integrity": "partial"\n}\n'));
          throw installError;
        });
      }).toThrow(installError);

      expect(fs.readFileSync(lockfile).equals(original)).toBe(true);
    });
  });

  test('removes a lockfile created by install when none existed beforehand', () => {
    withTempLockfile((lockfile) => {
      expect(fs.existsSync(lockfile)).toBe(false);

      withRestoredFile(lockfile, () => {
        fs.writeFileSync(lockfile, Buffer.from('{\n  "lockfileVersion": 3\n}\n'));
      });

      expect(fs.existsSync(lockfile)).toBe(false);
    });
  });
});
