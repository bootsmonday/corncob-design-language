import { joinClassNames } from '../utils/class-names.js';

/**
 * Renders a form item component with the specified props and children.
 * The default host is a `div`. Checkbox, radio, and toggle groups pass
 * `as="fieldset"` with fieldset attributes such as `disabled`, `form`, and `name`.
 * Other `as` hosts receive that element's attributes.
 *
 * @template {React.ElementType} [Host='div']
 * @param {import('../types/host-props.js').CornHostProps<Host> & { as?: Host, children?: React.ReactNode }} props
 * @returns {React.JSX.Element}
 */
export function CornFormItem({ ref, as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component {...props} ref={ref} className={joinClassNames('corn-form--item', className)}>
      {children}
    </Component>
  );
}
