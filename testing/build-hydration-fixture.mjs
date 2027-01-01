import path from 'node:path';
import * as esbuild from 'esbuild';

const directory = process.argv[2];
const clientText = process.argv[3];

if (!directory || clientText == null) {
  console.error('Usage: node testing/build-hydration-fixture.mjs <directory> <clientText>');
  process.exit(1);
}

await esbuild.build({
  absWorkingDir: path.resolve('.'),
  bundle: true,
  outfile: path.join(directory, 'hydrate.js'),
  format: 'esm',
  platform: 'browser',
  stdin: {
    contents: `
      import { createElement } from 'react';
      import { hydrateRoot } from 'react-dom/client';
      hydrateRoot(document.getElementById('root'), createElement('p', null, ${JSON.stringify(clientText)}));
    `,
    resolveDir: path.resolve('.'),
    sourcefile: 'hydrate-fixture.js',
    loader: 'js',
  },
  define: {
    'process.env.NODE_ENV': '"development"',
  },
});
