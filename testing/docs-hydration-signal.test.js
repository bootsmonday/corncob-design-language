const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { findClientLoadIslandsMissingSignal } = require('./docs-hydration-signal.js');

const docsSrc = path.resolve(__dirname, '..', 'docs/src');

describe('docs client:load hydration signal', () => {
  test('every docs client:load island uses the public hydration signal', () => {
    expect(findClientLoadIslandsMissingSignal(docsSrc)).toEqual([]);
  });

  test('a client:load island without the signal fails the check', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-hydration-signal-'));
    const pagesDir = path.join(directory, 'pages');
    const componentsDir = path.join(directory, 'components');
    fs.mkdirSync(pagesDir, { recursive: true });
    fs.mkdirSync(componentsDir, { recursive: true });
    fs.writeFileSync(
      path.join(componentsDir, 'BareExample.jsx'),
      'export default function BareExample() { return <p>Bare</p>; }\n',
    );
    fs.writeFileSync(
      path.join(pagesDir, 'bare.mdx'),
      "import BareExample from '../components/BareExample.jsx';\n\n<BareExample client:load />\n",
    );

    const missing = findClientLoadIslandsMissingSignal(directory);
    expect(missing).toHaveLength(1);
    expect(missing[0].localName).toBe('BareExample');
    expect(missing[0].componentPath).toBe(path.join(componentsDir, 'BareExample.jsx'));
  });
});
