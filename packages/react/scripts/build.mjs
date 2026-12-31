import { createRequire } from 'node:module';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDistJsxSpecifiers, rewriteJsxSpecifiers, stripJsDocTypeCasts } from './jsx-specifiers.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(packageRoot, '../..');
const require = createRequire(path.join(repoRoot, 'package.json'));
const esbuild = require('esbuild');
const srcDir = path.join(packageRoot, 'src');
const outDir = path.join(packageRoot, 'dist');

const skipFile = (filePath) => {
  const relative = path.relative(srcDir, filePath);
  return (
    relative.endsWith('.test.js') ||
    relative.endsWith('.stickersheet.jsx') ||
    relative.split(path.sep).includes('stickersheets')
  );
};

const collectEntries = async (directory) => {
  const entries = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      entries.push(...(await collectEntries(fullPath)));
      continue;
    }
    if (!/\.(js|jsx)$/.test(entry.name) || skipFile(fullPath)) continue;
    entries.push(fullPath);
  }
  return entries;
};

const buildJavaScript = async () => {
  const entryPoints = await collectEntries(srcDir);
  await esbuild.build({
    absWorkingDir: packageRoot,
    entryPoints,
    outdir: outDir,
    outbase: srcDir,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    jsx: 'automatic',
    bundle: false,
    sourcemap: false,
    packages: 'external',
    plugins: [
      {
        name: 'rewrite-jsx-specifiers',
        setup(build) {
          build.onLoad({ filter: /\.[cm]?jsx?$/ }, async (args) => {
            const source = await readFile(args.path, 'utf8');
            return {
              // esbuild keeps inline `@type` comments. Strip them so published
              // JavaScript stays free of checkJs-only casts.
              contents: stripJsDocTypeCasts(rewriteJsxSpecifiers(source)),
              loader: args.path.endsWith('x') ? 'jsx' : 'js',
            };
          });
        },
      },
    ],
  });
};

await rm(outDir, { recursive: true, force: true });
await buildJavaScript();

const { spawnSync } = await import('node:child_process');
const types = spawnSync(process.execPath, [path.join(packageRoot, 'scripts/build-types.mjs')], {
  cwd: packageRoot,
  stdio: 'inherit',
});

if (types.status !== 0) {
  process.exit(types.status || 1);
}

const leftoverJsx = findDistJsxSpecifiers(outDir);
if (leftoverJsx.length > 0) {
  console.error('React dist still contains .jsx module specifiers:');
  for (const finding of leftoverJsx) {
    console.error(`  ${finding.file}: ${finding.specifier}`);
  }
  process.exit(1);
}
