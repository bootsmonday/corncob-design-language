import { joinClassNames } from '../../utils/class-names.js';
import { CornButton } from '../buttons/button.jsx';

/**
 * Renders a header component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'header'> & { children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeader({ ref, className = '', children, ...props }) {
  return (
    <header {...props} ref={ref} className={joinClassNames('corn-header', className)}>
      {children}
    </header>
  );
}

/**
 * Renders a header company component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'div'> & { children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderCompany({ ref, className = '', children, ...props }) {
  return (
    <div {...props} ref={ref} className={joinClassNames('corn-company', className)}>
      {children}
    </div>
  );
}

/**
 * Renders a header company logo component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'div'> & { children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderCompanyLogo({ ref, className = '', children, ...props }) {
  return (
    <div {...props} ref={ref} className={joinClassNames('corn-company--logo', className)}>
      {children}
    </div>
  );
}

/**
 * Renders a header company name component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'div'> & { as?: React.ElementType, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderCompanyName({ ref, as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component {...props} ref={ref} className={joinClassNames('corn-company--name', className)}>
      {children}
    </Component>
  );
}

/**
 * Renders a header title component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'div'> & { as?: React.ElementType, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderTitle({ ref, as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component {...props} ref={ref} className={joinClassNames('corn-header--title', className)}>
      {children}
    </Component>
  );
}

/**
 * Renders a linked header title with button styling.
 * @param {import('../../types/host-props.js').CornHostProps<'a'> & { as?: React.ElementType, current?: boolean, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderTitleLink({ ref, as: Component = 'a', current = false, className = '', children, ...props }) {
  return (
    <CornButton {...props} ref={ref} as={Component} aria-current={current ? 'page' : undefined} className={joinClassNames(current && 'corn-header--current', className)}>
      {children}
    </CornButton>
  );
}

/**
 * Renders a header navigation component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'nav'> & { children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderNav({ ref, className = '', children, ...props }) {
  return (
    <nav {...props} ref={ref} className={joinClassNames('corn-header--nav', className)}>
      {children}
    </nav>
  );
}

/**
 * Renders a header nav link with optional current-page styling.
 * @param {import('../../types/host-props.js').CornHostProps<'a'> & { as?: React.ElementType, current?: boolean, size?: string, children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderNavLink({ ref, as: Component = 'a', current = false, size = 'sm', className = '', children, 'aria-current': ariaCurrent, ...props }) {
  return (
    <CornButton {...props} ref={ref} as={Component} size={size} aria-current={current ? (ariaCurrent ?? 'page') : ariaCurrent} className={joinClassNames(current && 'corn-header--current', className)}>
      {children}
    </CornButton>
  );
}

/**
 * Renders a header actions component with the specified class name and children.
 * @param {import('../../types/host-props.js').CornHostProps<'div'> & { children: React.ReactNode }} param0
 * @returns {React.JSX.Element}
 */
export function CornHeaderActions({ ref, className = '', children, ...props }) {
  return (
    <div {...props} ref={ref} className={joinClassNames('corn-header--actions', className)}>
      {children}
    </div>
  );
}
