import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
const reactRoot = path.join(root, 'packages/react');
const distDir = path.join(reactRoot, 'dist');
const fixturesDir = path.join(reactRoot, 'types-tests');
const tsc = path.join(root, 'node_modules/typescript/bin/tsc');

const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, destination);
    else fs.copyFileSync(source, destination);
  }
};

const declarationFiles = (directory) => {
  const found = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) walk(fullPath);
      else if (entry.name.endsWith('.d.ts')) found.push(fullPath);
    }
  };
  walk(directory);
  return found;
};

const sleep = (ms) => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

// publish-contents rebuilds packages/react/dist while this suite runs. Copy a
// stable snapshot instead of reading the live directory.
const snapshotDist = () => {
  let lastError;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const snapshot = fs.mkdtempSync(path.join(os.tmpdir(), 'react-dist-snapshot-'));
    try {
      if (!fs.existsSync(path.join(distDir, 'index.d.ts')) || !fs.existsSync(path.join(distDir, 'index.js'))) {
        throw new Error('React dist is incomplete');
      }
      copyDir(distDir, snapshot);
      if (!fs.existsSync(path.join(snapshot, 'index.d.ts'))) {
        throw new Error('React dist snapshot is incomplete');
      }
      return snapshot;
    } catch (error) {
      lastError = error;
      fs.rmSync(snapshot, { recursive: true, force: true });
      sleep(200);
    }
  }

  throw new Error(`React dist types are missing. Run npm run build -w @bootsmonday/corncob-design-language-react first. ${lastError}`);
};

const writeConsumer = (fixtureName, snapshot) => {
  const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'react-public-types-'));
  const packageDir = path.join(consumer, 'node_modules/@bootsmonday/corncob-design-language-react');
  fs.mkdirSync(path.dirname(packageDir), { recursive: true });
  fs.mkdirSync(packageDir);
  fs.copyFileSync(path.join(reactRoot, 'package.json'), path.join(packageDir, 'package.json'));
  copyDir(snapshot, path.join(packageDir, 'dist'));

  fs.symlinkSync(path.join(root, 'node_modules/react'), path.join(consumer, 'node_modules/react'));
  fs.symlinkSync(path.join(root, 'node_modules/react-dom'), path.join(consumer, 'node_modules/react-dom'));
  fs.symlinkSync(path.join(root, 'node_modules/@types'), path.join(consumer, 'node_modules/@types'));

  fs.copyFileSync(path.join(fixturesDir, 'tsconfig.json'), path.join(consumer, 'tsconfig.json'));
  fs.copyFileSync(path.join(fixturesDir, fixtureName), path.join(consumer, fixtureName));
  return consumer;
};

const runTsc = (cwd) => {
  try {
    const stdout = execFileSync(tsc, ['--project', 'tsconfig.json', '--pretty', 'false'], {
      cwd,
      encoding: 'utf8',
    });
    return { status: 0, output: stdout };
  } catch (error) {
    return { status: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
};

describe('React public types', () => {
  jest.setTimeout(120000);

  /** @type {string} */
  let snapshot;

  beforeAll(() => {
    snapshot = snapshotDist();
  });

  test('generated declarations use React.JSX.Element and do not augment consumer JSX', () => {
    const files = declarationFiles(snapshot);
    expect(files.length).toBeGreaterThan(0);

    const combined = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
    expect(combined).toContain('React.JSX.Element');
    expect(combined).not.toMatch(/(?<!React\.)JSX\.Element/);
    expect(combined).not.toMatch(/declare module ['"]react['"]/);
    expect(fs.existsSync(path.join(snapshot, 'types/custom-elements.d.ts'))).toBe(false);
    expect(fs.existsSync(path.join(snapshot, 'types/core-module.d.ts'))).toBe(false);
  });

  test('valid prop usage typechecks against the published declarations', () => {
    const consumer = writeConsumer('valid.tsx', snapshot);
    const result = runTsc(consumer);
    expect(result.output).toBe('');
    expect(result.status).toBe(0);
  });

  test('invalid prop usage is rejected, and unused @ts-expect-error fails the check', () => {
    const consumer = writeConsumer('invalid.tsx', snapshot);
    const result = runTsc(consumer);
    expect(result.output).toBe('');
    expect(result.status).toBe(0);

    const invalidSource = fs.readFileSync(path.join(consumer, 'invalid.tsx'), 'utf8');
    fs.writeFileSync(
      path.join(consumer, 'invalid.tsx'),
      invalidSource.replaceAll(/[ \t]*\{\/\* @ts-expect-error[\s\S]*?\*\/\}\n/g, ''),
    );

    const loosened = runTsc(consumer);
    expect(loosened.status).not.toBe(0);
    expect(loosened.output).toMatch(/error TS/);
  });
});
