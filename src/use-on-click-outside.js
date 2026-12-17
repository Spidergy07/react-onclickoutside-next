import { useEffect, useLayoutEffect, useRef } from 'react';
import * as DOMHelpers from './dom-helpers.js';
import { testPassiveEventSupport } from './detect-passive-events.js';
import { IGNORE_CLASS_NAME } from './constants.js';

const touchEvents = ['touchstart', 'touchmove'];
let passiveEventSupport;

// useLayoutEffect warns during server rendering on React 18.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function resolveNode(target) {
  if (!target) return null;
  if (typeof target === 'object' && 'current' in target) return target.current;
  return target;
}

/**
 * Call `handler` when an event happens outside the element(s) in `refs`.
 *
 * @param refs A ref object, a DOM element, or an array of either. Clicks
 *   inside any of them count as inside.
 * @param handler Called with the DOM event.
 * @param options Same names and defaults as the HOC props: eventTypes,
 *   outsideClickIgnoreClass, preventDefault, stopPropagation, excludeScrollbar,
 *   plus `disabled` to stop listening.
 */
export function useOnClickOutside(refs, handler, options) {
  const opts = options || {};
  const eventTypes = opts.eventTypes || ['mousedown', 'touchstart'];
  const ignoreClass = opts.outsideClickIgnoreClass || IGNORE_CLASS_NAME;
  const preventDefault = !!opts.preventDefault;
  const stopPropagation = !!opts.stopPropagation;
  const excludeScrollbar = !!opts.excludeScrollbar;
  const disabled = !!opts.disabled;
  const events = [].concat(eventTypes);
  const eventsKey = events.join(' ');

  // Read the latest refs and handler at event time, so passing inline values
  // does not re-subscribe on every render.
  const latest = useRef({ refs, handler });
  useIsomorphicLayoutEffect(() => {
    latest.current.refs = refs;
    latest.current.handler = handler;
  });

  useEffect(() => {
    if (disabled || typeof document === 'undefined') return undefined;
    if (passiveEventSupport === undefined) {
      passiveEventSupport = testPassiveEventSupport();
    }

    // Ignore the event that is still propagating when this effect runs,
    // e.g. the mousedown that opened the element we are now watching.
    const initTimeStamp = typeof performance !== 'undefined' ? performance.now() : 0;
    const types = eventsKey.split(' ');

    const listener = event => {
      if (initTimeStamp > event.timeStamp) return;

      const nodes = [].concat(latest.current.refs).map(resolveNode).filter(Boolean);
      if (nodes.length === 0) return;

      if (preventDefault) event.preventDefault();
      if (stopPropagation) event.stopPropagation();
      if (excludeScrollbar && DOMHelpers.clickedScrollbar(event)) return;

      const current = (event.composed && event.composedPath && event.composedPath().shift()) || event.target;
      for (let i = 0; i < nodes.length; i++) {
        if (DOMHelpers.findHighest(current, nodes[i], ignoreClass) !== document) return;
      }

      const fn = latest.current.handler;
      if (typeof fn === 'function') fn(event);
    };

    const listenerOptions = type =>
      touchEvents.indexOf(type) !== -1 && passiveEventSupport ? { passive: !preventDefault } : {};

    types.forEach(type => document.addEventListener(type, listener, listenerOptions(type)));
    return () => {
      types.forEach(type => document.removeEventListener(type, listener, listenerOptions(type)));
    };
  }, [eventsKey, ignoreClass, preventDefault, stopPropagation, excludeScrollbar, disabled]);
}
