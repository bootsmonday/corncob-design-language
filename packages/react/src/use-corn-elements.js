import { useEffect } from 'react';
import { registerCornElements } from './register-elements.js';

/**
 * Registers Corncob custom elements after the component hydrates.
 * `useEffect` does not run during server rendering or before hydration.
 */
export function useCornElements() {
  useEffect(() => {
    registerCornElements();
  }, []);
}
