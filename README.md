# react-onclickoutside-next

A maintained React 19 fork of [react-onclickoutside](https://github.com/Pomax/react-onclickoutside) by Mike "Pomax" Kamermans and contributors. Same `onClickOutside` HOC, same props, same defaults, without `ReactDOM.findDOMNode`, plus a `useOnClickOutside` hook.

Upstream 6.13.2 imports `findDOMNode`, which React 19 removed, so it fails as soon as it loads. The React 19 request ([Pomax/react-onclickoutside#401](https://github.com/Pomax/react-onclickoutside/issues/401)) was closed upstream without a fix. This fork exists so that apps and libraries that still depend on the HOC can move to React 19 without rewriting those components.

All credit for the original library goes to Pomax and the upstream contributors. If your company relies on it, consider [supporting the original author](https://github.com/Pomax/react-onclickoutside/blob/master/FUNDING.md).

- Works with React 16.8 through 19 (tested on 18.3 and 19.3, smoke-tested on 16.8, 16.14 and 17).
- No wrapper element: the DOM your component renders is unchanged.
- TypeScript types included (based on `@types/react-onclickoutside`), so you can drop that package.
- ESM and CommonJS builds, `sideEffects: false`, no runtime dependencies.

## Migrating from react-onclickoutside

### You import it directly

Install the fork under the old name. Your imports stay as they are:

```sh
npm i react-onclickoutside@npm:react-onclickoutside-next
```

This writes `"react-onclickoutside": "npm:react-onclickoutside-next@^6.14.0"` into `package.json`. The same works with yarn (`yarn add react-onclickoutside@npm:react-onclickoutside-next`) and pnpm (`pnpm add react-onclickoutside@npm:react-onclickoutside-next`).

If you had `@types/react-onclickoutside` installed, remove it: the types ship with the package now.

### A dependency of yours imports it

Point every copy in the tree at the fork with an override.

npm (`package.json`):

```json
{
  "overrides": {
    "react-onclickoutside": "npm:react-onclickoutside-next@^6.14.0"
  }
}
```

If `react-onclickoutside` is also one of your own direct dependencies, npm wants the override to match it. Install the alias as shown above and use `"react-onclickoutside": "$react-onclickoutside"` as the override value.

yarn:

```json
{
  "resolutions": {
    "react-onclickoutside": "npm:react-onclickoutside-next@^6.14.0"
  }
}
```

pnpm:

```json
{
  "pnpm": {
    "overrides": {
      "react-onclickoutside": "npm:react-onclickoutside-next@^6.14.0"
    }
  }
}
```

Then reinstall and check with `npm ls react-onclickoutside` (or `yarn why`, `pnpm why`).

## What changed compared to upstream

- **No findDOMNode.** The HOC finds the element it guards in this order:
  1. `setClickOutsideRef` from the config object or from the wrapped class (same as upstream);
  2. new, opt-in: the `outsideClickRef` prop, if you enabled it with `{ outsideClickRef: true }` and the component attached it to an element;
  3. otherwise the first DOM node the component renders, which is what `findDOMNode` returned. A DOM node passed to `wrappedRef` is used as is, and for classes the lookup starts from the instance `getInstance()` returns, both as upstream.

  Step 3 walks React's internal fiber tree from the component instance, the same walk `findDOMNode` did internally. It adds nothing to the DOM, so tables, SVG and CSS child selectors keep working. It does rely on React internals that have been stable from React 16 to 19; if you want to stay on public API only, use `outsideClickRef` or `setClickOutsideRef`. On React 19, elements React hoists into `<head>` (`<title>`, `<meta>`, `<link>`, async `<script>`) are skipped, since they are not inside your component.
- **The element is cached and looked up again when it leaves the document**, so a wrapped component that swaps its root element with its own state is still handled, without walking the tree on every click.
- **Arrow functions, `React.memo` and `forwardRef` can be wrapped.** Upstream threw on mount for these (`Cannot read properties of undefined (reading 'getInstance')`) unless they passed something to `wrappedRef`. `React.memo` around a class now gets a real `ref`, so its `handleClickOutside` method is found.
- **`useOnClickOutside` hook** for function components, with the same options.
- **Types ship with the package**, extended with `setClickOutsideRef`, `outsideClickRef` and the hook.
- No UMD build anymore. React 19 itself no longer ships UMD files.

## Usage

### Class component (HOC)

```js
import React, { Component } from "react";
import onClickOutside from "react-onclickoutside";

class Menu extends Component {
  handleClickOutside = (evt) => {
    this.props.onClose();
  };

  render() {
    return <ul className="menu">...</ul>;
  }
}

export default onClickOutside(Menu);
```

CommonJS: `const onClickOutside = require("react-onclickoutside").default;`

### Function component (HOC)

Pass the handler as a prop:

```js
const Menu = onClickOutside(function Menu() {
  return <ul className="menu">...</ul>;
});

<Menu handleClickOutside={() => setOpen(false)} />;
```

To choose which element counts as inside, enable `outsideClickRef` and attach it:

```js
const Popover = onClickOutside(
  function Popover({ outsideClickRef, title }) {
    return (
      <div>
        <h2>{title}</h2>
        <div ref={outsideClickRef} className="popover-body">...</div>
      </div>
    );
  },
  { outsideClickRef: true },
);
```

It is opt-in so that components which spread their remaining props onto a DOM element do not get a new unknown-prop warning.

### Hook

```js
import { useRef, useState } from "react";
import { useOnClickOutside } from "react-onclickoutside";

function Dropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOnClickOutside(ref, () => setOpen(false), { disabled: !open });

  return (
    <div ref={ref}>
      <button onClick={() => setOpen(!open)}>Menu</button>
      {open && <ul>...</ul>}
    </div>
  );
}
```

`useOnClickOutside(refs, handler, options?)`

- `refs`: a ref object, a DOM element, or an array of either. A click inside any of them counts as inside.
- `handler(event)`: always the latest one you passed; changing it does not re-subscribe.
- `options`: `eventTypes`, `outsideClickIgnoreClass`, `preventDefault`, `stopPropagation`, `excludeScrollbar` (same meaning and defaults as the HOC props below) and `disabled`.

## HOC props

| Prop | Default | Meaning |
| --- | --- | --- |
| `handleClickOutside` | | Handler for function components, or to override the class method. |
| `eventTypes` | `["mousedown", "touchstart"]` | Event name or array of names to listen for on `document`. |
| `outsideClickIgnoreClass` | `"ignore-react-onclickoutside"` | Clicks on elements with this class, or inside them, are ignored. Exported as `IGNORE_CLASS_NAME`. |
| `disableOnClickOutside` | `false` | Mount without listening. Call `enableOnClickOutside()` later. |
| `preventDefault` | `false` | Call `event.preventDefault()`. Touch listeners are passive unless this is set. |
| `stopPropagation` | `false` | Call `event.stopPropagation()`. Each instance has its own document listener, so this does not stop other instances. |
| `excludeScrollbar` | `false` | Ignore clicks on the page scrollbar. Can also be set in the config object. |

The wrapped component receives `enableOnClickOutside()` and `disableOnClickOutside()` as props (plus `outsideClickRef` when enabled in the config). The wrapper instance has `getInstance()` (the wrapped class instance) and the static `getClass()`.

### Config object

`onClickOutside(Component, config)`:

- `handleClickOutside: instance => handler` to use a method other than `handleClickOutside`.
- `excludeScrollbar: true` to make that the default for every instance.
- `setClickOutsideRef: () => instance => element` to choose the element yourself.
- `outsideClickRef: true` to pass the `outsideClickRef` prop described above.

A class can also define `setClickOutsideRef()` returning the element.

If no handler is found, the HOC throws on the first outside click, as upstream does.

## Limitations

- The default lookup (step 3 above) reads React's fiber tree, which is not public API. It is checked against the real `findDOMNode` on React 18 in the test suite and works on 16.8 to 19.3, but a future React major could change it. `outsideClickRef` and `setClickOutsideRef` avoid it.
- Like `findDOMNode`, only the first DOM node counts. If a component returns a fragment, clicks on its later siblings count as outside; use `outsideClickRef` on a wrapper you render yourself if that matters.

## Development

```sh
npm ci
npm run verify   # build, tests, type tests, tests of the built files, publint and attw
```

Run the tests against React 18 with `npm i --no-save react@18.3.1 react-dom@18.3.1 && npm test`. On React 18 the suite also compares the node lookup with the real `findDOMNode`.

## License

MIT. Original work copyright Mike "Pomax" Kamermans, fork changes copyright Spidergy07. See [LICENSE](LICENSE).
