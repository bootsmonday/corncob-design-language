/**
 * Shared gate so docs pages can finish hydrating every React island before any
 * Corncob custom element is defined.
 *
 * React wrappers call `registerCornElements()` from `useEffect`. On a page with
 * more than one island, the first island to hydrate would otherwise upgrade
 * `corn-*` nodes that still belong to a later island.
 */

// Keep these keys in sync with the inline loader in
// docs/src/layouts/partials/LoadCornElements.astro. The loader is an inline
// module, so it cannot import this file; both sides share the wait through
// these window properties.
const READY_PROMISE_KEY = '__cornDocsCoreReadyPromise';
const READY_RESOLVE_KEY = '__cornDocsResolveCoreReady';

export function waitForCornCoreReady() {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }

  if (!window[READY_PROMISE_KEY]) {
    window[READY_PROMISE_KEY] = new Promise((resolve) => {
      window[READY_RESOLVE_KEY] = resolve;
    });
  }

  return window[READY_PROMISE_KEY];
}

export function markCornCoreReady() {
  if (typeof window === 'undefined') {
    return;
  }

  waitForCornCoreReady();
  window[READY_RESOLVE_KEY]?.();
}
