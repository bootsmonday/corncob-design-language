/**
 * Internal JSX types for Corncob custom elements used by the React wrappers.
 * This file is part of the declaration program only. The build deletes the
 * emitted copy so consumers do not inherit a `react` JSX augmentation.
 */
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

type CornCustomElementProps<Extra extends object = {}> = DetailedHTMLProps<
  HTMLAttributes<HTMLElement> & Extra,
  HTMLElement
>;

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'corn-button-bar': CornCustomElementProps<{
        'overflow-label'?: string;
      }>;
      'corn-expandable': CornCustomElementProps<{
        open?: boolean;
      }>;
      'corn-popover': CornCustomElementProps<{
        position?: string;
      }>;
      'corn-select': CornCustomElementProps<{
        name?: string;
        placeholder?: string;
        multiple?: boolean;
        required?: boolean;
        disabled?: boolean;
        value?: string | number | readonly string[];
      }>;
      'corn-toast': CornCustomElementProps;
      'corn-tooltip': CornCustomElementProps<{
        position?: string;
      }>;
    }
  }
}
