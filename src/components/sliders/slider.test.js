import { CornSlider } from './slider.js';

describe('CornSlider', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('registers the corn-slider custom element', () => {
    expect(customElements.get('corn-slider')).toBeDefined();
  });

  test('observes the position attribute', () => {
    expect(CornSlider.observedAttributes).toEqual(['position']);
  });

  test('connects without throwing while behavior is still unimplemented', () => {
    const slider = document.createElement('corn-slider');

    expect(() => {
      document.body.appendChild(slider);
    }).not.toThrow();

    expect(slider.isConnected).toBe(true);
  });

  test('accepts a position attribute change without throwing', () => {
    const slider = document.createElement('corn-slider');
    document.body.appendChild(slider);

    expect(() => {
      slider.setAttribute('position', 'top');
    }).not.toThrow();
  });

  test('disconnects without throwing', () => {
    const slider = document.createElement('corn-slider');
    document.body.appendChild(slider);

    expect(() => {
      slider.remove();
    }).not.toThrow();
  });
});
