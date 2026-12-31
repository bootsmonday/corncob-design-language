# @bootsmonday/corncob-design-language-react

React 19 wrappers for [Corncob Design Language](https://github.com/bootsmonday/corncob-design-language).

```bash
npm install @bootsmonday/corncob-design-language-react @bootsmonday/corncob-design-language react react-dom
```

The package publishes compiled JavaScript and TypeScript declarations. Application bundlers do not need to transpile it.

## Support

React 19 is the only supported React version. Install `react` and `react-dom` `^19.0.0`.

This package always requires the current plain JavaScript release of `@bootsmonday/corncob-design-language`. The peer range is `^` plus that core version. When the core package version changes, the React peer range is updated to match.

Browsers follow the core package policy: the current latest stable versions of Chrome, Edge, Safari, and Firefox are supported. Older versions of those browsers are not supported. A platform feature is used only when [Can I Use](https://caniuse.com/) shows it as fully supported in the current versions of all four browsers. Partial support, flags, and prefixes do not count as fully supported. See the [Browser support](https://bootsmonday.github.io/corncob-design-language/browser-support/) docs page.

This package is licensed under the [Boost Software License 1.0](./LICENSE), the same license as the core package.

## Next.js App Router

Import the components from a Client Component. The package entry includes `'use client'`. Load the stylesheet once from the core package.

```tsx
// app/layout.tsx
import "@bootsmonday/corncob-design-language/style.css";

// app/account-form.tsx
"use client";

import { CornButton, CornLink, CornTextInput } from "@bootsmonday/corncob-design-language-react";

export function AccountForm() {
  return (
    <form>
      <CornTextInput label="What is your name?" placeholder="Enter Full Name..." />
      <CornLink href="/help" id="help" aria-label="Help">
        Help
      </CornLink>
      <CornButton type="submit">Save</CornButton>
    </form>
  );
}
```

Do not add `transpilePackages` for this package, and do not alias or stub `custom-elements.js`. Importing a wrapper does not read `document`, `window`, or `customElements`. Wrappers that render a Corncob custom element call `registerCornElements()` from an effect, so registration happens once on the client after hydration.

Call `registerCornElements()` yourself only when you render raw `<corn-*>` tags instead of the wrappers. It is safe to call more than once.

## DOM props

Each component accepts the attributes of its host element in addition to its documented props. Anchors accept `href`, buttons accept `type` and `onClick`, and every component accepts `id`, `aria-*`, `data-*`, and event handlers.

## Migration from 0.5.x

0.7.0 is a breaking change:

- The published entry is `dist/index.js` (compiled ESM) plus `dist/index.d.ts`. JSX source under `src/` is no longer in the package. Remove `transpilePackages` for this package.
- Deep imports such as `@bootsmonday/corncob-design-language-react/src/...` and `src/custom-elements.js` are gone. Import from `@bootsmonday/corncob-design-language-react`.
- Importing the package no longer defines custom elements. Wrappers register them after hydration. Remove bundler aliases that stub `custom-elements.js`, and remove a hand-written effect whose only job is `import("@bootsmonday/corncob-design-language")`.
- `exports`, `main`, `module`, and `types` point at `dist/`. `sideEffects` is `false`.
