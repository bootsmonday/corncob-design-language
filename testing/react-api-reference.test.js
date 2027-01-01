import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkReactApiReference, checkReactVariantApiLinks, collectDocumentedExports, collectPublicExports, diffExportSurface, loadPublicExports } from './react-api-reference.js';

const root = path.resolve(__dirname, '..');
const indexPath = path.join(root, 'packages/react/src/index.js');
const docsDirectory = path.join(root, 'docs/src/pages/frameworks/react');
const componentsDirectory = path.join(root, 'docs/src/pages/components');
const apiDirectory = path.join(root, 'docs/src/pages/frameworks/react/api');

const writeFixture = (files) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'react-api-reference-'));
  fs.writeFileSync(path.join(directory, 'package.json'), '{"type":"module"}\n');
  for (const [relativePath, contents] of Object.entries(files)) {
    const fullPath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, contents);
  }
  return directory;
};

describe('React API reference drift', () => {
  test('documents every public React export and no extra names', async () => {
    const result = await checkReactApiReference({ indexPath, docsDirectory });

    expect(result.exportedNames.length).toBeGreaterThan(0);
    expect(result.missingFromDocs).toEqual([]);
    expect(result.extraInDocs).toEqual([]);
  });

  test('reads export names from the loaded module namespace', async () => {
    const directory = writeFixture({
      'index.js': "export { CornButton as Button } from './button.js';\nexport const CornBadge = 'badge';\n",
      'button.js': 'export const CornButton = () => null;\n',
    });

    await expect(loadPublicExports(path.join(directory, 'index.js'))).resolves.toEqual(['Button', 'CornBadge']);
    expect(collectPublicExports({ CornButton: true, default: true })).toEqual(['CornButton', 'default']);
  });

  test('fails when a public export is missing from the reference fixture', async () => {
    const directory = writeFixture({
      'index.js': 'export const CornButton = () => null;\nexport const CornBadge = () => null;\n',
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n',
    });

    const result = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.missingFromDocs).toEqual(['CornBadge']);
    expect(result.extraInDocs).toEqual([]);
  });

  test('fails when the reference documents an export that is not public', async () => {
    const directory = writeFixture({
      'index.js': 'export const CornButton = () => null;\n',
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n<section data-react-api="CornCard"></section>\n',
    });

    const result = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.missingFromDocs).toEqual([]);
    expect(result.extraInDocs).toEqual(['CornCard']);
  });

  test('fails when the docs directory is missing or empty', async () => {
    const directory = writeFixture({
      'index.js': 'export const CornButton = () => null;\n',
    });

    const missingDirectory = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });
    expect(missingDirectory.missingFromDocs).toEqual(['CornButton']);
    expect(collectDocumentedExports(path.join(directory, 'docs'))).toEqual([]);

    const emptyDocs = writeFixture({
      'index.js': 'export const CornButton = () => null;\n',
      'docs/readme.txt': 'CornButton is mentioned here but not marked as documented.\n',
    });
    const emptyResult = await checkReactApiReference({
      indexPath: path.join(emptyDocs, 'index.js'),
      docsDirectory: path.join(emptyDocs, 'docs'),
    });
    expect(emptyResult.missingFromDocs).toEqual(['CornButton']);
  });

  test('fails when a direct export const is undocumented', async () => {
    const directory = writeFixture({
      'index.js': 'export const CornButton = () => null;\nexport const CornFake = () => null;\n',
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n',
    });

    const result = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.exportedNames).toEqual(['CornButton', 'CornFake']);
    expect(result.missingFromDocs).toEqual(['CornFake']);
  });

  test('fails when a direct export function is undocumented', async () => {
    const directory = writeFixture({
      'index.js': 'export const CornButton = () => null;\nexport function CornHelper() { return null; }\n',
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n',
    });

    const result = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.exportedNames).toEqual(['CornButton', 'CornHelper']);
    expect(result.missingFromDocs).toEqual(['CornHelper']);
  });

  test('fails when an export star re-export is undocumented', async () => {
    const directory = writeFixture({
      'index.js': "export const CornButton = () => null;\nexport * from './extra.js';\n",
      'extra.js': 'export const CornStar = () => null;\n',
      'docs/buttons.mdx': '<section data-react-api="CornButton"></section>\n',
    });

    const result = await checkReactApiReference({
      indexPath: path.join(directory, 'index.js'),
      docsDirectory: path.join(directory, 'docs'),
    });

    expect(result.exportedNames).toEqual(expect.arrayContaining(['CornButton', 'CornStar']));
    expect(result.missingFromDocs).toEqual(['CornStar']);
  });

  test('reports both missing and extra names together', () => {
    expect(diffExportSurface(['CornButton', 'CornBadge'], ['CornButton', 'CornCard'])).toEqual({
      missingFromDocs: ['CornBadge'],
      extraInDocs: ['CornCard'],
    });
  });
});

describe('React Variant API cross-links', () => {
  test('links every component page with a React Variant heading to an existing API page', () => {
    const result = checkReactVariantApiLinks({ componentsDirectory, apiDirectory });

    expect(result.pagesWithHeading.length).toBeGreaterThan(0);
    expect(result.missingLinks).toEqual([]);
    expect(result.missingApiPages).toEqual([]);
  });

  test('fails when a React Variant heading is missing its API link', () => {
    const directory = writeFixture({
      'components/popovers.mdx': '## React Variant\n\n<ReactPopoverExample />\n',
      'api/popovers.mdx': '## CornPopover\n',
    });

    const result = checkReactVariantApiLinks({
      componentsDirectory: path.join(directory, 'components'),
      apiDirectory: path.join(directory, 'api'),
    });

    expect(result.pagesWithHeading).toEqual(['popovers']);
    expect(result.missingLinks).toEqual(['popovers']);
    expect(result.missingApiPages).toEqual([]);
  });

  test('fails when a React Variant link points at an API page that does not exist', () => {
    const directory = writeFixture({
      'components/popovers.mdx': '## React Variant\n\nSee the <a href={base + `frameworks/react/api/missing-page/`}>React API reference</a>.\n',
      'api/popovers.mdx': '## CornPopover\n',
    });

    const result = checkReactVariantApiLinks({
      componentsDirectory: path.join(directory, 'components'),
      apiDirectory: path.join(directory, 'api'),
    });

    expect(result.pagesWithHeading).toEqual(['popovers']);
    expect(result.missingLinks).toEqual(['popovers']);
    expect(result.missingApiPages).toEqual(['missing-page']);
  });

  test('ignores component pages that have no React Variant heading', () => {
    const directory = writeFixture({
      'components/badges.mdx': '## Badges\n\nNo React variant on this page.\n',
      'api/badges.mdx': '## CornBadge\n',
    });

    const result = checkReactVariantApiLinks({
      componentsDirectory: path.join(directory, 'components'),
      apiDirectory: path.join(directory, 'api'),
    });

    expect(result.pagesWithHeading).toEqual([]);
    expect(result.missingLinks).toEqual([]);
    expect(result.missingApiPages).toEqual([]);
  });

  test('fails when the matching API page file is missing', () => {
    const directory = writeFixture({
      'components/popovers.mdx': '## React Variant\n\nSee the <a href={base + `frameworks/react/api/popovers/`}>React API reference</a>.\n',
    });

    const result = checkReactVariantApiLinks({
      componentsDirectory: path.join(directory, 'components'),
      apiDirectory: path.join(directory, 'api'),
    });

    expect(result.pagesWithHeading).toEqual(['popovers']);
    expect(result.missingLinks).toEqual([]);
    expect(result.missingApiPages).toEqual(['popovers']);
  });

  test('accepts the plural React Variants heading when the API page exists', () => {
    const directory = writeFixture({
      'components/messages.mdx': '## React Variants\n\nSee the <a href={base + `frameworks/react/api/messages/`}>React API reference</a>.\n',
      'api/messages.mdx': '## CornMessage\n',
    });

    const result = checkReactVariantApiLinks({
      componentsDirectory: path.join(directory, 'components'),
      apiDirectory: path.join(directory, 'api'),
    });

    expect(result.pagesWithHeading).toEqual(['messages']);
    expect(result.missingLinks).toEqual([]);
    expect(result.missingApiPages).toEqual([]);
  });
});
