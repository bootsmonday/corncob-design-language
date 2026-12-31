import { joinClassNames } from '../../utils/class-names.js';
import { useCornElements } from '../../use-corn-elements.js';

/**
 * Renders a toast component with the specified ref, class name, children, and other props.
 * @param {import('../../types/host-props.js').CornCustomElementProps} param0 The props for the CornToast component.
 * @returns {React.JSX.Element} The rendered CornToast component.
 */
export function CornToast({ ref, className = '', children, ...props }) {
  useCornElements();
  return (
    <corn-toast {...props} ref={ref} className={joinClassNames('corn-toast', className)}>
      {children}
    </corn-toast>
  );
}
