/**
 * @jest-environment node
 */

describe('CornCopyButton SSR safety', () => {
  test('can load module when document and customElements are unavailable', () => {
    jest.isolateModules(() => {
      expect(() => {
        require('./copy-button.js');
      }).not.toThrow();
    });
  });
});
