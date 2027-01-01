/**
 * Registers Corncob custom elements after React islands finish hydrating.
 *
 * Docs pages load the core bundle so vanilla chrome (header button bar, sidebar
 * expandables, copy buttons) can upgrade. That bundle defines `corn-*` elements
 * immediately, and several of those elements mutate light DOM in
 * `connectedCallback`. React `client:load` islands hydrate asynchronously, so
 * loading the core bundle first makes the client DOM disagree with the SSR HTML.
 *
 * Astro's React renderer calls `hydrateRoot` inside `startTransition` and then
 * fires `astro:hydrate` without waiting for that transition. Waiting on the
 * `ssr` attribute is therefore too early. Hydration has started once the island
 * node has a `__reactContainer$` key; a following animation frame lets the
 * commit finish before custom elements upgrade.
 *
 * The React package already waits until `useEffect` before calling
 * `registerCornElements()`. The docs alias for the core package waits on the
 * same gate so one island's effect cannot upgrade another island that has not
 * hydrated yet.
 */

import { markCornCoreReady } from './corn-core-gate.js';

const coreBundleUrl = `${import.meta.env.BASE_URL}assets/corncob-design-language.esm.js`;
const HYDRATE_TIMEOUT_MS = 10000;

function islandHasReactRoot(island) {
  return Object.keys(island).some((key) => key.startsWith('__reactContainer$'));
}

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

async function waitForReactHydration(island) {
  if (island.getAttribute('client') === 'only') {
    return;
  }

  const started = performance.now();
  while (!islandHasReactRoot(island)) {
    if (performance.now() - started > HYDRATE_TIMEOUT_MS) {
      return;
    }
    await nextFrame();
  }

  await nextFrame();
}

async function loadCornElements() {
  const pendingIslands = [...document.querySelectorAll('astro-island[client="load"]')];

  if (pendingIslands.length > 0) {
    await Promise.all(pendingIslands.map(waitForReactHydration));
  }

  markCornCoreReady();

  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = coreBundleUrl;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error(`Failed to load ${coreBundleUrl}`)), { once: true });
    document.head.appendChild(script);
  });
}

export function startCornElementLoader() {
  if (typeof document === 'undefined') {
    return Promise.resolve();
  }

  return loadCornElements().catch((error) => {
    console.error(error);
  });
}
