'use client';

import { HydrationProbe } from '../hydration-probe.jsx';

export default function MismatchPage() {
  return (
    <main>
      <HydrationProbe />
      <p>{typeof window === 'undefined' ? 'server' : 'client'}</p>
    </main>
  );
}
