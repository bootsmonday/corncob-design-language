const { spawnSync } = require('node:child_process');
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
});
