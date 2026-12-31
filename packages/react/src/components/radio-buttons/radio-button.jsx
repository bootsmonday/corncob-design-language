import { useId } from 'react';
import { joinClassNames, modifierClass } from '../../utils/class-names.js';

/**
 * Renders a radio button component with the specified size, id, name, label, class name, checked state, default checked state, change handler, value, and children.
 * @param {Omit<import('../../types/host-props.js').CornHostProps<'input'>, 'size' | 'type'> & { size?: string, name: string, label?: string, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornRadioButton({ ref, size = 'md', id, name, label, className = '', checked, defaultChecked = false, onChange, value, children, ...inputProps }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const classNames = joinClassNames('corn-radio-button', modifierClass('corn-radio-button--', size), className);
  const isControlled = checked !== undefined;

  return (
    <div className={classNames}>
      <input
        {...inputProps}
        ref={ref}
        type="radio"
        id={inputId}
        name={name}
        value={value}
        checked={isControlled ? Boolean(checked) : undefined}
        defaultChecked={!isControlled ? Boolean(defaultChecked) : undefined}
        onChange={(event) => {
          onChange?.(event);
        }}
      />
      <label htmlFor={inputId}>{label ?? children}</label>
    </div>
  );
}
