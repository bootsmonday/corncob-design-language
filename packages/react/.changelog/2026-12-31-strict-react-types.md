---
type: Fixed
scope: types
---

React 19 consumers can typecheck the published wrappers. Declaration emit now runs with `strict` and `checkJs`, and component return types use `React.JSX.Element` instead of the removed global `JSX` namespace.

Public type updates:
- `registerCornElements()` is `Promise<boolean>` instead of `any`.
- `joinClassNames()` accepts the same falsy parts the runtime already filtered out.
- `CornButton` accepts polymorphic host attributes and an `HTMLElement` ref, matching the existing `as` prop.
- `CornFormItem` accepts fieldset hosts and refs used by checkbox, radio, and toggle groups.

These widenings are compatible with existing valid usage. Internal JSX types for `corn-*` elements stay in the build and are not published.
