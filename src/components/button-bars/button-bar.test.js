import './button-bar.js';
import '../popovers/popover.js';

describe('CornButtonBar', () => {
  let originalResizeObserver;
  let originalCrypto;
  let resizeObserverInstances;

  const createButtonBar = ({ overflowLabel, customMoreButton = false, buttonCount = 3 } = {}) => {
    const bar = document.createElement('corn-button-bar');
    bar.className = 'corn-button-bar';
    if (overflowLabel) {
      bar.setAttribute('overflow-label', overflowLabel);
    }

    for (let index = 1; index <= buttonCount; index += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'corn-button';
      button.textContent = `Button ${index}`;
      bar.appendChild(button);
    }

    if (customMoreButton) {
      const moreButton = document.createElement('button');
      moreButton.type = 'button';
      moreButton.slot = 'more-button';
      moreButton.className = 'corn-button corn-button--icon';
      moreButton.setAttribute('aria-label', 'More');
      moreButton.textContent = 'More';
      bar.appendChild(moreButton);
    }

    document.body.appendChild(bar);
    return bar;
  };

  beforeEach(() => {
    resizeObserverInstances = [];
    originalResizeObserver = global.ResizeObserver;
    originalCrypto = global.crypto;

    global.ResizeObserver = class MockResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.observe = jest.fn();
        this.unobserve = jest.fn();
        this.disconnect = jest.fn();
        resizeObserverInstances.push(this);
      }
    };

    if (!global.crypto?.randomUUID) {
      global.crypto = {
        ...originalCrypto,
        randomUUID: () => '12345678-1234-1234-1234-123456789abc',
      };
    }

    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback();
      return 1;
    });

    document.body.innerHTML = '';
  });

  afterEach(() => {
    global.ResizeObserver = originalResizeObserver;
    global.crypto = originalCrypto;
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  test('registers the corn-button-bar custom element', () => {
    expect(customElements.get('corn-button-bar')).toBeDefined();
  });

  test('observes only the overflow-label attribute', async () => {
    const { CornButtonBar } = await import('./button-bar.js');
    expect(CornButtonBar.observedAttributes).toEqual(['overflow-label']);
  });

  test('creates a default overflow control when connected', () => {
    const bar = createButtonBar();
    const moreButton = bar.querySelector('.corn-button-bar--more .corn-pop');
    const popover = bar.querySelector('.corn-button-bar--more corn-popover');

    expect(bar.querySelector('.corn-button-bar--more')).toBeTruthy();
    expect(moreButton).toBeTruthy();
    expect(moreButton.getAttribute('type')).toBe('button');
    expect(moreButton.getAttribute('aria-label')).toBe('More options');
    expect(moreButton.textContent).toBe('⋯');
    expect(popover).toBeTruthy();
    expect(moreButton.getAttribute('aria-controls')).toBe(popover.id);
    expect(resizeObserverInstances).toHaveLength(1);
    expect(resizeObserverInstances[0].observe).toHaveBeenCalledWith(bar);
  });

  test('uses a custom overflow label when provided', () => {
    const bar = createButtonBar({ overflowLabel: 'More actions' });
    const moreButton = bar.querySelector('.corn-button-bar--more .corn-pop');

    expect(moreButton.textContent).toBe('More actions');
    expect(moreButton.hasAttribute('aria-label')).toBe(false);
  });

  test('reuses a slotted more button instead of creating a default one', () => {
    const bar = createButtonBar({ customMoreButton: true });
    const moreButtons = bar.querySelectorAll('.corn-button-bar--more .corn-pop');

    expect(moreButtons).toHaveLength(1);
    expect(moreButtons[0].getAttribute('aria-label')).toBe('More');
    expect(moreButtons[0].classList.contains('corn-button--sm')).toBe(false);
  });

  test('moves overflowing items into the overflow popover', () => {
    const bar = createButtonBar({ buttonCount: 4 });
    const items = Array.from(bar.querySelectorAll(':scope > .corn-button'));

    items.forEach((item, index) => {
      Object.defineProperty(item, 'offsetTop', {
        configurable: true,
        get: () => (index >= 2 ? 40 : 0),
      });
    });
    Object.defineProperty(bar.querySelector('.corn-button-bar--more'), 'offsetTop', {
      configurable: true,
      get: () => 0,
    });

    bar._moveOverflowingItems();

    const overflowItems = bar.querySelectorAll('.corn-button-bar--more corn-popover .corn-button');
    expect(overflowItems).toHaveLength(2);
    expect(overflowItems[0].textContent).toBe('Button 3');
    expect(overflowItems[1].textContent).toBe('Button 4');
    expect(bar.style.visibility).toBe('');
  });

  test('returns overflow items to the bar when they fit again', () => {
    const bar = createButtonBar({ buttonCount: 4 });
    const items = Array.from(bar.querySelectorAll(':scope > .corn-button'));

    items.forEach((item, index) => {
      Object.defineProperty(item, 'offsetTop', {
        configurable: true,
        get: () => (index >= 2 ? 40 : 0),
      });
    });
    Object.defineProperty(bar.querySelector('.corn-button-bar--more'), 'offsetTop', {
      configurable: true,
      get: () => 0,
    });

    bar._moveOverflowingItems();
    expect(bar.querySelectorAll('.corn-button-bar--more corn-popover .corn-button')).toHaveLength(2);

    items.forEach((item) => {
      Object.defineProperty(item, 'offsetTop', {
        configurable: true,
        get: () => 0,
      });
    });

    bar._moveOverflowingItems();

    expect(bar.querySelectorAll('.corn-button-bar--more corn-popover .corn-button')).toHaveLength(0);
    expect(bar.querySelectorAll(':scope > .corn-button')).toHaveLength(4);
  });

  test('disconnects the resize observer when removed from the document', () => {
    const bar = createButtonBar();
    const observer = resizeObserverInstances[0];

    bar.remove();

    expect(observer.unobserve).toHaveBeenCalledWith(bar);
    expect(observer.disconnect).toHaveBeenCalled();
    expect(bar.resizeObserver).toBeNull();
  });
});
