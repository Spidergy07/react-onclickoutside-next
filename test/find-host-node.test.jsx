// Checks findHostNode against the real ReactDOM.findDOMNode on React 18,
// where findDOMNode still exists, across the shapes a wrapped component can take.
import React from 'react';
import * as ReactDOM from 'react-dom';
import { createPortal } from 'react-dom';
import { beforeEach, describe, it, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import { findHostNode } from '../src/find-host-node.js';

const legacyFindDOMNode = ReactDOM.findDOMNode;

class Probe extends React.Component {
  render() {
    return this.props.children;
  }
}

function Swapper({ step }) {
  if (step % 4 === 0) return <div>div</div>;
  if (step % 4 === 1) return null;
  if (step % 4 === 2) return 'text';
  return (
    <>
      {null}
      <span>a</span>
      <b>b</b>
    </>
  );
}

const shapes = {
  element: () => <div id="x" />,
  fragment: () => (
    <>
      <i />
      <b />
    </>
  ),
  'leading null': () => (
    <>
      {null}
      {false}
      <em />
    </>
  ),
  text: () => 'just text',
  null: () => null,
  nested: () => (
    <Probe>
      <Probe>
        <section />
      </Probe>
    </Probe>
  ),
  portal: () => createPortal(<div className="portal" />, document.body),
  memo: () => React.createElement(React.memo(() => <p />)),
  'context provider': () => {
    const Ctx = React.createContext(null);
    return (
      <Ctx.Provider value={1}>
        <ul />
      </Ctx.Provider>
    );
  },
};

describe.skipIf(!legacyFindDOMNode)(`findHostNode matches findDOMNode on React ${React.version}`, () => {
  // React 18.3 logs a one-time deprecation warning for findDOMNode itself.
  beforeEach(() => allowConsole(/findDOMNode is deprecated/));

  for (const [name, make] of Object.entries(shapes)) {
    it(name, () => {
      const ref = React.createRef();
      render(<Probe ref={ref}>{make()}</Probe>);
      expect(findHostNode(ref.current)).toBe(legacyFindDOMNode(ref.current));
    });
  }

  it('stays equal across updates that alternate the fiber copies', () => {
    const ref = React.createRef();
    const { rerender } = render(
      <Probe ref={ref}>
        <Swapper step={0} />
      </Probe>,
    );
    for (let step = 0; step < 12; step++) {
      rerender(
        <Probe ref={ref}>
          <Swapper step={step} />
        </Probe>,
      );
      expect(findHostNode(ref.current)).toBe(legacyFindDOMNode(ref.current));
    }
  });

  it('stays equal when only a child re-renders (bailout keeps the old fiber copy on the instance)', () => {
    const ref = React.createRef();
    let bump;
    function Inner() {
      const [n, setN] = React.useState(0);
      bump = () => setN(v => v + 1);
      return n % 2 ? <span>odd</span> : <div>even</div>;
    }
    render(
      <Probe ref={ref}>
        <Inner />
      </Probe>,
    );
    for (let i = 0; i < 6; i++) {
      act(() => bump());
      expect(findHostNode(ref.current)).toBe(legacyFindDOMNode(ref.current));
    }
  });
});

describe(`findHostNode on React ${React.version}`, () => {
  it('returns null for unmounted or non-React values', () => {
    const ref = React.createRef();
    const { unmount } = render(
      <Probe ref={ref}>
        <div />
      </Probe>,
    );
    const instance = ref.current;
    expect(findHostNode(instance)).toBeInstanceOf(HTMLDivElement);
    unmount();
    expect(findHostNode(instance)).toBeNull();
    expect(findHostNode(null)).toBeNull();
    expect(findHostNode({})).toBeNull();
  });

  it('returns the committed node after child-only updates', () => {
    const ref = React.createRef();
    let bump;
    function Inner() {
      const [n, setN] = React.useState(0);
      bump = () => setN(v => v + 1);
      return n % 2 ? <span data-n={n} /> : <div data-n={n} />;
    }
    const { container } = render(
      <Probe ref={ref}>
        <Inner />
      </Probe>,
    );
    for (let i = 0; i < 6; i++) {
      act(() => bump());
      expect(findHostNode(ref.current)).toBe(container.firstChild);
    }
  });
});
