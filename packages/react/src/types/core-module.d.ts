/**
 * The vanilla package publishes JavaScript only and intentionally ships no
 * TypeScript declarations. The React wrappers import it for the side effect of
 * registering custom elements.
 */
declare module '@bootsmonday/corncob-design-language' {
  const registerCorncob: Record<string, never>;
  export default registerCorncob;
}
