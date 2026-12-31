import fs from 'node:fs';
import path from 'node:path';

export const CORE_BUNDLES = [
  'dist/corncob-design-language.esm.js',
  'dist/corncob-design-language.umd.js',
];

export const CORE_SOURCEMAPS = [
  'dist/corncob-design-language.esm.js.map',
  'dist/corncob-design-language.umd.js.map',
];

const SOURCE_MAPPING_URL = /(?:\/\/[#@]|\/\*)\s*sourceMappingURL\s*=\s*(\S+?)(?:\s*\*\/)?\s*$/;

export const packedSourcemaps = (entries) => entries.filter((entry) => entry.endsWith('.map')).sort();

export const readSourceMappingUrl = (source) => {
  const lines = source.split(/\r?\n/);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index].trim();
    if (!line) continue;
    const match = line.match(SOURCE_MAPPING_URL);
    return match ? match[1] : null;
  }
  return null;
};

const isRemoteOrInlineMap = (mappingUrl) => (
  mappingUrl.startsWith('data:')
  || mappingUrl.startsWith('http:')
  || mappingUrl.startsWith('https:')
  || mappingUrl.startsWith('//')
);

export const assertPublishedCoreSourcemaps = (packageDir, packedEntries) => {
  const maps = packedSourcemaps(packedEntries);
  const expectedMaps = [...CORE_SOURCEMAPS].sort();
  if (maps.join('\0') !== expectedMaps.join('\0')) {
    throw new Error(
      `Published core sourcemaps must be exactly ${expectedMaps.join(', ')}; got ${maps.join(', ') || '(none)'}`,
    );
  }

  for (const relativeMap of CORE_SOURCEMAPS) {
    const mapPath = path.join(packageDir, relativeMap);
    if (!fs.existsSync(mapPath)) {
      throw new Error(`Missing published sourcemap: ${relativeMap}`);
    }

    const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
    if (
      !Array.isArray(map.sourcesContent)
      || map.sourcesContent.length === 0
      || map.sourcesContent.some((content) => typeof content !== 'string' || content.length === 0)
    ) {
      throw new Error(`${relativeMap} must embed sourcesContent because src is not published`);
    }
  }

  for (const relativeJs of CORE_BUNDLES) {
    const jsPath = path.join(packageDir, relativeJs);
    if (!fs.existsSync(jsPath)) {
      throw new Error(`Missing published bundle: ${relativeJs}`);
    }

    const mappingUrl = readSourceMappingUrl(fs.readFileSync(jsPath, 'utf8'));
    if (!mappingUrl) {
      throw new Error(`${relativeJs} is missing a sourceMappingURL comment`);
    }
    if (isRemoteOrInlineMap(mappingUrl)) {
      throw new Error(`${relativeJs} sourceMappingURL must be a relative file, got ${mappingUrl}`);
    }

    const resolved = path.resolve(path.dirname(jsPath), mappingUrl);
    const relativeResolved = path.relative(packageDir, resolved).split(path.sep).join('/');
    if (
      relativeResolved.startsWith('..')
      || !packedEntries.includes(relativeResolved)
      || !fs.existsSync(resolved)
    ) {
      throw new Error(`${relativeJs} sourceMappingURL points at missing file ${mappingUrl}`);
    }
  }
};
