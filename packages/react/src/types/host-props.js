/**
 * `data-*` attributes forwarded to the host node.
 * The installed React type definitions do not include this index signature.
 *
 * @typedef {{ [key: `data-${string}`]: string | number | boolean | undefined }} CornDataAttributes
 */

/**
 * Props for a host element, including id, event handlers, ARIA attributes, and `ref`.
 * Pass an intrinsic element such as `'a'` or `'input'` so attributes match that tag.
 *
 * @template {React.ElementType} T
 * @typedef {React.ComponentProps<T> & CornDataAttributes} CornHostProps
 */

/**
 * Props forwarded to a Corncob custom element such as `corn-button-bar` or `corn-select`.
 *
 * @typedef {React.HTMLAttributes<HTMLElement> & CornDataAttributes & {
 *   ref?: React.Ref<HTMLElement> | undefined,
 * }} CornCustomElementProps
 */

export {};
