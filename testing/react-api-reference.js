import fs from 'node:fs';
import path from 'node:path';

const DOCUMENTED_EXPORT = /data-react-api=["']([A-Za-z0-9_]+)["']/g;
const DOC_EXTENSIONS = new Set(['.astro', '.mdx', '.md', '.html']);

/**
 * Collect public export names from a loaded module namespace.
 * The namespace is the runtime API consumers import, so every export form is
 * included: re-exports, `export const`, `export function`, `export *`, and a
 * default export. Source is preferred over `dist` because the issue treats
 * `packages/react/src/index.js` as the source of truth and the check should
 * fail before a rebuild if a new export is added.
 *
 * @param {Record<string, unknown>} namespace
 * @returns {string[]}
 */
export function collectPublicExports(namespace) {
  return Object.keys(namespace);
}

/**
 * Import a React entry module and return its public export names.
 *
 * @param {string} indexPath
 * @returns {Promise<string[]>}
 */
export async function loadPublicExports(indexPath) {
  // Jest resolves this path and transforms the React source, including .jsx imports.
  const namespace = await import(indexPath);
  return collectPublicExports(namespace);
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
 * Load the live React entry and API docs, then report drift.
 *
 * @param {{ indexPath: string, docsDirectory: string }} options
 * @returns {Promise<{ exportedNames: string[], documentedNames: string[], missingFromDocs: string[], extraInDocs: string[] }>}
 */
export async function checkReactApiReference({ indexPath, docsDirectory }) {
  const exportedNames = await loadPublicExports(indexPath);
  const documentedNames = collectDocumentedExports(docsDirectory);
  return {
    exportedNames,
    documentedNames,
    ...diffExportSurface(exportedNames, documentedNames),
  };
}
