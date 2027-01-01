import { CornTooltip } from './tooltip';

describe('CornTooltip', () => {
  const createTooltipFixture = ({ position, labelledby, id } = {}) => {
    const anchor = document.createElement('div');
    anchor.className = 'corn-tooltip--anchor';

    if (labelledby) {
      anchor.setAttribute('aria-labelledby', labelledby);
    }

    const trigger = document.createElement('button');
    trigger.textContent = 'Hover for tooltip';

    const tooltip = new CornTooltip();
    tooltip.textContent = 'Tooltip text';

    if (position) {
      tooltip.setAttribute('position', position);
    }

    if (id) {
      tooltip.id = id;
    }

    anchor.appendChild(trigger);
    anchor.appendChild(tooltip);
    document.body.appendChild(anchor);

    return {
      anchor,
      trigger,
      tooltip,
    };
  };

  let originalResizeObserver;
  let resizeObserverInstances;

  beforeEach(() => {
    resizeObserverInstances = [];
    originalResizeObserver = global.ResizeObserver;

    global.ResizeObserver = class MockResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.observe = jest.fn();
        this.unobserve = jest.fn();
        this.disconnect = jest.fn();
        resizeObserverInstances.push(this);
      }
    };
  });

  afterEach(() => {
    global.ResizeObserver = originalResizeObserver;
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  test('observes only the position attribute', () => {
    expect(CornTooltip.observedAttributes).toEqual(['position']);
  });

  test('defaults to top position when no attribute is provided', () => {
    const { tooltip } = createTooltipFixture();

    expect(tooltip.classList.contains('corn-tooltip--top')).toBe(true);
  });

  test('applies provided position attribute class', () => {
    const { tooltip } = createTooltipFixture({ position: 'left' });

    expect(tooltip.classList.contains('corn-tooltip--left')).toBe(true);
    expect(tooltip.classList.contains('corn-tooltip--top')).toBe(false);
  });

  test('replaces the position class when the attribute changes', () => {
    const { tooltip } = createTooltipFixture({ position: 'top' });

    tooltip.setAttribute('position', 'left');

    expect(tooltip.classList.contains('corn-tooltip--top')).toBe(false);
    expect(tooltip.classList.contains('corn-tooltip--left')).toBe(true);
  });

  test('adds tooltip accessibility attributes and references parent label ids', () => {
    const { anchor, tooltip } = createTooltipFixture({ labelledby: 'external-label' });

    expect(tooltip.getAttribute('role')).toBe('tooltip');
    expect(tooltip.id).toMatch(/^corn-tooltip--/);

    const labelledBy = anchor.getAttribute('aria-labelledby').split(' ');
    expect(labelledBy).toContain('external-label');
    expect(labelledBy).toContain(tooltip.id);

    tooltip._addAccessibility();
    const idOccurrences = anchor
      .getAttribute('aria-labelledby')
      .split(' ')
      .filter((id) => id === tooltip.id).length;
    expect(idOccurrences).toBe(1);
  });

  test('opens on mouseenter and closes on mouseleave', () => {
    const { anchor, tooltip } = createTooltipFixture();

    anchor.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    expect(resizeObserverInstances).toHaveLength(1);
    expect(resizeObserverInstances[0].observe).toHaveBeenCalledWith(tooltip.scrollEl);

    anchor.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    expect(resizeObserverInstances[0].unobserve).toHaveBeenCalledWith(tooltip.scrollEl);
    expect(resizeObserverInstances[0].disconnect).toHaveBeenCalled();
    expect(tooltip.resizeObserver).toBeNull();
  });

  test('removes tooltip id from parent aria-labelledby on disconnect', () => {
    const { anchor, tooltip } = createTooltipFixture({ labelledby: 'external-label' });

    const tooltipId = tooltip.id;
    anchor.removeChild(tooltip);

    const labelledBy = anchor.getAttribute('aria-labelledby');
    expect(labelledBy).toBe('external-label');
    expect(labelledBy).not.toContain(tooltipId);
  });

  test('keeps a user-supplied id after disconnect', () => {
    const { anchor, tooltip } = createTooltipFixture({ id: 'user-tooltip' });

    expect(tooltip.id).toBe('user-tooltip');
    expect(anchor.getAttribute('aria-labelledby')).toBe('user-tooltip');

    anchor.removeChild(tooltip);

    expect(tooltip.id).toBe('user-tooltip');
    expect(anchor.hasAttribute('aria-labelledby')).toBe(false);
  });

  test('removes a generated id on disconnect', () => {
    const { anchor, tooltip } = createTooltipFixture();

    expect(tooltip.id).toMatch(/^corn-tooltip--/);

    anchor.removeChild(tooltip);

    expect(tooltip.hasAttribute('id')).toBe(false);
    expect(tooltip.id).toBe('');
  });

  test('keeps a generated id that the user replaced', () => {
    const { anchor, tooltip } = createTooltipFixture();

    expect(tooltip.id).toMatch(/^corn-tooltip--/);
    tooltip.id = 'replaced-tooltip';

    anchor.removeChild(tooltip);

    expect(tooltip.id).toBe('replaced-tooltip');
  });

  test('reconnects with a fresh generated id and updates aria-labelledby', () => {
    const { anchor, tooltip } = createTooltipFixture({ labelledby: 'external-label' });
    const firstId = tooltip.id;

    anchor.removeChild(tooltip);
    expect(tooltip.hasAttribute('id')).toBe(false);

    anchor.appendChild(tooltip);

    expect(tooltip.id).toMatch(/^corn-tooltip--/);
    expect(tooltip.id).not.toBe(firstId);

    const labelledBy = anchor.getAttribute('aria-labelledby').split(' ');
    expect(labelledBy).toContain('external-label');
    expect(labelledBy).toContain(tooltip.id);
    expect(labelledBy).not.toContain(firstId);
  });

  test('leaves other ids in the parent aria-labelledby intact on disconnect', () => {
    const { anchor, tooltip } = createTooltipFixture({ labelledby: 'external-label extra-label' });
    const tooltipId = tooltip.id;

    anchor.removeChild(tooltip);

    const labelledBy = anchor.getAttribute('aria-labelledby').split(' ');
    expect(labelledBy).toEqual(['external-label', 'extra-label']);
    expect(labelledBy).not.toContain(tooltipId);
  });

  test('moves a tooltip to another anchor after disconnect and reconnect', () => {
    const { anchor, tooltip } = createTooltipFixture({ labelledby: 'external-label' });
    const firstId = tooltip.id;
    const nextAnchor = document.createElement('div');
    nextAnchor.className = 'corn-tooltip--anchor';
    nextAnchor.setAttribute('aria-labelledby', 'next-label');
    document.body.appendChild(nextAnchor);

    anchor.removeChild(tooltip);
    expect(anchor.getAttribute('aria-labelledby')).toBe('external-label');
    expect(tooltip.hasAttribute('id')).toBe(false);

    nextAnchor.appendChild(tooltip);

    expect(tooltip.id).toMatch(/^corn-tooltip--/);
    expect(tooltip.id).not.toBe(firstId);
    expect(anchor.getAttribute('aria-labelledby')).toBe('external-label');

    const nextLabelledBy = nextAnchor.getAttribute('aria-labelledby').split(' ');
    expect(nextLabelledBy).toContain('next-label');
    expect(nextLabelledBy).toContain(tooltip.id);
    expect(nextLabelledBy).not.toContain(firstId);
  });

  test('finds a scrollable parent inside Shadow DOM', () => {
    const { anchor, tooltip } = createTooltipFixture();
    const host = document.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const scrollContainer = document.createElement('div');

    scrollContainer.style.overflow = 'auto';
    scrollContainer.appendChild(anchor);
    shadowRoot.appendChild(scrollContainer);
    document.body.appendChild(host);

    const scrollParent = tooltip._getScrollParent(tooltip);

    expect(scrollParent).toBe(scrollContainer);
    expect(scrollParent.nodeType).toBe(Node.ELEMENT_NODE);
    expect(scrollParent).not.toBe(shadowRoot);
  });

  test('traverses out of ShadowRoot and falls back to body when no scroll parent exists', () => {
    const { anchor, tooltip, trigger } = createTooltipFixture();
    const host = document.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const wrapper = document.createElement('section');

    anchor.appendChild(trigger);
    anchor.appendChild(tooltip);
    wrapper.appendChild(anchor);
    shadowRoot.appendChild(wrapper);
    document.body.appendChild(host);

    const scrollParent = tooltip._getScrollParent(tooltip);

    expect(scrollParent).toBe(document.body);
    expect(scrollParent.nodeType).toBe(Node.ELEMENT_NODE);
    expect(scrollParent).not.toBe(shadowRoot);
  });
});
