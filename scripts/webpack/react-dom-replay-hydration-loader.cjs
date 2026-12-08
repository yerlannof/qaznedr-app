'use strict';

/**
 * Backport of the React 19.3.0 fix for hydration of a replayed host component
 * into the React canary bundled with Next 15.5 (19.2.0-canary-0bdb9206).
 *
 * The bug: when a host element (e.g. <section>) is hydrated and one of its
 * children is a lazy RSC chunk that has not streamed in yet, React suspends
 * and later replays the element. The replay claims the next hydratable DOM
 * node again, but the cursor has already moved inside the element, so the
 * element is compared with its own first child and React throws #418, then
 * re-renders the page on the client. On /leads (largest RSC payload) this
 * happens on a few percent of visits.
 *
 * React 19.3.0 resets the hydration cursor in replaySuspendedUnitOfWork
 * (case HostComponent). This loader inserts exactly that code. It refuses to
 * build if the bundled React no longer has the expected shape, and passes the
 * file through untouched once React already contains the fix (Next 16+).
 */

const REPLAY_CASE =
  /case 5:(\s*)resetHooksOnUnwind\(([A-Za-z_$][\w$]*)\);(\s*)default:(\s*)unwindInterruptedWork\(/g;

const REQUIRED = [
  'function replaySuspendedUnitOfWork(',
  'function popToNextHostParent(',
  'hydrationParentFiber',
  'nextHydratableInstance',
  'isHydrating',
];

function patchReplayHydration(source, file = 'react-dom-client') {
  const replayAt = source.indexOf('function replaySuspendedUnitOfWork(');
  if (replayAt === -1) {
    throw new Error(
      `[replay-hydration] ${file}: replaySuspendedUnitOfWork not found`
    );
  }
  // Upstream fix already present: nothing to do.
  const replayBody = source.slice(replayAt, replayAt + 2500);
  if (/===\s*hydrationParentFiber/.test(replayBody)) return source;

  for (const token of REQUIRED) {
    if (!source.includes(token)) {
      throw new Error(`[replay-hydration] ${file}: "${token}" not found`);
    }
  }
  const matches = source.match(REPLAY_CASE) || [];
  if (matches.length !== 1) {
    throw new Error(
      `[replay-hydration] ${file}: expected 1 replay HostComponent case, found ${matches.length}`
    );
  }
  return source.replace(
    REPLAY_CASE,
    (_m, s1, fiber, s2, s3) =>
      `case 5:${s1}resetHooksOnUnwind(${fiber});` +
      `${s1}var qnReplayFiber = ${fiber};` +
      `${s1}qnReplayFiber === hydrationParentFiber &&` +
      ` (isHydrating` +
      ` ? (popToNextHostParent(qnReplayFiber),` +
      ` 5 === qnReplayFiber.tag && null != qnReplayFiber.stateNode &&` +
      ` (nextHydratableInstance = qnReplayFiber.stateNode))` +
      ` : (popToNextHostParent(qnReplayFiber), (isHydrating = !0)));` +
      `${s2}default:${s3}unwindInterruptedWork(`
  );
}

module.exports = function reactDomReplayHydrationLoader(source) {
  return patchReplayHydration(source, this && this.resourcePath);
};
module.exports.patchReplayHydration = patchReplayHydration;
