import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_PATH, APP_BASENAME, appRoutes, SIGN_IN_PATH } from '../../app/routes';
import { PROBLEM_CURRENT_PASSWORD_MISMATCH } from '@themistra/api-client';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary, tabSessionBoundary } from '../../auth/tabSession';

/**
 * T55 - R16: changing a password requires the CURRENT one.
 *
 * **This is the first authenticated screen that talks to the backend**, and three things follow from that
 * which no earlier suite in `features/account/` had to deal with.
 *
 * 1. Every case needs a SESSION. `retainAccessToken` seeds one; without it the route guard redirects and
 *    the case measures the guard rather than the screen. AC1 asserts both halves on purpose, because a
 *    suite that only ever arrives signed in cannot tell a gated route from an ungated one.
 * 2. The request carries a BEARER, and that is the only thing distinguishing this call from every public
 *    one. TR81 swaps the authenticated client for a public one, and it is the only row AC4 can die by.
 * 3. The boundary is ONE PER TAB (L18/R21). AC11 holds that structurally - two mounts, one object - and
 *    `resetTabSessionBoundary()` runs in `afterEach` because a module singleton outlives a test file.
 *
 * **WHY THE FAILURE COPY IS GENERIC, which looks like a weaker claim than it is.** The brief's first draft
 * wanted a `400 CURRENT_PASSWORD_MISMATCH` to say so specifically. It cannot: `contracts/api/auth.yaml`
 * declares ONLY a `204` for `POST /accounts/me/password`, so the generated client has no typed access to a
 * problem document, and reading one would mean hand-parsing a body the contract does not promise. The
 * server DOES distinguish `INVALID_TOKEN`, `VALIDATION_ERROR` and `CURRENT_PASSWORD_MISMATCH` internally.
 * So the uniformity below is NOT L4 uniformity - it is a contract gap, recorded as OQ-T53-5 and carried to
 * task 56. AC7 asserts sameness across four origins and asserts NO reason anywhere; TR86 names a reason and
 * is DECLARED A SURVIVOR BEFORE IT RUNS, because no case here can see the difference. A row that proves an
 * absence of instrument is deliberate, and the survivor is the evidence the gap is real rather than argued.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** The source scans read CODE, not prose: T52 had two cases matching its own header comments. */
const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/account/ChangePasswordScreen.tsx';
const TOKEN = 'a-token-this-tab-holds';
const CURRENT = 'the password in force today';
const NEXT = 'a new password nobody has used';

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

/** Node's `Request` rejects a relative URL; a browser resolves it against the document (task 49's T05). */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { path: string; method: string; body: string; authorization: string | null };

/** The SIXTH copy of this helper in `features/account/` (FU-T43-2, still open) - and the first that has to
 *  record the `Authorization` header, because this is the first authenticated call in the bundle. */
function installTypedTransport(status = 204, body: string | null = null,
  contentType: string | null = null): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({
      path: new URL(request.url).pathname,
      method: request.method,
      body: await request.clone().text(),
      authorization: request.headers.get('Authorization'),
    });
    return new Response(body, {
      status,
      ...(contentType === null ? {} : { headers: { 'Content-Type': contentType } }),
    });
  }));
  return { sent };
}

/** A transport that fails the way a dropped connection does: the promise REJECTS. */
function installTransportFailure(): void {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/**
 * Settles until `ready()` holds, up to a cap.
 *
 * **WHY A FIXED `settle()` IS NOT ENOUGH FOR THE FOCUS CASES**, found by Kimi's phase 11 and reproduced
 * as a mechanism rather than dismissed as a flake. `useEffect` is a PASSIVE effect: React commits the DOM
 * first and runs it after. On success the form unmounts, which drops focus to `<body>` because the visitor
 * was in a field, and only then does the effect move focus to the heading. So there is a real window in
 * which `document.activeElement` is `<body>` while the success copy is already on screen - exactly what
 * Kimi saw. Two microtasks happen to cover it on an idle machine and need not under load (FU-T42-1).
 *
 * This is NOT a weaker assertion. If focus never arrives, `ready()` never holds, the loop exits on its cap
 * and the assertion fails as before - which is why TR95 and TR96 must still kill their cases after this
 * change. The shared fixed `settle()` is left alone: every other suite in the bundle has that helper's
 * shape, and this window is specific to asserting focus across an unmount.
 */
async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

/** Mounts the REAL route table at an `/app` location, so no case can pass on an unreachable screen. */
async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  // `tree` is built HERE, not inside the `act` callback: TypeScript cannot narrow the module-scope `router`
  // across a closure boundary, so inlining this JSX fails with `Router | undefined` (T54).
  const tree = (
    <I18nextProvider i18n={createI18n()}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
  await act(async () => {
    root.render(tree);
  });
  await settle();
  return container;
}

const fields = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLInputElement>('input[type="password"]')];
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const heading = (container: HTMLElement) => container.querySelector('h1');

/** `await`ed, because calling it without one gets "'set value' called on an object that is not a valid
 *  instance of HTMLInputElement" on every arm after the first (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** The whole journey: arrive signed in, fill both fields, submit, settle. */
async function change(options: { current?: string; next?: string } = {}): Promise<HTMLElement> {
  const container = await arrive(ACCOUNT_PATH);
  const [current, next] = fields(container);
  await type(current!, options.current ?? CURRENT);
  await type(next!, options.next ?? NEXT);
  await act(async () => {
    submitControl(container).click();
  });
  await settle();
  return container;
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
  mounted = undefined;
  router = undefined;
  clearAccessToken();
  // The boundary is a MODULE SINGLETON, so without this it carries one case's in-flight renewal into the
  // next - the shared-state leak T42 hit with a shared `TestRestTemplate`, seven failures that looked
  // like seven bugs.
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  globalThis.history.replaceState({}, '', '/');
});

describe('changePasswordRequiresCurrentPassword', () => {
  describe('AC1 the screen is reachable at /app/account, and only with a session', () => {
    it('renders the form through the real route table when the tab holds a token', async () => {
      installTypedTransport();
      const container = await arrive(ACCOUNT_PATH);

      expect(heading(container)?.textContent).toBe(en.account.heading);
      expect(container.querySelector('form'), 'no form, so every case below is about nothing').not.toBeNull();
    });

    it('redirects to sign-in when the tab holds NO token, so the gate is real', async () => {
      clearAccessToken();
      installTypedTransport();
      const container = await arrive(ACCOUNT_PATH);

      // The pair is the point: without this arm the case above would pass on an UNGATED route, and R22
      // would be held by nothing. T40 owns the guard; this asserts the new screen sits behind it.
      expect(container.querySelector('form'), 'the change-password form rendered with no session').toBeNull();
      expect(router?.state.location.pathname, 'a sessionless arrival did not reach sign-in')
        .toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
    });
  });

  describe('AC2 two password fields, told apart by their labels', () => {
    it('renders exactly two, and the labels name which is which', async () => {
      installTypedTransport();
      const container = await arrive(ACCOUNT_PATH);
      const [current, next] = fields(container);

      expect(fields(container), 'R16 needs the current password AND a new one').toHaveLength(2);
      // Distinguishable by LABEL, not by order: a screen that rendered two identically-labelled fields
      // would satisfy a count and be unusable, and a visitor cannot see which box is which from the DOM.
      const labelOf = (input: HTMLInputElement | undefined) =>
        container.querySelector(`label[for="${input?.id ?? ''}"]`)?.textContent;
      expect(labelOf(current)).toBe(en.account.currentPasswordLabel);
      expect(labelOf(next)).toBe(en.account.newPasswordLabel);
      expect(labelOf(current), 'the two fields carry the same label').not.toBe(labelOf(next));
    });
  });

  describe('AC3, AC4 the request, and the bearer that makes it authenticated', () => {
    it('sends ONE POST to /accounts/me/password carrying both passwords', async () => {
      const { sent } = installTypedTransport();
      await change();

      expect(sent, 'a submit sent no request, or sent more than one').toHaveLength(1);
      expect(sent[0]?.method).toBe('POST');
      expect(sent[0]?.path).toBe('/accounts/me/password');
      expect(JSON.parse(sent[0]?.body ?? '{}')).toEqual({
        currentPassword: CURRENT,
        newPassword: NEXT,
      });
    });

    it('puts the tab\'s token on the request as a bearer (AC4)', async () => {
      const { sent } = installTypedTransport();
      await change();

      // THE ONE THING THAT MAKES THIS CALL DIFFERENT from every public one in this directory. It is held
      // by TR81 alone: swap `createAuthApi` for the public client and this is the case that dies.
      expect(sent[0]?.authorization, 'the request carried no Authorization header')
        .toBe(`Bearer ${TOKEN}`);
    });
  });

  describe('AC5 an empty current password never reaches the server', () => {
    it('sends NOTHING, and says so, when the current password is blank (R16)', async () => {
      const { sent } = installTypedTransport();
      const container = await change({ current: '' });

      // R16 in one line: the server must never be asked to change a password without the current one.
      // The `sent.length` assertion is the whole claim - a screen that showed the failure copy AND sent
      // the request would satisfy the copy assertion below and break the requirement.
      expect(sent, 'a blank current password was sent to the server').toHaveLength(0);
      expect(container.textContent).toContain(en.account.failureMessage);
    });

    it('CONTROL: the same journey with a current password DOES send', async () => {
      const { sent } = installTypedTransport();
      await change();

      // Without this, the case above passes on a screen whose submit button does nothing at all.
      expect(sent, 'nothing sends even with both fields filled, so the guard above measures nothing')
        .toHaveLength(1);
    });
  });

  describe('AC6 a 204 is success, in the catalogue\'s words', () => {
    it('shows the success copy and takes it from the catalogue', async () => {
      installTypedTransport(204);
      const container = await change();

      expect(container.textContent).toContain(en.account.success);
      expect(container.querySelector('form'), 'the form is still up after a success').toBeNull();
    });
  });

  describe('AC7 every failure reads the same, and none of them names a reason', () => {
    // FOUR ORIGINS, ONE STRING. See the header: this uniformity is a CONTRACT GAP, not L4 - the contract
    // declares only a 204, so the client cannot read the problem type the server actually distinguishes.
    const ORIGINS: readonly [string, () => void][] = [
      ['a 400, which is a current-password mismatch the client cannot see', () => { installTypedTransport(400); }],
      ['a 409', () => { installTypedTransport(409); }],
      ['a 500', () => { installTypedTransport(500); }],
      ['a dropped connection', installTransportFailure],
    ];

    for (const [name, install] of ORIGINS) {
      it(`renders the same generic failure for ${name}`, async () => {
        install();
        const container = await change();

        expect(container.textContent).toContain(en.account.failureMessage);
        // And the form is still there, because a failed change must be retryable - a screen that cleared
        // the form on failure would pass the line above and strand the visitor.
        expect(container.querySelector('form'), 'the form went away on a failure').not.toBeNull();
      });
    }

    it('renders BYTE-IDENTICAL markup across all four origins, and none of them is empty', async () => {
      const seen: string[] = [];
      for (const [, install] of ORIGINS) {
        install();
        const container = await change();
        // REACT'S GENERATED IDS ARE NORMALISED AWAY, and the reason is worth recording: `useId` counts
        // across mounts, so the `id`/`for` pairs read `_r_m_` on the first arrival and `_r_o_` on the
        // second. A raw `innerHTML` comparison therefore reports four different strings on a screen
        // that renders identically - which is what it did when this case was first written. T54's
        // equivalent case had no such problem because its failure state has no form, and so no ids.
        //
        // The FORMAT was measured, not assumed: the first guess was React 18's `:r1:`, the regex
        // matched nothing, and the case went on failing with no sign that the normalisation was inert.
        // That is why the assertion below checks the replacement actually happened.
        seen.push(container.innerHTML.replaceAll(/_r_[0-9a-z]+_/g, '_id_'));
        if (mounted) {
          const { root, container: node } = mounted;
          await act(async () => { root.unmount(); });
          node.remove();
          mounted = undefined;
        }
        resetTabSessionBoundary();
      }

      // T48's lesson, in its own words: "sameness between two screens says nothing about what is on
      // either of them. Five empty strings are equal too." So: all equal AND all non-empty AND all
      // carrying the failure copy, or deleting the whole failure branch leaves this case green.
      expect(new Set(seen).size, 'the four failure origins render differently').toBe(1);
      // The normalisation must not be what makes them equal: it may only erase ids, so a screen that
      // rendered a REASON would still differ. Four ids were replaced per mount; nothing else was.
      expect(seen[0], 'the id normalisation matched NOTHING, so the sameness above is raw markup')
        .toContain('_id_');
      for (const html of seen) {
        expect(html.length, 'the failure renders nothing at all').toBeGreaterThan(0);
        expect(html).toContain(en.account.failureMessage);
      }
    });

    /*
     * REWRITTEN BY T56, NOT DELETED - and the distinction is the point.
     *
     * This case used to be titled "names NO reason for the failure, whatever the origin". It handed the
     * screen a problem document saying "wrong current password" and asserted that ten reason words,
     * `detail` among them, appeared nowhere. **T56 reverses it deliberately**, and T55 said so in advance:
     * `ChangePasswordScreen`'s header read "Tasks 56 and 57 own that copy once the contract declares it.
     * So do not add a reason here while the contract is silent, and do not read the body to find one."
     * The contract now declares it, because T56 amended it.
     *
     * T54's precedent governs and its words were REWRITTEN, NOT DELETED, against advice to delete.
     * Deleting this case would erase the only executable record that the reversal was intended rather
     * than an accident - the T48/T49 pattern, where a case written expecting to fail became an
     * attribution pin. It fails now if the screen goes BACK to hiding the reason.
     *
     * The old fixture's `type` was the bare string "CURRENT_PASSWORD_MISMATCH". The server never sent
     * that: `ProblemTypes.java` publishes a URI. So the fixture was stale as well as superseded, and the
     * replacement uses the real discriminator from the contract's own enum.
     */
    it('names the reason the SERVER named, for a mismatch (T56 reversed this case)', async () => {
      installTypedTransport(400,
        JSON.stringify({ type: PROBLEM_CURRENT_PASSWORD_MISMATCH, title: 'Current password is incorrect' }),
        'application/problem+json');
      const container = await change();

      // The mismatch problem carries a title and NO detail, so the screen shows its OWN copy here. That is
      // why this is not the same assertion as the policy case: rendering `detail` unconditionally would
      // show an EMPTY message for exactly this reply.
      expect(container.textContent).toContain(en.account.mismatchMessage);
      expect(container.textContent, 'the generic fallback is still being shown for a KNOWN type')
        .not.toContain(en.account.failureMessage);
    });

    it('still shows the GENERIC line when the type is unrecognised, so the reversal is narrow', async () => {
      // The half of the old case that survives intact. A reason is shown only for a type the contract
      // declares; anything else falls back, which is what keeps this screen from echoing arbitrary server
      // text. The old case proved this for every origin, and the three-origin case above still does.
      installTypedTransport(400, '{"type":"https://example.test/problems/something-else"}',
        'application/problem+json');
      const container = await change();

      expect(container.textContent).toContain(en.account.failureMessage);
      expect(container.textContent).not.toContain(en.account.mismatchMessage);
    });

    it('CONTROL: the reason vocabulary catches a real violation, and only the MISMATCH line is ours',
      () => {
        /*
         * NARROWED BY T56. It used to assert that none of the reason vocabulary appeared in ANY of
         * `en.account`, which was true while the screen named no reason at all. `mismatchMessage` now
         * legitimately contains "incorrect", so the blanket form became false - and it failing is what
         * found this control in the first place.
         *
         * The claim that still matters is narrower and still falsifiable: the vocabulary must not appear
         * in the copy the screen shows for a failure it does NOT understand, or the generic case above
         * could pass while naming a cause.
         */
        for (const word of ['mismatch', 'incorrect', 'wrong', 'invalid', 'expired']) {
          expect(en.account.failureMessage.toLowerCase(),
            `"${word}" is in the GENERIC line, so the unrecognised-type case cannot fail`)
            .not.toContain(word);
          expect(`your current password is ${word}`.toLowerCase(),
            'the vocabulary cannot see a sentence that names a cause').toContain(word);
        }
        // And the mismatch line IS one of ours, which is the fact the narrowing turns on.
        expect(en.account.mismatchMessage.toLowerCase()).toContain('incorrect');
      });
  });

  describe('AC8 neither password reaches any surface', () => {
    it('writes neither password to storage, and the spy proves it can see one', async () => {
      // PROTOTYPE spy, not an instance spy: T42's "writes no storage" case was vacuous from birth
      // because an instance spy on jsdom storage does not intercept, and it survived because the
      // assertion was NEGATIVE.
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      installTypedTransport();
      await change();

      for (const call of setItem.mock.calls) {
        expect(call.join(' '), 'a password was written to storage').not.toContain(CURRENT);
        expect(call.join(' '), 'a password was written to storage').not.toContain(NEXT);
      }

      // CONTROL: the spy intercepts. Without this the loop above passes over zero calls.
      globalThis.sessionStorage.setItem('probe', 'value');
      expect(setItem, 'the storage spy never intercepted, so the check above saw nothing')
        .toHaveBeenCalledWith('probe', 'value');
    });

    it('puts neither password in the URL, DECODED, and neither in the DOM', async () => {
      installTypedTransport();
      const container = await change();

      // DECODED, which is T53's miss: a percent-encoded password in a query string would have passed a
      // raw substring check while sitting in the address bar in plain sight.
      const url = decodeURIComponent(`${globalThis.location.pathname}${globalThis.location.search}`);
      expect(url).not.toContain(CURRENT);
      expect(url).not.toContain(NEXT);
      expect(router?.state.location.search ?? '').toBe('');

      // Not in the rendered markup either - `value` on a controlled input is a property, not an
      // attribute, so `innerHTML` is the right surface to ask.
      expect(container.innerHTML).not.toContain(CURRENT);
      expect(container.innerHTML).not.toContain(NEXT);
    });
  });

  describe('AC9 the response body is never parsed', () => {
    it('asks for a stream, so nothing tries to read a 204 that cannot have a body', async () => {
      const code = withoutComments(await read(SCREEN));

      // T175's lesson: `openapi-fetch` parses the body ITSELF and REJECTS on a 204 with a declared JSON
      // content type. `parseAs: 'stream'` is what stops it, and a source scan is the only instrument -
      // a conforming fixture can never reproduce the bug, because a 204 cannot carry a body.
      expect(code, 'the call does not ask for a stream, so a non-conforming body would reject')
        .toMatch(/parseAs:\s*'stream'/);
      expect(code, 'the screen reads `data`, which a 204 never carries').not.toMatch(/\bdata\b/);
    });
  });

  describe('AC10 one heading, and focus goes where a screen reader needs it', () => {
    it('renders exactly one h1 and focuses it on arrival', async () => {
      installTypedTransport();
      const container = await arrive(ACCOUNT_PATH);

      await settleUntil(() => document.activeElement === heading(container));

      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(document.activeElement, 'arrival left focus on the body').toBe(heading(container));
    });

    it('moves focus to the heading on success, where the form the visitor was in has gone', async () => {
      installTypedTransport(204);
      const container = await arrive(ACCOUNT_PATH);
      const [current, next] = fields(container);
      await type(current!, CURRENT);
      await type(next!, NEXT);

      // THIS CASE WAS VACUOUS UNTIL TR96 SURVIVED, and it is the SAME hole the failure case had: arrival
      // already puts focus on the heading, so asserting it is there after a success says nothing about
      // whether success MOVED it. A screen that focused only on arrival passed this case, because
      // unmounting the form the visitor was never in leaves focus exactly where it was.
      //
      // The failure case was written correctly after the first run caught it there. This one was not,
      // and the reason is worth keeping: I fixed the case that FAILED and did not re-examine its mirror,
      // which passed. A green case is not evidence - only a mutant aimed at it is.
      current!.focus();
      expect(document.activeElement, 'the field would not take focus, so this measures nothing')
        .toBe(current);

      await act(async () => { submitControl(container).click(); });
      await settleUntil(() => document.activeElement === heading(container));

      expect(container.textContent, 'no success, so there is nothing to move focus for')
        .toContain(en.account.success);
      expect(document.activeElement, 'success unmounted the form and dropped focus to the body')
        .toBe(heading(container));
    });

    it('LEAVES focus where it was on failure, because the visitor is still in the form', async () => {
      installTypedTransport(400);
      const container = await arrive(ACCOUNT_PATH);
      const [current, next] = fields(container);
      await type(current!, CURRENT);
      await type(next!, NEXT);

      // THE CASE AS FIRST WRITTEN WAS WRONG, and recording that is the point. It asserted focus was not
      // on the heading after a failure - but arrival puts it there and `.click()` in jsdom moves focus
      // nowhere, so it passed or failed on where focus STARTED rather than on anything the failure did.
      // The claim is that failure does not MOVE focus, so the only honest instrument is to put focus
      // somewhere the screen did not choose, fail, and find it still there.
      current!.focus();
      expect(document.activeElement, 'the field would not take focus, so this measures nothing')
        .toBe(current);

      await act(async () => { submitControl(container).click(); });
      // The failure copy, NOT a focus target: this case claims focus does not MOVE, so waiting for focus
      // to arrive somewhere would be waiting for the thing it denies. It waits for the state instead.
      await settleUntil(() => (container.textContent ?? '').includes(en.account.failureMessage));

      // The asymmetry is the decision: success replaces the form, so focus must be rescued; failure
      // keeps it, so taking focus would throw the visitor out of the field they are fixing.
      expect(container.textContent, 'no failure, so there is nothing to not-move focus for')
        .toContain(en.account.failureMessage);
      expect(document.activeElement, 'a failure yanked focus out of the field being corrected')
        .toBe(current);
      expect(region(container), 'the failure is not announced').not.toBeNull();
    });
  });

  describe('AC11 one renewal boundary per tab (L18, R21)', () => {
    it('hands the same boundary object to two separate mounts', async () => {
      const first = tabSessionBoundary(() => undefined);
      const second = tabSessionBoundary(() => undefined);

      // STRUCTURAL, and the header says why: `renew()` always rejects today, so there is no behavioural
      // proof of one-per-tab available. A second boundary is a second renewal queue, and two queues
      // renewing one session is the half-session R22 forbids.
      expect(second, 'a second call built a second boundary - that is a second renewal queue').toBe(first);
    });

    it('builds a NEW one after sign-out dropped the old, so the identity is not just a frozen module', () => {
      const first = tabSessionBoundary(() => undefined);
      resetTabSessionBoundary();
      const second = tabSessionBoundary(() => undefined);

      // CONTROL for the case above: without it, `toBe` would pass on a module that can only ever
      // produce one object, and the sameness would measure the language rather than the design.
      expect(second, 'the boundary survived a reset, so sign-out cannot end a renewal').not.toBe(first);
    });
  });

  describe('provenance: every word on the screen comes from the catalogue', () => {
    it('holds no English of its own (L11)', async () => {
      const code = withoutComments(await read(SCREEN));

      for (const sentence of Object.values(en.account)) {
        expect(code, `the screen spells "${sentence}" instead of taking it from the catalogue`)
          .not.toContain(sentence);
      }
      // Both ends (T52): it must also LOOK UP the keys, or a screen interpolating literals passes the
      // check above by spelling nothing at all.
      for (const key of Object.keys(en.account)) {
        expect(code, `the screen never asks the catalogue for "account.${key}"`)
          .toContain(`account.${key}`);
      }
    });
  });
});
