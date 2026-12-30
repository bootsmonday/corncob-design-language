const { spawn } = require('child_process');
const fs = require('fs/promises');
const http = require('http');
const os = require('os');
const path = require('path');
const { runAxe, summarizeViolations } = require('./run-axe');

const fixturesDir = path.join(__dirname, 'fixtures');
const cliPath = path.join(__dirname, 'axe-tests.js');

const listen = (server) => new Promise((resolve, reject) => {
  server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  server.on('error', reject);
});

const closeServer = (server) => new Promise((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()));
});

const serveDirectory = (directory) => http.createServer(async (req, res) => {
  const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const fileName = path.basename(requestPath);
  const filePath = path.join(directory, fileName);

  try {
    const body = await fs.readFile(filePath);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

const copyFixtures = async (names) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'axe-fixtures-'));
  await Promise.all(names.map((name) => fs.copyFile(
    path.join(fixturesDir, name),
    path.join(directory, name),
  )));
  return directory;
};

const runCli = (env) => new Promise((resolve) => {
  const child = spawn(process.execPath, [cliPath], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  child.on('close', (code) => {
    resolve({ code, stdout, stderr });
  });
});

describe('axe runner page errors', () => {
  jest.setTimeout(60000);

  test('summarizeViolations reports page errors and axe violations', () => {
    const failures = summarizeViolations([
      {
        browser: 'chromium',
        stickerSheet: 'page-error.html',
        error: 'Uncaught page error: stickersheet boom',
        results: { violations: [] },
      },
      {
        browser: 'chromium',
        stickerSheet: 'clean.html',
        results: {
          violations: [{
            id: 'button-name',
            help: 'Buttons must have discernible text',
            nodes: [{ target: ['button'] }],
          }],
        },
      },
    ]);

    expect(failures).toEqual([
      'chromium page-error.html: Uncaught page error: stickersheet boom',
      'chromium clean.html: button-name (Buttons must have discernible text) [button]',
    ]);
  });

  test('a clean fixture page passes and a throwing fixture fails the run', async () => {
    const cleanDir = await copyFixtures(['clean.html']);
    const brokenDir = await copyFixtures(['page-error.html']);
    const cleanServer = serveDirectory(cleanDir);
    const brokenServer = serveDirectory(brokenDir);
    const cleanPort = await listen(cleanServer);
    const brokenPort = await listen(brokenServer);
    const cleanResults = await fs.mkdtemp(path.join(os.tmpdir(), 'axe-results-clean-'));
    const brokenResults = await fs.mkdtemp(path.join(os.tmpdir(), 'axe-results-broken-'));

    try {
      const cleanRun = await runAxe({
        stickersheetsDir: cleanDir,
        stickersheetsUrl: `http://127.0.0.1:${cleanPort}`,
        resultsDir: cleanResults,
        browsers: ['chromium'],
        log: { log() {}, error() {} },
      });
      expect(cleanRun.failures).toEqual([]);
      expect(cleanRun.results).toHaveLength(1);
      expect(cleanRun.results[0].error).toBeUndefined();

      const brokenRun = await runAxe({
        stickersheetsDir: brokenDir,
        stickersheetsUrl: `http://127.0.0.1:${brokenPort}`,
        resultsDir: brokenResults,
        browsers: ['chromium'],
        log: { log() {}, error() {} },
      });
      expect(brokenRun.failures.length).toBeGreaterThan(0);
      expect(brokenRun.failures.join('\n')).toMatch(/Uncaught page error: stickersheet boom/);
      expect(brokenRun.results[0].error).toMatch(/stickersheet boom/);

      const cleanCli = await runCli({
        AXE_BROWSERS: 'chromium',
        AXE_STICKERSHEETS_DIR: cleanDir,
        AXE_STICKERSHEETS_URL: `http://127.0.0.1:${cleanPort}`,
        AXE_RESULTS_DIR: cleanResults,
      });
      expect(cleanCli.code).toBe(0);
      expect(cleanCli.stdout).toMatch(/Accessibility checks passed/);

      const brokenCli = await runCli({
        AXE_BROWSERS: 'chromium',
        AXE_STICKERSHEETS_DIR: brokenDir,
        AXE_STICKERSHEETS_URL: `http://127.0.0.1:${brokenPort}`,
        AXE_RESULTS_DIR: brokenResults,
      });
      expect(brokenCli.code).not.toBe(0);
      expect(`${brokenCli.stdout}\n${brokenCli.stderr}`).toMatch(/stickersheet boom/);
    } finally {
      await closeServer(cleanServer);
      await closeServer(brokenServer);
    }
  });

  test('a page error does not leak into the next stickersheet on a reused page', async () => {
    const leakDir = await copyFixtures(['leak-error.html', 'leak-clean.html']);
    const server = serveDirectory(leakDir);
    const port = await listen(server);
    const resultsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'axe-results-leak-'));

    try {
      const run = await runAxe({
        stickersheetsDir: leakDir,
        stickersheetsUrl: `http://127.0.0.1:${port}`,
        resultsDir,
        browsers: ['chromium'],
        log: { log() {}, error() {} },
      });

      const bySheet = Object.fromEntries(run.results.map((entry) => [entry.stickerSheet, entry]));
      expect(bySheet['leak-error.html'].error).toMatch(/leak boom/);
      expect(bySheet['leak-clean.html'].error).toBeUndefined();
      expect(run.failures.some((failure) => failure.includes('leak-clean.html'))).toBe(false);
      expect(run.failures.some((failure) => failure.includes('leak-error.html'))).toBe(true);
    } finally {
      await closeServer(server);
    }
  });

  test('console errors alone do not fail a stickersheet', async () => {
    const consoleDir = await copyFixtures(['console-error.html']);
    const server = serveDirectory(consoleDir);
    const port = await listen(server);
    const resultsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'axe-results-console-'));

    try {
      const run = await runAxe({
        stickersheetsDir: consoleDir,
        stickersheetsUrl: `http://127.0.0.1:${port}`,
        resultsDir,
        browsers: ['chromium'],
        log: { log() {}, error() {} },
      });

      expect(run.failures).toEqual([]);
      expect(run.results[0].error).toBeUndefined();
    } finally {
      await closeServer(server);
    }
  });
});
