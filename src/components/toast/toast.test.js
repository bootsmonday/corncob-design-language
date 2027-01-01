import './toast';
import './toast.css';

describe('CornToast', () => {
  let toast;

  beforeAll(() => {
    HTMLElement.prototype.showPopover = jest.fn();
    HTMLElement.prototype.hidePopover = jest.fn();
  });

  beforeEach(() => {
    document.body.innerHTML = '';
    toast = document.createElement('corn-toast');
    document.body.appendChild(toast);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  test('renders toast list on connect', () => {
    expect(toast.querySelector('dialog')).toBeNull();
    expect(toast.querySelector('ul')).toBeTruthy();
    expect(toast.querySelector('ul').getAttribute('aria-live')).toBe('polite');
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
  });

  test('adds a toast message to the list and calls showPopover', () => {
    toast.addToast({ text: 'Toast saved' });

    const items = toast.querySelectorAll('li');

    expect(items).toHaveLength(1);
    expect(items[0].textContent).toContain('Toast saved');
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
  });

  test('accepts a DOM element as the icon', () => {
    const icon = document.createElement('i');
    icon.className = 'bi bi-info-circle';

    toast.addToast({ text: 'Toast with icon', icon });

    const renderedIcon = toast.querySelector('.corn-toast--status i');

    expect(renderedIcon).toBeTruthy();
    expect(renderedIcon).not.toBe(icon);
    expect(renderedIcon.className).toBe('bi bi-info-circle');
  });

  test('sanitizes string icons before rendering', () => {
    toast.addToast({
      text: 'Toast with sanitized icon',
      icon: '<img src="/icon.svg" onerror="alert(1)">',
    });

    const renderedIcon = toast.querySelector('.corn-toast--status img');

    expect(renderedIcon).toBeTruthy();
    expect(renderedIcon.getAttribute('src')).toBe('/icon.svg');
    expect(renderedIcon.hasAttribute('onerror')).toBe(false);
  });

  test('rejects unsupported root tags for icons', () => {
    toast.addToast({
      text: 'Toast without rendered icon',
      icon: '<div class="not-supported"></div>',
    });

    expect(toast.querySelector('.corn-toast--status')).toBeNull();
  });
});

describe('CornToast duration', () => {
  const mountToast = (attributes = {}) => {
    document.body.innerHTML = '';
    const element = document.createElement('corn-toast');

    Object.entries(attributes).forEach(([name, value]) => {
      if (value !== undefined) {
        element.setAttribute(name, value);
      }
    });

    document.body.appendChild(element);
    return element;
  };

  const expectVisibleUntil = (element, duration) => {
    element.addToast({ text: 'Timed toast' });

    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(duration - 1);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  };

  beforeAll(() => {
    HTMLElement.prototype.showPopover = jest.fn();
    HTMLElement.prototype.hidePopover = jest.fn();
  });

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  test('observes duration, the deprecated delay alias, and count', () => {
    expect(customElements.get('corn-toast').observedAttributes).toEqual(['duration', 'delay', 'count']);
  });

  test('uses the default 5000ms duration when no duration attribute is set', () => {
    const element = mountToast();

    expectVisibleUntil(element, 5000);
  });

  test('uses the initial duration attribute for dismissal timing', () => {
    const element = mountToast({ duration: '3000' });

    expectVisibleUntil(element, 3000);
  });

  test('changing duration after connect updates the dismissal time of the next toast', () => {
    const element = mountToast({ duration: '5000' });

    element.setAttribute('duration', '1500');

    expectVisibleUntil(element, 1500);
  });

  test('changing duration after connect does not retime a toast that is already visible', () => {
    const element = mountToast({ duration: '4000' });

    element.addToast({ text: 'Already visible' });
    element.setAttribute('duration', '1000');

    jest.advanceTimersByTime(1000);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(3000);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  });

  test('per-message duration overrides the element duration', () => {
    const element = mountToast({ duration: '2000' });

    element.addToast({ text: 'Longer toast', duration: 6000 });

    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(2000);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(3999);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  });

  // Why: connectedCallback uses Number(x) || 5000, so missing, empty,
  // non-numeric, and 0 values fall back to 5000ms. attributeChangedCallback
  // uses the same fallback so live updates stay consistent with connect.
  test.each([
    ['non-numeric', 'soon'],
    ['empty', ''],
    ['zero', '0'],
  ])('falls back to 5000ms when duration is %s after connect', (_label, value) => {
    const element = mountToast({ duration: '1200' });

    element.setAttribute('duration', value);

    expectVisibleUntil(element, 5000);
  });

  test('falls back to 5000ms when duration is removed after connect', () => {
    const element = mountToast({ duration: '1200' });

    element.removeAttribute('duration');

    expectVisibleUntil(element, 5000);
  });

  test.each([
    ['non-numeric', 'soon'],
    ['empty', ''],
    ['zero', '0'],
  ])('falls back to 5000ms when the initial duration is %s', (_label, value) => {
    const element = mountToast({ duration: value });

    expectVisibleUntil(element, 5000);
  });

  // Why: Number('-100') is truthy, so connectedCallback keeps -100. Live
  // updates use the same expression. Browsers clamp a negative timeout to 0.
  test('keeps a negative duration the same way connectedCallback does', () => {
    const element = mountToast({ duration: '1200' });

    element.setAttribute('duration', '-100');
    element.addToast({ text: 'Negative duration' });

    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(0);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  });
});

describe('CornToast delay alias', () => {
  const mountToast = (attributes = {}) => {
    document.body.innerHTML = '';
    const element = document.createElement('corn-toast');

    Object.entries(attributes).forEach(([name, value]) => {
      if (value !== undefined) {
        element.setAttribute(name, value);
      }
    });

    document.body.appendChild(element);
    return element;
  };

  const expectVisibleUntil = (element, duration) => {
    element.addToast({ text: 'Timed toast' });

    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(duration - 1);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  };

  beforeAll(() => {
    HTMLElement.prototype.showPopover = jest.fn();
    HTMLElement.prototype.hidePopover = jest.fn();
  });

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  test('uses the initial delay alias for dismissal timing', () => {
    const element = mountToast({ delay: '3000' });

    expectVisibleUntil(element, 3000);
  });

  test('changing delay after connect updates the dismissal time of the next toast', () => {
    const element = mountToast({ delay: '5000' });

    element.setAttribute('delay', '1500');

    expectVisibleUntil(element, 1500);
  });

  test.each([
    ['non-numeric', 'soon'],
    ['empty', ''],
    ['zero', '0'],
  ])('falls back to 5000ms when the initial delay alias is %s', (_label, value) => {
    const element = mountToast({ delay: value });

    expectVisibleUntil(element, 5000);
  });

  test.each([
    ['non-numeric', 'soon'],
    ['empty', ''],
    ['zero', '0'],
  ])('falls back to 5000ms when delay is %s after connect', (_label, value) => {
    const element = mountToast({ delay: '1200' });

    element.setAttribute('delay', value);

    expectVisibleUntil(element, 5000);
  });

  test('falls back to 5000ms when delay is removed after connect', () => {
    const element = mountToast({ delay: '1200' });

    element.removeAttribute('delay');

    expectVisibleUntil(element, 5000);
  });

  test('duration wins when both duration and delay are set', () => {
    const element = mountToast({ duration: '1800', delay: '4200' });

    expectVisibleUntil(element, 1800);
  });

  test('changing delay does not override a duration attribute that is still set', () => {
    const element = mountToast({ duration: '1800', delay: '4200' });

    element.setAttribute('delay', '900');

    expectVisibleUntil(element, 1800);
  });

  test('removing duration falls back to delay when delay is still present', () => {
    const element = mountToast({ duration: '1800', delay: '4200' });

    element.removeAttribute('duration');

    expectVisibleUntil(element, 4200);
  });

  test('removing delay keeps the duration attribute', () => {
    const element = mountToast({ duration: '1800', delay: '4200' });

    element.removeAttribute('delay');

    expectVisibleUntil(element, 1800);
  });

  test('an invalid duration still wins over a valid delay alias', () => {
    const element = mountToast({ duration: 'soon', delay: '2200' });

    expectVisibleUntil(element, 5000);
  });
});

describe('CornToast count', () => {
  const mountToast = (count) => {
    document.body.innerHTML = '';
    const element = document.createElement('corn-toast');

    if (count !== undefined) {
      element.setAttribute('count', count);
    }

    document.body.appendChild(element);
    return element;
  };

  const addToasts = (element, total) => {
    for (let index = 1; index <= total; index += 1) {
      element.addToast({ text: `Toast ${index}` });
    }
  };

  beforeAll(() => {
    HTMLElement.prototype.showPopover = jest.fn();
    HTMLElement.prototype.hidePopover = jest.fn();
  });

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  test('enforces a numeric count of 5 so a sixth toast is queued', () => {
    const element = mountToast('5');

    addToasts(element, 6);

    expect(element.querySelectorAll('li')).toHaveLength(5);
    expect(element.querySelector('ul').textContent).not.toContain('Toast 6');
  });

  test('enforces a numeric count of 10 rather than comparing count strings', () => {
    const element = mountToast('10');

    addToasts(element, 11);

    expect(element.querySelectorAll('li')).toHaveLength(10);
    expect(element.querySelector('ul').textContent).toContain('Toast 10');
    expect(element.querySelector('ul').textContent).not.toContain('Toast 11');
  });

  test('uses the default count of 5 when no count attribute is set', () => {
    const element = mountToast();

    addToasts(element, 6);

    expect(element.querySelectorAll('li')).toHaveLength(5);
  });

  test.each([
    ['missing after connect', null],
    ['empty', ''],
    ['non-numeric', 'many'],
    ['zero', '0'],
    ['negative', '-2'],
    ['fractional', '2.5'],
  ])('falls back to 5 when the initial count is %s', (_label, value) => {
    const element = value === null ? mountToast() : mountToast(value);

    addToasts(element, 6);

    expect(element.querySelectorAll('li')).toHaveLength(5);
  });

  test.each([
    ['empty', ''],
    ['non-numeric', 'many'],
    ['zero', '0'],
    ['negative', '-2'],
    ['fractional', '2.5'],
  ])('falls back to 5 when count is changed to %s after connect', (_label, value) => {
    const element = mountToast('2');

    element.setAttribute('count', value);
    addToasts(element, 6);

    expect(element.querySelectorAll('li')).toHaveLength(5);
  });

  test('falls back to 5 when count is removed after connect', () => {
    const element = mountToast('2');

    element.removeAttribute('count');
    addToasts(element, 6);

    expect(element.querySelectorAll('li')).toHaveLength(5);
  });

  test('changing count after connect updates the visible-toast limit', () => {
    const element = mountToast('2');

    element.addToast({ text: 'Toast 1' });
    element.addToast({ text: 'Toast 2' });
    element.addToast({ text: 'Toast 3' });
    expect(element.querySelectorAll('li')).toHaveLength(2);

    element.setAttribute('count', '4');
    element.addToast({ text: 'Toast 4' });
    element.addToast({ text: 'Toast 5' });

    expect(element.querySelectorAll('li')).toHaveLength(4);
    expect(element.querySelector('ul').textContent).toContain('Toast 4');
  });
});

describe('CornToast per-message duration', () => {
  const mountToast = (duration) => {
    document.body.innerHTML = '';
    const element = document.createElement('corn-toast');

    if (duration !== undefined) {
      element.setAttribute('duration', duration);
    }

    document.body.appendChild(element);
    return element;
  };

  const expectVisibleUntil = (element, duration) => {
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(duration - 1);
    expect(element.querySelectorAll('li')).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(element.querySelectorAll('li')).toHaveLength(0);
  };

  beforeAll(() => {
    HTMLElement.prototype.showPopover = jest.fn();
    HTMLElement.prototype.hidePopover = jest.fn();
  });

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  test.each([
    ['zero', 0],
    ['negative', -100],
    ['non-numeric', 'soon'],
    ['missing', undefined],
  ])('uses the element duration when per-message duration is %s', (_label, duration) => {
    const element = mountToast('1800');
    const message = { text: 'Fallback duration' };

    if (duration !== undefined) {
      message.duration = duration;
    }

    element.addToast(message);

    expectVisibleUntil(element, 1800);
  });

  test('a valid per-message duration overrides the element duration', () => {
    const element = mountToast('1800');

    element.addToast({ text: 'Custom duration', duration: 3200 });

    expectVisibleUntil(element, 3200);
  });

  test('a numeric string duration overrides the element duration', () => {
    const element = mountToast('1800');

    element.addToast({ text: 'String duration', duration: '3200' });

    expectVisibleUntil(element, 3200);
  });
});
