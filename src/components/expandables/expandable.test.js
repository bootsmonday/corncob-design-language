import './expandable.js';

const createExpandable = ({ open = false, name } = {}) => {
  const host = document.createElement('corn-expandable');
  host.className = 'corn-expandable';
  if (open) host.setAttribute('open', '');

  const details = document.createElement('details');
  details.setAttribute('slot', 'details');
  if (name) details.setAttribute('name', name);

  const summary = document.createElement('summary');
  summary.className = 'corn-expandable-button';
  summary.textContent = 'Summary';

  const content = document.createElement('div');
  content.className = 'corn-expandable--content';
  content.textContent = 'Details';

  details.append(summary, content);
  host.appendChild(details);
  return { host, details, summary, content };
};

const finishTransition = (content) => {
  const event = new Event('transitionend');
  Object.defineProperty(event, 'propertyName', { value: 'grid-template-rows' });
  content.dispatchEvent(event);
};

describe('CornExpandable', () => {
  beforeEach(() => {
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback();
      return 1;
    });
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  test('registers the corn-expandable custom element', () => {
    expect(customElements.get('corn-expandable')).toBeDefined();
  });

  test('observes only the open attribute', async () => {
    const { CornExpandable } = await import('./expandable.js');
    expect(CornExpandable.observedAttributes).toEqual(['open']);
  });

  test('starts closed and opens when the summary is clicked', () => {
    const { host, details, summary } = createExpandable();
    document.body.appendChild(host);

    expect(details.open).toBe(false);

    summary.click();

    expect(details.open).toBe(true);
    expect(details.classList.contains('corn-expandable--open')).toBe(true);
  });

  test('opens immediately when the host has the open attribute', () => {
    const { host, details } = createExpandable({ open: true });
    document.body.appendChild(host);

    expect(details.open).toBe(true);
    expect(details.classList.contains('corn-expandable--open')).toBe(true);
  });

  test('closes after the collapse transition finishes', () => {
    const { host, details, summary, content } = createExpandable({ open: true });
    document.body.appendChild(host);

    summary.click();

    expect(details.classList.contains('corn-expandable--open')).toBe(false);
    expect(details.open).toBe(true);

    finishTransition(content);

    expect(details.open).toBe(false);
  });

  test('opens when the open attribute is added after connect', () => {
    const { host, details } = createExpandable();
    document.body.appendChild(host);

    host.setAttribute('open', '');

    expect(details.open).toBe(true);
    expect(details.classList.contains('corn-expandable--open')).toBe(true);
  });

  test('closes when the open attribute is removed after connect', () => {
    const { host, details, content } = createExpandable({ open: true });
    document.body.appendChild(host);

    host.removeAttribute('open');

    expect(details.classList.contains('corn-expandable--open')).toBe(false);
    expect(details.open).toBe(true);

    finishTransition(content);

    expect(details.open).toBe(false);
  });

  test('closes sibling accordion items that share a name', () => {
    const group = document.createElement('div');
    const first = createExpandable({ name: 'corn-single', open: true });
    const second = createExpandable({ name: 'corn-single' });
    group.append(first.host, second.host);
    document.body.appendChild(group);

    second.summary.click();
    finishTransition(first.content);

    expect(first.details.open).toBe(false);
    expect(second.details.open).toBe(true);
  });

  test('leaves expandables with a different name open', () => {
    const group = document.createElement('div');
    const first = createExpandable({ name: 'group-a', open: true });
    const second = createExpandable({ name: 'group-b' });
    group.append(first.host, second.host);
    document.body.appendChild(group);

    second.summary.click();

    expect(first.details.open).toBe(true);
    expect(second.details.open).toBe(true);
  });

  test('does not group expandables that have no name', () => {
    const group = document.createElement('div');
    const first = createExpandable({ open: true });
    const second = createExpandable();
    group.append(first.host, second.host);
    document.body.appendChild(group);

    second.summary.click();

    expect(first.details.open).toBe(true);
    expect(second.details.open).toBe(true);
  });

  test('stops grouping after the name attribute is removed', () => {
    const group = document.createElement('div');
    const first = createExpandable({ name: 'corn-single', open: true });
    const second = createExpandable({ name: 'corn-single' });
    group.append(first.host, second.host);
    document.body.appendChild(group);

    first.details.removeAttribute('name');
    second.details.removeAttribute('name');
    second.summary.click();

    expect(first.details.open).toBe(true);
    expect(second.details.open).toBe(true);
  });

  test('picks up a name added after connect when toggling', () => {
    const group = document.createElement('div');
    const first = createExpandable({ open: true });
    const second = createExpandable();
    group.append(first.host, second.host);
    document.body.appendChild(group);

    first.details.setAttribute('name', 'late-group');
    second.details.setAttribute('name', 'late-group');
    second.summary.click();
    finishTransition(first.content);

    expect(first.details.open).toBe(false);
    expect(second.details.open).toBe(true);
  });

  test('groups an expandable added after connect that shares the details name', () => {
    const group = document.createElement('div');
    const first = createExpandable({ name: 'corn-single', open: true });
    group.append(first.host);
    document.body.appendChild(group);

    const second = createExpandable({ name: 'corn-single' });
    group.append(second.host);

    second.summary.click();
    finishTransition(first.content);

    expect(first.details.open).toBe(false);
    expect(second.details.open).toBe(true);
  });

  test('ignores a name set on the host and keeps grouping on the inner details', () => {
    const group = document.createElement('div');
    const first = createExpandable({ name: 'corn-single', open: true });
    const second = createExpandable({ name: 'corn-single' });
    group.append(first.host, second.host);
    document.body.appendChild(group);

    const firstChanged = jest.spyOn(first.host, 'attributeChangedCallback');
    const secondChanged = jest.spyOn(second.host, 'attributeChangedCallback');

    first.host.setAttribute('name', 'host-group');
    second.host.setAttribute('name', 'host-group');

    expect(firstChanged).not.toHaveBeenCalled();
    expect(secondChanged).not.toHaveBeenCalled();
    expect(first.details.open).toBe(true);
    expect(second.details.open).toBe(false);

    second.summary.click();
    finishTransition(first.content);

    expect(first.details.open).toBe(false);
    expect(second.details.open).toBe(true);
  });

  test('removes listeners when disconnected', () => {
    const { host, details, summary } = createExpandable();
    document.body.appendChild(host);

    host.remove();
    summary.click();

    expect(details.classList.contains('corn-expandable--open')).toBe(false);
  });
});
