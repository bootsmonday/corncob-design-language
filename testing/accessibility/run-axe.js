const { AxeBuilder } = require('@axe-core/playwright');
const playwright = require('playwright');
const fs = require('fs/promises');
const path = require('path');

const DEFAULT_BROWSERS = ['chromium', 'firefox', 'webkit'];

const componentName = (stickerSheet) => stickerSheet
  .replace('.html', '')
  .replace(/-/g, ' ')
  .replace(/\b\w/g, (char) => char.toUpperCase());

const summarizeViolations = (results) => results.flatMap((entry) => {
  const messages = [];

  if (entry.error) {
    messages.push(`${entry.browser} ${entry.stickerSheet}: ${entry.error}`);
  }

  if (entry.results) {
    messages.push(...(entry.results.violations || []).map((violation) => {
      const nodes = violation.nodes.map((node) => node.target.join(' ')).join(', ');
      return `${entry.browser} ${entry.stickerSheet}: ${violation.id} (${violation.help}) [${nodes}]`;
    }));
  }

  return messages;
});

const parseBrowsers = (value) => (value || DEFAULT_BROWSERS.join(','))
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

const pageErrorMessage = (errors) => `Uncaught page error: ${errors.join('; ')}`;

const flushPageErrors = () => new Promise((resolve) => {
  setImmediate(resolve);
});

async function runAxe(options = {}) {
  const stickersheetsDir = options.stickersheetsDir
    || path.resolve(__dirname, '..', '..', 'stickersheets');
  const stickersheetsUrl = options.stickersheetsUrl
    || `http://localhost:${process.env.PORT || '5173'}/stickersheets`;
  const resultsDir = options.resultsDir || path.join(__dirname, 'results');
  const outputFile = options.outputFile || path.join(resultsDir, 'axe-results.json');
  const browsers = options.browsers || parseBrowsers(process.env.AXE_BROWSERS);
  const writeDocsResults = options.writeDocsResults !== false;
  const log = options.log || console;

  const directoryEntries = await fs.readdir(stickersheetsDir, { withFileTypes: true });
  const stickerSheets = directoryEntries
    .filter((entry) => entry.isFile() && entry.name !== 'index.html')
    .map((entry) => entry.name);

  if (stickerSheets.length === 0) {
    throw new Error('No stickersheets found to analyze.');
  }

  await fs.mkdir(resultsDir, { recursive: true });

  const results = [];

  for (const browserName of browsers) {
    const browserType = playwright[browserName];
    if (!browserType) {
      throw new Error(`Unknown Playwright browser: ${browserName}`);
    }

    const browser = await browserType.launch({ headless: true });

    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      const pageErrors = [];

      // Listen once per reused page. Reset the buffer before each sheet so an
      // uncaught error cannot leak into the next stickersheet result.
      page.on('pageerror', (error) => {
        pageErrors.push(error && error.message ? error.message : String(error));
      });

      for (const stickerSheet of stickerSheets) {
        const pageUrl = `${stickersheetsUrl.replace(/\/$/, '')}/${stickerSheet}`;
        pageErrors.length = 0;

        try {
          await page.goto(pageUrl, { waitUntil: 'networkidle' });
          await page.addStyleTag({
            content: 'html, body { background: #ffffff  !important; }',
          });
          const axeResults = await new AxeBuilder({ page }).analyze();
          await flushPageErrors();

          const entry = {
            browser: browserName,
            stickerSheet,
            component: componentName(stickerSheet),
            pageUrl,
            results: axeResults,
          };

          if (pageErrors.length > 0) {
            entry.error = pageErrorMessage(pageErrors);
            log.error(`Page error while analyzing ${stickerSheet} in ${browserName}: ${entry.error}`);
          } else {
            const violationCount = axeResults.violations.length;
            log.log(`Collected axe results for ${stickerSheet} in ${browserName} (${violationCount} violations)`);
          }

          results.push(entry);
        } catch (error) {
          await flushPageErrors();
          const details = [error.message, ...pageErrors].filter(Boolean);
          results.push({
            browser: browserName,
            stickerSheet,
            component: componentName(stickerSheet),
            pageUrl,
            error: details.join('; '),
          });
          log.error(`Error analyzing accessibility for ${stickerSheet} in ${browserName}`, error);
        }
      }

      await context.close();
    } finally {
      await browser.close();
    }
  }

  // Docs import this Chromium-shaped JSON and expect no browser field.
  const docsResults = results
    .filter((entry) => entry.browser === 'chromium')
    .map(({ browser: _browser, ...entry }) => entry);

  if (writeDocsResults) {
    await fs.writeFile(outputFile, JSON.stringify(docsResults, null, 2), 'utf8');
    log.log(`Saved Chromium axe results to ${outputFile}`);
  }

  const failures = summarizeViolations(results);
  return {
    results,
    docsResults,
    failures,
    outputFile,
  };
}

module.exports = {
  DEFAULT_BROWSERS,
  componentName,
  parseBrowsers,
  runAxe,
  summarizeViolations,
};
