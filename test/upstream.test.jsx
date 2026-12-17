// Port of the upstream test/test.js (mocha + react-dom/test-utils) to
// Vitest + @testing-library/react, which runs on React 18 and 19.
// The assertions are the same; renderIntoDocument/ReactDOM.render became render().
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import wrapComponent from '../src/index.js';

const mousedown = () => act(() => document.dispatchEvent(new Event('mousedown')));

function renderWithRef(element) {
  const ref = React.createRef();
  const result = render(React.cloneElement(element, { ref }));
  return { ...result, component: ref.current };
}

describe('onclickoutside hoc (upstream suite)', () => {
  class Component extends React.Component {
    constructor(props) {
      super(props);
      this.state = { clickOutsideHandled: false, timesHandlerCalled: 0 };
    }

    toggleEnableClickOutside(on) {
      if (on) this.props.enableOnClickOutside();
      else this.props.disableOnClickOutside();
    }

    handleClickOutside(event) {
      if (event === undefined) throw new Error('event cannot be undefined');
      this.setState(s => ({ clickOutsideHandled: true, timesHandlerCalled: s.timesHandlerCalled + 1 }));
    }

    render() {
      return <div />;
    }
  }

  const WrappedComponent = wrapComponent(Component);

  it('should call handleClickOutside when clicking the document', () => {
    const { component } = renderWithRef(<WrappedComponent />);
    expect(component).toBeTruthy();
    mousedown();
    expect(component.getInstance().state.clickOutsideHandled).toBe(true);
  });

  it('should throw an error when the outside click arrives and there is no handler', () => {
    class BadComponent extends React.Component {
      render() {
        return <div />;
      }
    }
    const Wrapped = wrapComponent(BadComponent);
    const { component } = renderWithRef(<Wrapped />);
    expect(() => component.__outsideClickHandler(new Event('mousedown'))).toThrow(
      /lacks a handleClickOutside\(event\) function/,
    );
  });

  describe('with instance method', () => {
    it('and class inheritance, should call the specified handler when clicking the document', () => {
      class C extends React.Component {
        state = { clickOutsideHandled: false };
        handleClickOutside(event) {
          if (event === undefined) throw new Error('event cannot be undefined');
          this.setState({ clickOutsideHandled: true });
        }
        render() {
          return <div />;
        }
      }
      const { component } = renderWithRef(React.createElement(wrapComponent(C)));
      mousedown();
      expect(component.getInstance().state.clickOutsideHandled).toBe(true);
    });
  });

  describe('with property', () => {
    it('and class inheritance, should call the specified handler when clicking the document', () => {
      class C extends React.Component {
        render() {
          return <div />;
        }
      }
      let clickOutsideHandled = false;
      const Wrapped = wrapComponent(C);
      render(
        <Wrapped
          handleClickOutside={event => {
            if (event === undefined) throw new Error('event cannot be undefined');
            clickOutsideHandled = true;
          }}
        />,
      );
      mousedown();
      expect(clickOutsideHandled).toBe(true);
    });

    it('and stateless function, should call the specified handler when clicking the document', () => {
      const C = () => <div />;
      let clickOutsideHandled = false;
      const Wrapped = wrapComponent(C);
      render(
        <Wrapped
          handleClickOutside={event => {
            if (event === undefined) throw new Error('event cannot be undefined');
            clickOutsideHandled = true;
          }}
        />,
      );
      mousedown();
      expect(clickOutsideHandled).toBe(true);
    });
  });

  it('should throw an error when a custom handler is specified, but the component does not implement it', () => {
    class BadComponent extends React.Component {
      render() {
        return <div />;
      }
    }
    const Wrapped = wrapComponent(BadComponent, {
      handleClickOutside: instance => instance.nonExistentMethod,
    });
    // React logs the error thrown from componentDidMount.
    allowConsole(/lacks a function for processing outside click events|above error occurred|error boundary/i);
    // React 18 re-dispatches the error as a window error event; mark it handled
    // so jsdom does not print it.
    const swallow = e => e.preventDefault();
    window.addEventListener('error', swallow);
    try {
      expect(() => render(<Wrapped />)).toThrow(/lacks a function for processing outside click events/);
    } finally {
      window.removeEventListener('error', swallow);
    }
  });

  it('should not call handleClickOutside if this.props.disableOnClickOutside() is called, until this.props.enableOnClickOutside() is called.', () => {
    const { component } = renderWithRef(<WrappedComponent />);
    const instance = component.getInstance();
    mousedown();
    expect(instance.state.timesHandlerCalled).toBe(1);

    act(() => instance.toggleEnableClickOutside(false));
    mousedown();
    expect(instance.state.timesHandlerCalled).toBe(1);

    act(() => instance.toggleEnableClickOutside(true));
    mousedown();
    expect(instance.state.timesHandlerCalled).toBe(2);
  });

  it('should register only one click outside listener per instance', () => {
    let i = 0;
    const C = wrapComponent(
      class extends React.Component {
        componentDidMount() {
          this.props.enableOnClickOutside();
        }
        handleClickOutside() {
          ++i;
        }
        render() {
          return <div />;
        }
      },
    );
    render(<C />);
    mousedown();
    expect(i).toBe(1);
  });

  describe('with child rendering as null', () => {
    let counter;
    let container;
    let root;

    beforeEach(() => {
      counter = 0;
    });

    it("shouldn't throw an error when wrapped SFC renders as null", () => {
      expect(() => wrapComponent(() => null)).not.toThrow();
    });

    class ClassComponent extends React.Component {
      handleClickOutside() {
        counter++;
      }
      componentDidUpdate() {
        if (this.props.callDisableOnClickOutside) this.props.disableOnClickOutside();
        if (this.props.callEnableOnClickOutside) this.props.enableOnClickOutside();
      }
      render() {
        return this.props.renderNull ? null : <div />;
      }
    }
    const Wrapped = wrapComponent(ClassComponent);

    // The upstream suite shares one container across these three tests.
    const rerender = props => {
      if (!container) {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
      }
      act(() => root.render(<Wrapped {...props} />));
    };

    it('should render fine when wrapped component renders as null', () => {
      rerender({ renderNull: true });
      mousedown();
      expect(counter).toBe(0);
    });

    it('should attach and deattach event listener on updates', () => {
      rerender({ renderNull: false });
      mousedown();
      expect(counter).toBe(1);

      rerender({ renderNull: true });
      mousedown();
      expect(counter).toBe(1);
    });

    it('should handle disabling and enabling onClickOutside listener when having no DOM node', () => {
      rerender({ renderNull: true, callEnableOnClickOutside: true });
      mousedown();
      expect(counter).toBe(0);

      rerender({ renderNull: true, callDisableOnClickOutside: true });
      mousedown();
      expect(counter).toBe(0);
      act(() => root.unmount());
      container.remove();
    });
  });

  describe('with advanced settings disableOnclickOutside', () => {
    class C extends React.Component {
      state = { clickOutsideHandled: false };
      handleClickOutside(event) {
        if (event === undefined) throw new Error('event cannot be undefined');
        this.setState({ clickOutsideHandled: true });
      }
      render() {
        return <div />;
      }
    }

    it('disableOnclickOutside as true should not call handleClickOutside', () => {
      const { component } = renderWithRef(React.createElement(wrapComponent(C), { disableOnClickOutside: true }));
      mousedown();
      expect(component.getInstance().state.clickOutsideHandled).toBe(false);
    });

    it('disableOnclickOutside as true should not call handleClickOutside until enableOnClickOutside is called', () => {
      const { component } = renderWithRef(React.createElement(wrapComponent(C), { disableOnClickOutside: true }));
      const instance = component.getInstance();
      mousedown();
      expect(instance.state.clickOutsideHandled).toBe(false);

      act(() => instance.props.enableOnClickOutside());
      mousedown();
      expect(instance.state.clickOutsideHandled).toBe(true);
    });
  });

  describe('with setClickOutsideRef configured instead of findDOMNode', () => {
    class C extends React.Component {
      callbackCalled = false;
      clickOutsideRef = null;
      handleClickOutside() {}
      setClickOutsideRef() {
        this.callbackCalled = true;
        return this.clickOutsideRef;
      }
      render() {
        return (
          <div
            ref={c => {
              this.clickOutsideRef = c;
            }}
          />
        );
      }
    }

    it('uses the DOM node defined by setClickOutsideRef in a class', () => {
      const { component } = renderWithRef(React.createElement(wrapComponent(C)));
      mousedown();
      expect(component.getInstance().callbackCalled).toBe(true);
    });

    it('uses the DOM node defined by setClickOutsideRef in a function', () => {
      let callbackCalled = false;
      let ref = null;
      function FuncComponent() {
        FuncComponent.setClickOutsideRef = () => {
          callbackCalled = true;
          return ref;
        };
        return (
          <div
            ref={c => {
              ref = c;
            }}
          />
        );
      }
      const Wrapped = wrapComponent(FuncComponent, {
        setClickOutsideRef: () => FuncComponent.setClickOutsideRef,
        handleClickOutside: () => () => {},
      });
      render(<Wrapped />);
      mousedown();
      expect(callbackCalled).toBe(true);
    });
  });

  describe('using onclickoutside when react app is rendered inside shadow DOM', () => {
    it('should call the specified handler when clicking the document', () => {
      class C extends React.Component {
        state = { clickOutsideHandled: false };
        handleClickOutside(event) {
          if (event === undefined) throw new Error('event cannot be undefined');
          this.setState({ clickOutsideHandled: true });
        }
        render() {
          return <div />;
        }
      }
      const Wrapped = wrapComponent(C);
      const host = document.createElement('div');
      document.body.appendChild(host);
      host.attachShadow({ mode: 'open' });
      const ref = React.createRef();
      const root = createRoot(host.shadowRoot);
      act(() => root.render(<Wrapped ref={ref} />));
      mousedown();
      expect(ref.current.getInstance().state.clickOutsideHandled).toBe(true);
      act(() => root.unmount());
      host.remove();
    });
  });
});
