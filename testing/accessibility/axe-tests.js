const path = require('path');
const { parseBrowsers, runAxe } = require('./run-axe');

const PORT = process.env.PORT || '5173';

(async () => {
  const browsers = parseBrowsers(process.env.AXE_BROWSERS);
  const { failures } = await runAxe({
    stickersheetsDir: process.env.AXE_STICKERSHEETS_DIR
      || path.resolve(__dirname, '..', '..', 'stickersheets'),
    stickersheetsUrl: process.env.AXE_STICKERSHEETS_URL
      || `http://localhost:${PORT}/stickersheets`,
    resultsDir: process.env.AXE_RESULTS_DIR
      || path.join(__dirname, 'results'),
    browsers,
  });

  if (failures.length > 0) {
    console.error(`Accessibility checks failed (${failures.length}):`);
    failures.forEach((failure) => console.error(`- ${failure}`));
    process.exit(1);
  }

  console.log(`Accessibility checks passed in ${browsers.join(', ')}.`);
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
