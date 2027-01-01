/**
 * Docs-only entry for `@bootsmonday/corncob-design-language`.
 * Holds the core bundle until `markCornCoreReady()` runs after island hydration.
 */
import { waitForCornCoreReady } from './corn-core-gate.js';

if (typeof window !== 'undefined') {
  await waitForCornCoreReady();
}

export * from '../../../dist/corncob-design-language.esm.js';
