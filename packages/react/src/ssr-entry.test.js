import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { CornButtonBar, CornLink, registerCornElements } from './index.js';

describe('React package server rendering', () => {
  test('evaluating the entry and rendering on the server does not register custom elements', () => {
    expect(customElements.get('corn-button-bar')).toBeUndefined();

    const html = renderToString(
      <div>
        <CornLink href="/x" id="a" aria-label="b">
          Go
        </CornLink>
        <CornButtonBar overflowLabel="More" />
      </div>
    );

    expect(html).toContain('href="/x"');
    expect(html).toContain('id="a"');
    expect(html).toContain('aria-label="b"');
    expect(html).toContain('overflow-label="More"');
    expect(customElements.get('corn-button-bar')).toBeUndefined();
    expect(customElements.get('corn-select')).toBeUndefined();
  });

  test('registerCornElements loads the browser bundle once', async () => {
    const { container } = render(
      <CornButtonBar>
        <button type="button">One</button>
      </CornButtonBar>
    );

    expect(customElements.get('corn-button-bar')).toBeUndefined();

    const first = registerCornElements();
    const second = registerCornElements();
    expect(second).toBe(first);
    await expect(first).resolves.toBe(true);
    expect(customElements.get('corn-button-bar')).toBeDefined();
    expect(customElements.get('corn-popover')).toBeDefined();
    await expect(registerCornElements()).resolves.toBe(true);
    expect(container.querySelector('corn-button-bar')).toBeTruthy();
  });
});
