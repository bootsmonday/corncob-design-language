import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertPublishedCoreSourcemaps,
  CORE_BUNDLES,
  CORE_SOURCEMAPS,
} from './core-package-sourcemaps.js';

const writeFixture = (overrides = {}) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'core-package-sourcemaps-'));
  const files = {
    'dist/corncob-design-language.esm.js': 'export const ready = true;\n//# sourceMappingURL=corncob-design-language.esm.js.map\n',
    'dist/corncob-design-language.umd.js': 'globalThis.Corncob = {};\n//# sourceMappingURL=corncob-design-language.umd.js.map\n',
    'dist/corncob-design-language.esm.js.map': JSON.stringify({
      version: 3,
      file: 'corncob-design-language.esm.js',
      sources: ['../src/index.js'],
      sourcesContent: ['export const ready = true;\n'],
      names: [],
      mappings: '',
    }),
    'dist/corncob-design-language.umd.js.map': JSON.stringify({
      version: 3,
      file: 'corncob-design-language.umd.js',
      sources: ['../src/index.js'],
      sourcesContent: ['export const ready = true;\n'],
      names: [],
      mappings: '',
    }),
    ...overrides.files,
  };

  for (const [relativePath, contents] of Object.entries(files)) {
    if (contents === null) continue;
    const fullPath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, contents);
  }

  const packedEntries = overrides.packedEntries ?? [
    ...CORE_BUNDLES,
    ...CORE_SOURCEMAPS,
  ];

  return { directory, packedEntries };
};

describe('published core sourcemaps', () => {
  test('accepts the two core maps when each bundle points at an existing file', () => {
    const { directory, packedEntries } = writeFixture();
    try {
      expect(() => assertPublishedCoreSourcemaps(directory, packedEntries)).not.toThrow();
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('fails when a required map is missing from the package', () => {
    const { directory } = writeFixture({
      files: {
        'dist/corncob-design-language.esm.js.map': null,
      },
    });

    try {
      expect(() => assertPublishedCoreSourcemaps(directory, [
        ...CORE_BUNDLES,
        'dist/corncob-design-language.umd.js.map',
      ])).toThrow(/exactly .*esm\.js\.map/);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('fails when a packed map is listed but absent on disk', () => {
    const { directory, packedEntries } = writeFixture({
      files: {
        'dist/corncob-design-language.umd.js.map': null,
      },
    });

    try {
      expect(() => assertPublishedCoreSourcemaps(directory, packedEntries)).toThrow(
        /Missing published sourcemap: dist\/corncob-design-language\.umd\.js\.map/,
      );
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('fails when an extra unexpected .map file is published', () => {
    const { directory, packedEntries } = writeFixture({
      files: {
        'dist/corncob-design-language.css.map': '{"version":3,"sources":[],"mappings":""}',
      },
    });

    try {
      expect(() => assertPublishedCoreSourcemaps(directory, [
        ...packedEntries,
        'dist/corncob-design-language.css.map',
      ])).toThrow(/exactly .*got .*css\.map/);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('fails when a sourceMappingURL points at a missing file', () => {
    const { directory, packedEntries } = writeFixture({
      files: {
        'dist/corncob-design-language.esm.js': 'export const ready = true;\n//# sourceMappingURL=missing.js.map\n',
      },
    });

    try {
      expect(() => assertPublishedCoreSourcemaps(directory, packedEntries)).toThrow(
        /sourceMappingURL points at missing file missing\.js\.map/,
      );
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
