/**
 * Docs-only entry for `@bootsmonday/corncob-design-language`.
 * Holds the core bundle until `markCornCoreReady()` runs after island hydration.
 *
 * `registerCornElements()` imports this module for its side effects. A static
 * `export * from '../../../dist/corncob-design-language.esm.js'` would evaluate
 * that bundle before this module body, because ESM evaluates static
 * dependencies first. The bundle calls `customElements.define()` at top level,
 * so a static re-export would define every `corn-*` element before the gate
 * resolved. Docs currently have no named imports from the package root, so this
 * entry waits and then dynamically imports the bundle for those side effects.
 */
import { waitForCornCoreReady } from './corn-core-gate.js';

if (typeof window !== 'undefined') {
  await waitForCornCoreReady();
  // Dynamic import so the bundle evaluates only after the gate resolves.
  await import('../../../dist/corncob-design-language.esm.js');
}
