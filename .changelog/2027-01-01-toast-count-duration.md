---
type: Fixed
scope: toast
---

`corn-toast` now treats `count` as a number and falls back to 5 for missing, empty, non-numeric, `0`, negative, or fractional values. Per-message `duration` values that are `0`, negative, non-numeric, or missing now use the element's `duration`.
