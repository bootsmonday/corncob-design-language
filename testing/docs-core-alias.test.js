const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');

const resolveSpecifier = (specifier) => {
  const result = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import { resolveCornCoreSpecifier } from ${JSON.stringify(path.join(docsDir, 'core-alias.mjs'))};
     process.stdout.write(resolveCornCoreSpecifier(${JSON.stringify(specifier)}) || '');`,
  ], { encoding: 'utf8' });

  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || 'Failed to resolve docs core alias');
  }

  return result.stdout;
};

describe('docs core package alias', () => {
  test('the bare package name resolves to the gated docs entry', () => {
    expect(resolveSpecifier('@bootsmonday/corncob-design-language')).toBe(
      path.join(docsDir, 'src/js/corn-core-gated.js'),
    );
  });

  test('a style.css subpath still resolves through the package root', () => {
    const resolved = resolveSpecifier('@bootsmonday/corncob-design-language/style.css');
    expect(resolved).toBe(path.join(repoRoot, 'style.css'));
    expect(resolved.includes('corn-core-gated.js')).toBe(false);
  });

  test('Vite resolves the bare specifier to the gated entry and keeps the style.css subpath', () => {
    const result = spawnSync(process.execPath, [
      '--input-type=module',
      '-e',
      `
        import { createServer } from 'vite';
        import { cornCoreAliases } from ${JSON.stringify(path.join(docsDir, 'core-alias.mjs'))};
        const server = await createServer({
          configFile: false,
          root: ${JSON.stringify(docsDir)},
          resolve: { alias: cornCoreAliases },
          server: { middlewareMode: true },
        });
        const bare = await server.pluginContainer.resolveId('@bootsmonday/corncob-design-language');
        const css = await server.pluginContainer.resolveId('@bootsmonday/corncob-design-language/style.css');
        await server.close();
        process.stdout.write(JSON.stringify({ bare: bare?.id, css: css?.id }));
      `,
    ], { encoding: 'utf8' });

    if (result.status !== 0) {
      throw new Error(result.stderr || result.stdout || 'Vite alias resolve failed');
    }

    const resolved = JSON.parse(result.stdout);
    expect(resolved.bare).toBe(path.join(docsDir, 'src/js/corn-core-gated.js'));
    expect(resolved.css).toBe(path.join(repoRoot, 'style.css'));
    expect(resolved.css.includes('corn-core-gated.js')).toBe(false);
  });

  test('the gated entry waits, then dynamically imports the core bundle', () => {
    const source = fs.readFileSync(path.join(docsDir, 'src/js/corn-core-gated.js'), 'utf8');
    expect(source).toMatch(/await waitForCornCoreReady\(\)/);
    expect(source).toMatch(/await import\(/);
    expect(source).not.toMatch(/^\s*export \* from/m);
    expect(source).not.toMatch(/^\s*import\s+['"].*corncob-design-language\.esm\.js['"]/m);
  });

  test('evaluating the gated entry without a window does not load the core bundle', () => {
    const gatedEntry = path.join(docsDir, 'src/js/corn-core-gated.js');
    const result = spawnSync(process.execPath, [
      '--input-type=module',
      '-e',
      `await import(${JSON.stringify(gatedEntry)});
       process.stdout.write('loaded');`,
    ], { encoding: 'utf8' });

    if (result.status !== 0) {
      throw new Error(result.stderr || result.stdout || 'SSR gated entry import failed');
    }

    expect(result.stdout).toBe('loaded');
  });
});
