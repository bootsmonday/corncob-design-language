import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertPublishedCoreSourcemaps, CORE_SOURCEMAPS } from './core-package-sourcemaps.js';

const root = path.resolve(__dirname, '..');

const packEntries = (cwd) => {
  const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd,
    encoding: 'utf8',
  });
  const parsed = JSON.parse(output);
  const packed = Array.isArray(parsed) ? parsed[0] : parsed[Object.keys(parsed)[0]];
  return packed.files.map((file) => file.path);
};

const packTarball = (cwd, destination) => {
  const output = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', destination], {
    cwd,
    encoding: 'utf8',
  });
  const parsed = JSON.parse(output);
  const packed = Array.isArray(parsed) ? parsed[0] : parsed[Object.keys(parsed)[0]];
  return path.join(destination, packed.filename);
};

const forbidden = (entries, pattern) => entries.filter((entry) => pattern.test(entry));
const ensureReactBuild = () => {
  execFileSync('npm', ['run', 'build', '--silent'], {
    cwd: path.join(root, 'packages/react'),
    stdio: 'pipe',
  });
};

const installedPackageDir = (consumer, name) => path.join(consumer, 'node_modules', name);

const listFiles = (directory, prefix = '') => {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...listFiles(path.join(directory, entry.name), relative));
    else found.push(relative);
  }
  return found;
};

describe('published package contents', () => {
  jest.setTimeout(180000);

  test('the plain package ships the library and AI contract only', () => {
    execFileSync(process.execPath, [path.join(root, 'scripts/stage-release-package.mjs')], {
      cwd: root,
      stdio: 'pipe',
    });

    const entries = packEntries(path.join(root, '.release/npm/package'));

    expect(entries).toEqual(expect.arrayContaining([
      'package.json',
      'README.md',
      'LICENSE',
      'CHANGELOG.md',
      'dist/corncob-design-language.css',
      'dist/corncob-design-language.esm.js',
      'dist/corncob-design-language.esm.js.map',
      'dist/corncob-design-language.umd.js',
      'dist/corncob-design-language.umd.js.map',
      'DESIGN_SYSTEM_FOR_AI.md',
      'tokens.json',
      'components.json',
      'layouts.json',
      'llms.txt',
      'llms-full.txt',
    ]));

    expect(entries.filter((entry) => entry.endsWith('.map')).sort()).toEqual([...CORE_SOURCEMAPS].sort());
    expect(forbidden(entries, /\.(html|svg)$/)).toEqual([]);
    assertPublishedCoreSourcemaps(path.join(root, '.release/npm/package'), entries);
    expect(forbidden(entries, /(^|\/)(src|packages|docs|testing|stickersheets|node_modules)\//)).toEqual([]);
    expect(entries.some((entry) => entry.endsWith('.d.ts'))).toBe(false);

    const manifest = JSON.parse(fs.readFileSync(path.join(root, '.release/npm/package/package.json'), 'utf8'));
    expect(manifest.workspaces).toBeUndefined();
    expect(manifest.devDependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.scripts).toBeUndefined();
    expect(manifest.main).toBe('dist/corncob-design-language.umd.js');
    expect(manifest.sideEffects).toEqual([
      './dist/corncob-design-language.css',
      './dist/corncob-design-language.esm.js',
      './dist/corncob-design-language.umd.js',
    ]);
  });

  test('the React package ships compiled JavaScript and public types only', () => {
    ensureReactBuild();
    const entries = packEntries(path.join(root, 'packages/react'));

    expect(entries).toEqual(expect.arrayContaining([
      'package.json',
      'README.md',
      'CHANGELOG.md',
      'LICENSE',
      'dist/index.js',
      'dist/index.d.ts',
      'dist/register-elements.js',
      'dist/components/links/link.js',
      'dist/components/links/link.d.ts',
      'dist/components/buttons/button.js',
      'dist/components/buttons/button.d.ts',
    ]));

    expect(forbidden(entries, /\.test\./)).toEqual([]);
    expect(forbidden(entries, /stickersheet/i)).toEqual([]);
    expect(forbidden(entries, /\.html$/)).toEqual([]);
    expect(forbidden(entries, /\.jsx$/)).toEqual([]);
    expect(forbidden(entries, /(^|\/)src\//)).toEqual([]);
    expect(forbidden(entries, /(jest\.config|jest\.setup|tsconfig|build-types|build\.mjs)/)).toEqual([]);
    expect(forbidden(entries, /\.map$/)).toEqual([]);
    expect(forbidden(entries, /custom-elements/)).toEqual([]);
  });

  test('packed core package resolves from an isolated consumer', () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'corncob-core-package-test-'));
    const tarballs = path.join(tempRoot, 'tarballs');
    const consumer = path.join(tempRoot, 'consumer');
    fs.mkdirSync(tarballs);
    fs.mkdirSync(consumer);

    try {
      execFileSync(process.execPath, [path.join(root, 'scripts/stage-release-package.mjs')], {
        cwd: root,
        stdio: 'pipe',
      });

      const coreTarball = packTarball(path.join(root, '.release/npm/package'), tarballs);

      fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({
        private: true,
        type: 'module',
      }));
      execFileSync('npm', [
        'install',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        coreTarball,
      ], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const entry = path.join(consumer, 'index.js');
      fs.writeFileSync(entry, [
        "import '@bootsmonday/corncob-design-language/style.css';",
        "import { CornButtonBar, CornExpandable, CornPopover, CornSelect, CornToast, CornTooltip } from '@bootsmonday/corncob-design-language';",
        'export { CornButtonBar, CornExpandable, CornPopover, CornSelect, CornToast, CornTooltip };',
      ].join('\n'));

      const bundle = path.join(consumer, 'bundle.js');
      execFileSync(path.join(root, 'node_modules/esbuild/bin/esbuild'), [
        entry,
        '--bundle',
        '--format=esm',
        '--platform=browser',
        `--outfile=${bundle}`,
        '--log-level=warning',
      ], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const bundledSource = fs.readFileSync(bundle, 'utf8');
      expect(bundledSource).toContain('customElements.define');
      [
        'corn-button-bar',
        'corn-expandable',
        'corn-popover',
        'corn-select',
        'corn-toast',
        'corn-tooltip',
      ].forEach((elementName) => expect(bundledSource).toContain(elementName));
      expect(fs.existsSync(path.join(consumer, 'bundle.css'))).toBe(true);

      const installedCore = installedPackageDir(consumer, '@bootsmonday/corncob-design-language');
      const coreManifest = JSON.parse(fs.readFileSync(path.join(installedCore, 'package.json'), 'utf8'));
      const styleExport = coreManifest.exports['./style.css'];
      const entryExport = coreManifest.exports['.'];
      expect(fs.existsSync(path.join(installedCore, entryExport))).toBe(true);
      expect(fs.existsSync(path.join(installedCore, styleExport))).toBe(true);
      for (const asset of ['tokens.json', 'components.json', 'layouts.json', 'llms.txt', 'CHANGELOG.md']) {
        expect(fs.existsSync(path.join(installedCore, asset))).toBe(true);
      }
      assertPublishedCoreSourcemaps(installedCore, listFiles(installedCore));

      const css = fs.readFileSync(path.join(installedCore, styleExport), 'utf8');
      const relativeUrls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)]
        .map((match) => match[1])
        .filter((url) => !url.startsWith('data:') && !url.startsWith('http:') && !url.startsWith('https:'));
      expect(relativeUrls).toEqual([]);

      execFileSync(process.execPath, ['--input-type=module', '-e', "await import('@bootsmonday/corncob-design-language');"], {
        cwd: consumer,
        stdio: 'pipe',
      });
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  test('packed React package resolves from an isolated consumer using a local core tarball', () => {
    ensureReactBuild();
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'corncob-package-test-'));
    const tarballs = path.join(tempRoot, 'tarballs');
    const consumer = path.join(tempRoot, 'consumer');
    fs.mkdirSync(tarballs);
    fs.mkdirSync(consumer);

    try {
      execFileSync(process.execPath, [path.join(root, 'scripts/stage-release-package.mjs')], {
        cwd: root,
        stdio: 'pipe',
      });

      const coreTarball = packTarball(path.join(root, '.release/npm/package'), tarballs);
      const reactTarball = packTarball(path.join(root, 'packages/react'), tarballs);

      fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({
        private: true,
        type: 'module',
      }));
      execFileSync('npm', [
        'install',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--legacy-peer-deps',
        coreTarball,
        reactTarball,
        path.join(root, 'node_modules/react'),
        path.join(root, 'node_modules/react-dom'),
        path.join(root, 'node_modules/@types/react'),
        path.join(root, 'node_modules/@types/react-dom'),
      ], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const entry = path.join(consumer, 'index.js');
      fs.writeFileSync(entry, [
        "import { CornButtonBar, CornExpandable, CornPopover, CornSelect, CornToast, CornTooltip } from '@bootsmonday/corncob-design-language-react';",
        'export { CornButtonBar, CornExpandable, CornPopover, CornSelect, CornToast, CornTooltip };',
      ].join('\n'));

      const bundle = path.join(consumer, 'bundle.js');
      execFileSync(path.join(root, 'node_modules/esbuild/bin/esbuild'), [
        entry,
        '--bundle',
        '--format=esm',
        '--platform=browser',
        `--outfile=${bundle}`,
        '--external:react',
        '--external:react/*',
        '--external:react-dom',
        '--external:react-dom/*',
        '--log-level=warning',
      ], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const bundledSource = fs.readFileSync(bundle, 'utf8');
      const keepsLazyImport = /import\(\s*['"]@bootsmonday\/corncob-design-language['"]\s*\)/.test(bundledSource);
      const inlinedRegistration = bundledSource.includes('customElements.define');
      expect(keepsLazyImport || inlinedRegistration).toBe(true);
      expect(bundledSource).not.toMatch(/import\s+['"]@bootsmonday\/corncob-design-language['"]/);
      expect(bundledSource).not.toContain('../../../src/components');

      const installedReact = installedPackageDir(consumer, '@bootsmonday/corncob-design-language-react');
      const reactManifest = JSON.parse(fs.readFileSync(path.join(installedReact, 'package.json'), 'utf8'));
      const workspaceReactManifest = JSON.parse(fs.readFileSync(path.join(root, 'packages/react/package.json'), 'utf8'));
      expect(reactManifest.version).toBe(workspaceReactManifest.version);
      expect(reactManifest.license).toBe('BSL-1.0');
      expect(fs.existsSync(path.join(installedReact, 'LICENSE'))).toBe(true);
      expect(reactManifest.main).toBe('./dist/index.js');
      expect(reactManifest.types).toBe('./dist/index.d.ts');
      expect(reactManifest.exports['.'].default).toBe('./dist/index.js');
      expect(reactManifest.exports['.'].types).toBe('./dist/index.d.ts');
      expect(fs.existsSync(path.join(installedReact, 'dist/index.js'))).toBe(true);
      expect(fs.existsSync(path.join(installedReact, 'dist/index.d.ts'))).toBe(true);
      expect(fs.existsSync(path.join(installedReact, 'dist/register-elements.js'))).toBe(true);
      expect(fs.existsSync(path.join(installedReact, 'src/custom-elements.js'))).toBe(false);

      const publishedJavaScript = [];
      const walkPublished = (directory) => {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
          const fullPath = path.join(directory, entry.name);
          if (entry.isDirectory()) walkPublished(fullPath);
          else if (entry.name.endsWith('.js')) publishedJavaScript.push(fullPath);
        }
      };
      walkPublished(path.join(installedReact, 'dist'));
      const registerSource = fs.readFileSync(path.join(installedReact, 'dist/register-elements.js'), 'utf8');
      expect(registerSource).toMatch(/import\(\s*['"]@bootsmonday\/corncob-design-language['"]\s*\)/);
      expect(fs.readFileSync(path.join(installedReact, 'dist/index.js'), 'utf8')).toMatch(/['"]use client['"]/);
      for (const file of publishedJavaScript) {
        const source = fs.readFileSync(file, 'utf8');
        expect(source).not.toMatch(/import\s+['"]@bootsmonday\/corncob-design-language['"]/);
        expect(source).not.toMatch(/from\s+['"][^'"]+\.jsx['"]/);
      }

      execFileSync(process.execPath, ['--input-type=module', '-e', [
        "const mod = await import('@bootsmonday/corncob-design-language-react');",
        "if (typeof mod.CornLink !== 'function') throw new Error('CornLink export missing');",
        "if (typeof mod.CornButton !== 'function') throw new Error('CornButton export missing');",
        "if (typeof mod.registerCornElements !== 'function') throw new Error('registerCornElements export missing');",
        "if (globalThis.document !== undefined || globalThis.window !== undefined || globalThis.customElements !== undefined) throw new Error('DOM globals leaked into Node');",
        "const registered = await mod.registerCornElements();",
        "if (registered !== false) throw new Error('registration should not run without a DOM');",
      ].join('\n')], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const happyDom = path.join(root, 'node_modules/happy-dom/lib/index.js');
      fs.writeFileSync(path.join(consumer, 'register.mjs'), [
        `import { Window } from ${JSON.stringify(happyDom)};`,
        'const window = new Window({ url: "https://example.test/" });',
        'globalThis.window = window;',
        'globalThis.document = window.document;',
        'globalThis.customElements = window.customElements;',
        'globalThis.HTMLElement = window.HTMLElement;',
        'globalThis.Node = window.Node;',
        'globalThis.Element = window.Element;',
        'globalThis.DocumentFragment = window.DocumentFragment;',
        'globalThis.MutationObserver = window.MutationObserver;',
        'globalThis.Event = window.Event;',
        'globalThis.CustomEvent = window.CustomEvent;',
        'globalThis.getComputedStyle = window.getComputedStyle.bind(window);',
        'globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);',
        "const mod = await import('@bootsmonday/corncob-design-language-react');",
        'if (globalThis.customElements.get("corn-button-bar")) throw new Error("elements registered at import");',
        'const first = mod.registerCornElements();',
        'const second = mod.registerCornElements();',
        'if (first !== second) throw new Error("registration was not shared");',
        'if (await first !== true) throw new Error("registration did not finish");',
        'for (const name of ["corn-button-bar", "corn-expandable", "corn-popover", "corn-select", "corn-toast", "corn-tooltip"]) {',
        '  if (!globalThis.customElements.get(name)) throw new Error(`${name} was not defined`);',
        '}',
        'if (await mod.registerCornElements() !== true) throw new Error("repeat registration failed");',
      ].join('\n'));
      execFileSync(process.execPath, ['register.mjs'], {
        cwd: consumer,
        stdio: 'pipe',
      });

      const installedCore = installedPackageDir(consumer, '@bootsmonday/corncob-design-language');
      const coreManifest = JSON.parse(fs.readFileSync(path.join(installedCore, 'package.json'), 'utf8'));
      expect(coreManifest.sideEffects).toEqual([
        './dist/corncob-design-language.css',
        './dist/corncob-design-language.esm.js',
        './dist/corncob-design-language.umd.js',
      ]);

      const bootEntry = path.join(consumer, 'boot.js');
      const productionBundle = path.join(consumer, 'production-bundle.js');
      fs.writeFileSync(bootEntry, [
        "import { registerCornElements } from '@bootsmonday/corncob-design-language-react';",
        'export function boot() { return registerCornElements(); }',
        '',
      ].join('\n'));
      execFileSync(path.join(root, 'node_modules/esbuild/bin/esbuild'), [
        bootEntry,
        '--bundle',
        '--format=esm',
        '--platform=browser',
        '--minify',
        '--tree-shaking=true',
        `--outfile=${productionBundle}`,
        '--external:react',
        '--external:react/*',
        '--external:react-dom',
        '--external:react-dom/*',
        '--log-level=warning',
      ], {
        cwd: consumer,
        stdio: 'pipe',
      });
      const productionSource = fs.readFileSync(productionBundle, 'utf8');
      expect(productionSource).toContain('customElements');
      fs.writeFileSync(path.join(consumer, 'boot-check.mjs'), [
        `import { Window } from ${JSON.stringify(happyDom)};`,
        `const bundleUrl = ${JSON.stringify(pathToFileURL(productionBundle).href)};`,
        'const window = new Window({ url: "https://example.test/" });',
        'globalThis.window = window;',
        'globalThis.document = window.document;',
        'globalThis.customElements = window.customElements;',
        'globalThis.HTMLElement = window.HTMLElement;',
        'globalThis.Node = window.Node;',
        'globalThis.Element = window.Element;',
        'globalThis.DocumentFragment = window.DocumentFragment;',
        'globalThis.MutationObserver = window.MutationObserver;',
        'globalThis.Event = window.Event;',
        'globalThis.CustomEvent = window.CustomEvent;',
        'globalThis.getComputedStyle = window.getComputedStyle.bind(window);',
        'globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);',
        'const mod = await import(bundleUrl);',
        'if (globalThis.customElements.get("corn-button-bar")) throw new Error("production bundle registered elements at import");',
        'if (await mod.boot() !== true) throw new Error("production bundle did not finish registration");',
        'for (const name of ["corn-button-bar", "corn-expandable", "corn-popover", "corn-select", "corn-toast", "corn-tooltip"]) {',
        '  if (!globalThis.customElements.get(name)) throw new Error(`${name} was not defined by the production bundle`);',
        '}',
      ].join('\n'));
      execFileSync(process.execPath, ['boot-check.mjs'], {
        cwd: consumer,
        stdio: 'pipe',
      });

      fs.writeFileSync(path.join(consumer, 'dom-props.tsx'), [
        'import { CornButton, CornButtonBar, CornHeaderNavLink, CornLink, CornTextInput } from "@bootsmonday/corncob-design-language-react";',
        'export function Sample() {',
        '  return (',
        '    <>',
        '      <CornLink href="/x" id="a" aria-label="b" data-testid="link">Go</CornLink>',
        '      <CornButton id="save" type="submit" onClick={() => undefined}>Save</CornButton>',
        '      <CornButtonBar id="bar" aria-label="Actions"><CornButton type="button">One</CornButton></CornButtonBar>',
        '      <CornHeaderNavLink href="/news" id="nav" aria-label="News">News</CornHeaderNavLink>',
        '      <CornTextInput id="name" name="name" aria-describedby="hint" data-field="name" placeholder="Name" />',
        '    </>',
        '  );',
        '}',
      ].join('\n'));
      fs.writeFileSync(path.join(consumer, 'dom-props-negative.tsx'), [
        'import { CornLink } from "@bootsmonday/corncob-design-language-react";',
        'export function Rejected() {',
        '  return (',
        '    // @ts-expect-error notAProp is neither a CornLink prop nor a DOM attribute',
        '    <CornLink notAProp="no">Bad</CornLink>',
        '  );',
        '}',
      ].join('\n'));
      fs.writeFileSync(path.join(consumer, 'tsconfig.json'), JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
        },
        files: ['dom-props.tsx', 'dom-props-negative.tsx'],
      }));
      execFileSync(path.join(root, 'node_modules/typescript/bin/tsc'), ['--pretty', 'false'], {
        cwd: consumer,
        stdio: 'pipe',
      });
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
