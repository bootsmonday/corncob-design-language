import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(__dirname, '..');
const helperUrl = pathToFileURL(path.join(root, 'packages/react/scripts/jsx-specifiers.mjs')).href;

const callHelper = (fn, arg) => JSON.parse(execFileSync(process.execPath, [
  '--input-type=module',
  '-e',
  `import { ${fn} } from ${JSON.stringify(helperUrl)}; process.stdout.write(JSON.stringify(${fn}(${JSON.stringify(arg)})));`,
], {
  encoding: 'utf8',
}));

const writeFixture = (files) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'react-dist-jsx-specifiers-'));
  for (const [relativePath, contents] of Object.entries(files)) {
    const fullPath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, contents);
  }
  return directory;
};

describe('React dist JSX specifiers', () => {
  jest.setTimeout(120000);

  // The React build scans packages/react/dist after rewrite and fails if any
  // .js or .d.ts file still contains a .jsx module specifier. These tests
  // cover the scanner and rewrite without touching the live dist directory,
  // which other suites rebuild in parallel.

  test('catches a planted from specifier in JavaScript and declarations', () => {
    const directory = writeFixture({
      'index.js': "export { CornFormItem } from './common/form-item.jsx';\n",
      'index.d.ts': "export { CornFormItem } from './common/form-item.jsx';\n",
    });

    const findings = callHelper('findDistJsxSpecifiers', directory);
    expect(findings).toEqual(expect.arrayContaining([
      { file: 'index.d.ts', specifier: './common/form-item.jsx' },
      { file: 'index.js', specifier: './common/form-item.jsx' },
    ]));
    expect(findings).toHaveLength(2);
  });

  test('catches a planted dynamic import() specifier', () => {
    const directory = writeFixture({
      'lazy.js': 'export const load = () => import("./x.jsx");\n',
      'lazy.d.ts': 'export type FormItem = typeof import("./x.jsx");\n',
    });

    const findings = callHelper('findDistJsxSpecifiers', directory);
    expect(findings).toEqual(expect.arrayContaining([
      { file: 'lazy.d.ts', specifier: './x.jsx' },
      { file: 'lazy.js', specifier: './x.jsx' },
    ]));
    expect(findings).toHaveLength(2);
  });

  test('ignores JSX identifiers and compiled .js specifiers', () => {
    const directory = writeFixture({
      'button.js': 'export function CornButton() { return null; }\n',
      'button.d.ts': [
        'export declare function CornButton(): JSX.Element;',
        "export { CornButton as default } from './button.js';",
        '',
      ].join('\n'),
    });

    expect(callHelper('findJsxSpecifiers', 'export declare function CornButton(): JSX.Element;')).toEqual([]);
    expect(callHelper('findDistJsxSpecifiers', directory)).toEqual([]);
  });

  test('rewrites from, export *, side-effect, and import() .jsx specifiers', () => {
    const source = [
      "export { CornFormItem } from './common/form-item.jsx';",
      "export * from './common/field.jsx';",
      "import './setup.jsx';",
      'const load = () => import("./x.jsx");',
      "export type FormItem = typeof import('./x.jsx');",
      'export declare function CornButton(): JSX.Element;',
      '',
    ].join('\n');

    expect(callHelper('rewriteJsxSpecifiers', source)).toBe([
      "export { CornFormItem } from './common/form-item.js';",
      "export * from './common/field.js';",
      "import './setup.js';",
      'const load = () => import("./x.js");',
      "export type FormItem = typeof import('./x.js');",
      'export declare function CornButton(): JSX.Element;',
      '',
    ].join('\n'));
  });

  test('strips inline JSDoc type casts and leaves runtime expressions', () => {
    const source = [
      'const allowed = new Set(types);',
      'allowed.has(/** @type {React.ElementType} */ (child.type));',
      'cloneElement(/** @type {React.ReactElement<{ name?: string }>} */ (child), { name });',
      'const PopoverContext = createContext(/** @type {CornPopoverContextValue | null} */ (null));',
      '',
    ].join('\n');

    expect(callHelper('stripJsDocTypeCasts', source)).toBe([
      'const allowed = new Set(types);',
      'allowed.has( (child.type));',
      'cloneElement( (child), { name });',
      'const PopoverContext = createContext( (null));',
      '',
    ].join('\n'));
  });
});
