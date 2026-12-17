import React from 'react';
import { createPortal } from 'react-dom';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act, screen } from '@testing-library/react';
import onClickOutside, { IGNORE_CLASS_NAME } from '../src/index.js';

function makeMenu(name = 'menu') {
  class Menu extends React.Component {
    handleClickOutside(event) {
      this.props.onOutside(event);
    }
    render() {
      return (
        <div data-testid={name}>
          <button data-testid={`${name}-inside`}>inside</button>
          {this.props.children}
        </div>
      );
    }
  }
  return onClickOutside(Menu);
}

function outsideTarget() {
  const outside = document.createElement('button');
  outside.textContent = 'outside';
  document.body.appendChild(outside);
  return outside;
}

describe(`HOC on React ${React.version}`, () => {
  it('calls the handler for clicks outside and not for clicks inside', () => {
    const Menu = makeMenu();
    const onOutside = vi.fn();
    render(<Menu onOutside={onOutside} />);
    const outside = outsideTarget();

    fireEvent.mouseDown(screen.getByTestId('menu-inside'));
    fireEvent.mouseDown(screen.getByTestId('menu'));
    expect(onOutside).not.toHaveBeenCalled();

    fireEvent.mouseDown(outside);
    fireEvent.mouseDown(document.body);
    expect(onOutside).toHaveBeenCalledTimes(2);
    expect(onOutside.mock.calls[0][0].type).toBe('mousedown');
    outside.remove();
  });

  it('works for function components, including arrow functions, memo and forwardRef', () => {
    const handlers = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    function Plain() {
      return <span data-testid="plain">x</span>;
    }
    const Arrow = () => <span data-testid="arrow">x</span>;
    const Memo = React.memo(() => <span data-testid="memo">x</span>);
    const Forward = React.forwardRef((props, ref) => (
      <span ref={ref} data-testid="forward">
        x
      </span>
    ));
    const Wrapped = [Plain, Arrow, Memo, Forward].map(c => onClickOutside(c));
    render(
      <>
        {Wrapped.map((W, i) => (
          <W key={i} handleClickOutside={handlers[i]} />
        ))}
      </>,
    );
    fireEvent.mouseDown(screen.getByTestId('plain'));
    expect(handlers.map(h => h.mock.calls.length)).toEqual([0, 1, 1, 1]);
    fireEvent.mouseDown(screen.getByTestId('forward'));
    expect(handlers.map(h => h.mock.calls.length)).toEqual([1, 2, 2, 1]);
  });

  it('treats the first DOM node as the component, like findDOMNode did', () => {
    // A fragment: only the first element counts as inside, as with findDOMNode.
    const Frag = onClickOutside(function Frag() {
      return (
        <>
          <p data-testid="first">first</p>
          <p data-testid="second">second</p>
        </>
      );
    });
    const handler = vi.fn();
    render(<Frag handleClickOutside={handler} />);
    fireEvent.mouseDown(screen.getByTestId('first'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTestId('second'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not add any wrapper element to the DOM', () => {
    const Row = onClickOutside(function Row() {
      return (
        <tr>
          <td>cell</td>
        </tr>
      );
    });
    const { container } = render(
      <table>
        <tbody>
          <Row handleClickOutside={() => {}} />
        </tbody>
      </table>,
    );
    expect(container.innerHTML).toBe('<table><tbody><tr><td>cell</td></tr></tbody></table>');
  });

  it('follows the root element when the wrapped component swaps it with its own state', () => {
    let setTag;
    const Swap = onClickOutside(function Swap() {
      const [tag, set] = React.useState('a');
      setTag = set;
      return tag === 'a' ? <div data-testid="a">a</div> : <section data-testid="b">b</section>;
    });
    const handler = vi.fn();
    render(<Swap handleClickOutside={handler} />);
    fireEvent.mouseDown(screen.getByTestId('a'));
    expect(handler).not.toHaveBeenCalled();
    act(() => setTag('b'));
    fireEvent.mouseDown(screen.getByTestId('b'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('keeps finding the right node across many parent re-renders', () => {
    const Menu = makeMenu();
    const onOutside = vi.fn();
    const { rerender } = render(<Menu onOutside={onOutside} />);
    for (let i = 0; i < 5; i++) {
      rerender(
        <Menu onOutside={onOutside}>
          <i data-testid={`child-${i}`}>{i}</i>
        </Menu>,
      );
      fireEvent.mouseDown(screen.getByTestId(`child-${i}`));
      fireEvent.mouseDown(screen.getByTestId('menu-inside'));
    }
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('uses the outsideClickRef prop when enabled in the config', () => {
    const Panel = onClickOutside(
      function Panel({ outsideClickRef }) {
        return (
          <div>
            <span data-testid="header">header</span>
            <div ref={outsideClickRef} data-testid="body">
              body
            </div>
          </div>
        );
      },
      { outsideClickRef: true },
    );
    const handler = vi.fn();
    render(<Panel handleClickOutside={handler} />);
    fireEvent.mouseDown(screen.getByTestId('body'));
    expect(handler).not.toHaveBeenCalled();
    // The header is outside the element the ref was attached to.
    fireEvent.mouseDown(screen.getByTestId('header'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not pass outsideClickRef unless asked, so spread props stay clean', () => {
    const seen = [];
    // The props upstream injects, stripped as a typical wrapped component does.
    // eslint-disable-next-line no-unused-vars
    const Spread = onClickOutside(function Spread({
      enableOnClickOutside,
      disableOnClickOutside,
      handleClickOutside,
      eventTypes,
      outsideClickIgnoreClass,
      preventDefault,
      stopPropagation,
      wrappedRef,
      ...rest
    }) {
      seen.push(Object.keys(rest));
      return <div {...rest} />;
    });
    render(<Spread handleClickOutside={() => {}} id="spread" />);
    expect(seen[0]).toEqual(['id']);
  });

  it.skipIf(REACT_MAJOR < 19)('skips elements React 19 hoists into <head>', () => {
    const Page = onClickOutside(function Page() {
      return (
        <>
          <title>Menu</title>
          <link rel="stylesheet" href="/menu.css" precedence="default" />
          <div data-testid="menu">menu</div>
        </>
      );
    });
    allowConsole(/menu\.css|stylesheet/i);
    const handler = vi.fn();
    render(<Page handleClickOutside={handler} />);
    fireEvent.mouseDown(screen.getByTestId('menu'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('wraps React.memo around a class and reaches its handleClickOutside', () => {
    const onOutside = vi.fn();
    class Inner extends React.Component {
      handleClickOutside() {
        onOutside();
      }
      render() {
        return <div data-testid="memo-class" />;
      }
    }
    const Wrapped = onClickOutside(React.memo(Inner));
    const ref = React.createRef();
    render(<Wrapped ref={ref} />);
    expect(ref.current.getInstance()).toBeInstanceOf(Inner);
    fireEvent.mouseDown(screen.getByTestId('memo-class'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('uses the DOM node a forwardRef component passes to wrappedRef, as upstream did', () => {
    const received = [];
    const Field = React.forwardRef(function Field({ wrappedRef }, ref) {
      return (
        <div>
          <span data-testid="label">label</span>
          <input data-testid="input" ref={wrappedRef} />
        </div>
      );
    });
    const Wrapped = onClickOutside(Field, {
      handleClickOutside: instance => event => received.push([instance, event.target]),
    });
    render(<Wrapped />);
    const input = screen.getByTestId('input');
    fireEvent.mouseDown(input);
    expect(received).toHaveLength(0);
    fireEvent.mouseDown(screen.getByTestId('label'));
    expect(received).toHaveLength(1);
    expect(received[0][0]).toBe(input);
  });

  it("guards the node of the instance returned by a wrapped class's getInstance()", () => {
    const handler = vi.fn();
    // Upstream resolves both the handler and the node through getInstance().
    class Inner extends React.Component {
      handleClickOutside() {
        handler();
      }
      render() {
        return <section data-testid="inner" />;
      }
    }
    class Outer extends React.Component {
      inner = React.createRef();
      getInstance() {
        return this.inner.current;
      }
      render() {
        return (
          <div data-testid="outer">
            <Inner ref={this.inner} />
          </div>
        );
      }
    }
    const Wrapped = onClickOutside(Outer);
    render(<Wrapped />);
    fireEvent.mouseDown(screen.getByTestId('inner'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTestId('outer'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('treats a portal root as the component node, matching findDOMNode', () => {
    const Modal = onClickOutside(function Modal() {
      return createPortal(<div data-testid="modal">modal</div>, document.body);
    });
    const handler = vi.fn();
    render(<Modal handleClickOutside={handler} />);
    fireEvent.mouseDown(screen.getByTestId('modal'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  describe('ignore class', () => {
    it('ignores clicks on elements with the default ignore class and their children', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      render(
        <>
          <Menu onOutside={onOutside} />
          <div className={IGNORE_CLASS_NAME}>
            <span data-testid="ignored-child">ignored</span>
          </div>
        </>,
      );
      expect(IGNORE_CLASS_NAME).toBe('ignore-react-onclickoutside');
      fireEvent.mouseDown(screen.getByTestId('ignored-child'));
      expect(onOutside).not.toHaveBeenCalled();
      fireEvent.mouseDown(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('supports a custom outsideClickIgnoreClass', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      render(
        <>
          <Menu onOutside={onOutside} outsideClickIgnoreClass="toggle" />
          <button className="toggle" data-testid="toggle" />
          <button className={IGNORE_CLASS_NAME} data-testid="default-class" />
        </>,
      );
      fireEvent.mouseDown(screen.getByTestId('toggle'));
      expect(onOutside).not.toHaveBeenCalled();
      // With a custom class the default one no longer applies.
      fireEvent.mouseDown(screen.getByTestId('default-class'));
      expect(onOutside).toHaveBeenCalledTimes(1);
    });
  });

  describe('enable and disable', () => {
    it('starts disabled with disableOnClickOutside and can be enabled and disabled again', () => {
      let api;
      class Menu extends React.Component {
        componentDidMount() {
          api = this.props;
        }
        handleClickOutside() {
          this.props.onOutside();
        }
        render() {
          return <div />;
        }
      }
      const Wrapped = onClickOutside(Menu);
      const onOutside = vi.fn();
      render(<Wrapped onOutside={onOutside} disableOnClickOutside />);
      fireEvent.mouseDown(document.body);
      expect(onOutside).not.toHaveBeenCalled();

      act(() => api.enableOnClickOutside());
      act(() => api.enableOnClickOutside()); // a second call must not add a second listener
      fireEvent.mouseDown(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);

      act(() => api.disableOnClickOutside());
      fireEvent.mouseDown(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('exposes enable/disable on the wrapper instance', () => {
      const Menu = makeMenu();
      const ref = React.createRef();
      const onOutside = vi.fn();
      render(<Menu ref={ref} onOutside={onOutside} />);
      act(() => ref.current.disableOnClickOutside());
      fireEvent.mouseDown(document.body);
      act(() => ref.current.enableOnClickOutside());
      fireEvent.mouseDown(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('removes its listeners on unmount', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      const remove = vi.spyOn(document, 'removeEventListener');
      const { unmount } = render(<Menu onOutside={onOutside} />);
      unmount();
      expect(remove.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(['mousedown', 'touchstart']));
      fireEvent.mouseDown(document.body);
      expect(onOutside).not.toHaveBeenCalled();
    });
  });

  describe('events', () => {
    it('listens to touchstart by default', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      render(<Menu onOutside={onOutside} />);
      fireEvent.touchStart(screen.getByTestId('menu-inside'));
      expect(onOutside).not.toHaveBeenCalled();
      fireEvent.touchStart(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);
      expect(onOutside.mock.calls[0][0].type).toBe('touchstart');
    });

    it('registers touch listeners as passive unless preventDefault is set', () => {
      const Menu = makeMenu();
      const add = vi.spyOn(document, 'addEventListener');
      const { unmount } = render(<Menu onOutside={() => {}} eventTypes={['touchstart', 'touchmove', 'click']} />);
      const options = Object.fromEntries(add.mock.calls.map(c => [c[0], c[2]]));
      expect(options.touchstart).toEqual({ passive: true });
      expect(options.touchmove).toEqual({ passive: true });
      expect(options.click).toEqual({});
      unmount();
      add.mockClear();
      render(<Menu onOutside={() => {}} preventDefault eventTypes="touchstart" />);
      expect(add.mock.calls.find(c => c[0] === 'touchstart')[2]).toEqual({ passive: false });
    });

    it('accepts eventTypes as a string or an array', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      const { unmount } = render(<Menu onOutside={onOutside} eventTypes="click" />);
      fireEvent.mouseDown(document.body);
      expect(onOutside).not.toHaveBeenCalled();
      fireEvent.click(document.body);
      expect(onOutside).toHaveBeenCalledTimes(1);
      unmount();

      render(<Menu onOutside={onOutside} eventTypes={['touchend', 'click']} />);
      fireEvent.touchEnd(document.body);
      fireEvent.click(document.body);
      expect(onOutside).toHaveBeenCalledTimes(3);
    });

    it('calls preventDefault and stopPropagation when asked', () => {
      const Menu = makeMenu();
      render(<Menu onOutside={() => {}} preventDefault stopPropagation />);
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      const stop = vi.spyOn(event, 'stopPropagation');
      act(() => {
        document.body.dispatchEvent(event);
      });
      expect(event.defaultPrevented).toBe(true);
      expect(stop).toHaveBeenCalled();
    });

    it('ignores scrollbar clicks with excludeScrollbar', () => {
      const Menu = makeMenu();
      const onOutside = vi.fn();
      const html = document.documentElement;
      Object.defineProperty(html, 'clientWidth', { configurable: true, value: 500 });
      Object.defineProperty(html, 'clientHeight', { configurable: true, value: 500 });
      try {
        render(<Menu onOutside={onOutside} excludeScrollbar />);
        fireEvent.mouseDown(document.body, { clientX: 505, clientY: 10 });
        expect(onOutside).not.toHaveBeenCalled();
        fireEvent.mouseDown(document.body, { clientX: 10, clientY: 10 });
        expect(onOutside).toHaveBeenCalledTimes(1);
      } finally {
        delete html.clientWidth;
        delete html.clientHeight;
      }
    });
  });

  it('keeps multiple instances independent', () => {
    const A = makeMenu('a');
    const B = makeMenu('b');
    const onA = vi.fn();
    const onB = vi.fn();
    render(
      <>
        <A onOutside={onA} />
        <B onOutside={onB} />
      </>,
    );
    fireEvent.mouseDown(screen.getByTestId('a-inside'));
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(1);

    fireEvent.mouseDown(screen.getByTestId('b-inside'));
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onB).toHaveBeenCalledTimes(1);

    fireEvent.mouseDown(document.body);
    expect(onA).toHaveBeenCalledTimes(2);
    expect(onB).toHaveBeenCalledTimes(2);
  });

  it('handles nested wrapped components', () => {
    const Outer = makeMenu('outer');
    const Inner = makeMenu('inner');
    const onOuter = vi.fn();
    const onInner = vi.fn();
    render(
      <Outer onOutside={onOuter}>
        <Inner onOutside={onInner} />
      </Outer>,
    );
    fireEvent.mouseDown(screen.getByTestId('inner-inside'));
    expect(onOuter).not.toHaveBeenCalled();
    expect(onInner).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTestId('outer-inside'));
    expect(onOuter).not.toHaveBeenCalled();
    expect(onInner).toHaveBeenCalledTimes(1);
  });

  it('works under StrictMode without warnings', () => {
    const Menu = makeMenu();
    const onOutside = vi.fn();
    render(
      <React.StrictMode>
        <Menu onOutside={onOutside} />
      </React.StrictMode>,
    );
    fireEvent.mouseDown(screen.getByTestId('menu-inside'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    // StrictMode mounts twice in development; there must still be one listener.
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('works inside a resolved Suspense boundary', async () => {
    let resolve;
    const promise = new Promise(r => {
      resolve = r;
    });
    let done = false;
    promise.then(() => {
      done = true;
    });
    function Lazy() {
      if (!done) throw promise;
      return <div data-testid="lazy">lazy</div>;
    }
    const Menu = onClickOutside(Lazy);
    const handler = vi.fn();
    render(
      <React.Suspense fallback={<p data-testid="fallback">loading</p>}>
        <Menu handleClickOutside={handler} />
      </React.Suspense>,
    );
    await act(async () => {
      resolve();
      await promise;
    });
    fireEvent.mouseDown(await screen.findByTestId('lazy'));
    expect(handler).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('getClass and displayName behave as before', () => {
    class Thing extends React.Component {
      handleClickOutside() {}
      render() {
        return <div />;
      }
    }
    const Wrapped = onClickOutside(Thing);
    expect(Wrapped.displayName).toBe('OnClickOutside(Thing)');
    expect(Wrapped.getClass()).toBe(Thing);
    expect(onClickOutside(Wrapped).getClass()).toBe(Thing);
  });
});
