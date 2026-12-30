const { AxeBuilder } = require('@axe-core/playwright');
const playwright = require('playwright');
const fs = require('fs/promises');
const path = require('path');

const PORT = process.env.PORT || '5173';
const STICKERSHEETS_URL = `http://localhost:${PORT}/stickersheets`;
const BROWSERS = (process.env.AXE_BROWSERS || 'chromium,firefox,webkit')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

const componentName = (stickerSheet) => stickerSheet
  .replace('.html', '')
  .replace(/-/g, ' ')
  .replace(/\b\w/g, (char) => char.toUpperCase());

const summarizeViolations = (results) => results.flatMap((entry) => {
  if (entry.error) {
    return [`${entry.browser} ${entry.stickerSheet}: ${entry.error}`];
  }

  return (entry.results.violations || []).map((violation) => {
    const nodes = violation.nodes.map((node) => node.target.join(' ')).join(', ');
    return `${entry.browser} ${entry.stickerSheet}: ${violation.id} (${violation.help}) [${nodes}]`;
  });
});

(async () => {
  const stickersheetsDir = path.resolve(__dirname, '..', '..', 'stickersheets');
  const resultsDir = path.join(__dirname, 'results');
  const outputFile = path.join(resultsDir, 'axe-results.json');
  const directoryEntries = await fs.readdir(stickersheetsDir, { withFileTypes: true });
  const stickerSheets = directoryEntries
    .filter((entry) => entry.isFile() && entry.name !== 'index.html')
    .map((entry) => entry.name);

  if (stickerSheets.length === 0) {
    console.error('No stickersheets found to analyze.');
    process.exit(1);
  }

  await fs.mkdir(resultsDir, { recursive: true });

  const results = [];

  for (const browserName of BROWSERS) {
    const browserType = playwright[browserName];
    if (!browserType) {
      console.error(`Unknown Playwright browser: ${browserName}`);
      process.exit(1);
    }

    const browser = await browserType.launch({ headless: true });

    try {
      const context = await browser.newContext();
      const page = await context.newPage();

      for (const stickerSheet of stickerSheets) {
        const pageUrl = `${STICKERSHEETS_URL}/${stickerSheet}`;

        try {
          await page.goto(pageUrl, { waitUntil: 'networkidle' });
          await page.addStyleTag({
            content: 'html, body { background: #ffffff  !important; }',
          });
          const axeResults = await new AxeBuilder({ page }).analyze();
          results.push({
            browser: browserName,
            stickerSheet,
            component: componentName(stickerSheet),
            pageUrl,
            results: axeResults,
          });

          const violationCount = axeResults.violations.length;
          console.log(`Collected axe results for ${stickerSheet} in ${browserName} (${violationCount} violations)`);
        } catch (error) {
          results.push({
            browser: browserName,
            stickerSheet,
            component: componentName(stickerSheet),
            pageUrl,
            error: error.message,
          });
          console.error(`Error analyzing accessibility for ${stickerSheet} in ${browserName}`, error);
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

  await fs.writeFile(outputFile, JSON.stringify(docsResults, null, 2), 'utf8');
  console.log(`Saved Chromium axe results to ${outputFile}`);

  const failures = summarizeViolations(results);
  if (failures.length > 0) {
    console.error(`Accessibility checks failed (${failures.length}):`);
    failures.forEach((failure) => console.error(`- ${failure}`));
    process.exit(1);
  }

  console.log(`Accessibility checks passed in ${BROWSERS.join(', ')}.`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
