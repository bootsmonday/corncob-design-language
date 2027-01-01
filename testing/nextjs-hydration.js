const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(__dirname, 'nextjs-hydration');
const VENDOR_DIR = path.join(FIXTURE_DIR, 'vendor');
const CORE_TARBALL = path.join(VENDOR_DIR, 'corncob-design-language.tgz');
const REACT_TARBALL = path.join(VENDOR_DIR, 'corncob-design-language-react.tgz');
const HYDRATION_PATTERN = /Minified React error #(418|423|425)|Hydration failed|did not match|didn't match|A tree hydrated but some attributes/i;
const GATE_TAGS = ['corn-toast', 'corn-select', 'corn-button-bar', 'corn-tooltip', 'corn-expandable'];
const SSR_MARKERS = ['<corn-select', '<corn-toast', '<corn-button-bar', '<corn-tooltip', '<corn-expandable'];
const DEFAULT_WAIT_MS = 15000;

function isHydrationMessage(text) {
  return HYDRATION_PATTERN.test(text || '');
}

function run(command, args, options = {}) {
  execFileSync(command, args, {
    cwd: options.cwd || ROOT,
    encoding: 'utf8',
    stdio: options.stdio || 'inherit',
    env: { ...process.env, ...options.env },
  });
}

function packJson(cwd, destination) {
  const output = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', destination], {
    cwd,
    encoding: 'utf8',
  });
  const parsed = JSON.parse(output);
  const packed = Array.isArray(parsed) ? parsed[0] : parsed[Object.keys(parsed)[0]];
  return path.join(destination, packed.filename);
}

function ensureBuiltPackages() {
  if (!fs.existsSync(path.join(ROOT, 'dist/corncob-design-language.esm.js'))) {
    run('npm', ['run', 'build']);
  }
  if (!fs.existsSync(path.join(ROOT, 'packages/react/dist/index.js'))) {
    run('npm', ['run', 'build', '-w', '@bootsmonday/corncob-design-language-react']);
  }
}

function packLocalPackages() {
  ensureBuiltPackages();
  fs.mkdirSync(VENDOR_DIR, { recursive: true });

  run(process.execPath, [path.join(ROOT, 'scripts/stage-release-package.mjs')], { stdio: 'pipe' });
  const packedCore = packJson(path.join(ROOT, '.release/npm/package'), VENDOR_DIR);
  fs.renameSync(packedCore, CORE_TARBALL);

  run('npm', ['run', 'build', '-w', '@bootsmonday/corncob-design-language-react'], { stdio: 'pipe' });
  const packedReact = packJson(path.join(ROOT, 'packages/react'), VENDOR_DIR);
  fs.renameSync(packedReact, REACT_TARBALL);
}

function withRestoredFile(filePath, fn) {
  const existed = fs.existsSync(filePath);
  const snapshot = existed ? fs.readFileSync(filePath) : null;

  try {
    return fn();
  } finally {
    if (existed) {
      fs.writeFileSync(filePath, snapshot);
    } else if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

function installFixture() {
  if (!fs.existsSync(CORE_TARBALL) || !fs.existsSync(REACT_TARBALL)) {
    throw new Error('Packed Corncob tarballs are missing. Pack the local packages first.');
  }

  // Packed tarball hashes change with each build, so refresh the fixture
  // install instead of requiring `npm ci` against a committed integrity hash.
  // `npm install` rewrites package-lock.json with those new hashes. Snapshot
  // the committed bytes first and restore them in a finally so a local run
  // leaves the tracked lockfile as it started, whether install succeeds or
  // fails. Restore uses a plain filesystem copy and does not depend on git.
  const lockfile = path.join(FIXTURE_DIR, 'package-lock.json');
  withRestoredFile(lockfile, () => {
    run('npm', ['install', '--no-audit', '--no-fund'], { cwd: FIXTURE_DIR });
  });
}

function buildFixture() {
  run('npx', ['next', 'build'], {
    cwd: FIXTURE_DIR,
    env: { NEXT_TELEMETRY_DISABLED: '1' },
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on('error', reject);
  });
}

function waitForHttp(url, timeoutMs) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const attempt = () => {
      const request = http.get(url, (response) => {
        response.resume();
        if (response.statusCode && response.statusCode < 500) {
          resolve();
          return;
        }
        retry();
      });
      request.on('error', retry);
    };

    const retry = () => {
      if (Date.now() - started > timeoutMs) {
        reject(new Error(`Timed out waiting for ${url}`));
        return;
      }
      setTimeout(attempt, 100);
    };

    attempt();
  });
}

async function startFixtureServer() {
  const port = await getFreePort();
  const nextBin = path.join(FIXTURE_DIR, 'node_modules/next/dist/bin/next');
  const child = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: FIXTURE_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  });

  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk;
  });
  child.stderr.on('data', (chunk) => {
    output += chunk;
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(`${baseUrl}/`, 60000);
  } catch (error) {
    child.kill('SIGTERM');
    throw new Error(`${error.message}\n${output}`, { cause: error });
  }

  return {
    baseUrl,
    async close() {
      if (child.exitCode != null) {
        child.stdout.destroy();
        child.stderr.destroy();
        return;
      }
      child.kill('SIGTERM');
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          resolve();
        }, 5000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      child.stdout.destroy();
      child.stderr.destroy();
    },
  };
}

function installHydrationProbe() {
  const tags = ['corn-toast', 'corn-select', 'corn-button-bar', 'corn-tooltip', 'corn-expandable'];
  window.__cornNextHydration ||= {
    definedDuringHydrationRender: null,
    definedAtLayoutEffect: null,
    hydrated: false,
  };
  window.__cornNextDefineLog = [];

  const originalDefine = customElements.define.bind(customElements);
  customElements.define = (name, constructor, options) => {
    if (tags.includes(name)) {
      window.__cornNextDefineLog.push({
        name,
        hydrated: Boolean(window.__cornNextHydration && window.__cornNextHydration.hydrated),
        definedBeforeProbe: window.__cornNextHydration.definedDuringHydrationRender == null,
      });
    }
    return originalDefine(name, constructor, options);
  };
}

function fetchServerHtml(baseUrl, pagePath) {
  const url = new URL(pagePath, baseUrl);

  return new Promise((resolve, reject) => {
    http.get(url, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        if (!response.statusCode || response.statusCode >= 400) {
          reject(new Error(`Failed to fetch ${pagePath}: ${response.statusCode}`));
          return;
        }
        resolve(Buffer.concat(chunks).toString('utf8'));
      });
    }).on('error', reject);
  });
}

async function checkPage({
  baseUrl,
  pagePath,
  browser,
  waitMs = DEFAULT_WAIT_MS,
  expectRegistered = true,
} = {}) {
  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const hydrationMessages = [];

  await page.addInitScript(installHydrationProbe);

  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error') {
      consoleErrors.push(text);
    }
    if (isHydrationMessage(text)) {
      hydrationMessages.push(text);
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(String(error));
  });

  try {
    const serverHtml = await fetchServerHtml(baseUrl, pagePath);
    await page.goto(new URL(pagePath, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });

    try {
      await page.waitForFunction(() => window.__cornNextHydration && window.__cornNextHydration.hydrated === true, undefined, {
        timeout: waitMs,
      });
    } catch {
      // The assertions below report a missing hydration signal.
    }

    if (expectRegistered) {
      try {
        await page.waitForFunction(
          (tags) => tags.every((tag) => Boolean(customElements.get(tag))),
          GATE_TAGS,
          { timeout: waitMs },
        );
      } catch {
        // The assertions below report missing definitions.
      }
    }

    const snapshot = await page.evaluate((tags) => ({
      probe: window.__cornNextHydration || null,
      defineLog: window.__cornNextDefineLog || [],
      definedAfterWait: tags.filter((tag) => Boolean(customElements.get(tag))),
    }), GATE_TAGS);

    const messages = [];
    const probe = snapshot.probe;

    if (!probe || probe.hydrated !== true) {
      messages.push('page did not report hydration');
    }
    if (probe && Array.isArray(probe.definedDuringHydrationRender) && probe.definedDuringHydrationRender.length > 0) {
      messages.push(
        `corn-* defined at hydration time: ${probe.definedDuringHydrationRender.join(', ')}`,
      );
    }
    if (probe && Array.isArray(probe.definedAtLayoutEffect) && probe.definedAtLayoutEffect.length > 0) {
      messages.push(
        `corn-* defined before post-hydration effects: ${probe.definedAtLayoutEffect.join(', ')}`,
      );
    }

    const earlyDefines = snapshot.defineLog.filter((entry) => !entry.hydrated);
    if (earlyDefines.length > 0) {
      messages.push(
        `corn-* registered before hydration finished: ${earlyDefines.map((entry) => entry.name).join(', ')}`,
      );
    }

    if (expectRegistered) {
      const missing = GATE_TAGS.filter((tag) => !snapshot.definedAfterWait.includes(tag));
      if (missing.length > 0) {
        messages.push(`corn-* still undefined after hydration: ${missing.join(', ')}`);
      }
      for (const marker of SSR_MARKERS) {
        if (!serverHtml.includes(marker)) {
          messages.push(`server HTML is missing ${marker}`);
        }
      }
    }

    for (const text of hydrationMessages) {
      messages.push(text.split('\n')[0]);
    }
    for (const text of consoleErrors) {
      if (!messages.includes(text.split('\n')[0])) {
        messages.push(text.split('\n')[0]);
      }
    }
    for (const text of pageErrors) {
      messages.push(text.split('\n')[0]);
    }

    return {
      pagePath,
      failed: messages.length > 0,
      messages,
      probe,
      definedAfterWait: snapshot.definedAfterWait,
      serverHtml,
    };
  } finally {
    await page.close();
  }
}

function readInstalledReactVersion() {
  const reactPackage = path.join(FIXTURE_DIR, 'node_modules/react/package.json');
  return JSON.parse(fs.readFileSync(reactPackage, 'utf8')).version;
}

async function checkNextjsHydration({ log = console, skipPrepare = false } = {}) {
  if (!skipPrepare) {
    packLocalPackages();
    installFixture();
    buildFixture();
  }

  const reactVersion = readInstalledReactVersion();
  if (!reactVersion.startsWith('19.')) {
    throw new Error(`Fixture React version must be 19.x, found ${reactVersion}`);
  }

  const server = await startFixtureServer();
  const browser = await chromium.launch();

  try {
    log.log(`Checking Next.js hydration with React ${reactVersion} at ${server.baseUrl}`);

    const happy = await checkPage({
      baseUrl: server.baseUrl,
      pagePath: '/',
      browser,
      expectRegistered: true,
    });

    const mismatch = await checkPage({
      baseUrl: server.baseUrl,
      pagePath: '/mismatch',
      browser,
      expectRegistered: false,
    });

    const early = await checkPage({
      baseUrl: server.baseUrl,
      pagePath: '/early-register',
      browser,
      expectRegistered: false,
    });

    const failures = [];

    if (happy.failed) {
      failures.push(happy);
    }

    if (!mismatch.failed || !mismatch.messages.some(isHydrationMessage)) {
      failures.push({
        pagePath: '/mismatch',
        messages: [
          'injected hydration mismatch did not fail the checker',
          ...mismatch.messages,
        ],
      });
    } else {
      log.log('Injected hydration mismatch failed the checker as expected.');
    }

    const earlyDetected = early.messages.some((message) => (
      message.includes('defined at hydration time')
      || message.includes('registered before hydration')
      || message.includes('defined before post-hydration effects')
    ));
    if (!early.failed || !earlyDetected) {
      failures.push({
        pagePath: '/early-register',
        messages: [
          'element registered before hydration did not fail the checker',
          ...early.messages,
        ],
      });
    } else {
      log.log('Early custom-element registration failed the checker as expected.');
    }

    if (failures.length > 0) {
      for (const failure of failures) {
        log.error(failure.pagePath);
        for (const message of failure.messages) {
          log.error(`  ${message}`);
        }
      }
    } else {
      log.log('Next.js React wrappers hydrated cleanly and registered custom elements after hydration.');
    }

    return { happy, mismatch, early, failures, reactVersion };
  } finally {
    await browser.close();
    await server.close();
  }
}

module.exports = {
  DEFAULT_WAIT_MS,
  FIXTURE_DIR,
  GATE_TAGS,
  HYDRATION_PATTERN,
  buildFixture,
  checkNextjsHydration,
  checkPage,
  installFixture,
  isHydrationMessage,
  packLocalPackages,
  startFixtureServer,
  withRestoredFile,
};

if (require.main === module) {
  checkNextjsHydration()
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
