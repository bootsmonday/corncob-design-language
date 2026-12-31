import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkReactApiReference, collectDocumentedExports, collectPublicExports, diffExportSurface } from './react-api-reference.js';

const root = path.resolve(__dirname, '..');
const indexPath = path.join(root, 'packages/react/src/index.js');
const docsDirectory = path.join(root, 'docs/src/pages/frameworks/react');

const writeFixture = (files) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'react-api-reference-'));
  for (const [relativePath, contents] of Object.entries(files)) {
    const fullPath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, contents);
  }
  return directory;
};

describe('React API reference drift', () => {
  test('documents every public React export and no extra names', () => {
    const result = checkReactApiReference({ indexPath, docsDirectory });

    expect(result.exportedNames.length).toBeGreaterThan(0);
    expect(result.missingFromDocs).toEqual([]);
    expect(result.extraInDocs).toEqual([]);
  });

  test('collects re-exported names, including aliases', () => {
    const source = `
      export { registerCornElements } from './register-elements.js';
      export { CornButton, CornButton as Button } from './button.jsx';
      // export { Ignored } from './ignored.js';
    `;

    expect(collectPublicExports(source)).toEqual(['registerCornElements', 'CornButton', 'Button']);
  });

  test('fails when a public export is missing from the reference fixture', () => {
    const directory = writeFixture({
      'index.js': "export { CornButton, CornBadge } from './components.js';\n",
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n',
    });

    const result = checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.missingFromDocs).toEqual(['CornBadge']);
    expect(result.extraInDocs).toEqual([]);
  });

  test('fails when the reference documents an export that is not public', () => {
    const directory = writeFixture({
      'index.js': "export { CornButton } from './button.jsx';\n",
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n<section data-react-api="CornCard"></section>\n',
    });

    const result = checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.missingFromDocs).toEqual([]);
    expect(result.extraInDocs).toEqual(['CornCard']);
  });

  test('fails when the docs directory is missing or empty', () => {
    const directory = writeFixture({
      'index.js': "export { CornButton } from './button.jsx';\n",
    });

    const missingDirectory = checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });
    expect(missingDirectory.missingFromDocs).toEqual(['CornButton']);
    expect(collectDocumentedExports(path.join(directory, 'docs'))).toEqual([]);

    const emptyDocs = writeFixture({
      'index.js': "export { CornButton } from './button.jsx';\n",
      'docs/readme.txt': 'CornButton is mentioned here but not marked as documented.\n',
    });
    const emptyResult = checkReactApiReference({
      indexPath: path.join(emptyDocs, 'index.js'),
      docsDirectory: path.join(emptyDocs, 'docs'),
    });
    expect(emptyResult.missingFromDocs).toEqual(['CornButton']);
  });

  test('reports both missing and extra names together', () => {
    expect(diffExportSurface(['CornButton', 'CornBadge'], ['CornButton', 'CornCard'])).toEqual({
      missingFromDocs: ['CornBadge'],
      extraInDocs: ['CornCard'],
    });
  });
});
