const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const HYDRATION_PATTERN = /Minified React error #(418|423|425)|Hydration failed|did not match|didn't match|A tree hydrated but some attributes/i;
const GATE_TAGS = ['corn-toast', 'corn-select', 'corn-button-bar', 'corn-tooltip'];
const DEFAULT_HYDRATE_WAIT_MS = 15000;
const CLIENT_LOAD_ISLAND = 'astro-island[client="load"]';

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function isHydrationMessage(text) {
  return HYDRATION_PATTERN.test(text || '');
}

function findGatedCoreModule(docsDist) {
  const astroDir = path.join(docsDist, '_astro');
  if (!fs.existsSync(astroDir)) {
    return null;
  }

  const match = fs.readdirSync(astroDir).find((name) => (
    name.startsWith('corn-core-gated') && name.endsWith('.js')
  ));
  return match ? `/_astro/${match}` : null;
}

function collectIslandPages(docsDist) {
  const pages = [];

  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.name.endsWith('.html')) {
        continue;
      }
      const html = fs.readFileSync(fullPath, 'utf8');
      if (!html.includes('<astro-island')) {
        continue;
      }
      const relative = path.relative(docsDist, fullPath).split(path.sep).join('/');
      pages.push(`/${relative.replace(/index\.html$/, '')}`);
    }
  };

  walk(docsDist);
  return pages.sort();
}

function resolveRequestPath(rootDir, requestUrl) {
  const pathname = decodeURIComponent((requestUrl || '/').split('?')[0]);
  const relative = pathname.replace(/^\/+/, '');
  const candidates = [];

  if (!relative || pathname.endsWith('/')) {
    candidates.push(path.join(rootDir, relative, 'index.html'));
  } else {
    candidates.push(path.join(rootDir, relative));
    candidates.push(path.join(rootDir, relative, 'index.html'));
    candidates.push(path.join(rootDir, `${relative}.html`));
  }

  return candidates.find((candidate) => {
    const resolved = path.resolve(candidate);
    return resolved.startsWith(path.resolve(rootDir)) && fs.existsSync(resolved) && fs.statSync(resolved).isFile();
  });
}

function serveDirectory(rootDir) {
  return http.createServer((req, res) => {
    const filePath = resolveRequestPath(rootDir, req.url);
    if (!filePath) {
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

function installHydrationGateProbe() {
  const tags = ['corn-toast', 'corn-select', 'corn-button-bar', 'corn-tooltip'];
  window.__cornDocsHydrationGate = [];

  const recordIfDefined = (island) => {
    const defined = tags.filter((tag) => Boolean(customElements.get(tag)));
    if (defined.length === 0) {
      return;
    }
    window.__cornDocsHydrationGate.push({
      island: island.getAttribute('component-url')
        || island.getAttribute('uid')
        || 'unknown client:load island',
      defined,
    });
  };

  document.addEventListener('corn:island-hydrated', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const island = target.closest('astro-island[client="load"]')
      || (target.matches('astro-island[client="load"]') ? target : null);
    if (island) {
      recordIfDefined(island);
    }
  }, true);

  const originalDefine = customElements.define.bind(customElements);
  customElements.define = (name, constructor, options) => {
    if (tags.includes(name)) {
      const pending = [...document.querySelectorAll('astro-island[client="load"]:not([data-corn-hydrated])')];
      for (const island of pending) {
        window.__cornDocsHydrationGate.push({
          island: island.getAttribute('component-url')
            || island.getAttribute('uid')
            || 'unknown client:load island',
          defined: [name],
        });
      }
    }
    return originalDefine(name, constructor, options);
  };
}

async function waitForClientLoadHydration(page, timeoutMs) {
  const pending = () => document.querySelectorAll('astro-island[client="load"]:not([data-corn-hydrated])').length === 0;

  try {
    await page.waitForFunction(pending, undefined, { timeout: timeoutMs });
    return [];
  } catch {
    return page.$$eval(
      `${CLIENT_LOAD_ISLAND}:not([data-corn-hydrated])`,
      (islands) => islands.map((island) => (
        island.getAttribute('component-url')
        || island.getAttribute('uid')
        || 'unknown client:load island'
      )),
    );
  }
}

async function checkPagesForHydrationErrors({
  baseUrl,
  pages,
  browser,
  hydrateTimeoutMs = DEFAULT_HYDRATE_WAIT_MS,
} = {}) {
  if (!pages || pages.length === 0) {
    throw new Error('No docs pages with React islands were found.');
  }

  const launchedBrowser = browser || await chromium.launch();
  const failures = [];

  try {
    for (const pagePath of pages) {
      const page = await launchedBrowser.newPage();
      const messages = [];

      await page.addInitScript(installHydrationGateProbe);

      page.on('console', (msg) => {
        messages.push(msg.text());
      });
      page.on('pageerror', (error) => {
        messages.push(String(error));
      });

      await page.goto(new URL(pagePath, baseUrl).href, { waitUntil: 'networkidle', timeout: 60000 });

      const unhydratedIslands = await waitForClientLoadHydration(page, hydrateTimeoutMs);
      await page.waitForTimeout(400);

      const hydrationMessages = messages.filter(isHydrationMessage);
      const gateViolations = await page.evaluate(() => window.__cornDocsHydrationGate || []);
      const pageMessages = [...hydrationMessages];

      for (const island of unhydratedIslands) {
        pageMessages.push(`client:load island did not hydrate: ${island}`);
      }
      for (const violation of gateViolations) {
        pageMessages.push(
          `corn-* defined before island hydration: ${violation.island} (${violation.defined.join(', ')})`,
        );
      }

      if (pageMessages.length > 0) {
        failures.push({
          pagePath,
          messages: pageMessages,
        });
      }

      await page.close();
    }
  } finally {
    if (!browser) {
      await launchedBrowser.close();
    }
  }

  return failures;
}

async function checkGatedCoreModule({
  baseUrl,
  gatedModulePath,
  browser,
  pendingWaitMs = 250,
} = {}) {
  if (!gatedModulePath) {
    throw new Error('Docs build is missing the gated core module.');
  }

  const launchedBrowser = browser || await chromium.launch();

  try {
    const page = await launchedBrowser.newPage();
    const moduleUrl = new URL(gatedModulePath, baseUrl).href;
    await page.route('**/__corn-gate-check', (route) => {
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html>
<html lang="en">
  <body>
    <script>
      window.__cornDocsCoreReadyPromise = new Promise((resolve) => {
        window.__cornDocsResolveCoreReady = resolve;
      });
      window.__cornGatedLoadError = null;
    </script>
    <script type="module" src="${moduleUrl}" onerror="window.__cornGatedLoadError = 'failed to load gated module'"></script>
  </body>
</html>`,
      });
    });
    await page.goto(new URL('/__corn-gate-check', baseUrl).href, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(pendingWaitMs);

    const definedWhilePending = await page.evaluate((tags) => (
      tags.filter((tag) => Boolean(customElements.get(tag)))
    ), GATE_TAGS);

    await page.evaluate(() => {
      window.__cornDocsResolveCoreReady?.();
    });

    try {
      await page.waitForFunction(
        (tags) => tags.every((tag) => Boolean(customElements.get(tag))),
        GATE_TAGS,
        { timeout: 5000 },
      );
    } catch {
      // The assertions below report a missing definition or load error.
    }

    const result = await page.evaluate((tags) => ({
      definedAfterReady: tags.filter((tag) => Boolean(customElements.get(tag))),
      loadError: window.__cornGatedLoadError,
    }), GATE_TAGS);
    result.definedWhilePending = definedWhilePending;

    await page.close();

    const messages = [];
    if (result.definedWhilePending.length > 0) {
      messages.push(
        `gated core module defined ${result.definedWhilePending.join(', ')} before the hydration gate resolved`,
      );
    }
    if (result.loadError) {
      messages.push(`gated core module failed to load: ${result.loadError}`);
    }
    if (result.definedAfterReady.length === 0) {
      messages.push('gated core module did not define corn-* elements after the hydration gate resolved');
    }

    return messages.length > 0
      ? [{ pagePath: gatedModulePath, messages }]
      : [];
  } finally {
    if (!browser) {
      await launchedBrowser.close();
    }
  }
}

async function checkDocsHydration({ docsDist, log = console } = {}) {
  const dist = docsDist || path.resolve('docs/dist');
  if (!fs.existsSync(dist)) {
    throw new Error(`Docs build output not found at ${dist}. Run npm run docs:build first.`);
  }

  const pages = collectIslandPages(dist);
  const gatedModulePath = findGatedCoreModule(dist);
  const server = serveDirectory(dist);
  const port = await listen(server);
  const browser = await chromium.launch();

  try {
    log.log(`Checking ${pages.length} docs pages with React islands...`);
    const failures = await checkPagesForHydrationErrors({
      baseUrl: `http://127.0.0.1:${port}`,
      pages,
      browser,
    });
    failures.push(...await checkGatedCoreModule({
      baseUrl: `http://127.0.0.1:${port}`,
      gatedModulePath,
      browser,
    }));

    if (failures.length > 0) {
      for (const failure of failures) {
        log.error(`${failure.pagePath}`);
        for (const message of failure.messages) {
          log.error(`  ${message.split('\n')[0]}`);
        }
      }
    } else {
      log.log(`No React hydration errors on ${pages.length} island pages.`);
    }

    return { pages, failures };
  } finally {
    await browser.close();
    await closeServer(server);
  }
}

module.exports = {
  DEFAULT_HYDRATE_WAIT_MS,
  GATE_TAGS,
  checkDocsHydration,
  checkGatedCoreModule,
  checkPagesForHydrationErrors,
  closeServer,
  collectIslandPages,
  findGatedCoreModule,
  isHydrationMessage,
  listen,
  serveDirectory,
};

if (require.main === module) {
  checkDocsHydration()
    .then(({ failures }) => {
      if (failures.length > 0) {
        process.exitCode = 1;
      }
    })
    .catch((error) => {
      console.error(error.message || error);
      process.exitCode = 1;
    });
}
