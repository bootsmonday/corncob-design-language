const { execFileSync } = require('child_process');
const path = require('path');

const probePath = path.join(__dirname, 'eslint-jsx-probe.mjs');

const runProbe = () => JSON.parse(execFileSync(process.execPath, [probePath], {
  cwd: path.resolve(__dirname, '..'),
  encoding: 'utf8',
}));

describe('ESLint JSX unused vars', () => {
  test('does not flag a component that is referenced only in JSX, and flags a truly unused import', () => {
    const results = runProbe();

    expect(results.usedOnlyInJsx.errorCount).toBe(0);
    expect(results.usedOnlyInJsx.unused).toEqual([]);

    expect(results.unusedImport.unused.some((message) => message.includes('CornBadge'))).toBe(true);
    expect(results.unusedImport.unused.some((message) => message.includes('CornButton'))).toBe(false);
  });
});
