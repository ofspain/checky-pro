import { createSessionBoundary, type SessionBoundary } from '../api/sessionBoundary';
import { accessToken } from './accessToken';
import { createRenewalFailureHandler } from './cleanReauth';

/**
 * The tab's ONE renewal boundary (L18, R21), and the first production construction of one.
 *
 * **WHY A MODULE-LEVEL `let` IS THE REQUIREMENT HERE, NOT A SMELL.** `accessToken.ts` makes the same argument
 * for itself and is the only other place in this package that does; this file is the second, so it has to
 * earn it in the same way. L18 says "at most one renewal runs per tab", and `sessionBoundary.ts:19-21` says
 * "production wiring creates exactly one and passes it to every client". That is a claim about the TAB, and a
 * tab outlives every component in it. A boundary built inside a screen is one boundary per mount, so two
 * screens open at once would each single-flight their own renewal and L18 would be false while every test
 * that only ever mounts one screen still passed. There is nowhere else for it: a React context would die with
 * the tree, and `AppShell` is asserted by T01 to render no markup.
 *
 * **CREATED LAZILY**, so a visitor who only ever sees public routes never constructs one, and nothing is
 * built during module evaluation where a cycle could see it half-initialised.
 *
 * **THE `navigate` IS HELD BY INDIRECTION, AND THAT IS THE SUBTLE PART.**
 * `createRenewalFailureHandler` takes a `navigate` rather than calling `useNavigate`, and `cleanReauth.ts:60`
 * says why in its own words: it runs "not in a component - so there is no `useNavigate` to call. It also
 * keeps this module from importing the router and closing a cycle." So the navigate has to arrive from the
 * caller. If this module CAPTURED the first one it was ever handed, the tab would keep using a function
 * belonging to a component that may since have unmounted. Instead the latest one is stored and the handler
 * reads it at call time, so the boundary is created once while the navigate it uses is always current.
 */
let boundary: SessionBoundary | undefined;
let latestNavigate: ((to: string) => void) | undefined;

/**
 * The tab's boundary, created on first use. Pass the caller's `navigate` every time: the boundary is reused,
 * the navigate is refreshed. Call it from an event handler, not from render - it mutates module state.
 */
export function tabSessionBoundary(navigate: (to: string) => void): SessionBoundary {
  latestNavigate = navigate;
  boundary ??= createSessionBoundary(
    accessToken,
    createRenewalFailureHandler((to) => latestNavigate?.(to)),
  );
  return boundary;
}

/**
 * Drops the tab's boundary, ending any renewal still in flight.
 *
 * **`signOut.ts` CALLS THIS, and that was not the plan.** This function was written for tests - a module
 * singleton outlives a test file's `afterEach`, and a boundary carrying one test's in-flight renewal into
 * the next is the shared-state leak T42 hit with a shared `TestRestTemplate`. Then `signOut.ts`'s own header
 * turned out to have been waiting for it: it said the boundary's pending renewal "lives in a factory closure
 * a zero-argument function cannot reach" and "belongs with whoever wires the boundary up". Putting the
 * boundary at module scope is what made that reachable, so sign-out now drops it rather than leaving a
 * renewal to settle calls against a session it has just ended (R22).
 */
export function resetTabSessionBoundary(): void {
  boundary = undefined;
  latestNavigate = undefined;
}
