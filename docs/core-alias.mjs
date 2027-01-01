import { fileURLToPath } from 'node:url';
import path from 'node:path';

const docsDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(docsDir, '..');

/**
 * Exact match for the bare package name so docs can gate the core bundle.
 * Subpath imports keep resolving through the package root, as they did before.
 */
export const cornCoreAliases = [
  {
    find: /^@bootsmonday\/corncob-design-language$/,
    replacement: path.join(docsDir, 'src/js/corn-core-gated.js'),
  },
  {
    find: '@bootsmonday/corncob-design-language',
    replacement: packageRoot,
  },
];

export function resolveCornCoreSpecifier(specifier) {
  if (specifier === '@bootsmonday/corncob-design-language') {
    return cornCoreAliases[0].replacement;
  }

  const prefix = '@bootsmonday/corncob-design-language/';
  if (specifier.startsWith(prefix)) {
    return path.join(packageRoot, specifier.slice(prefix.length));
  }

  return null;
}
