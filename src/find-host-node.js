/**
 * Find the first DOM node rendered by a class component instance, without
 * `ReactDOM.findDOMNode` (removed in React 19).
 *
 * The lookup starts from the instance that React hands us through a ref and
 * follows the same steps findDOMNode used: pick the committed ("current")
 * fiber, then return the first host component or text node below it. Nothing
 * is added to the DOM, so layout, CSS selectors, tables and SVG keep working
 * exactly as they did with findDOMNode.
 *
 * This reads React's fiber tree, which is not a public API. The fields used
 * here (`_reactInternals`/`_reactInternalFiber`, `tag`, `child`, `sibling`,
 * `return`, `alternate`, `stateNode`) have kept the same shape from React 16
 * through 19. Components that can attach a DOM ref themselves should prefer
 * that; this is the fallback that keeps unmodified code working.
 */

// Fiber work tags. Stable since React 16; 26 and 27 were added in React 19.
// Unlike React's findCurrentHostFiber, hoistables (26) are skipped below.
const HOST_ROOT = 3;
const HOST_COMPONENT = 5;
const HOST_TEXT = 6;
const HOST_HOISTABLE = 26;
const HOST_SINGLETON = 27;

function getFiber(instance) {
  if (!instance) return null;
  return instance._reactInternals || instance._reactInternalFiber || null;
}

function isHost(fiber) {
  const tag = fiber.tag;
  return tag === HOST_COMPONENT || tag === HOST_TEXT || tag === HOST_SINGLETON;
}

function inChildSet(parent, fiber) {
  let child = parent.child;
  while (child) {
    if (child === fiber) return true;
    child = child.sibling;
  }
  return false;
}

/**
 * A class instance keeps a pointer to whichever of its two fibers it was
 * created with, which may be the stale copy. Walk both copies up to the root
 * to decide which one is committed. Port of React's
 * findCurrentFiberUsingSlowPath, returning null instead of throwing when the
 * component is no longer mounted.
 */
function findCurrentFiber(fiber) {
  const alternate = fiber.alternate;
  if (!alternate) {
    let node = fiber;
    while (node.return) node = node.return;
    return node.tag === HOST_ROOT ? fiber : null;
  }

  let a = fiber;
  let b = alternate;
  for (;;) {
    const parentA = a.return;
    if (!parentA) break;
    const parentB = parentA.alternate;
    if (!parentB) {
      // A hidden Suspense boundary inserts a fragment fiber without an
      // alternate. Skip over it.
      if (parentA.return) {
        a = b = parentA.return;
        continue;
      }
      break;
    }

    // Both parents share their child list after a bailout, so the copy found
    // in that list is the current one.
    if (parentA.child === parentB.child) {
      let child = parentA.child;
      while (child) {
        if (child === a) return fiber;
        if (child === b) return alternate;
        child = child.sibling;
      }
      return null;
    }

    if (a.return !== b.return) {
      a = parentA;
      b = parentB;
    } else if (inChildSet(parentA, a)) {
      a = parentA;
      b = parentB;
    } else if (inChildSet(parentA, b)) {
      b = parentA;
      a = parentB;
    } else if (inChildSet(parentB, a)) {
      a = parentB;
      b = parentA;
    } else if (inChildSet(parentB, b)) {
      b = parentB;
      a = parentA;
    } else {
      return null;
    }
    if (a.alternate !== b) return null;
  }

  if (a.tag !== HOST_ROOT || !a.stateNode) return null;
  return a.stateNode.current === a ? fiber : alternate;
}

function findFirstHostFiber(fiber) {
  // React 19 moves <title>, <meta>, <link> and async <script> into <head>,
  // so they are not part of the component's own DOM. Skip them.
  if (fiber.tag === HOST_HOISTABLE) return null;
  if (isHost(fiber)) return fiber;
  let child = fiber.child;
  while (child) {
    const match = findFirstHostFiber(child);
    if (match) return match;
    child = child.sibling;
  }
  return null;
}

export function findHostNode(instance) {
  const fiber = getFiber(instance);
  if (!fiber) return null;
  const current = findCurrentFiber(fiber);
  if (!current) return null;
  const host = findFirstHostFiber(current);
  return host ? host.stateNode : null;
}
