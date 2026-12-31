import fs from 'node:fs';
import path from 'node:path';

// Match module specifiers only. Leave identifiers such as JSX.Element alone.
const JSX_SPECIFIER = /(['"])([^'"]+\.jsx)\1/g;

export const rewriteJsxSpecifiers = (source) => source.replaceAll(
  /((?:from|import)\s*(?:\(\s*)?['"])([^'"]+)\.jsx(['"])/g,
  '$1$2.js$3',
);

// Inline `@type` casts are for checkJs only. Nested braces appear in types such
// as `React.ReactElement<{ name?: string }>`.
export const stripJsDocTypeCasts = (source) => source.replaceAll(
  /\/\*\*\s*@type\s*\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}\s*\*\//g,
  '',
);

export const findJsxSpecifiers = (source) => {
  const found = [];
  for (const match of source.matchAll(JSX_SPECIFIER)) {
    found.push(match[2]);
  }
  return found;
};

export const findDistJsxSpecifiers = (distDir) => {
  const findings = [];

  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.name.endsWith('.js') && !entry.name.endsWith('.d.ts')) continue;
      const source = fs.readFileSync(fullPath, 'utf8');
      for (const specifier of findJsxSpecifiers(source)) {
        findings.push({
          file: path.relative(distDir, fullPath),
          specifier,
        });
      }
    }
  };

  walk(distDir);
  return findings;
};
