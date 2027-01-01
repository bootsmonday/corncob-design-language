'use client';

import { HydrationProbe } from '../hydration-probe.jsx';
import { WrapperGallery } from '../wrappers.jsx';

if (typeof window !== 'undefined' && !customElements.get('corn-toast')) {
  customElements.define('corn-toast', class extends HTMLElement {});
}

export default function EarlyRegisterPage() {
  return (
    <>
      <HydrationProbe />
      <WrapperGallery />
    </>
  );
}
