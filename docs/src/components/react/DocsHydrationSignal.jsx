import { useLayoutEffect, useRef } from 'react';

/**
 * Public hydration signal for docs `client:load` islands.
 *
 * `useLayoutEffect` runs only after React has committed the hydrated tree, so
 * the loader can wait on `data-corn-hydrated` instead of a private React key.
 * The wrapper uses `display: contents` so the example layout stays unchanged.
 */
export function DocsHydrationSignal({ children }) {
  const markerRef = useRef(null);

  useLayoutEffect(() => {
    const island = markerRef.current?.closest('astro-island');
    if (!island) {
      return;
    }

    island.setAttribute('data-corn-hydrated', '');
    island.dispatchEvent(new CustomEvent('corn:island-hydrated', { bubbles: true }));
  }, []);

  return (
    <div data-corn-hydration-signal="" ref={markerRef} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}

export function withDocsHydrationSignal(Example) {
  function DocsHydratedExample(props) {
    return (
      <DocsHydrationSignal>
        <Example {...props} />
      </DocsHydrationSignal>
    );
  }

  const exampleName = Example.displayName || Example.name || 'Example';
  DocsHydratedExample.displayName = `DocsHydrated(${exampleName})`;
  return DocsHydratedExample;
}
