import { createRef } from 'react';
import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { CornToast } from './toast.jsx';

describe('CornToast', () => {
  test('renders corn-toast host with default class', () => {
    const { container } = render(<CornToast />);

    const toast = container.querySelector('corn-toast');
    expect(toast).toBeTruthy();
    expect(toast).toHaveClass('corn-toast');
  });

  test('supports custom class names and attributes', () => {
    const { container } = render(<CornToast className="toast-stack" count="3" duration="2500" />);

    const toast = container.querySelector('corn-toast');
    expect(toast).toHaveClass('corn-toast', 'toast-stack');
    expect(toast).toHaveAttribute('count', '3');
    expect(toast).toHaveAttribute('duration', '2500');
  });

  test('forwards refs to the web component host', () => {
    const ref = createRef();
    render(<CornToast ref={ref} />);

    expect(ref.current).toBeTruthy();
    expect(ref.current.tagName).toBe('CORN-TOAST');
  });

  test('forwards a callback ref and drops an attribute that is removed', () => {
    const ref = jest.fn();
    const { container, rerender } = render(<CornToast ref={ref} duration="2500" />);
    const toast = container.querySelector('corn-toast');

    expect(ref).toHaveBeenCalledWith(toast);
    expect(toast).toHaveAttribute('duration', '2500');

    rerender(<CornToast duration={undefined} />);
    expect(toast).not.toHaveAttribute('duration');
  });

  test('renders attributes in server markup', () => {
    const html = renderToString(<CornToast duration="2500" count="3" />);

    expect(html).toContain('duration="2500"');
    expect(html).toContain('count="3"');
  });

  test('still forwards the deprecated delay alias', () => {
    const { container } = render(<CornToast delay="1800" />);

    expect(container.querySelector('corn-toast')).toHaveAttribute('delay', '1800');
  });
});
