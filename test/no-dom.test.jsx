// @vitest-environment node
// Port of upstream test/no-dom-test.js: rendering without a DOM must not throw.
// react-test-renderer is deprecated in React 19, so this uses react-dom/server.
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import onClickOutside, { useOnClickOutside } from '../src/index.js';

describe('onclickoutside with no DOM', () => {
  it('does not throw when rendered in an environment with no DOM', () => {
    class Component extends React.Component {
      handleClickOutside() {}
      render() {
        return <div>hi</div>;
      }
    }
    const Wrapped = onClickOutside(Component);
    expect(typeof document).toBe('undefined');
    expect(renderToString(<Wrapped />)).toBe('<div>hi</div>');
  });

  it('the hook renders on the server', () => {
    function Hooked() {
      const ref = React.useRef(null);
      useOnClickOutside(ref, () => {});
      return <div ref={ref}>hook</div>;
    }
    expect(renderToString(<Hooked />)).toBe('<div>hook</div>');
  });
});
