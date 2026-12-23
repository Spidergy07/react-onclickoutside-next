# Changelog

## 6.14.1

No code changes. Published from GitHub Actions with npm provenance.

## 6.14.0 (react-onclickoutside-next)

First release of the maintained fork, based on react-onclickoutside 6.13.2.

- React 19 support: `findDOMNode` is no longer used. The guarded element comes from `setClickOutsideRef`, the new opt-in `outsideClickRef` prop (`{ outsideClickRef: true }` in the config), or the first DOM node the component renders (found through the component instance, without adding DOM). Elements React 19 hoists into `<head>` are skipped.
- The guarded element is looked up again when the cached one has left the document, so components that swap their root element are handled.
- Fix: wrapping arrow functions, `React.memo` and `forwardRef` components no longer throws on mount. `React.memo` around a class receives a real `ref`.
- New `useOnClickOutside(refs, handler, options)` hook.
- TypeScript types are bundled (from `@types/react-onclickoutside` 6.7, plus `setClickOutsideRef`, `outsideClickRef`, `IGNORE_CLASS_NAME` and the hook).
- Package: ESM (`.mjs`) and CommonJS builds behind `exports`, `sideEffects: false`, peer range `react`/`react-dom` `>=16.8 <20`. The UMD build was dropped.
- Tests moved from mocha + react-dom/test-utils to Vitest + Testing Library and run on React 18.3 and 19.3.

## Upstream history

v6.10.0

- Update react & react-dom peer-dep to support 17.x

v6.9.0

- Added strictMode compatibility.
- Added a changelog, cursorily filled in previous version information.

v6.x

Updated for React 16, using `class` notation

v5.x

Removed React mixin

v4.10

Updated for React 15, as both mixin and HOC.

v2.5 through v4.9

Updates based on React 0.14

v2.4 and below

React 0.12/0.13
