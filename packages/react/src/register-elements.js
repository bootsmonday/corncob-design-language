/**
 * Loads and registers Corncob custom elements on the client.
 * The import is deferred so server rendering never evaluates the browser bundle,
 * and so elements are not defined before React hydrates.
 * Repeated calls share one in-flight load.
 *
 * @returns {Promise<boolean>} Resolves true when elements are registered, false when there is no DOM.
 */
/** @type {Promise<boolean> | undefined} */
let registration;

export function registerCornElements() {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') {
    return Promise.resolve(false);
  }

  if (!registration) {
    registration = import('@bootsmonday/corncob-design-language')
      .then(() => true)
      .catch((error) => {
        registration = undefined;
        throw error;
      });
  }

  return registration;
}
