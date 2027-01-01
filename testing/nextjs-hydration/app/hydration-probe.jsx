'use client';

import { useEffect, useLayoutEffect } from 'react';

export const HYDRATION_TAGS = [
  'corn-toast',
  'corn-select',
  'corn-button-bar',
  'corn-tooltip',
  'corn-expandable',
];

function definedTags() {
  return HYDRATION_TAGS.filter((tag) => Boolean(customElements.get(tag)));
}

function probeState() {
  window.__cornNextHydration ||= {
    definedDuringHydrationRender: null,
    definedAtLayoutEffect: null,
    hydrated: false,
  };
  return window.__cornNextHydration;
}

export function HydrationProbe() {
  if (typeof window !== 'undefined') {
    const probe = probeState();
    if (probe.definedDuringHydrationRender == null) {
      probe.definedDuringHydrationRender = definedTags();
    }
  }

  useLayoutEffect(() => {
    probeState().definedAtLayoutEffect = definedTags();
  }, []);

  useEffect(() => {
    probeState().hydrated = true;
  }, []);

  return <span hidden data-corn-hydration-probe="" />;
}
