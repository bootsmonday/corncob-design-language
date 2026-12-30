## React Package Changelog

All notable changes to this package will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are generated from markdown fragments in `.changelog/` using the React release GitHub Actions workflow.

## [Unreleased]

## [0.7.0] - 2026-12-16

### Changed

- packaging: Publish compiled ESM and TypeScript declarations from `dist/` instead of JSX source. Importing the package no longer registers custom elements or reads `document`. Wrappers call `registerCornElements()` after hydration, and component types accept pass-through DOM attributes such as `href`, `id`, and `aria-*`. Next.js does not need `transpilePackages` for this package.


## [0.5.0] - 2026-12-07

### Added

- header: Added `CornHeaderTitleLink` and `CornHeaderNavLink` for linked header titles and current-page navigation. Current links set `aria-current="page"` and the `corn-header--current` class.

### Changed

- react: The React package now requires `@bootsmonday/corncob-design-language` `^0.6.0`.


## [0.4.0] - 2026-12-05

### Changed

- react: The React package now requires `@bootsmonday/corncob-design-language` `^0.5.0`.


## [0.3.1] - 2026-11-23

### Changed

- react: The React package now requires `@bootsmonday/corncob-design-language` `^0.4.1`.


## [0.3.0] - 2026-11-23

### Fixed

- packaging: Fixed React package custom-element imports so the published package resolves its Corncob core dependency outside the monorepo.


## [0.2.0] - 2026-10-28

### Added

- typescript types: Added TypeScript types for the React components.

### Changed

- react: The React package now requires `@bootsmonday/corncob-design-language` `^0.3.2`. The wrappers use its class names and custom elements.
