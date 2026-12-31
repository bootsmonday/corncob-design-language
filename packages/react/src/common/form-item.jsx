import { joinClassNames } from '../utils/class-names.js';

/**
 * Renders a form item component with the specified props and children.
 * Groups pass a fieldset ref and `as="fieldset"`, so the host is any HTML element.
 * @param {React.HTMLAttributes<HTMLElement> & import('../types/host-props.js').CornDataAttributes & { ref?: React.Ref<HTMLElement>, as?: React.ElementType, children?: React.ReactNode }} props
 * @returns {React.JSX.Element}
 */
export function CornFormItem({ ref, as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component {...props} ref={ref} className={joinClassNames('corn-form--item', className)}>
      {children}
    </Component>
  );
}
