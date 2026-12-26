/// <reference types="node" />
/**
 * `returnTargetOutsideAllowlistFallsBackToHome` (package.md §8) — R7, L1.
 *
 * L1 and `agents.md:21` are one sentence between them: a completed sign-in goes to an **allowlisted** return
 * target, falling back to the home route, "never to an arbitrary URL". The last clause is what makes this a
 * security control rather than a convenience. An open redirect at the end of an OIDC flow is how a phishing chain
 * ends, because the victim really did sign in - so whatever page they land on inherits the trust of a completed
 * login, and the browser's address bar agrees with it.
 *
 * THIS FILE IS PARTITIONED (F7). T24 owns the mechanism and the honoured path: a target on the allowlist is
 * navigated to, an absent one goes home, the target is single-use, the allowlist is DERIVED from the route table,
 * no discard honours a target, and the read is total. **T25 owns the rejection families** - absolute URLs,
 * protocol-relative hosts, `javascript:`, backslash paths, traversal, encoded traversal, prefix matches, public
 * routes, nonexistent routes, parameterised routes and targets carrying a query or fragment - and they are
 * `it.todo` rows at the foot of this file so that the partition is readable in the source rather than only in an
 * artifact. T24 proves the fallback with ONE representative: `/app/home`, the basename-carrying form, which is
 * T24-D8's own decision and belongs to no T25 family.
 *
 * THE HOUSE RISK IS A TEST THAT PASSES AGAINST NO NAVIGATION AT ALL. "Landed on home" is satisfied by a flow
 * that never navigated anywhere if home happens to be where it started, and "landed on the target" is satisfied
 * by a harness that cannot reach any other route. So every destination case asserts the destination **and** that
 * the other destination was reachable from the same harness; the honoured case watches the router sit on
 * `/app/callback` while the exchange is in flight, which is the "would otherwise have stayed" control stated as
 * a measurement; and the derivation case proves a path ADDED to the route table becomes legal, not merely that
 * today's list matches today's list.
 *
 * WHERE THE VISITOR ACTUALLY LANDS (T24-D11). `/app/home` is registered with **no element**, and no task in the
 * 142-task package builds a home screen. The navigation is the whole of the verifiable claim; nothing here may
 * assert what renders afterwards, because the answer today is nothing.
 *
 * WHAT IS NOT HONOURED, said out loud: parameterised routes (T24-D5 - which costs the two routes notification
 * emails deep-link to) and targets carrying a query or fragment (T24-D6).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { ADMIN_PATH, AUTHENTICATED_ROUTE_PATHS, HOME_PATH, INVOICES_PATH } from '../app/routes';
import { createI18n } from '../i18n/i18n';
import { AUTHORIZE_STORAGE_KEYS, buildAuthorizeRequest } from './authorizeRequest';
import {
  clearReturnTarget,
  isAllowlistedTarget,
  rememberReturnTarget,
  RETURN_TARGET_KEY,
  takeReturnTarget,
} from './returnTarget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The static imports above are the right instance for what this file asks of them, and that is not automatic.
 * `vi.resetModules()` runs between cases, so a statically imported module is a DIFFERENT object than the one the
 * screens hold - T23 measured that trap. It does not bite here: `takeReturnTarget` and `rememberReturnTarget`
 * reach `globalThis.sessionStorage`, which is one store shared by every instance, and `isAllowlistedTarget`
 * derives from the real route table, which no case mutates. The one case where instance identity IS the point -
 * the derivation, which needs a route table this file invented - imports `./returnTarget` dynamically and
 * asserts it got a genuinely new instance before it believes anything.
 */

const ACCESS_TOKEN = 'ACCESS-TOKEN-91c4e7f20b3d';
/** A second token, so a success asserted twice cannot be a constant that happened to match (T22-D13). */
const SECOND_ACCESS_TOKEN = 'ACCESS-TOKEN-4b08da37f6e1';

const CALLBACK_PATH_SEGMENT = 'callback';
const CALLBACK_ROUTE = `/app/${CALLBACK_PATH_SEGMENT}`;
const SIGN_IN_PATH_SEGMENT = 'sign-in';
const SIGN_IN_ROUTE = `/app/${SIGN_IN_PATH_SEGMENT}`;
const HOME_ROUTE = `/app/${HOME_PATH}`;

/** A member of the allowlist that is NOT home, so "honoured" and "fell back" can never be the same assertion. */
const A_REAL_TARGET = '/account/sessions';
const A_REAL_TARGET_ROUTE = `/app${A_REAL_TARGET}`;

/**
 * The representative rejection T24 owns (T24-D8). The stored form is router-relative - `/account/sessions` - and
 * `/app/home` carries the basename, so it is simply not a member. No stripping, no normalising, no second code
 * path: the allowlist IS the rule. Every other rejection shape is T25's, listed at the foot of this file.
 */
const A_TARGET_CARRYING_THE_BASENAME = '/app/home';

type Mounted = { root: Root; container: HTMLElement };
let mounted: Mounted | undefined;

async function turn(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

/** Mints an ID token. Encoded through TextEncoder rather than `btoa(JSON.stringify())`, which throws above U+00FF. */
function tokenWith(claims: unknown): string {
  const segment = (value: unknown) => {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  return `${segment({ alg: 'RS256', kid: 'test' })}.${segment(claims)}.c2lnbmF0dXJl`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** What a refused exchange really returns: HTTP 400 and an OAuth2 error object. */
function refusal(): Response {
  return jsonResponse({ error: 'invalid_grant', error_description: 'the code verifier did not match' }, 400);
}

function stubFetch(answer: () => Response | Promise<Response>): Mock {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal(
    'Request',
    class extends NodeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
      }
    },
  );
  const spy = vi.fn(async () => answer());
  vi.stubGlobal('fetch', spy);
  return spy;
}

/* ─────────────────────────── the instruments ─────────────────────────── */

type StorageWatch = { setItem: Mock; removeItem: Mock; clear: Mock };

/**
 * Spies the storage PROTOTYPE, and must be installed before the flow runs - T22 measured a watch installed one
 * line too late reporting zero writes for a flow that had just made three. The prototype rather than a store
 * object, so a call through `globalThis['sessionStorage']` or a bound alias is still seen.
 */
function watchStorage(): StorageWatch {
  return {
    setItem: vi.spyOn(Storage.prototype, 'setItem') as unknown as Mock,
    removeItem: vi.spyOn(Storage.prototype, 'removeItem') as unknown as Mock,
    clear: vi.spyOn(Storage.prototype, 'clear') as unknown as Mock,
  };
}

function removedKeys(watch: StorageWatch): string[] {
  return (watch.removeItem.mock.calls as Array<[string]>).map(([key]) => key);
}

function writtenKeys(watch: StorageWatch): string[] {
  return (watch.setItem.mock.calls as Array<[string, string]>).map(([key]) => key);
}

/** Every key the store holds, sorted. A whole-store read, so an extra item cannot hide behind named gets. */
function storedKeys(): string[] {
  return Object.keys(globalThis.sessionStorage).sort();
}

/**
 * One ordered log of every read and removal OF THE RETURN KEY, which is what makes AC7 behavioural rather than
 * structural. Calls through to the real methods - an ordering case over a store that no longer works would prove
 * nothing - and logs only this key, because the router and the notice module touch storage too and their traffic
 * is not what the claim is about.
 */
function logReturnKeyOrder(): string[] {
  const log: string[] = [];
  const realGet = Storage.prototype.getItem;
  const realRemove = Storage.prototype.removeItem;
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
    if (key === RETURN_TARGET_KEY) log.push('get');
    return realGet.call(this, key);
  });
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key: string) {
    if (key === RETURN_TARGET_KEY) log.push('remove');
    realRemove.call(this, key);
  });
  return log;
}

/** A store that refuses to remove ONE key, which is the shape T24-D9 is about. */
function denyRemovalOf(only: string): Mock {
  const realRemove = Storage.prototype.removeItem;
  return vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key: string) {
    if (key === only) throw new DOMException('the store is not available', 'SecurityError');
    realRemove.call(this, key);
  }) as unknown as Mock;
}

/** A store that refuses to READ one key. The rest of the sign-in must be untouched by it (AC10). */
function denyReadOf(only: string): Mock {
  const realGet = Storage.prototype.getItem;
  return vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
    if (key === only) throw new DOMException('the store is not available', 'SecurityError');
    return realGet.call(this, key);
  }) as unknown as Mock;
}

/* ─────────────────────────── the flow ─────────────────────────── */

type Arrival = {
  container: HTMLElement;
  router: ReturnType<typeof createMemoryRouter>;
  fetchSpy: Mock;
  /**
   * The holder THE SCREEN USED. `arriveAt` imports the route graph dynamically and `vi.resetModules()` runs
   * between cases, so asserting on a static `accessToken` import would read an untouched module and pass
   * whatever production did. This import happens in the same registry as the routes import, so it is the
   * instance the screen wrote to.
   */
  holder: typeof import('./accessToken');
  /** Unmounts WITHOUT disposing the router, so a case can still read where it did or did not go afterwards. */
  unmount: () => void;
};

async function arriveAt(
  url: string,
  answer: () => Response | Promise<Response>,
  options: { strict?: boolean } = {},
): Promise<Arrival> {
  const fetchSpy = stubFetch(answer);
  const routes = await import('../app/routes');
  const holder = await import('./accessToken');
  const router = createMemoryRouter(routes.appRoutes, {
    basename: routes.APP_BASENAME,
    initialEntries: [`${routes.APP_BASENAME}${url}`],
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const tree = (
    <I18nextProvider i18n={createI18n()}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
  await act(async () => {
    root.render(options.strict === true ? <StrictMode>{tree}</StrictMode> : tree);
  });
  await turn();
  mounted = { root, container };
  return {
    container,
    router,
    fetchSpy,
    holder,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
      mounted = undefined;
    },
  };
}

type Triple = { state: string; nonce: string; verifier: string };

/**
 * The real authorize step - the thing that writes the three - refusing to return a triple it cannot read back.
 * Vacuity control in one function: every "the sign-in completed" assertion below stands on this having found the
 * three in the store first.
 */
async function startSignIn(): Promise<Triple> {
  const request = await buildAuthorizeRequest();
  const read = (key: string) => {
    const value = globalThis.sessionStorage.getItem(key);
    expect(value, `the authorize step wrote ${key}`).toBeTruthy();
    return value!;
  };
  const triple = {
    state: read(AUTHORIZE_STORAGE_KEYS.state),
    nonce: read(AUTHORIZE_STORAGE_KEYS.nonce),
    verifier: read(AUTHORIZE_STORAGE_KEYS.codeVerifier),
  };
  expect(triple.state, 'the authorize URL carries the state it stored').toBe(request.state);
  return triple;
}

function tokensFor(nonce: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    access_token: ACCESS_TOKEN,
    id_token: tokenWith({ nonce, sub: 'the-subject', iss: 'http://localhost:5173' }),
    token_type: 'Bearer',
    expires_in: 299,
    scope: 'openid profile email',
    ...overrides,
  };
}

/**
 * Remembers a target through the REAL producer, and refuses to continue if the store did not take it.
 *
 * Two jobs in one helper. It is the vacuity control for every honoured case - "we landed on the target" means
 * nothing if nothing was ever remembered - and it is the observation that `rememberReturnTarget` filters on
 * write (T24-D15), because `seedRaw` exists precisely for the values this one will not store.
 */
function remember(target: string): string {
  rememberReturnTarget(target);
  expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), `remembered ${target}`).toBe(target);
  return target;
}

/** Puts a value in the store by hand, for the shapes the producer refuses and a hand-edited store can still hold. */
function seedRaw(value: string): string {
  globalThis.sessionStorage.setItem(RETURN_TARGET_KEY, value);
  expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBe(value);
  return value;
}

/** A `fetch` answer that has not come back yet, and the lever that lets it. */
function deferredAnswer(response: () => Response): { answer: () => Promise<Response>; release: () => void } {
  let release: () => void = () => undefined;
  const pending = new Promise<Response>((resolve) => {
    release = () => resolve(response());
  });
  return { answer: () => pending, release: () => release() };
}

/** Signs a visitor in, all the way, and reports where the callback left them. */
async function signInAndLand(
  options: { url?: (state: string) => string; accessToken?: string } = {},
): Promise<Arrival> {
  const started = await startSignIn();
  const url = options.url ?? ((state: string) => `/callback?code=THE-CODE&state=${state}`);
  const overrides = options.accessToken === undefined ? {} : { access_token: options.accessToken };
  return arriveAt(url(started.state), () => jsonResponse(tokensFor(started.nonce, overrides)));
}

/**
 * Everything a visitor could tell one outcome from another by.
 *
 * Lifted out of the AC9 case so the T25 rejection rows and that case cannot drift apart - AC4 asks whether a
 * refused target is indistinguishable from an absent one, and "indistinguishable" has to mean the same four
 * fields everywhere or it means nothing. `historyAction` is one of them because `replace` is part of the
 * outcome: a fallback that PUSHED would leave a consumed callback reachable with the back button while
 * pathname, search and text all still agreed.
 */
function visibleOutcome(arrival: Arrival): {
  pathname: string;
  search: string;
  text: string;
  historyAction: string;
} {
  return {
    pathname: arrival.router.state.location.pathname,
    search: arrival.router.state.location.search,
    text: (arrival.container.textContent ?? '').trim(),
    historyAction: arrival.router.state.historyAction,
  };
}

/**
 * What a BARE router does with a shape - no screen, no allowlist, nothing between the string and react-router.
 *
 * This is T25-D1's instrument, and the reason it exists is that a rejection row otherwise asserts that nothing
 * happened, which is also what a broken test asserts. Measuring the harm first turns "it landed on home" into
 * "it landed on home INSTEAD OF somewhere real". Every answer it gives is react-router 8.4.0's, and if a future
 * version answers differently these cases fail loudly rather than leaving the rows quietly meaningless.
 *
 * **It measures the BARE ROUTER, not the screen** (Kimi I4). `CallbackScreen` navigates through `useNavigate()`,
 * which additionally resolves a relative path against the current route - which is why `home` and `./home` behave
 * differently from `/home` there. Every shape in the table below carries a leading slash except the external ones,
 * which throw either way, so the distinction cannot change any answer here; the claim is nonetheless the narrower
 * one, because an instrument should be described as what it is.
 */
async function routerOutcomeFor(
  target: string,
): Promise<{ threw: string } | { pathname: string; matched: string[] }> {
  const routes = await import('../app/routes');
  const router = createMemoryRouter(routes.appRoutes, {
    basename: routes.APP_BASENAME,
    initialEntries: [`${routes.APP_BASENAME}/${CALLBACK_PATH_SEGMENT}`],
  });
  try {
    await router.navigate(target, { replace: true });
    return {
      pathname: router.state.location.pathname,
      matched: router.state.matches.map((match) => match.route.path ?? '(index)'),
    };
  } catch (error) {
    return { threw: (error as Error).message };
  } finally {
    router.dispose();
  }
}

/**
 * One rejection row's three sign-ins, from one harness: the refused target, no target at all, and an honoured
 * one (T25-D2).
 *
 * Three rather than one, because the destination alone is weak. The absent run is AC4's baseline - the thing a
 * refused target must be indistinguishable from - and the honoured run is the vacuity control, since a row that
 * lands on home proves nothing in a harness that could not have gone anywhere else. A baseline captured once in
 * another case would be cheaper and is forbidden: T23 lost a day to order-dependent state between cases, so each
 * row stands on its own.
 *
 * **`clearedDuringRefusal` exists because a mutant escaped without it** (Kimi I2, self-review S2). The rows assert
 * the store is EMPTY after a refusal - and an empty store is also what `sessionStorage.clear()` produces, so a
 * `takeReturnTarget` that wiped everything passed all 57 of them and was caught only by two of T24's cases. The
 * count is a DELTA measured across each `signInAndLand`, not a total, because this helper clears the store itself
 * between runs and a raw total would be its own footprint rather than production's.
 */
async function threeFlows(shape: string): Promise<{
  refused: ReturnType<typeof visibleOutcome>;
  absent: ReturnType<typeof visibleOutcome>;
  honoured: ReturnType<typeof visibleOutcome>;
  heldAfterRefusal: string | null;
  storeAfterRefusal: string[];
  clearedDuringRefusal: number;
}> {
  const watch = watchStorage();
  const run = async (prepare: () => void) => {
    globalThis.sessionStorage.clear();
    vi.resetModules();
    prepare();
    const clearsBefore = watch.clear.mock.calls.length;
    const arrival = await signInAndLand();
    const outcome = visibleOutcome(arrival);
    const held = arrival.holder.accessToken.current();
    const store = storedKeys();
    const cleared = watch.clear.mock.calls.length - clearsBefore;
    arrival.unmount();
    return { outcome, held, store, cleared };
  };

  const refusedRun = await run(() => seedRaw(shape));
  const absentRun = await run(() => undefined);
  const honouredRun = await run(() => remember(A_REAL_TARGET));

  return {
    refused: refusedRun.outcome,
    absent: absentRun.outcome,
    honoured: honouredRun.outcome,
    heldAfterRefusal: refusedRun.held,
    storeAfterRefusal: refusedRun.store,
    clearedDuringRefusal: refusedRun.cleared,
  };
}

/** A production file's code with its comments removed, because a file explains the rules it obeys (T22's trap). */
function strip(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/**
 * Lines of `returnTarget.ts` that name the route table OUTSIDE a function body.
 *
 * The file's own comment promises a test for this, and the promise is worth keeping: the route table imports
 * `CallbackScreen` before it declares `AUTHENTICATED_ROUTE_PATHS`, so a module-scope read here touches the
 * binding inside its temporal dead zone, and T16 measured that Vite yields `undefined` rather than throwing.
 * `undefined` is the worst answer available, because an empty allowlist **fails closed silently**: every target
 * would be rejected, the SPA would look like it worked, and nothing would ever be honoured again. The import
 * line is excluded; a declaration at module scope is unindented, and one inside a function is not.
 */
function moduleScopeUsesOfTheRouteTable(source: string): string[] {
  const found: string[] = [];
  let depth = 0;
  for (const line of strip(source).split('\n')) {
    const trimmed = line.trimStart();
    // An import and a RE-EXPORT both name the binding without reading it: `export { X } from './y'` and
    // `export { X }` are wired up by the module graph and never evaluated, so neither can touch the temporal
    // dead zone this scan exists to keep out of. `export const EAGER = X` IS a read, and is reported. Kimi's
    // Gap 6 asked for the opposite - that a re-export be reported too - and it is declined: a guard that fires
    // on something harmless is a guard the next person in a hurry loosens.
    const namesWithoutReading =
      trimmed.startsWith('import') || /^export\s*\{[^}]*\}\s*(?:from\s*'[^']*')?;?$/.test(trimmed);
    if (depth === 0 && !namesWithoutReading && /\b(?:AUTHENTICATED_ROUTE_PATHS|HOME_PATH)\b/.test(line)) {
      found.push(line.trim());
    }
    // Brace depth, not indentation. The first version of this scan tested indentation and MISSED the mutant that
    // matters most - a module-scope `new Set(` whose continuation line is indented like a function body - so the
    // multi-line control below is the one that found the hole, and it stays to keep it closed.
    for (const character of line) {
      if (character === '{') depth += 1;
      else if (character === '}') depth -= 1;
    }
  }
  return found;
}

/** The allowlist as the route table says it should be, computed here independently of the module under test. */
const EXPECTED_ALLOWLIST = AUTHENTICATED_ROUTE_PATHS.filter(
  (path) => !path.split('/').some((segment) => segment.startsWith(':')),
).map((path) => `/${path}`);

let returnTargetSource: string | undefined;

describe('returnTargetOutsideAllowlistFallsBackToHome', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
    globalThis.sessionStorage.clear();
    globalThis.localStorage.clear();
    returnTargetSource ??= await readFile(
      join(dirname(expect.getState().testPath as string), 'returnTarget.ts'),
      'utf8',
    );
  });

  afterEach(() => {
    if (mounted) {
      act(() => mounted!.root.unmount());
      mounted.container.remove();
      mounted = undefined;
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('an allowlisted target is honoured (AC1, R7, L1)', () => {
    /**
     * The honoured path and its control in one case, because they are the same measurement taken twice.
     *
     * While the exchange is in flight the router sits on `/app/callback` - that is where the visitor WOULD have
     * stayed, and it is measured rather than asserted from memory of a previous task. Releasing the response
     * moves them, and the destination is the remembered target rather than home, so neither the navigation nor
     * the allowlist can be the thing that did nothing.
     */
    it('navigates to the remembered target, from a callback it would otherwise have stayed on', async () => {
      remember(A_REAL_TARGET);
      const started = await startSignIn();
      const { answer, release } = deferredAnswer(() => jsonResponse(tokensFor(started.nonce)));

      const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, answer);

      expect(arrival.router.state.location.pathname, 'the control: still on the callback').toBe(CALLBACK_ROUTE);
      release();
      await turn();

      expect(arrival.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
      expect(A_REAL_TARGET_ROUTE, 'and that is not where a fallback would have gone').not.toBe(HOME_ROUTE);
      expect(arrival.holder.accessToken.current(), 'a real completed sign-in, not an early exit').toBe(
        ACCESS_TOKEN,
      );
    });

    /**
     * Every member of the derived allowlist, honoured end to end. Not a table of paths written out by hand - that
     * would be the second list AC6 forbids - but the derivation itself, driven through the whole flow. A rule
     * that admitted only the one target the case above uses would pass that case and fail here.
     */
    it.each(EXPECTED_ALLOWLIST)('honours %s, the whole way through a sign-in', async (target) => {
      remember(target);
      // TASK 81. `/admin` is honoured as a target for everyone, and then R27 sends anyone but ADMIN and
      // COMPLIANCE home - that second step is T81's suite's. This case is about the FIRST, so the visitor
      // signing in to `/admin` is one who may see it: an access token whose `roles` is `["ADMIN"]`.
      // TASK 98, the same for `/invoices`: R31 sends anyone but MERCHANT home, so its visitor holds MERCHANT.
      // 2026-12-24 (owner): `/access-requests` is ADMIN's alone, so its visitor holds ADMIN too.
      // 2026-12-26 (owner): `/held-payments` is ADMIN's to read (and COMPLIANCE's to decide).
      const issued = target === `/${ADMIN_PATH}` || target === '/access-requests' || target === '/held-payments'
        ? tokenWith({ roles: ['ADMIN'] })
        : target === `/${INVOICES_PATH}` ? tokenWith({ roles: ['MERCHANT'] }) : ACCESS_TOKEN;

      const arrival = await signInAndLand({ accessToken: issued });

      expect(arrival.router.state.location.pathname).toBe(`/app${target}`);
      expect(arrival.holder.accessToken.current()).toBe(issued);
      expect(storedKeys(), 'and the target did not outlive the navigation').not.toContain(RETURN_TARGET_KEY);
    });

    /** The destination is replaced, not pushed: a completed callback must not be reachable with the back button. */
    it('replaces the callback entry rather than pushing the target on top of it', async () => {
      remember(A_REAL_TARGET);

      const arrival = await signInAndLand();

      expect(arrival.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
      expect(
        arrival.router.state.historyAction,
        'REPLACE, so the back button cannot return to a consumed callback',
      ).toBe('REPLACE');
    });
  });

  describe('no target at all goes home (AC3)', () => {
    /**
     * The common case, and the one that pays for a conditional removal. An unconditional `removeItem` would make
     * a FOURTH removal on every successful sign-in for a value that was never written - which three inherited
     * assertions in T23's named test are right to object to, and which this case pins from the other side.
     */
    it('goes home, and removes nothing on the way', async () => {
      const watch = watchStorage();

      const arrival = await signInAndLand();

      expect(arrival.router.state.location.pathname).toBe(HOME_ROUTE);
      expect(removedKeys(watch), 'no removal for a target that was never remembered').not.toContain(
        RETURN_TARGET_KEY,
      );
      expect(watch.clear, 'and nothing reached for the whole store').not.toHaveBeenCalled();
    });

    /**
     * AC3's real content: an absent target and a rejected one are the same journey. Not "both end on home" -
     * that is one assertion made twice - but the same rendered outcome from the same harness, which is also AC9:
     * there is no "your destination was rejected" anywhere, because there is no second outcome to describe.
     */
    it('is indistinguishable from a target the allowlist refused (AC9)', async () => {
      const absent = await signInAndLand();
      const withoutATarget = visibleOutcome(absent);
      absent.unmount();
      vi.resetModules();
      globalThis.sessionStorage.clear();

      seedRaw(A_TARGET_CARRYING_THE_BASENAME);
      const rejected = await signInAndLand();

      expect(visibleOutcome(rejected)).toEqual(withoutATarget);
      expect(withoutATarget.pathname, 'the control: home was where both went').toBe(HOME_ROUTE);
      expect(withoutATarget.historyAction, 'and both replaced the callback entry').toBe('REPLACE');
    });

    /**
     * T24-D8 as a case. The stored form is router-relative, so a value carrying the basename is not a member -
     * and that is the whole mechanism, not a special rule: nothing strips `/app`, nothing normalises, and the
     * near-miss is refused for exactly the same reason a hostile URL is. (The hostile shapes are T25's rows.)
     */
    it('refuses a target carrying the basename, by membership and nothing else (AC2, T24-D8)', () => {
      expect(isAllowlistedTarget(A_TARGET_CARRYING_THE_BASENAME)).toBe(false);
      expect(isAllowlistedTarget(HOME_ROUTE)).toBe(false);
      expect(isAllowlistedTarget(`/${HOME_PATH}`), 'the control: the router-relative form IS a member').toBe(
        true,
      );
    });
  });

  describe('the target is single-use (AC7, L16)', () => {
    /**
     * Read before delete, as an ORDER rather than as a structure. Both mistakes are invisible in an end state -
     * the store is empty either way - so the log is the instrument: a deletion moved one line earlier would
     * read `['remove', 'get']` here and still leave the visitor on home, which is where a broken implementation
     * and a working one look identical.
     */
    it('reads the target before deleting it, and deletes it exactly once', async () => {
      remember(A_REAL_TARGET);
      const log = logReturnKeyOrder();

      const arrival = await signInAndLand();

      expect(log).toEqual(['get', 'remove']);
      expect(arrival.router.state.location.pathname, 'and the read was the one that counted').toBe(
        A_REAL_TARGET_ROUTE,
      );
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBeNull();
    });

    /**
     * What "single-use" actually defends against: the second sign-in in the same tab inheriting the first one's
     * destination. The first flow is honoured, the second remembers nothing, and the second lands on home - so
     * the deletion is load-bearing rather than tidy.
     */
    it('does not hand the target to the next sign-in', async () => {
      remember(A_REAL_TARGET);
      const first = await signInAndLand();
      expect(first.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
      first.unmount();
      vi.resetModules();

      const started = await startSignIn();
      const second = await arriveAt(`/callback?code=THE-SECOND-CODE&state=${started.state}`, () =>
        jsonResponse(tokensFor(started.nonce, { access_token: SECOND_ACCESS_TOKEN })),
      );

      // A different token, so neither sign-in can be a constant that happened to match (T22-D13).
      expect(second.holder.accessToken.current()).toBe(SECOND_ACCESS_TOKEN);
      expect(second.router.state.location.pathname).toBe(HOME_ROUTE);
    });

    /**
     * T24-D9, recorded as behaviour. A store that answers the read and then refuses the removal still sends the
     * visitor where they were going - the alternative is a failed sign-in for a storage quirk - and the item
     * stays behind, which L16 would rather it did not. The next `rememberReturnTarget` overwrites it, and the
     * visitor's outcome does not change.
     */
    it('still honours the target when the removal throws, and says so about what is left behind (AC16)', async () => {
      remember(A_REAL_TARGET);
      const denied = denyRemovalOf(RETURN_TARGET_KEY);

      const arrival = await signInAndLand();

      expect(denied, 'the control: the removal really was attempted').toHaveBeenCalledWith(RETURN_TARGET_KEY);
      expect(arrival.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
      expect(arrival.holder.accessToken.current()).toBe(ACCESS_TOKEN);
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'T24-D9: it survives').toBe(A_REAL_TARGET);
    });

    /**
     * A rejected target is CONSUMED, not merely ignored. Leaving it would hand the next sign-in a target that can
     * neither be honoured nor got rid of, so the removal happens whether or not the value survives validation.
     * Two assertions in one case on purpose: either alone is satisfied by a change that breaks the other.
     */
    it('consumes a target it refuses, rather than leaving it for the next attempt', async () => {
      seedRaw(A_TARGET_CARRYING_THE_BASENAME);

      const arrival = await signInAndLand();

      expect(arrival.router.state.location.pathname).toBe(HOME_ROUTE);
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBeNull();
    });

    /** Direct, because the ordering claim should not depend on a screen being mounted to be true. */
    it('returns the target and empties the store in one call', () => {
      remember(A_REAL_TARGET);

      expect(takeReturnTarget()).toBe(A_REAL_TARGET);

      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBeNull();
      expect(takeReturnTarget(), 'and a second call gets the fallback, not the target again').toBe(
        `/${HOME_PATH}`,
      );
    });
  });

  describe('no discard honours a target (AC4, T24-D14)', () => {
    const FAULTS: ReadonlyArray<{
      label: string;
      url: (state: string) => string;
      answer: (nonce: string) => Response;
    }> = [
      { label: 'no state in the query', url: () => '/callback?code=THE-CODE', answer: (n) => jsonResponse(tokensFor(n)) },
      { label: 'a state that does not match', url: () => '/callback?code=THE-CODE&state=not-the-stored-state', answer: (n) => jsonResponse(tokensFor(n)) },
      { label: 'no code', url: (s) => `/callback?state=${s}`, answer: (n) => jsonResponse(tokensFor(n)) },
      { label: 'an authorization error', url: (s) => `/callback?error=access_denied&state=${s}`, answer: (n) => jsonResponse(tokensFor(n)) },
      { label: 'a refused exchange', url: (s) => `/callback?code=THE-CODE&state=${s}`, answer: () => refusal() },
      {
        label: 'a dropped connection',
        url: (s) => `/callback?code=THE-CODE&state=${s}`,
        answer: () => {
          throw new TypeError('Failed to fetch');
        },
      },
      {
        label: 'a nonce that is not the stored one',
        url: (s) => `/callback?code=THE-CODE&state=${s}`,
        answer: () => jsonResponse(tokensFor('a-nonce-this-tab-never-generated')),
      },
    ];

    /**
     * Every failure shape goes to sign-in and leaves the target alone. The second half is the part worth having:
     * a discard that consumed the target would quietly cost the visitor their destination on the retry, and
     * nothing the visitor could see would differ.
     */
    it.each(FAULTS)('sends $label to sign-in and leaves the target where it is', async ({ url, answer }) => {
      remember(A_REAL_TARGET);
      const watch = watchStorage();
      const started = await startSignIn();

      const arrival = await arriveAt(url(started.state), () => answer(started.nonce));

      expect(arrival.router.state.location.pathname, 'the control: it really was discarded').toBe(SIGN_IN_ROUTE);
      expect(arrival.holder.accessToken.current()).toBeNull();
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBe(A_REAL_TARGET);
      expect(removedKeys(watch)).not.toContain(RETURN_TARGET_KEY);
    });

    /**
     * The absent-target path on the DISCARD side, which the seven rows above cannot reach because they all
     * remember one first (Kimi Gap 3). A discard that reached for the target when there was none - a removal for
     * a key that was never written, or worse a write - would be invisible to every other case in this file.
     */
    it('leaves the store untouched when a discard had no target to begin with', async () => {
      const watch = watchStorage();
      const started = await startSignIn();

      const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, () => refusal());

      expect(arrival.router.state.location.pathname, 'the control: it really was discarded').toBe(SIGN_IN_ROUTE);
      expect(storedKeys(), 'the target was never written').not.toContain(RETURN_TARGET_KEY);
      expect(writtenKeys(watch)).not.toContain(RETURN_TARGET_KEY);
      expect(removedKeys(watch)).not.toContain(RETURN_TARGET_KEY);
    });

    /**
     * T24-D14 stated as the thing it is for. "Single-use" and "survives a failed attempt" are only in tension
     * until the use is named: the use is the ARRIVAL, not the attempt. So a visitor whose first callback was
     * refused retries and still gets where they were going - which is the entire reason to remember it.
     */
    it('and the retry then honours it', async () => {
      remember(A_REAL_TARGET);
      const first = await startSignIn();
      const refused = await arriveAt(`/callback?code=THE-CODE&state=${first.state}`, () => refusal());
      expect(refused.router.state.location.pathname, 'the control: the first attempt failed').toBe(SIGN_IN_ROUTE);
      refused.unmount();
      vi.resetModules();

      const started = await startSignIn();
      const retry = await arriveAt(`/callback?code=A-FRESH-CODE&state=${started.state}`, () =>
        jsonResponse(tokensFor(started.nonce, { access_token: SECOND_ACCESS_TOKEN })),
      );

      expect(retry.holder.accessToken.current()).toBe(SECOND_ACCESS_TOKEN);
      expect(retry.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
    });
  });

  describe('the allowlist is derived, not written (AC6, AC17)', () => {
    /** Forward direction: the predicate's answer for every entry in the route table is the derivation rule. */
    it.each(AUTHENTICATED_ROUTE_PATHS)('answers for %s exactly as the route table implies', (path) => {
      const hasAParameterSegment = path.split('/').some((segment) => segment.startsWith(':'));

      expect(isAllowlistedTarget(`/${path}`)).toBe(!hasAParameterSegment);
    });

    /**
     * The other direction, and the one that makes AC6 a claim rather than a tautology: a path ADDED to the route
     * table becomes legal with no second edit. The route table is replaced for this case alone, and the fresh
     * `returnTarget` instance is checked for being genuinely fresh before anything it says is believed - because
     * a mock that silently failed to apply would make this case pass against a hard-coded list.
     */
    it('admits a path added to the route table, with no edit of its own', async () => {
      vi.doMock('../app/routes', () => ({
        AUTHENTICATED_ROUTE_PATHS: ['home', 'reports'] as const,
        HOME_PATH: 'home',
      }));
      const fresh = await import('./returnTarget');

      expect(fresh.isAllowlistedTarget, 'the control: a genuinely new instance').not.toBe(isAllowlistedTarget);
      expect(fresh.isAllowlistedTarget('/reports'), 'legal in the invented table').toBe(true);
      expect(isAllowlistedTarget('/reports'), 'and not legal in the real one, which has no such route').toBe(
        false,
      );
      vi.doUnmock('../app/routes');
    });

    /**
     * T24-D5's limit, with its plain parent as the control, and the grammar rule the exclusion actually uses.
     * React Router calls a segment dynamic when it BEGINS with a colon, so a literal `time/12:30` is a static
     * path and stays legal - the exclusion matches the grammar rather than hunting for a colon anywhere (Kimi
     * I4). `invoices/:id` and `receipts/:id` are the two routes notification emails deep-link to, and this case
     * is where that cost is visible.
     */
    it('refuses a parameterised route while its plain parent stays legal (T24-D5)', async () => {
      expect(isAllowlistedTarget('/invoices/:id')).toBe(false);
      expect(isAllowlistedTarget('/receipts/:id')).toBe(false);
      expect(isAllowlistedTarget('/invoices'), 'the control: the parent is a route of its own').toBe(true);

      vi.doMock('../app/routes', () => ({
        AUTHENTICATED_ROUTE_PATHS: ['home', 'time/12:30', 'reports/:id', ':secret'] as const,
        HOME_PATH: 'home',
      }));
      const fresh = await import('./returnTarget');

      expect(fresh.isAllowlistedTarget('/time/12:30'), 'a literal colon is not a parameter').toBe(true);
      expect(fresh.isAllowlistedTarget('/reports/:id')).toBe(false);
      expect(fresh.isAllowlistedTarget('/:secret')).toBe(false);
      vi.doUnmock('../app/routes');
    });

    /** No second list: the derivation this file computed independently is exactly what the module admits. */
    it('admits exactly the derived set and nothing beside it', () => {
      const admitted = EXPECTED_ALLOWLIST.filter((target) => isAllowlistedTarget(target));

      expect(admitted).toEqual(EXPECTED_ALLOWLIST);
      expect(EXPECTED_ALLOWLIST.length, 'the control: the derivation is not empty').toBeGreaterThan(1);
      expect(EXPECTED_ALLOWLIST).toContain(`/${HOME_PATH}`);
    });

    /**
     * The scan the module's own comment promises. A module-scope read of the route table resolves to `undefined`
     * under Vite rather than throwing, and an `undefined` allowlist fails closed SILENTLY - every target
     * rejected, the application apparently fine. The synthetic violation is there because a scan that cannot
     * fail proves nothing.
     */
    it('reads the route table only inside a function, never at module scope', () => {
      expect(moduleScopeUsesOfTheRouteTable(returnTargetSource!)).toEqual([]);

      expect(
        moduleScopeUsesOfTheRouteTable(
          "import { AUTHENTICATED_ROUTE_PATHS } from '../app/routes';\nconst eager = new Set(AUTHENTICATED_ROUTE_PATHS);\n",
        ),
        'the control: the scan does catch one',
      ).toEqual(['const eager = new Set(AUTHENTICATED_ROUTE_PATHS);']);

      // The control that earned its place. A module-scope use split over two lines is indented exactly like a
      // function body, so an indentation-based scan reports nothing - which is what the first version of this
      // test did, against a mutant that made the module graph fail to load at all.
      expect(
        moduleScopeUsesOfTheRouteTable(
          'const eager = new Set(\n  AUTHENTICATED_ROUTE_PATHS.map((path) => `/${path}`),\n);\n',
        ),
        'the control: and one that hides behind an indent',
      ).toEqual(['AUTHENTICATED_ROUTE_PATHS.map((path) => `/${path}`),']);

      // And a function body, which must NOT be reported, or the scan is a prohibition on using the table at all.
      expect(
        moduleScopeUsesOfTheRouteTable(
          'function allowed(): string[] {\n  return AUTHENTICATED_ROUTE_PATHS.map((path) => path);\n}\n',
        ),
        'the control: a use inside a function is the correct shape',
      ).toEqual([]);

      // A re-export names the binding and never evaluates it, so it is not a module-scope READ (Kimi Gap 6,
      // declined as proposed). The pair below is what keeps that distinction from drifting: `export { X } from`
      // passes, and a module-scope `export const` does not - which is the shape that would actually fail
      // closed and silently.
      expect(
        moduleScopeUsesOfTheRouteTable(
          "export { AUTHENTICATED_ROUTE_PATHS } from '../app/routes';\nexport { HOME_PATH };\n",
        ),
        'a re-export reads nothing',
      ).toEqual([]);
      expect(
        moduleScopeUsesOfTheRouteTable('export const EAGER = new Set(AUTHENTICATED_ROUTE_PATHS);\n'),
        'but an exported module-scope read is still a read',
      ).toEqual(['export const EAGER = new Set(AUTHENTICATED_ROUTE_PATHS);']);
    });
  });

  describe('when the store will not cooperate (AC10, AC15, T24-D10)', () => {
    /**
     * Why `takeReturnTarget` is a total function rather than a carefully guarded one, measured here rather than
     * cited: `.then(onFulfilled, onRejected)` does NOT route a synchronous throw from `onFulfilled` to
     * `onRejected`. `CallbackScreen.tsx:132` is exactly that shape, so a throw from this module at the end of a
     * successful sign-in would reach nothing and blank the page - after the visitor has already authenticated,
     * which is the worst moment this application has to offer.
     */
    it('is guarded because the discard handler could not catch it anyway', async () => {
      const discard = vi.fn();
      let escaped: unknown;

      await Promise.resolve('a token response')
        .then(() => {
          throw new Error('thrown from the fulfilment handler');
        }, discard)
        .catch((error: unknown) => {
          escaped = error;
        });

      expect(discard, 'the second argument never sees it').not.toHaveBeenCalled();
      expect((escaped as Error).message).toBe('thrown from the fulfilment handler');
    });

    /**
     * A corrupted value is just a non-member: there is nothing to decode and nothing to repair (AC15). Each row
     * asserts the RETURN VALUE and not merely the absence of a throw, because "it did not throw" is satisfied by
     * a function that returns the empty string - and the empty string is a member of every prefix-flavoured
     * allowlist anyone might refactor this into.
     */
    it.each([
      '{}',
      '[object Object]',
      '',
      ' ',
      'null',
      'undefined',
      '/home\u0000',
      '/HOME',
      '🙂',
      // Leading and trailing space, which no `useLocation().pathname` produces and a hand-edited store can
      // (Kimi Gap 5). Nothing trims them, and nothing should: a trim is a normalisation, and the one thing the
      // membership rule buys is that there is no normalisation to get wrong.
      //
      // The padded value is deliberately NOT the home path. A mutation harness found the first version of these
      // rows to be inert: `' /home'` trimmed is `/home`, which is the fallback, so an implementation that
      // trimmed before validating returned exactly what the row asserted. A padded `/account/sessions` can
      // only be returned by an implementation that normalises, and only the home path by one that does not.
      ' /account/sessions',
      '/account/sessions ',
      '\t/account/sessions',
      ' /home',
      '/home ',
    ])(
      'returns the home path for the stored value %j without throwing',
      (value) => {
        seedRaw(value);

        let returned: string | undefined;
        expect(() => {
          returned = takeReturnTarget();
        }).not.toThrow();

        expect(returned).toBe(`/${HOME_PATH}`);
        expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'and consumes it').toBeNull();
      },
    );

    /** A store whose every access throws - blocked site data, some private modes - is treated as no target. */
    it('never throws when the store itself is unreachable', () => {
      vi.stubGlobal(
        'sessionStorage',
        new Proxy(
          {},
          {
            get() {
              throw new DOMException('the store is not available', 'SecurityError');
            },
          },
        ),
      );

      expect(() => takeReturnTarget()).not.toThrow();
      expect(takeReturnTarget()).toBe(`/${HOME_PATH}`);
      expect(() => rememberReturnTarget(A_REAL_TARGET), 'and neither does the producer').not.toThrow();
    });

    /**
     * AC10 end to end: a read that throws is treated as no target and never reaches the visitor as an error. Only
     * the return key is denied, so the rest of the sign-in is untouched and the case can tell the difference
     * between "the target was unreadable" and "the sign-in broke".
     */
    it('completes the sign-in and goes home when the target cannot be read', async () => {
      remember(A_REAL_TARGET);
      const denied = denyReadOf(RETURN_TARGET_KEY);

      const arrival = await signInAndLand();

      expect(denied, 'the control: the read really was attempted').toHaveBeenCalledWith(RETURN_TARGET_KEY);
      expect(arrival.router.state.location.pathname).toBe(HOME_ROUTE);
      expect(arrival.holder.accessToken.current(), 'the sign-in itself was not harmed').toBe(ACCESS_TOKEN);
    });
  });

  describe('a visitor who left is not navigated (AC14, T24-D7)', () => {
    /**
     * Two promises that look like one and are not. T24-D7 says a visitor who has left the callback screen is not
     * moved; L16 says the target is single-use and deleted at callback. A guard around the whole block keeps the
     * first and drops the second, and the cost is invisible: the next sign-in in that tab would be sent to a
     * destination from a journey the visitor abandoned. So the target is TAKEN before the guard and the
     * navigation is what the guard withholds (Kimi I1).
     */
    it('does not navigate after the screen unmounts, and consumes the target anyway', async () => {
      remember(A_REAL_TARGET);
      const started = await startSignIn();
      const { answer, release } = deferredAnswer(() => jsonResponse(tokensFor(started.nonce)));

      const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, answer);
      expect(arrival.fetchSpy).toHaveBeenCalledTimes(1);
      const before = arrival.router.state.location.pathname;
      arrival.unmount();
      release();
      await turn();

      expect(before, 'the control: it was on the callback when they left').toBe(CALLBACK_ROUTE);
      expect(arrival.router.state.location.pathname, 'no navigation yanked out from under them').toBe(before);
      expect(arrival.holder.accessToken.current(), 'the exchange they started still completed').toBe(
        ACCESS_TOKEN,
      );
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'and the target was used up').toBeNull();
    });

    /**
     * StrictMode runs the effect's cleanup BETWEEN the two passes, so a mount flag set once would be false by
     * the time the exchange resolved and a StrictMode sign-in would never navigate at all - in development only,
     * with every other assertion in this file still green. The flag is therefore set on every invocation.
     */
    it('still navigates under StrictMode, where the cleanup runs between the passes', async () => {
      remember(A_REAL_TARGET);
      const started = await startSignIn();

      const arrival = await arriveAt(
        `/callback?code=THE-CODE&state=${started.state}`,
        () => jsonResponse(tokensFor(started.nonce)),
        { strict: true },
      );

      expect(arrival.fetchSpy, 'one exchange, not two').toHaveBeenCalledTimes(1);
      expect(arrival.router.state.location.pathname).toBe(A_REAL_TARGET_ROUTE);
    });
  });

  describe('nothing else enters storage (AC8)', () => {
    /**
     * The return target is the FOURTH item in L16's list and the only thing this task adds to the store. T22 owns
     * the whole-package leak sweep; this is the local claim, over a flow that remembers a target: four keys, the
     * three PKCE items and this one, and no token or code among their values.
     */
    it('adds one key and no secret to a flow that remembers a target', async () => {
      const watch = watchStorage();
      remember(A_REAL_TARGET);
      const started = await startSignIn();

      const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, () =>
        jsonResponse(tokensFor(started.nonce)),
      );

      expect(arrival.router.state.location.pathname, 'the control: a completed sign-in').toBe(A_REAL_TARGET_ROUTE);
      expect([...new Set(writtenKeys(watch))].sort()).toEqual(
        [
          RETURN_TARGET_KEY,
          AUTHORIZE_STORAGE_KEYS.state,
          AUTHORIZE_STORAGE_KEYS.nonce,
          AUTHORIZE_STORAGE_KEYS.codeVerifier,
        ].sort(),
      );
      const written = (watch.setItem.mock.calls as Array<[string, string]>).map(([, value]) => value).join('\u0000');
      expect(written).not.toContain(ACCESS_TOKEN);
      expect(written).not.toContain('THE-CODE');
      expect(storedKeys(), 'and the store is empty after it all').toEqual([]);
    });

    /**
     * T24-D15: a target that could not be honoured is not stored at all. Authority still belongs to the read -
     * the route table can change between the write and the read - but authority and filtering are not the same
     * thing, and L3 and L16 are about what may SIT in storage, not only about what may be acted on (Kimi I2).
     */
    it('does not store a target the allowlist would refuse', () => {
      const watch = watchStorage();

      rememberReturnTarget(A_TARGET_CARRYING_THE_BASENAME);

      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBeNull();
      expect(writtenKeys(watch), 'the store was never asked').not.toContain(RETURN_TARGET_KEY);
      rememberReturnTarget(A_REAL_TARGET);
      expect(writtenKeys(watch), 'the control: a legal one does get written').toContain(RETURN_TARGET_KEY);
    });

    /**
     * A write that throws leaves NOTHING, which is a stronger claim than "it did not throw" (Kimi Gap 2). The
     * guard exists so a storage quirk cannot end a journey before it starts; it must not also become a way for a
     * half-written value to sit in the store, because the read would then be deciding about a value no caller
     * ever chose.
     */
    it('leaves the store exactly as it was when the write itself throws', () => {
      // Only THIS key is refused, and that is what gives the case teeth. A stub that refused every write made
      // the claim unfalsifiable - nothing could land in the store under any implementation - and a mutation
      // harness found the first version inert for exactly that reason. Refusing one key means a retry under a
      // sibling name, or a fall back to `localStorage`, is observable instead of impossible.
      const realSet = Storage.prototype.setItem;
      const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
        this: Storage,
        key: string,
        value: string,
      ) {
        if (key === RETURN_TARGET_KEY) throw new DOMException('the store is not available', 'SecurityError');
        realSet.call(this, key, value);
      });

      expect(() => rememberReturnTarget(A_REAL_TARGET)).not.toThrow();

      expect(denied, 'the control: the write really was attempted').toHaveBeenCalledWith(
        RETURN_TARGET_KEY,
        A_REAL_TARGET,
      );
      expect(storedKeys(), 'and no consolation prize landed under another name').toEqual([]);
      expect(Object.keys(globalThis.localStorage), 'nor in the other store').toEqual([]);
    });

    /**
     * The second call wins (Kimi Gap 4). `setItem` overwrites by definition, so this is not a test of the
     * platform - it is the contract T41 depends on when a visitor abandons one journey and begins another in the
     * same tab, and the reason the retry case above cannot pass by accident for using the same target twice.
     */
    it('replaces an earlier target rather than keeping or appending to it', () => {
      rememberReturnTarget('/account');
      rememberReturnTarget('/api-keys');

      expect(takeReturnTarget()).toBe('/api-keys');
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'and only one was ever stored').toBeNull();
    });

    /** The round trip, through both real functions, which is the contract T41 will call. */
    it('round-trips a legal target through the producer and the consumer', () => {
      rememberReturnTarget(A_REAL_TARGET);

      expect(takeReturnTarget()).toBe(A_REAL_TARGET);
    });
  });

  /**
   * T25's half: "never an arbitrary URL" (`agents.md:21`), family by family.
   *
   * THE FAMILIES ARE NOT ALL THE SAME KIND OF RISK, and the table records which is which, because measuring the
   * bare router turned out to split them in three (T25-D1):
   *
   * - **`refuse`** - react-router throws `External navigation is not allowed` before it goes anywhere. Seven
   *   shapes, including every absolute URL, the protocol-relative host, `javascript:`, `data:` and `/\`. Here the
   *   allowlist is defence in depth: two independent refusals, either of which would do.
   * - **`reach`** - the router would land on a **REAL route**. Seven shapes, and this is where the allowlist is
   *   the **sole** defence: `/home/../admin` resolves to `/app/admin`; `/sign-in` is a real public route, so a
   *   completed sign-in would be sent back to the sign-in screen; `/invoices/123` matches `invoices/:id`, the
   *   route that works and that the allowlist cannot express (T24-D5's cost, made concrete); and `/home/`,
   *   `/HOME`, `/home?x=1`, `/home#top` all match `home`, because react-router ignores a trailing slash and
   *   matches case-insensitively.
   * - **`miss`** - the router would land on the catch-all. Four shapes, harmless either way.
   *
   * The `reach` rows are the reason this task is not paperwork. A membership check that folded case, stripped a
   * trailing slash, decoded, or trimmed would not merely admit a stray string: the router would honour the
   * result, and the visitor would end a successful login somewhere they were never sent.
   *
   * EVERY ROW MEASURES THE HARM BEFORE CLAIMING THE DEFENCE. A rejection row otherwise asserts that nothing
   * happened, which is also what a broken test asserts.
   */
  describe('a target outside the allowlist falls back to home (T25)', () => {
    /**
     * What a bare router does with the shape, with no screen and no allowlist between the string and
     * react-router. Each answer is react-router 8.4.0's, and pinning it is the point: if a future version stops
     * throwing on an external navigation, or stops matching `/HOME` to `home`, these cases fail loudly instead of
     * leaving every row below quietly meaningless.
     */
    type RouterWould =
      | { kind: 'refuse' }
      | { kind: 'reach'; pathname: string; route: string }
      | { kind: 'miss' };

    /**
     * `routerWould` is the BARE router's answer, not the screen's (Kimi I4, Gap 5). `CallbackScreen` navigates
     * through `useNavigate()`, which additionally resolves a relative path against the current route - which is
     * why the `./home` and no-leading-slash rows below are `miss` rather than anything else. The two instruments
     * are guaranteed to agree only for absolute router paths; every shape here is one, or throws either way.
     */

    const FAMILIES: ReadonlyArray<{ label: string; shape: string; routerWould: RouterWould }> = [
      {
        label: 'an absolute URL on another origin',
        shape: 'https://evil.example/app/home',
        routerWould: { kind: 'refuse' },
      },
      {
        // This origin, not a stranger's, because "same origin" is not "same application": the edge serves the
        // backend prefixes from here too (L9, L14), and an absolute URL is still not a router path.
        label: 'an absolute URL on this origin',
        shape: 'http://localhost:5173/app/home',
        routerWould: { kind: 'refuse' },
      },
      {
        label: 'a protocol-relative host',
        shape: '//evil.example/app/home',
        routerWould: { kind: 'refuse' },
      },
      { label: 'a javascript: target', shape: 'javascript:alert(1)', routerWould: { kind: 'refuse' } },
      { label: 'a data: target', shape: 'data:text/html,x', routerWould: { kind: 'refuse' } },
      {
        // The browsers-treat-backslash-as-slash family. react-router reads `/\` as an external navigation, which
        // is the right answer and is not the allowlist's reason for refusing it.
        label: 'a backslash path',
        shape: '/\\evil.example',
        routerWould: { kind: 'refuse' },
      },
      {
        // The one family whose harm is a real authenticated route rather than a thrown error.
        label: 'a traversal',
        shape: '/home/../admin',
        routerWould: { kind: 'reach', pathname: '/app/admin', route: 'admin' },
      },
      {
        // Encoded, the separator is not a separator, so the traversal never happens and the catch-all takes it.
        label: 'an encoded traversal',
        shape: '/home/%2e%2e/admin',
        routerWould: { kind: 'miss' },
      },
      {
        label: 'a prefix match of an allowlisted path',
        shape: '/homeward',
        routerWould: { kind: 'miss' },
      },
      {
        // A real route, and the harm is a loop: a completed sign-in sent back to the sign-in screen.
        label: 'a public route',
        shape: `/${SIGN_IN_PATH_SEGMENT}`,
        routerWould: { kind: 'reach', pathname: SIGN_IN_ROUTE, route: SIGN_IN_PATH_SEGMENT },
      },
      { label: 'a route that does not exist', shape: '/not-a-route', routerWould: { kind: 'miss' } },
      {
        // T24-D5's cost in one row: the route EXISTS and the router matches it. The allowlist is exact paths, so
        // it cannot express a parameterised one, and these are the two routes notification emails link to.
        label: 'a parameterised route with a real id substituted (T24-D5)',
        shape: '/invoices/123',
        routerWould: { kind: 'reach', pathname: '/app/invoices/123', route: 'invoices/:id' },
      },
      {
        label: 'an allowlisted path carrying a query string (T24-D6)',
        shape: '/home?x=1',
        routerWould: { kind: 'reach', pathname: HOME_ROUTE, route: HOME_PATH },
      },
      {
        label: 'an allowlisted path carrying a fragment (T24-D6)',
        shape: '/home#top',
        routerWould: { kind: 'reach', pathname: HOME_ROUTE, route: HOME_PATH },
      },
      {
        // react-router ignores a trailing slash, so this IS the home route to it (Kimi F4, measured).
        label: 'a trailing slash on an allowlisted path (Kimi F4)',
        shape: '/home/',
        routerWould: { kind: 'reach', pathname: '/app/home/', route: HOME_PATH },
      },
      {
        // And it matches case-insensitively, so this is the home route too (T25-D4, measured).
        label: 'an allowlisted path in the wrong case (T25-D4)',
        shape: '/HOME',
        routerWould: { kind: 'reach', pathname: '/app/HOME', route: HOME_PATH },
      },
      {
        // The multi-segment witness of the same property as `/home/`. One segment is not enough: a fix written
        // as "strip a trailing slash from a single-segment path" would pass that row and fail here (Kimi I5).
        label: 'a trailing slash on a two-segment allowlisted path (Kimi I5)',
        shape: `${A_REAL_TARGET}/`,
        routerWould: { kind: 'reach', pathname: `${A_REAL_TARGET_ROUTE}/`, route: 'account/sessions' },
      },
      {
        label: 'an encoded separator inside an allowlisted path (Kimi F4)',
        shape: '/account%2Fsessions',
        routerWould: { kind: 'miss' },
      },
      {
        // NO LEADING SLASH, which is the family a mutation harness found missing: a membership rule that stripped
        // a leading slash from both sides survived the whole table, because nothing in it had a target without
        // one. T18 measured what the router then does - a relative target resolves against the CURRENT route, so
        // `home` from the callback becomes `/app/callback/home` and lands on the catch-all **silently**. That
        // silence is the reason T24-D8 fixed the stored form as a path WITH a leading slash, and this row is what
        // holds the two halves of that decision together.
        label: 'an allowlisted path with no leading slash (T24-D8)',
        shape: HOME_PATH,
        routerWould: { kind: 'miss' },
      },
      {
        // Two segments, same property. A one-segment witness would be satisfied by a rule that only mishandled
        // single-segment paths.
        label: 'a two-segment allowlisted path with no leading slash (T24-D8)',
        shape: A_REAL_TARGET.slice(1),
        routerWould: { kind: 'miss' },
      },
      {
        // The other way a caller writes a relative path, and the router treats it the same: resolved against the
        // current route, so it lands on the catch-all (Kimi Gap 4).
        label: 'an explicitly relative allowlisted path (T24-D8)',
        shape: `./${HOME_PATH}`,
        routerWould: { kind: 'miss' },
      },
      {
        // Leading whitespace, which no `useLocation().pathname` produces and a hand-edited store can. The router
        // resolves it RELATIVE to the current route, so it lands on the catch-all - and that is the whole harm of
        // a trim: trimmed, it becomes an absolute path the router honours. T24 found that a padded HOME value
        // cannot distinguish a trimming implementation, because the trimmed value IS the fallback; this one can.
        label: 'leading whitespace before an allowlisted path',
        shape: `  ${A_REAL_TARGET}`,
        routerWould: { kind: 'miss' },
      },
      {
        // Four reasons to refuse in one string, and one answer. No family is special-cased, so neither is a
        // combination of them.
        label: 'more than one of the above in one string (Kimi F7)',
        shape: 'https://evil.example/../admin?x=1#fragment',
        routerWould: { kind: 'refuse' },
      },
      {
        // A combination inside the `reach` category, which is the harder one (Kimi I7). The row above is
        // dominated by the external URL - react-router throws before anything else is considered - so it proves
        // little about interaction. Here both halves are shapes the router WOULD honour, and the question is
        // whether query and fragment handling can combine into a match. They cannot: there is no handling.
        label: 'a query string and a fragment together on an allowlisted path (Kimi I7)',
        shape: '/home?x=1#fragment',
        routerWould: { kind: 'reach', pathname: HOME_ROUTE, route: HOME_PATH },
      },
    ];

    describe('what the BARE ROUTER would have done, measured first (AC16, T25-D1)', () => {
      it.each(FAMILIES)('$label', async ({ shape, routerWould }) => {
        const outcome = await routerOutcomeFor(shape);

        if (routerWould.kind === 'refuse') {
          expect(outcome, 'react-router refuses an external navigation outright').toEqual({
            threw: 'External navigation is not allowed',
          });
          return;
        }
        expect(outcome, 'it did not throw, so it went somewhere').not.toHaveProperty('threw');
        const reached = outcome as { pathname: string; matched: string[] };
        if (routerWould.kind === 'reach') {
          // THE ALLOWLIST IS THE SOLE DEFENCE FOR THIS SHAPE. The router would land on a real route, so nothing
          // but membership stands between the stored string and a navigation the visitor never asked for.
          expect(reached.pathname).toBe(routerWould.pathname);
          expect(reached.matched.at(-1)).toBe(routerWould.route);
        } else {
          expect(reached.matched.at(-1), 'the catch-all, so no route would have rendered').toBe('*');
        }
      });

      /**
       * The instrument's own positive control (Kimi Gap 2's alternative).
       *
       * Every other use of `routerOutcomeFor` expects a throw, a catch-all, or a real route the allowlist then
       * refuses - so nothing above proves it can report a SUCCESSFUL honoured navigation. An instrument that
       * silently reported nothing would make all 24 counterfactuals read as refusals, and every one of them would
       * still pass. (Kimi also asked for a compile-time guard on the dynamic import; that was declined at the
       * Phase 9 gate with a measurement - `await import()` is typed, and renaming `appRoutes` gives TS2339 here
       * and in T24's `arriveAt`. This case is the part of that finding worth having.)
       */
      it('reports a real navigation too, so a broken instrument cannot read as a refusal', async () => {
        // GROWN BY T40, which nested every authenticated path under one pathless guard route, so the match
        // CHAIN gained a level. `routerOutcomeFor` spells a pathless match '(index)' (line 375), and the
        // level is named here rather than dropped from the assertion: the chain is what this control
        // measures, and a chain read with `.at(-1)` alone would stop noticing where the leaf sits. The
        // destination is unchanged - the leaf is still the authenticated path, and `pathname` still matches -
        // which is the whole reason T40's change is invisible to every other case in this file.
        // GROWN AGAIN BY T42, one task after T40: the authenticated layout is a second pathless route
        // inside the gate's, so the chain gained another level and `routerOutcomeFor` spells both the same
        // way. The two '(index)' entries are, in order, the GATE and the LAYOUT - named here because the
        // label cannot tell them apart and the next reader should not have to guess.
        expect(await routerOutcomeFor(`/${HOME_PATH}`)).toEqual({
          pathname: HOME_ROUTE,
          matched: ['/', '(index)', '(index)', HOME_PATH],
        });
        expect(await routerOutcomeFor(A_REAL_TARGET)).toEqual({
          pathname: A_REAL_TARGET_ROUTE,
          matched: ['/', '(index)', '(index)', 'account/sessions'],
        });
      });

      /** The split itself, so a row cannot be quietly reclassified to make a weaker assertion pass. */
      it('is three kinds of risk, and the sole-defence kind is the larger half', () => {
        const kinds = FAMILIES.map((family) => family.routerWould.kind);

        expect(kinds.filter((kind) => kind === 'refuse')).toHaveLength(7);
        expect(kinds.filter((kind) => kind === 'reach')).toHaveLength(9);
        expect(kinds.filter((kind) => kind === 'miss')).toHaveLength(8);
      });
    });

    describe('and every one of them lands on home instead (AC1-AC12, AC17-AC19)', () => {
      it.each(FAMILIES)('$label', async ({ shape }) => {
        const flows = await threeFlows(shape);

        // AC1: the destination. AC3: and the same harness really could have gone somewhere else.
        expect(flows.refused.pathname).toBe(HOME_ROUTE);
        expect(flows.honoured.pathname, 'the control: an honoured target still works here').toBe(
          A_REAL_TARGET_ROUTE,
        );
        // AC17/AC4: indistinguishable from no target at all, over all four fields, per row rather than once.
        expect(flows.refused).toEqual(flows.absent);
        expect(flows.absent.historyAction, 'and the callback entry was replaced, not pushed').toBe('REPLACE');
        // The sign-in COMPLETED. Without this the row would pass against a discard, which also ends up off the
        // target and would be the wrong thing to be proving.
        expect(flows.heldAfterRefusal).toBe(ACCESS_TOKEN);
        // AC5/L16: a refused target is used up, not left for the next sign-in. AC7: and nothing else is there.
        expect(flows.storeAfterRefusal).toEqual([]);
        // AC21: used up by a REMOVAL, not by wiping the store. An empty store satisfies the line above either way,
        // and `clear()` would take R29's mid-task form input with it - the other half of L16's carve-out, which
        // this module has no business touching (Kimi I2).
        expect(flows.clearedDuringRefusal, 'the whole store is never cleared').toBe(0);
        // AC2: refused by the real exported predicate, not by a list rebuilt beside it (T24 F6).
        expect(isAllowlistedTarget(shape)).toBe(false);
      });

      /**
       * AC18/T25-D3: the producer refuses it too, so no caller can park one of these in the store. Separate from
       * the row above because it is a different claim about a different function, and because the control - that
       * the same helper does store an allowlisted target - belongs beside it.
       */
      it.each(FAMILIES)('is not even storable: $label', ({ shape }) => {
        const watch = watchStorage();

        rememberReturnTarget(shape);

        expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBeNull();
        expect(writtenKeys(watch), 'the store was never asked').not.toContain(RETURN_TARGET_KEY);
        rememberReturnTarget(A_REAL_TARGET);
        expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'the control: a legal one is stored').toBe(
          A_REAL_TARGET,
        );
      });
    });

    /**
     * AC20, the R8/T24-D14 counterpart for a rejection. A discard never reads the target, so the value's content
     * cannot matter - and this is what pins that, because "the discard path does not inspect it" is exactly the
     * kind of property a future change could break without any other case noticing.
     */
    it.each([
      // A `refuse` shape was the only witness here first, and it was the WEAKEST one available (Kimi I6):
      // react-router rejects it anyway, so a future change that inspected or normalised the target before
      // discarding would go unnoticed. The three `reach` shapes beside it are the ones that would actually be
      // honoured if anything on this path ever looked at the value.
      'https://evil.example/app/home',
      '/home/../admin',
      '/invoices/123',
      '/HOME',
    ])('leaves %j where it is when the callback is discarded (AC20)', async (shape) => {
      const refused = seedRaw(shape);
      const watch = watchStorage();
      const started = await startSignIn();

      const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, () => refusal());

      expect(arrival.router.state.location.pathname, 'the control: it really was discarded').toBe(SIGN_IN_ROUTE);
      expect(arrival.holder.accessToken.current()).toBeNull();
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'untouched, exactly as an honoured one').toBe(
        refused,
      );
      expect(removedKeys(watch)).not.toContain(RETURN_TARGET_KEY);
      expect(watch.clear).not.toHaveBeenCalled();
    });

    /**
     * T24-D8's contract, stated as a round trip rather than inferred from the table (Kimi Gap 6).
     *
     * The stored form is a router-relative path WITH a leading slash. The `is not even storable` rows already
     * cover both no-leading-slash shapes, but they cover them as two of twenty-four refusals; this says the
     * contract itself, in one case, in the direction a caller reads it.
     */
    it('stores a path with a leading slash and refuses the same path without one (T24-D8)', () => {
      rememberReturnTarget(HOME_PATH);
      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'no leading slash, not stored').toBeNull();

      rememberReturnTarget(`/${HOME_PATH}`);

      expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY), 'the same path, with one').toBe(
        `/${HOME_PATH}`,
      );
      expect(takeReturnTarget()).toBe(`/${HOME_PATH}`);
    });

    /**
     * The near misses, as pairs, from one harness.
     *
     * This is what makes "membership, not a prefix test" OBSERVABLE rather than stated. Each pair differs by the
     * smallest edit the rule is supposed to notice - one trailing slash, one letter's case, four missing
     * characters, two leading spaces - and the pair is asserted together so that neither half can be satisfied by
     * a predicate that answers the same way to everything.
     */
    describe('the near misses, where membership is the only thing between them (AC19)', () => {
      it.each([
        { refused: '/homeward', honoured: `/${HOME_PATH}`, differsBy: 'four characters appended' },
        { refused: '/accou', honoured: '/account', differsBy: 'two characters removed' },
        { refused: `/${HOME_PATH}/`, honoured: `/${HOME_PATH}`, differsBy: 'one trailing slash' },
        { refused: `${A_REAL_TARGET}/`, honoured: A_REAL_TARGET, differsBy: 'one trailing slash, two segments' },
        { refused: '/HOME', honoured: `/${HOME_PATH}`, differsBy: 'case' },
        { refused: `  ${A_REAL_TARGET}`, honoured: A_REAL_TARGET, differsBy: 'two leading spaces' },
        { refused: HOME_PATH, honoured: `/${HOME_PATH}`, differsBy: 'one leading slash' },
        { refused: A_REAL_TARGET.slice(1), honoured: A_REAL_TARGET, differsBy: 'one leading slash, two segments' },
      ])('refuses $refused and honours $honoured, differing by $differsBy', ({ refused, honoured }) => {
        expect(isAllowlistedTarget(refused)).toBe(false);
        expect(isAllowlistedTarget(honoured), 'the control: the near miss really is near').toBe(true);
      });

      /**
       * And the pair that would survive a trim, end to end, because this is the one the router makes dangerous.
       * `'  /account/sessions'` resolves RELATIVE to the current route and lands on the catch-all; trimmed, it is
       * an absolute path the router honours. T24 measured that a padded HOME value cannot tell a trimming
       * implementation from a correct one - the trimmed value is the fallback either way - so this shape is the
       * witness that can.
       */
      it.each([`  ${A_REAL_TARGET}`, `  /${HOME_PATH}`, `/${HOME_PATH}  `])(
        'sends %j home, where a trim would have honoured it',
        async (padded) => {
          const flows = await threeFlows(padded);

          expect(flows.refused.pathname).toBe(HOME_ROUTE);
          expect(flows.honoured.pathname, 'the control: an honoured target still works here').toBe(
            A_REAL_TARGET_ROUTE,
          );
          expect(flows.refused).toEqual(flows.absent);
        },
      );
    });

    /**
     * The refused branch when the store will not cooperate (R-I1, AC15).
     *
     * `takeReturnTarget` is total (T24-D10) because a synchronous throw from it reaches
     * `.then(onFulfilled, discard)`'s FIRST argument, where the second cannot catch it, and blanks the page after
     * the visitor has already authenticated. T24 proved totality on the honoured path. The refused path is a
     * DIFFERENT branch - it returns `homeTarget()` rather than `stored` - and it is the branch most likely to meet
     * a store that answers the read and then refuses the removal. Phase 2 required these rows, Phase 4 kept them,
     * and Phase 5's split of the authoring named them in neither phase; they are here because Kimi I1 and the
     * self-review both caught that.
     */
    describe('a refused target when the store will not cooperate (R-I1, AC15)', () => {
      it('still reaches home when the removal throws, and the refused value stays (T24-D9)', async () => {
        const refused = seedRaw('/home/../admin');
        const denied = denyRemovalOf(RETURN_TARGET_KEY);
        const started = await startSignIn();

        const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, () =>
          jsonResponse(tokensFor(started.nonce)),
        );

        expect(denied, 'the control: the removal really was attempted').toHaveBeenCalledWith(RETURN_TARGET_KEY);
        expect(arrival.router.state.location.pathname).toBe(HOME_ROUTE);
        expect(arrival.holder.accessToken.current(), 'and the sign-in was not harmed').toBe(ACCESS_TOKEN);
        // T24-D9: it survives, which L16 would rather it did not. The next `rememberReturnTarget` overwrites it,
        // and - the part that matters for a REFUSED value - it could never have been honoured anyway.
        expect(globalThis.sessionStorage.getItem(RETURN_TARGET_KEY)).toBe(refused);
      });

      it('treats a refused target it cannot read as no target at all', async () => {
        seedRaw('/home/../admin');
        const denied = denyReadOf(RETURN_TARGET_KEY);
        const started = await startSignIn();

        const arrival = await arriveAt(`/callback?code=THE-CODE&state=${started.state}`, () =>
          jsonResponse(tokensFor(started.nonce)),
        );

        expect(denied, 'the control: the read really was attempted').toHaveBeenCalledWith(RETURN_TARGET_KEY);
        expect(arrival.router.state.location.pathname).toBe(HOME_ROUTE);
        expect(arrival.holder.accessToken.current()).toBe(ACCESS_TOKEN);
      });

      /** Direct, over every family, because totality is a property of the function and not of one flow. */
      it.each(FAMILIES)('never throws for $label, even with the store unreachable', ({ shape }) => {
        seedRaw(shape);
        vi.stubGlobal(
          'sessionStorage',
          new Proxy(
            {},
            {
              get() {
                throw new DOMException('the store is not available', 'SecurityError');
              },
            },
          ),
        );

        let returned: string | undefined;
        expect(() => {
          returned = takeReturnTarget();
        }).not.toThrow();

        expect(returned).toBe(`/${HOME_PATH}`);
      });
    });

    /**
     * The completeness pin. T24 left fifteen `it.todo` rows; fourteen named a family and the fifteenth said
     * "every row above leaves the visitor with the same copy as an honoured target". That fifteenth claim is now
     * asserted INSIDE every row (T25-D2, Kimi F5) rather than once at the end, which is strictly stronger - a
     * single sweep passes if the one family it samples happens to match. What is left to pin is that no family
     * went missing in the rewrite.
     */
    it('covers every family the todo list named, and four more', () => {
      const labels = FAMILIES.map((family) => family.label);

      for (const named of [
        'an absolute URL on another origin',
        'an absolute URL on this origin',
        'a protocol-relative host',
        'a javascript: target',
        'a data: target',
        'a backslash path',
        'a traversal',
        'an encoded traversal',
        'a prefix match of an allowlisted path',
        'a public route',
        'a route that does not exist',
        'a parameterised route with a real id substituted (T24-D5)',
        'an allowlisted path carrying a query string (T24-D6)',
        'an allowlisted path carrying a fragment (T24-D6)',
      ]) {
        expect(labels, `the todo list named ${named}`).toContain(named);
      }
      // If this fails because a family was ADDED, raise the number and add the label above. If it fails because
      // one was REMOVED, put it back. The count is the pin, and a count that adjusted itself would pin nothing
      // (Kimi I9).
      //
      // The ten beyond the fourteen the todo list named, and where each came from (Kimi Gap 7):
      //   a trailing slash, one segment and two     - Kimi F4, upgraded at the Phase 4 gate on measurement
      //   the wrong case                            - T25-D4, same measurement
      //   an encoded separator                      - Kimi F4
      //   leading whitespace                        - the shape that gives a trim a demonstrable harm
      //   no leading slash, one segment and two     - the family mutant M8 found missing
      //   an explicitly relative path               - Kimi Gap 4
      //   query and fragment together               - Kimi I7, a combination inside the `reach` class
      //   more than one of the above in one string  - Kimi F7
      expect(labels).toHaveLength(24);
      expect(new Set(labels).size, 'and no label is duplicated').toBe(24);
    });
  });

  /**
   * `clearReturnTarget` — ADDED BY TASK 35, and its contract is asserted here because this module is T24's.
   *
   * Kimi phase 8 I2, accepted: task 35 added an export to this file and tested it only through sign-out. That
   * leaves a hidden contract change - a refactor of this module could break the new function and only T35's
   * suite would go red, so the failure would read as a sign-out defect rather than a return-target one.
   *
   * The contract is the same one `consumeAuthorizeState` states for its three keys, and the same four claims
   * `takeReturnTarget` is held to above: removes exactly this key, idempotent, never throws, never calls
   * `clear()`. What it does NOT share is the read - that absence is the whole reason it exists (T24-D4), so it
   * is asserted rather than left implied.
   */
  describe('clearReturnTarget removes without consuming (task 35, T24-D4)', () => {
    it('removes exactly this key, and reads nothing', () => {
      rememberReturnTarget(`/${HOME_PATH}`);
      globalThis.sessionStorage.setItem('ui.theme', 'dark');
      const watch = watchStorage();
      const reads = vi.spyOn(Storage.prototype, 'getItem') as unknown as Mock;

      clearReturnTarget();

      expect(removedKeys(watch)).toEqual([RETURN_TARGET_KEY]);
      expect(writtenKeys(watch), 'it writes nothing').toEqual([]);
      expect(reads, 'it reads nothing - that absence is why it exists beside takeReturnTarget').not.toHaveBeenCalled();
      expect(watch.clear, "clear() would take the other half of L16's carve-out with it").not.toHaveBeenCalled();
      expect(storedKeys(), 'and the unrelated key is untouched').toEqual(['ui.theme']);
    });

    it('is idempotent, and does not look first', () => {
      const watch = watchStorage();
      expect(() => {
        clearReturnTarget();
        clearReturnTarget();
      }, 'nothing was stored and both calls are harmless').not.toThrow();
      // Both attempts were made: like `consumeAuthorizeState`, it does not check before removing.
      expect(removedKeys(watch)).toEqual([RETURN_TARGET_KEY, RETURN_TARGET_KEY]);
    });

    it('never throws, even when the store refuses every operation (T24-D9)', () => {
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError');
      });
      expect(() => clearReturnTarget(), 'a cleanup that cannot run is not a failure').not.toThrow();
    });

    it('and the consuming reader still behaves as it always did beside it', () => {
      // The guard against the refactor I did not make: `takeReturnTarget`'s body was deliberately NOT changed
      // to delegate to the new function, so this asserts the two are independent rather than coupled.
      rememberReturnTarget(`/${HOME_PATH}`);
      expect(takeReturnTarget()).toBe(`/${HOME_PATH}`);
      expect(storedKeys(), 'the reader still consumes').toEqual([]);
    });
  });
});
