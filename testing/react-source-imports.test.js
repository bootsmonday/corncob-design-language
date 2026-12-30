import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectRelativeSpecifiers, findMissingRelativeImports } from './react-source-imports.js';

const root = path.resolve(__dirname, '..');
const reactSrc = path.join(root, 'packages/react/src');

const writeFixture = (files) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'react-source-imports-'));
  for (const [relativePath, contents] of Object.entries(files)) {
    const fullPath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, contents);
  }
  return directory;
};

describe('React source relative imports', () => {
  test('every relative import in packages/react/src points at a file that exists', () => {
    expect(findMissingRelativeImports(reactSrc)).toEqual([]);
  });

  test('collects static, re-export, side-effect, and dynamic relative specifiers', () => {
    const source = `
      import { CornFormItem } from './form-item.jsx';
      import './side-effect.js';
      export { joinClassNames } from './class-names.js';
      const load = () => import('./lazy.jsx');
      // import { ignored } from './commented.js';
      /* export { ignored } from './blocked.js'; */
    `;

    expect(collectRelativeSpecifiers(source)).toEqual([
      './form-item.jsx',
      './side-effect.js',
      './class-names.js',
      './lazy.jsx',
    ]);
  });

  test('reports a specifier whose target file is missing', () => {
    const directory = writeFixture({
      'index.js': "export { CornFormItem } from './common/form-item.js';\n",
      'common/form-item.jsx': 'export function CornFormItem() {}\n',
    });

    expect(findMissingRelativeImports(directory)).toEqual([
      expect.objectContaining({
        file: 'index.js',
        specifier: './common/form-item.js',
      }),
    ]);
  });

  test('reports a nested component import that uses the compiled .js name', () => {
    const directory = writeFixture({
      'components/selects/select.jsx': "import { CornFormItem } from '../../common/form-item.js';\n",
      'common/form-item.jsx': 'export function CornFormItem() {}\n',
    });

    expect(findMissingRelativeImports(directory)).toEqual([
      expect.objectContaining({
        file: path.join('components/selects/select.jsx'),
        specifier: '../../common/form-item.js',
      }),
    ]);
  });

  test('accepts specifiers that match files on disk', () => {
    const directory = writeFixture({
      'index.js': [
        "export { CornFormItem } from './common/form-item.jsx';",
        "export { joinClassNames } from './utils/class-names.js';",
        '',
      ].join('\n'),
      'common/form-item.jsx': "import { joinClassNames } from '../utils/class-names.js';\n",
      'utils/class-names.js': 'export const joinClassNames = () => "";\n',
    });

    expect(findMissingRelativeImports(directory)).toEqual([]);
  });

  test('reports a missing file even when the importer is a test or stickersheet', () => {
    const directory = writeFixture({
      'common/form-item.test.js': "import { CornFormItem } from './form-item.js';\n",
      'components/headers/header.stickersheet.jsx': "import '../../index.js';\n",
      'common/form-item.jsx': 'export function CornFormItem() {}\n',
    });

    const missing = findMissingRelativeImports(directory);
    expect(missing).toEqual(expect.arrayContaining([
      expect.objectContaining({
        file: path.join('common/form-item.test.js'),
        specifier: './form-item.js',
      }),
      expect.objectContaining({
        file: path.join('components/headers/header.stickersheet.jsx'),
        specifier: '../../index.js',
      }),
    ]));
    expect(missing).toHaveLength(2);
  });
});
