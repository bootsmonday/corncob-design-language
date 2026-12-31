import { useId } from 'react';
import { FieldStatus, fieldItemClassName, resolveFieldLabel } from '../../common/field.jsx';
import { CornFormItem } from '../../common/form-item.jsx';
import { joinClassNames, modifierClass } from '../../utils/class-names.js';
import { useCornElements } from '../../use-corn-elements.js';

export const CORN_SELECT_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];

/**
 * Renders a select option component with the specified ref, value, and children.
 * @param {import('../../types/host-props.js').CornHostProps<'option'>} param0 The props for the CornSelectOption component.
 * @returns {React.JSX.Element} The rendered CornSelectOption component.
 */
export function CornSelectOption({ ref, value, children, ...props }) {
  return (
    <option {...props} ref={ref} value={/** @type {string | number | readonly string[] | undefined} */ (value ?? children)}>
      {children}
    </option>
  );
}

/**
 * Renders a select component with the specified ref, id, class name, size, label, name, placeholder, multiple state, required state, disabled state, value, status, status variant, item class name, and children.
 * @param {import('../../types/host-props.js').CornCustomElementProps & { size?: string, label?: React.ReactNode, name?: string, placeholder?: string, multiple?: boolean, required?: boolean, disabled?: boolean, value?: string | readonly string[] | number, status?: React.ReactNode, statusVariant?: string, itemClassName?: string, children?: React.ReactNode }} param0 The props for the CornSelect component.
 * @returns {React.JSX.Element} The rendered CornSelect component.
 */
export function CornSelect({ ref, id, className = '', size = 'md', label, name, placeholder, multiple = false, required = false, disabled = false, value, status, statusVariant, itemClassName = '', children, ...props }) {
  useCornElements();
  const generatedId = useId();
  const selectId = id ?? name ?? generatedId;
  const labelText = resolveFieldLabel(label);
  const labelClass = size === 'xs' || size === 'sm' ? 'corn-assistive-text' : undefined;

  return (
    <CornFormItem className={fieldItemClassName(statusVariant, itemClassName)}>
      <div className={joinClassNames('corn-select', modifierClass('corn-select--', size), className)}>
        <corn-select {...props} ref={ref} id={selectId} name={name} placeholder={placeholder} multiple={multiple} required={required} disabled={disabled} value={value}>
          {children}
        </corn-select>
        {labelText != null ? (
          <label htmlFor={selectId} className={labelClass}>
            {labelText}
          </label>
        ) : null}
      </div>
      <FieldStatus status={status} />
    </CornFormItem>
  );
}
