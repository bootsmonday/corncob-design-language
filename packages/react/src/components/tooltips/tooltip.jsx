import { joinClassNames } from '../../utils/class-names.js';
import { useCornElements } from '../../use-corn-elements.js';

export const CORN_TOOLTIP_POSITIONS = ['top', 'right', 'bottom', 'left'];

/**
 * Renders a tooltip component with the specified ref, position, class name, children, and other props.
 * @param {import('../../types/host-props.js').CornCustomElementProps & { position?: string }} param0 The props for the CornTooltip component.
 * @returns {React.JSX.Element} The rendered CornTooltip component.
 */
export function CornTooltip({ ref, position = 'top', className = '', children, ...props }) {
  useCornElements();
  return (
    <corn-tooltip {...props} ref={ref} position={position} className={joinClassNames('corn-tooltip', className)}>
      {children}
    </corn-tooltip>
  );
}
