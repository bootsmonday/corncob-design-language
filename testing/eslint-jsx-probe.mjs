import { ESLint } from 'eslint';

const snippets = {
  usedOnlyInJsx: `
    import ReactDOM from 'react-dom/client';
    import { CornButton } from '../../index.js';

    const root = ReactDOM.createRoot(document.getElementById('test-stickersheet'));
    root.render(
      <div>
        <CornButton size="md">MD Button</CornButton>
      </div>
    );
  `,
  unusedImport: `
    import ReactDOM from 'react-dom/client';
    import { CornButton } from '../../index.js';
    import { CornBadge } from '../../index.js';

    const root = ReactDOM.createRoot(document.getElementById('test-stickersheet'));
    root.render(
      <div>
        <CornButton size="md">MD Button</CornButton>
      </div>
    );
  `,
};

const eslint = new ESLint();
const filePath = 'packages/react/src/components/buttons/jsx-unused-probe.jsx';
const results = {};

for (const [name, code] of Object.entries(snippets)) {
  const [result] = await eslint.lintText(code, { filePath });
  results[name] = {
    errorCount: result.errorCount,
    unused: result.messages
      .filter((message) => message.ruleId === 'no-unused-vars')
      .map((message) => message.message),
  };
}

process.stdout.write(`${JSON.stringify(results)}\n`);
