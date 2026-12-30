import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

const SCAN_EXTENSIONS = new Set(['.html', '.jsx', '.js', '.mdx', '.astro', '.vue', '.css']);
const CHECKED_EXTENSIONS = new Set([
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.css',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.json',
  '.html',
  '.astro',
  '.md',
  '.mdx',
  '.vue',
  '.woff',
  '.woff2',
]);

const SCAN_TARGETS = [
  'stickersheets',
  'packages/react/src/stickersheets',
  'docs/src',
  'public/index.html',
];

const walk = (target, files = []) => {
  const fullPath = path.join(root, target);
  if (!fs.existsSync(fullPath)) return files;

  const stats = fs.statSync(fullPath);
  if (stats.isFile()) {
    files.push(fullPath);
    return files;
  }

  for (const entry of fs.readdirSync(fullPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    walk(path.relative(root, path.join(fullPath, entry.name)), files);
  }

  return files;
};

const listScanFiles = () => {
  const files = SCAN_TARGETS.flatMap((target) => walk(target));

  for (const componentRoot of ['src/components', 'packages/react/src/components']) {
    for (const file of walk(componentRoot)) {
      const name = path.basename(file);
      if (name === 'stickersheet.html' || name.endsWith('.stickersheet.jsx') || name.endsWith('.stickersheet.js')) {
        files.push(file);
      }
    }
  }

  return [...new Set(files)].filter((file) => SCAN_EXTENSIONS.has(path.extname(file)));
};

const stripNoise = (text) => text
  .replace(/```[\s\S]*?```/g, '')
  .replace(/<!--[\s\S]*?-->/g, '');

const extractRawRefs = (text) => {
  const refs = [];
  const patterns = [
    /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi,
    /\b(?:href|src)\s*=\s*\{`([^`]+)`\}/g,
    /<include\s+src=["']([^"']+)["']/gi,
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /url\(\s*["']?([^"')]+)["']?\s*\)/g,
    /setAttribute\(\s*['"](?:href|src)['"]\s*,\s*[`'"]([^`'"]+)[`'"]/g,
  ];

  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      refs.push(match[1]);
    }
  }

  return refs;
};

const stripQueryAndHash = (ref) => ref.split('#')[0].split('?')[0];

const normalizeRef = (rawRef) => {
  if (!rawRef) return null;

  let ref = rawRef.trim();
  if (!ref || ref.startsWith('data:') || ref.startsWith('mailto:') || ref.startsWith('javascript:')) {
    return null;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) return null;

  ref = ref.replaceAll('${base}', '');
  if (ref.includes('${')) return null;

  ref = stripQueryAndHash(ref);
  if (!ref || ref.startsWith('#')) return null;

  return ref;
};

const hasCheckedExtension = (ref) => CHECKED_EXTENSIONS.has(path.extname(ref).toLowerCase());

const isPackageSpecifier = (ref) => !ref.startsWith('.') && !ref.startsWith('/') && !ref.startsWith('assets/');

const distReady = () => fs.existsSync(path.join(root, 'dist/corncob-design-language.esm.js'));
const docsAssetsReady = () => fs.existsSync(path.join(root, 'docs/public/assets'));

const isGeneratedRef = (ref) => {
  if (ref.startsWith('/dist/') || ref.includes('/dist/') || ref.startsWith('dist/')) return true;
  if (ref.startsWith('assets/') && /\.(js|css|json)$/i.test(ref)) return true;
  return false;
};

const candidatePaths = (ref, fromFile) => {
  const candidates = [];

  if (ref.startsWith('/')) {
    const relative = ref.slice(1);
    candidates.push(
      path.join(root, 'public', relative),
      path.join(root, relative),
      path.join(root, 'dist', relative),
    );
    return candidates;
  }

  if (ref.startsWith('assets/')) {
    const relative = ref.slice('assets/'.length);
    candidates.push(
      path.join(root, 'docs/public/assets', relative),
      path.join(root, 'dist', relative),
      path.join(root, 'public', relative),
    );
    return candidates;
  }

  if (ref.startsWith('.')) {
    const fromDir = path.dirname(fromFile);
    candidates.push(path.resolve(fromDir, ref));
    if (path.basename(fromDir) === 'src') {
      candidates.push(path.resolve(fromDir, '..', ref));
    }
    return candidates;
  }

  candidates.push(path.join(root, 'node_modules', ref));
  return candidates;
};

const resolveLocalAsset = (rawRef, fromFile) => {
  const ref = normalizeRef(rawRef);
  if (!ref) return { status: 'skipped' };
  // Page routes such as /stickersheets/ are not files.
  if (!hasCheckedExtension(ref)) return { status: 'skipped' };

  if (isPackageSpecifier(ref)) {
    // Scoped imports such as @bootsmonday/corncob-design-language/style.css are
    // package exports, not files on disk.
    if (ref.startsWith('@')) return { status: 'skipped' };

    const packageName = ref.split('/')[0];
    if (!fs.existsSync(path.join(root, 'node_modules', packageName))) {
      return { status: 'skipped' };
    }
  }

  const existing = candidatePaths(ref, fromFile).find((candidate) => fs.existsSync(candidate));
  if (existing) return { status: 'found', path: existing, ref };

  if (isGeneratedRef(ref) && (!distReady() || (ref.startsWith('assets/') && !docsAssetsReady()))) {
    return { status: 'skipped-generated', ref };
  }

  return { status: 'missing', ref };
};

const collectMissingAssets = () => {
  const missing = [];

  for (const file of listScanFiles()) {
    const text = stripNoise(fs.readFileSync(file, 'utf8'));
    for (const rawRef of extractRawRefs(text)) {
      const result = resolveLocalAsset(rawRef, file);
      if (result.status === 'missing') {
        missing.push({
          file: path.relative(root, file),
          ref: rawRef,
          normalized: result.ref,
        });
      }
    }
  }

  return missing;
};

describe('local sticker sheet and docs assets', () => {
  test('the published logo file exists under its current name', () => {
    expect(fs.existsSync(path.join(root, 'public/corncob-design-language.svg'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public/corn-cob-dl.svg'))).toBe(false);
  });

  test('the asset scanner sees the headers sticker sheet logo reference', () => {
    const headersSheet = path.join(root, 'src/components/headers/stickersheet.html');
    const refs = extractRawRefs(stripNoise(fs.readFileSync(headersSheet, 'utf8')));

    expect(refs).toEqual(expect.arrayContaining(['/corncob-design-language.svg']));
    expect(listScanFiles().map((file) => path.relative(root, file))).toEqual(
      expect.arrayContaining([
        'src/components/headers/stickersheet.html',
        'stickersheets/headers.html',
        'packages/react/src/components/headers/header.stickersheet.jsx',
        'docs/src/pages/components/headers.mdx',
      ]),
    );
  });

  test('hash fragments and query strings still resolve to the logo file', () => {
    const fromFile = path.join(root, 'src/components/headers/stickersheet.html');

    expect(resolveLocalAsset('/corncob-design-language.svg#logo', fromFile).status).toBe('found');
    expect(resolveLocalAsset('/corncob-design-language.svg?v=1', fromFile).status).toBe('found');
  });

  test('missing local assets are reported instead of ignored', () => {
    const fromFile = path.join(root, 'src/components/headers/stickersheet.html');

    expect(resolveLocalAsset('/corn-cob-dl.svg', fromFile)).toEqual({
      status: 'missing',
      ref: '/corn-cob-dl.svg',
    });
    expect(resolveLocalAsset('/does-not-exist.svg', fromFile).status).toBe('missing');
    expect(resolveLocalAsset('https://example.com/logo.svg', fromFile).status).toBe('skipped');
    expect(resolveLocalAsset('#logo', fromFile).status).toBe('skipped');
  });

  test('sticker sheets, React sticker sheets, docs, and examples only reference local assets that exist', () => {
    expect(collectMissingAssets()).toEqual([]);
  });

  test('the retired corn-cob-dl.svg logo path is not referenced', () => {
    const leftovers = listScanFiles()
      .filter((file) => fs.readFileSync(file, 'utf8').includes('corn-cob-dl.svg'))
      .map((file) => path.relative(root, file));

    expect(leftovers).toEqual([]);
  });
});
