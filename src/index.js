import { createElement, Component } from 'react';
import * as DOMHelpers from './dom-helpers.js';
import { testPassiveEventSupport } from './detect-passive-events.js';
import { findHostNode } from './find-host-node.js';
import uid from './uid.js';
import { IGNORE_CLASS_NAME } from './constants.js';

export { IGNORE_CLASS_NAME };
export { useOnClickOutside } from './use-on-click-outside.js';

let passiveEventSupport;

const handlersMap = {};
const enabledInstances = {};

const touchEvents = ['touchstart', 'touchmove'];

/**
 * Options for addEventHandler and removeEventHandler
 */
function getEventHandlerOptions(instance, eventName) {
  const handlerOptions = {};
  const isTouchEvent = touchEvents.indexOf(eventName) !== -1;

  if (isTouchEvent && passiveEventSupport) {
    handlerOptions.passive = !instance.props.preventDefault;
  }

  return handlerOptions;
}

function isClassComponent(C) {
  return !!(C && C.prototype && C.prototype.isReactComponent);
}

// Class components, and React.memo around a class, get a real `ref`.
function takesRef(C) {
  return isClassComponent(C) || !!(C && C.$$typeof === Symbol.for('react.memo') && isClassComponent(C.type));
}

function isDOMNode(value) {
  return !!value && typeof value === 'object' && typeof value.nodeType === 'number';
}

/**
 * This function generates the HOC function that you'll use
 * in order to impart onOutsideClick listening to an
 * arbitrary component. It gets called at the end of the
 * bootstrapping code to yield an instance of the
 * onClickOutsideHOC function defined inside setupHOC().
 */
export default function onClickOutsideHOC(WrappedComponent, config) {
  const componentName = WrappedComponent.displayName || WrappedComponent.name || 'Component';
  return class onClickOutside extends Component {
    static displayName = `OnClickOutside(${componentName})`;

    static defaultProps = {
      eventTypes: ['mousedown', 'touchstart'],
      excludeScrollbar: (config && config.excludeScrollbar) || false,
      outsideClickIgnoreClass: IGNORE_CLASS_NAME,
      preventDefault: false,
      stopPropagation: false,
    };

    static getClass = () => (WrappedComponent.getClass ? WrappedComponent.getClass() : WrappedComponent);

    constructor(props) {
      super(props);
      this._uid = uid();
      this.initTimeStamp = performance.now();
      this.__refNode = null;
      this.__refAttached = false;
    }

    /**
     * Access the WrappedComponent's instance.
     */
    getInstance() {
      if (WrappedComponent.prototype && !WrappedComponent.prototype.isReactComponent) {
        return this;
      }
      // Arrow functions, memo and forwardRef have no prototype. Upstream
      // returned whatever they passed to `wrappedRef`, and crashed when that
      // was nothing; fall back to the HOC itself instead.
      if (!takesRef(WrappedComponent) && this.instanceRef == null) {
        return this;
      }
      const ref = this.instanceRef;
      return ref && ref.getInstance ? ref.getInstance() : ref;
    }

    __outsideClickHandler = event => {
      if (typeof this.__clickOutsideHandlerProp === 'function') {
        this.__clickOutsideHandlerProp(event);
        return;
      }

      const instance = this.getInstance();

      if (typeof instance.props.handleClickOutside === 'function') {
        instance.props.handleClickOutside(event);
        return;
      }

      if (typeof instance.handleClickOutside === 'function') {
        instance.handleClickOutside(event);
        return;
      }

      throw new Error(
        `WrappedComponent: ${componentName} lacks a handleClickOutside(event) function for processing outside click events.`,
      );
    };

    __getComponentNode = () => {
      const instance = this.getInstance();

      if (config && typeof config.setClickOutsideRef === 'function') {
        return config.setClickOutsideRef()(instance);
      }

      if (instance && typeof instance.setClickOutsideRef === 'function') {
        return instance.setClickOutsideRef();
      }

      // The wrapped component attached the `outsideClickRef` prop to an element.
      if (this.__refAttached) {
        return this.__refNode;
      }

      // Same lookup findDOMNode(instance) did, without findDOMNode: a DOM node
      // passed to wrappedRef is used as is, a class instance is searched from
      // its own position in the tree, anything else from the HOC.
      if (isDOMNode(instance)) return instance;
      if (instance && instance !== this) {
        const node = findHostNode(instance);
        if (node) return node;
      }
      return findHostNode(this);
    };

    __setOutsideClickRef = node => {
      this.__refAttached = true;
      this.__refNode = node;
      this.componentNode = node;
    };

    /**
     * Add click listeners to the current document,
     * linked to this component's state.
     */
    componentDidMount() {
      // If we are in an environment without a DOM such
      // as shallow rendering or snapshots then we exit
      // early to prevent any unhandled errors being thrown.
      if (typeof document === 'undefined' || !document.createElement) {
        return;
      }

      const instance = this.getInstance();

      if (config && typeof config.handleClickOutside === 'function') {
        this.__clickOutsideHandlerProp = config.handleClickOutside(instance);
        if (typeof this.__clickOutsideHandlerProp !== 'function') {
          throw new Error(
            `WrappedComponent: ${componentName} lacks a function for processing outside click events specified by the handleClickOutside config option.`,
          );
        }
      }

      this.componentNode = this.__getComponentNode();
      // return early so we dont initiate onClickOutside
      if (this.props.disableOnClickOutside) return;
      this.enableOnClickOutside();
    }

    componentDidUpdate() {
      this.componentNode = this.__getComponentNode();
    }

    /**
     * Remove all document's event listeners for this component
     */
    componentWillUnmount() {
      this.disableOnClickOutside();
    }

    /**
     * Can be called to explicitly enable event listening
     * for clicks and touches outside of this element.
     */
    enableOnClickOutside = () => {
      if (typeof document === 'undefined' || enabledInstances[this._uid]) {
        return;
      }

      if (typeof passiveEventSupport === 'undefined') {
        passiveEventSupport = testPassiveEventSupport();
      }

      enabledInstances[this._uid] = true;

      let events = this.props.eventTypes;
      if (!events.forEach) {
        events = [events];
      }

      handlersMap[this._uid] = event => {
        // The node is cached from mount/update. Look it up again if it has
        // left the document, e.g. when the wrapped component swapped its root
        // element through its own state without the HOC re-rendering.
        const cached = this.componentNode;
        if (cached == null || cached.isConnected === false) {
          this.componentNode = this.__getComponentNode();
        }
        if (this.componentNode === null) return;

        if (this.initTimeStamp > event.timeStamp) return;

        if (this.props.preventDefault) {
          event.preventDefault();
        }

        if (this.props.stopPropagation) {
          event.stopPropagation();
        }

        if (this.props.excludeScrollbar && DOMHelpers.clickedScrollbar(event)) return;

        const current = (event.composed && event.composedPath && event.composedPath().shift()) || event.target;

        if (DOMHelpers.findHighest(current, this.componentNode, this.props.outsideClickIgnoreClass) !== document) {
          return;
        }

        this.__outsideClickHandler(event);
      };

      events.forEach(eventName => {
        document.addEventListener(eventName, handlersMap[this._uid], getEventHandlerOptions(this, eventName));
      });
    };

    /**
     * Can be called to explicitly disable event listening
     * for clicks and touches outside of this element.
     */
    disableOnClickOutside = () => {
      delete enabledInstances[this._uid];
      const fn = handlersMap[this._uid];

      if (fn && typeof document !== 'undefined') {
        let events = this.props.eventTypes;
        if (!events.forEach) {
          events = [events];
        }
        events.forEach(eventName =>
          document.removeEventListener(eventName, fn, getEventHandlerOptions(this, eventName)),
        );
        delete handlersMap[this._uid];
      }
    };

    getRef = ref => {
      this.instanceRef = ref;
    };

    /**
     * Pass-through render
     */
    render() {
      // eslint-disable-next-line no-unused-vars
      let { excludeScrollbar, ...props } = this.props;

      if (takesRef(WrappedComponent)) {
        props.ref = this.getRef;
      } else {
        props.wrappedRef = this.getRef;
      }

      props.disableOnClickOutside = this.disableOnClickOutside;
      props.enableOnClickOutside = this.enableOnClickOutside;
      // Opt-in, so components that spread their remaining props onto a DOM
      // element do not get a new unknown-prop warning.
      if (config && config.outsideClickRef) {
        props.outsideClickRef = this.__setOutsideClickRef;
      }

      return createElement(WrappedComponent, props);
    }
  };
}
