const fs = require('node:fs');
const path = require('node:path');

const CLIENT_LOAD_IMPORT = /import\s+([A-Za-z0-9_]+)\s+from\s+['"]([^'"]+)['"]/g;
const CLIENT_LOAD_TAG = /<([A-Za-z0-9_]+)([^>]*?)\sclient:load\b/g;
const SIGNAL_MARKERS = ['withDocsHydrationSignal', 'DocsHydrationSignal'];

function walk(directory, files = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
      continue;
    }
    if (/\.(astro|mdx|md)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function resolveImport(fromFile, specifier) {
  const resolved = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [resolved, `${resolved}.jsx`, `${resolved}.js`, path.join(resolved, 'index.jsx')];
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) || null;
}

function collectClientLoadIslands(docsSrc) {
  const islands = [];

  for (const file of walk(docsSrc)) {
    const source = fs.readFileSync(file, 'utf8');
    const imports = new Map();
    for (const match of source.matchAll(CLIENT_LOAD_IMPORT)) {
      imports.set(match[1], match[2]);
    }

    for (const match of source.matchAll(CLIENT_LOAD_TAG)) {
      const localName = match[1];
      const specifier = imports.get(localName);
      islands.push({
        page: file,
        localName,
        specifier: specifier || null,
        componentPath: specifier ? resolveImport(file, specifier) : null,
      });
    }
  }

  return islands;
}

function componentUsesHydrationSignal(componentPath) {
  if (!componentPath) {
    return false;
  }
  const source = fs.readFileSync(componentPath, 'utf8');
  return SIGNAL_MARKERS.some((marker) => source.includes(marker));
}

function findClientLoadIslandsMissingSignal(docsSrc) {
  return collectClientLoadIslands(docsSrc).filter((island) => !componentUsesHydrationSignal(island.componentPath));
}

module.exports = {
  collectClientLoadIslands,
  componentUsesHydrationSignal,
  findClientLoadIslandsMissingSignal,
};
