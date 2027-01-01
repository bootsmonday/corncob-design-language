import fs from 'node:fs';
import path from 'node:path';

const DOCUMENTED_EXPORT = /data-react-api=["']([A-Za-z0-9_]+)["']/g;
const DOC_EXTENSIONS = new Set(['.astro', '.mdx', '.md', '.html']);
const REACT_VARIANT_HEADING = /^## React Variants?\s*$/m;
const API_PATH = /frameworks\/react\/api\/([a-z0-9-]+)\//;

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

/**
 * Return the first non-empty line after a React Variant heading, or null.
 *
 * @param {string} source
 * @returns {string | null}
 */
export function lineAfterReactVariantHeading(source) {
  const heading = source.match(REACT_VARIANT_HEADING);
  if (!heading) return null;

  const afterHeading = source.slice(heading.index + heading[0].length);
  for (const line of afterHeading.split('\n')) {
    const trimmed = line.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

/**
 * Check that every component page with a React Variant heading links to a
 * matching API page that exists on disk.
 *
 * @param {{ componentsDirectory: string, apiDirectory: string }} options
 * @returns {{ pagesWithHeading: string[], missingLinks: string[], missingApiPages: string[] }}
 */
export function checkReactVariantApiLinks({ componentsDirectory, apiDirectory }) {
  const pagesWithHeading = [];
  const missingLinks = [];
  const missingApiPages = [];

  if (!fs.existsSync(componentsDirectory)) {
    return { pagesWithHeading, missingLinks, missingApiPages };
  }

  const entries = fs.readdirSync(componentsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && path.extname(entry.name) === '.mdx')
    .map((entry) => entry.name)
    .sort();

  for (const fileName of entries) {
    const slug = path.basename(fileName, '.mdx');
    const source = fs.readFileSync(path.join(componentsDirectory, fileName), 'utf8');
    if (!REACT_VARIANT_HEADING.test(source)) continue;

    pagesWithHeading.push(slug);

    const linkLine = lineAfterReactVariantHeading(source);
    const apiMatch = linkLine ? linkLine.match(API_PATH) : null;
    const linkedSlug = apiMatch ? apiMatch[1] : null;

    const usesBasePath = Boolean(linkLine && /(?:BASE_URL|\bbase(?:Url)?\b)/.test(linkLine));
    if (linkedSlug !== slug || !usesBasePath) {
      missingLinks.push(slug);
    }

    const expectedApiPage = path.join(apiDirectory, `${slug}.mdx`);
    if (!fs.existsSync(expectedApiPage) && !missingApiPages.includes(slug)) {
      missingApiPages.push(slug);
    }

    if (linkedSlug && linkedSlug !== slug) {
      const linkedApiPage = path.join(apiDirectory, `${linkedSlug}.mdx`);
      if (!fs.existsSync(linkedApiPage) && !missingApiPages.includes(linkedSlug)) {
        missingApiPages.push(linkedSlug);
      }
    }
  }

  return { pagesWithHeading, missingLinks, missingApiPages };
}
