const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const HYDRATION_PATTERN = /Minified React error #(418|423|425)|Hydration failed|did not match|didn't match|A tree hydrated but some attributes|client:load island did not report hydration/i;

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

async function checkPagesForHydrationErrors({ baseUrl, pages, browser } = {}) {
  if (!pages || pages.length === 0) {
    throw new Error('No docs pages with React islands were found.');
  }

  const launchedBrowser = browser || await chromium.launch();
  const failures = [];

  try {
    for (const pagePath of pages) {
      const page = await launchedBrowser.newPage();
      const messages = [];

      page.on('console', (msg) => {
        messages.push(msg.text());
      });
      page.on('pageerror', (error) => {
        messages.push(String(error));
      });

      await page.goto(new URL(pagePath, baseUrl).href, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(400);

      const hydrationMessages = messages.filter(isHydrationMessage);
      if (hydrationMessages.length > 0) {
        failures.push({
          pagePath,
          messages: hydrationMessages,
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

async function checkDocsHydration({ docsDist, log = console } = {}) {
  const dist = docsDist || path.resolve('docs/dist');
  if (!fs.existsSync(dist)) {
    throw new Error(`Docs build output not found at ${dist}. Run npm run docs:build first.`);
  }

  const pages = collectIslandPages(dist);
  const server = serveDirectory(dist);
  const port = await listen(server);

  try {
    log.log(`Checking ${pages.length} docs pages with React islands...`);
    const failures = await checkPagesForHydrationErrors({
      baseUrl: `http://127.0.0.1:${port}`,
      pages,
    });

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
    await closeServer(server);
  }
}

module.exports = {
  checkDocsHydration,
  checkPagesForHydrationErrors,
  closeServer,
  collectIslandPages,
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
