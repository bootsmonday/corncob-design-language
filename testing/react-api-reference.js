import fs from 'node:fs';
import path from 'node:path';

const EXPORT_BLOCK = /export\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"]/g;
const DOCUMENTED_EXPORT = /data-react-api=["']([A-Za-z0-9_]+)["']/g;
const DOC_EXTENSIONS = new Set(['.astro', '.mdx', '.md', '.html']);

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

/**
 * Collect public named exports from the React package entry.
 * Handles `export { A, B as C } from '...'` re-exports.
 *
 * @param {string} source
 * @returns {string[]}
 */
export function collectPublicExports(source) {
  const names = [];
  const seen = new Set();

  for (const match of stripComments(source).matchAll(EXPORT_BLOCK)) {
    for (const part of match[1].split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const exported = trimmed.includes(' as ') ? trimmed.split(/\s+as\s+/).pop().trim() : trimmed;
      if (!exported || seen.has(exported)) continue;
      seen.add(exported);
      names.push(exported);
    }
  }

  return names;
}

/**
 * Collect documented React API export names from docs source files.
 *
 * @param {string} directory
 * @returns {string[]}
 */
export function collectDocumentedExports(directory) {
  const names = [];
  const seen = new Set();

  const walk = (current) => {
    if (!fs.existsSync(current)) return;

    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!DOC_EXTENSIONS.has(path.extname(entry.name))) continue;

      const source = fs.readFileSync(fullPath, 'utf8');
      for (const match of source.matchAll(DOCUMENTED_EXPORT)) {
        const name = match[1];
        if (seen.has(name)) continue;
        seen.add(name);
        names.push(name);
      }
    }
  };

  walk(directory);
  return names;
}

/**
 * Compare the React package export surface with the documented reference.
 *
 * @param {string[]} exportedNames
 * @param {string[]} documentedNames
 * @returns {{ missingFromDocs: string[], extraInDocs: string[] }}
 */
export function diffExportSurface(exportedNames, documentedNames) {
  const exported = new Set(exportedNames);
  const documented = new Set(documentedNames);

  return {
    missingFromDocs: exportedNames.filter((name) => !documented.has(name)).sort(),
    extraInDocs: documentedNames.filter((name) => !exported.has(name)).sort(),
  };
}

/**
 * Read the live React entry and API docs, then report drift.
 *
 * @param {{ indexPath: string, docsDirectory: string }} options
 * @returns {{ exportedNames: string[], documentedNames: string[], missingFromDocs: string[], extraInDocs: string[] }}
 */
export function checkReactApiReference({ indexPath, docsDirectory }) {
  const exportedNames = collectPublicExports(fs.readFileSync(indexPath, 'utf8'));
  const documentedNames = collectDocumentedExports(docsDirectory);
  return {
    exportedNames,
    documentedNames,
    ...diffExportSurface(exportedNames, documentedNames),
  };
}
