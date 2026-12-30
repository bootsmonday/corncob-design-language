import fs from 'node:fs';
import path from 'node:path';

const SOURCE_FILE = /\.(js|jsx)$/;
const RELATIVE_SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"]+)['"]/g;

const stripComments = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:])\/\/.*$/gm, '$1');

const walkSourceFiles = (directory, files = []) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, files);
      continue;
    }
    if (SOURCE_FILE.test(entry.name)) files.push(fullPath);
  }
  return files;
};

export const collectRelativeSpecifiers = (source) => {
  const specifiers = [];
  const cleaned = stripComments(source);
  for (const match of cleaned.matchAll(RELATIVE_SPECIFIER)) {
    specifiers.push(match[1]);
  }
  return specifiers;
};

export const findMissingRelativeImports = (srcRoot) => {
  const missing = [];

  for (const filePath of walkSourceFiles(srcRoot)) {
    const source = fs.readFileSync(filePath, 'utf8');
    for (const specifier of collectRelativeSpecifiers(source)) {
      const resolved = path.resolve(path.dirname(filePath), specifier);
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        missing.push({
          file: path.relative(srcRoot, filePath),
          specifier,
          resolved,
        });
      }
    }
  }

  return missing;
};
