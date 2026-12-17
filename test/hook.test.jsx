import React, { useRef, useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act, screen } from '@testing-library/react';
import { useOnClickOutside } from '../src/index.js';

function Box({ onOutside, options, name = 'box' }) {
  const ref = useRef(null);
  useOnClickOutside(ref, onOutside, options);
  return (
    <div ref={ref} data-testid={name}>
      <button data-testid={`${name}-inside`} />
    </div>
  );
}

describe(`useOnClickOutside on React ${React.version}`, () => {
  it('calls the handler for outside clicks only', () => {
    const onOutside = vi.fn();
    render(<Box onOutside={onOutside} />);
    fireEvent.mouseDown(screen.getByTestId('box-inside'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    fireEvent.touchStart(document.body);
    expect(onOutside).toHaveBeenCalledTimes(2);
  });

  it('accepts several refs', () => {
    const onOutside = vi.fn();
    function Two() {
      const a = useRef(null);
      const b = useRef(null);
      useOnClickOutside([a, b], onOutside);
      return (
        <>
          <div ref={a} data-testid="a" />
          <div data-testid="between" />
          <div ref={b} data-testid="b" />
        </>
      );
    }
    render(<Two />);
    fireEvent.mouseDown(screen.getByTestId('a'));
    fireEvent.mouseDown(screen.getByTestId('b'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTestId('between'));
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('honours the ignore class, eventTypes and disabled options', () => {
    const onOutside = vi.fn();
    const { rerender } = render(
      <>
        <Box onOutside={onOutside} options={{ eventTypes: 'click', outsideClickIgnoreClass: 'skip' }} />
        <span className="skip" data-testid="skip" />
      </>,
    );
    fireEvent.mouseDown(document.body);
    fireEvent.click(screen.getByTestId('skip'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.click(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);

    rerender(<Box onOutside={onOutside} options={{ eventTypes: 'click', disabled: true }} />);
    fireEvent.click(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('always calls the latest handler without re-subscribing', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Box onOutside={first} />);
    const subscriptions = add.mock.calls.length;
    rerender(<Box onOutside={second} />);
    expect(add.mock.calls.length).toBe(subscriptions);
    fireEvent.mouseDown(document.body);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('does nothing while the ref is empty', () => {
    const onOutside = vi.fn();
    function Maybe({ show }) {
      const ref = useRef(null);
      useOnClickOutside(ref, onOutside);
      return show ? <div ref={ref} /> : null;
    }
    const { rerender } = render(<Maybe show={false} />);
    fireEvent.mouseDown(document.body);
    expect(onOutside).not.toHaveBeenCalled();
    rerender(<Maybe show />);
    fireEvent.mouseDown(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('keeps several hooks independent and cleans up on unmount', () => {
    const onA = vi.fn();
    const onB = vi.fn();
    const { unmount } = render(
      <>
        <Box name="a" onOutside={onA} />
        <Box name="b" onOutside={onB} />
      </>,
    );
    fireEvent.mouseDown(screen.getByTestId('a-inside'));
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(1);
    unmount();
    fireEvent.mouseDown(document.body);
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(1);
  });

  it('closes a menu that was opened by a click, without closing it on that same click', () => {
    function Dropdown() {
      const [open, setOpen] = useState(false);
      const ref = useRef(null);
      useOnClickOutside(ref, () => setOpen(false), { disabled: !open });
      return (
        <>
          <button data-testid="toggle" onMouseDown={() => setOpen(true)} />
          {open && <ul ref={ref} data-testid="list" />}
        </>
      );
    }
    render(<Dropdown />);
    fireEvent.mouseDown(screen.getByTestId('toggle'));
    expect(screen.queryByTestId('list')).not.toBeNull();
    fireEvent.mouseDown(screen.getByTestId('list'));
    expect(screen.queryByTestId('list')).not.toBeNull();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByTestId('list')).toBeNull();
  });

  it('passes preventDefault and stopPropagation through', () => {
    render(<Box onOutside={() => {}} options={{ preventDefault: true, stopPropagation: true }} />);
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
  });
});
