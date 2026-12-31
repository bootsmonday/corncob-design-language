import { joinClassNames } from '../../utils/class-names.js';
import { useCornElements } from '../../use-corn-elements.js';
/**
 * Renders a button bar component with the specified overflow label and children.
 * @param {import('../../types/host-props.js').CornCustomElementProps & { overflowLabel?: string, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornButtonBar({ ref, className = '', overflowLabel, children, ...props }) {
  useCornElements();
  return (
    <corn-button-bar {...props} ref={ref} className={joinClassNames('corn-button-bar', className)} overflow-label={overflowLabel}>
      {children}
    </corn-button-bar>
  );
}
