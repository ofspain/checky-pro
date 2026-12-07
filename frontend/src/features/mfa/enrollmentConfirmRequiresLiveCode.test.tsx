import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, MFA_PATH, SIGN_IN_PATH } from '../../app/routes';
import { AUTH_FINAL_401_OPERATIONS, createAuthApi } from '../../api/client';
import { createSessionBoundary } from '../../api/sessionBoundary';
import { accessToken, clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { takeSignInNotice } from '../../auth/signInNotice';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T67 - R11, clause 2: **confirmation succeeds only with a valid live code.**
 *
 * **THE HARD PART IS NOT THE FORM, IT IS WHAT A 401 MEANS.** A wrong TOTP code answers `401`, and a `401`
 * on a bearer-backed operation is precisely what the tab's session boundary renews on. Before this task,
 * one mistyped digit drove `accessToken.renew()` - which always rejects (OQ-T33-2) - cleared the token, and
 * sent the visitor to the sign-in screen under a notice saying their session had ended. That notice was
 * false, and R11's sentence is false with it: "confirmation succeeds only with a valid live code"
 * presupposes that an invalid one leaves you able to try again.
 *
 * **TWO DIFFERENT THINGS PRODUCE THAT 401, AND THE OPERATION CANNOT TELL THEM APART.** This is the whole
 * substance of the task, and it is measured rather than reasoned - T31 ran both shapes against the running
 * auth service on 2026-10-31 and recorded them in
 * `profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:1917-1920`:
 *
 * | cause | body | `WWW-Authenticate` |
 * |---|---|---|
 * | a wrong or stale TOTP code (`MfaExceptionHandler`, a normal MVC advice) | `application/problem+json` | absent |
 * | an expired access token (the resource-server filter, before the dispatcher) | **empty** | **present** |
 *
 * So `AUTH_FINAL_401_OPERATIONS` is necessary and NOT sufficient: the boundary also requires the absence of
 * a challenge. **AC3 and AC4 are the two halves of that, and AC4 is the one that matters most** - without
 * it, this suite would pass identically for an operation-keyed rule, which would tell a visitor whose token
 * had expired that their code was rejected, forever, however live the code they typed. A suite that cannot
 * tell the chosen mechanism from the rejected one has not measured the decision.
 *
 * **WHAT THIS TASK MUST NOT DO, AND WHY IT IS HARDER THAN IT LOOKS.** The `200` carries ten recovery codes,
 * "Returned exactly once and never retrievable again". Showing them once is **T68**, not persisting them
 * **T69**, acknowledging them **T70**. So T67's happy path RECEIVES the next three tasks' entire subject
 * matter and must visibly do nothing with it - which makes "success" something that has to be observable
 * without the codes. AC12 asserts both halves in one render, because a negative alone ("no code appears")
 * passes just as well when nothing is rendered at all.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases). */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

/**
 * Lowercase JSX tags, with the two guards this file's first version left out.
 *
 * FIXED BY TASK 68, WHICH TRIPPED IT. AC14's scans were written here as a bare
 * `/<([a-z][a-zA-Z0-9-]*)/g`, and T68 added `useState<readonly string[]>` to the screen - so the scan
 * reported the screen as rendering a bare `<readonly>` element and AC14 failed on correct code. The
 * canonical scanner in `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:235` already had both
 * guards and records that IT found them by measurement too (`Promise<string>` and `Set<string>` had put two
 * JSX-free files into its derived set). This copy was weaker than an instrument that already existed:
 *
 *   - `(?<![A-Za-z0-9_$])` - a JSX tag's `<` is never preceded by an identifier character; a generic's
 *     always is.
 *   - `(?=[\s/>])` - a tag name is followed by whitespace, a slash or a closing angle bracket.
 */
const lowercaseJsxTags = (code: string) =>
  [...code.matchAll(/(?<![A-Za-z0-9_$])<([a-z][a-zA-Z0-9-]*)(?=[\s/>])/g)].map((m) => m[1]!);

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const FIELD = 'app/ui/TotpCodeField.tsx';
const TOKEN = 'a-token-this-tab-holds';
const BEGIN_PATH = '/accounts/me/mfa/totp';
const CONFIRM_PATH = '/accounts/me/mfa/totp/confirm';
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';

/** A code shaped like the real thing. Nothing in the client may require six characters, or digits. */
const LIVE_CODE = '123456';

/**
 * The verbatim challenge the resource server sends, from T31's measurement. Copied rather than invented:
 * AC4's whole claim is about the shape a real expired token produces, so a shape this suite made up would
 * prove only that the suite and the implementation agree.
 */
const WWW_AUTHENTICATE =
  'Bearer error="invalid_token", error_description="An error occurred while attempting to decode the Jwt:'
  + ' Malformed token", error_uri="https://tools.ietf.org/html/rfc6750#section-3.1"';

/**
 * Ten recovery codes that could not appear by accident.
 *
 * Long, hyphenated and non-numeric ON PURPOSE (freeze risk, AC12). A fixture of six-digit strings would
 * collide with the code the visitor typed and with half the markup in the tree, so an absence assertion
 * over it would be weak in exactly the way that matters.
 */
const RECOVERY_CODES = Array.from({ length: 10 }, (_, i) => `ZZQX-UNMISTAKABLE-RECOVERY-${i}-QXZZ`);

// ===================================================================================================
// THE HARNESS
// ===================================================================================================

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

type Sent = { path: string; method: string; authorization: string | null; body: string };

/** How the stubbed server answers the CONFIRM call. `'reject'` is a transport failure, which carries none. */
type Answer =
  | { status: number; body?: string; headers?: Record<string, string> }
  | 'reject';

/**
 * The EIGHTH copy of this transport helper (FU-T43-2, still open) - and the first that has to answer with
 * HEADERS, because AC4's two 401s differ in nothing else.
 *
 * Begin always succeeds: every case here is about the second step, and a case that could not reach it would
 * be measuring the first.
 */
function installTransport(answer: Answer): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    sent.push({
      path,
      method: request.method,
      authorization: request.headers.get('Authorization'),
      body: await request.clone().text(),
    });
    if (path === BEGIN_PATH) {
      return new Response(JSON.stringify({ provisioningUri: URI }), {
        status: 201, headers: { 'Content-Type': 'application/json' },
      });
    }
    if (answer === 'reject') throw new TypeError('Failed to fetch');
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent };
}

/** An RFC 9457 document, as the application sends one: a body, a problem content type, and NO challenge. */
const problem = (status: number, type: string, title: string) => ({
  status,
  body: JSON.stringify({ type, title, status }),
  headers: { 'Content-Type': 'application/problem+json' },
});

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/** `useEffect` is passive, so a committed render can be a tick behind a settled promise (FU-T42-1). */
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
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router!} />
      </I18nextProvider>,
    );
  });
  await settle();
  return container;
}

const field = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const heading = (container: HTMLElement) => container.querySelector('h1');
const symbol = (container: HTMLElement) => container.querySelector<SVGSVGElement>('svg[role="img"]');

/** `await`ed, because without one every arm after the first gets "'set value' called on an object that is
 *  not a valid instance of HTMLInputElement" (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/**
 * Settle until the confirm step has LEFT its in-flight state, rather than for a fixed number of ticks.
 *
 * TASK 68 ADDED THIS, AND THE RECORD OF WHY IS WORTH MORE THAN THE HELPER. Seven cases here went red, and
 * I diagnosed it as a timing regression: T68 made the settle handler `async` (it reads the confirm body
 * itself, because `openapi-fetch` throws on an unparseable one and would report a failed enrollment after
 * an irreversible success), so a fixed `await settle(); await settle();` looked one tick short. That
 * diagnosis was WRONG. The real cause was a mutation-harness row committed live by a `git add -A` that
 * ran while the harness was mid-row - the tree's own `setStatus` line was a mutant, and every one of these
 * cases was correctly reporting it.
 *
 * THE HELPER IS KEPT ANYWAY, on its own merits rather than as the fix it turned out not to be. A count of
 * ticks encodes how many awaits the implementation happens to contain, so any task that adds one silently
 * breaks every case that settles this way - and T68 really did add one. A condition does not.
 *
 * `settleUntil` caps its own loop, so a case that deliberately leaves the step mid-flight still proceeds.
 *
 * AND WAITING FOR A TERMINAL *MESSAGE* IS THE WRONG CONDITION, which the first version of this helper got
 * wrong and four cases caught. A case that submits twice already has the FIRST attempt's failure line on
 * screen, so "wait until success or failure is showing" is satisfied the instant it is called and waits
 * for nothing at all. What is waited out is the IN-FLIGHT state itself - `mfa.confirming`, which the screen
 * renders only while the request is open - because that is the one thing guaranteed to be true before the
 * settle and false after it, on every attempt and in both outcomes.
 */
async function settleConfirmed(container: HTMLElement): Promise<void> {
  await settleUntil(() => !(container.textContent ?? '').includes(en.mfa.confirming));
  await settle();
}

/** Arrive signed in, wait for the confirm form, type a code and submit it. */
async function confirmWith(answer: Answer, code: string = LIVE_CODE): Promise<{
  container: HTMLElement; sent: Sent[];
}> {
  const { sent } = installTransport(answer);
  const container = await arrive(MFA_PATH);
  await settleUntil(() => field(container) !== null);
  await type(field(container)!, code);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settleConfirmed(container);
  return { container, sent };
}

const confirmCalls = (sent: Sent[]) => sent.filter((call) => call.path === CONFIRM_PATH);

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
  // The boundary is a MODULE SINGLETON: without this it carries one case's in-flight renewal into the next.
  resetTabSessionBoundary();
  // Single-read, so a notice one case set would otherwise be the next case's starting state.
  takeSignInNotice();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ===================================================================================================
describe('enrollmentConfirmRequiresLiveCode', () => {
  // =================================================================================================
  describe('AC1 a valid code confirms, through the generated client', () => {
    it('sends ONE POST to the contract path, with the bearer and the code, and reaches the confirmed state',
      async () => {
        const { container, sent } = await confirmWith({ status: 200, body: JSON.stringify({ recoveryCodes: RECOVERY_CODES }), headers: { 'Content-Type': 'application/json' } });

        const calls = confirmCalls(sent);
        expect(calls).toHaveLength(1);
        expect(calls[0]!.method).toBe('POST');
        expect(calls[0]!.path).toBe(CONFIRM_PATH);
        expect(calls[0]!.authorization).toBe(`Bearer ${TOKEN}`);
        expect(JSON.parse(calls[0]!.body)).toEqual({ code: LIVE_CODE });

        // POSITIVE, not merely the absence of a failure: a case that only checked no failure line was
        // present would pass before the feature existed. This is the observable the freeze named.
        expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
      });

    it('reaches the success state through the ROUTE TABLE, not a hand-mounted component', async () => {
      const { container } = await confirmWith({ status: 200 });
      // The screen is the one at MFA_PATH, behind RequireSession: if the route stopped resolving, every
      // other case in this file would pass against nothing.
      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${MFA_PATH}`);
      expect(heading(container)?.textContent).toBe(en.mfa.heading);
    });
  });

  // =================================================================================================
  describe('AC2 no reply but a 200 is treated as success', () => {
    /**
     * FOUR STATUSES, AND THE CONTRACT DECLARES ONE. `auth.yaml:225-244` declares only the `200`, while
     * `MfaService.confirm` and `MfaExceptionHandler` between them can answer `400` (a blank code, caught by
     * `@NotBlank` before the service runs), `401` (a wrong or stale code), `404` (no pending enrollment) and
     * `409` (already confirmed, via an atomic conditional update). Enumerated rather than sampled, because
     * `response.ok` is a single branch and a single branch is exactly what a wrong one looks like.
     */
    const REJECTIONS: readonly [number, string, string][] = [
      [400, 'validation-error', 'Validation failed'],
      [401, 'mfa-invalid-code', 'TOTP code is invalid'],
      [404, 'mfa-not-enrolled', 'MFA is not enrolled'],
      [409, 'mfa-already-enrolled', 'MFA is already enrolled'],
    ];

    it.each(REJECTIONS)('treats %i as a failure and never as success', async (status, type, title) => {
      const { container } = await confirmWith(problem(status, type, title));

      expect(region(container)?.textContent).toContain(en.mfa.confirmFailureMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.confirmSuccessMessage);
    });

    it('treats a transport failure as a failure, which carries no verdict on the code at all', async () => {
      const { container } = await confirmWith('reject');

      expect(region(container)?.textContent).toContain(en.mfa.confirmFailureMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.confirmSuccessMessage);
    });
  });

  // =================================================================================================
  describe('AC3 a rejected code leaves the visitor signed in, on the form', () => {
    /**
     * FOUR INDEPENDENT ASSERTIONS, EACH ITS OWN CASE, and that is deliberate rather than fussy.
     *
     * "The visitor is still on the MFA route" is NOT sufficient evidence on its own. `RequireSession`
     * (`auth/RequireSession.tsx:40-47`) reads `accessToken.current()` AT RENDER and has no subscription -
     * its own header records this as OQ-T40-1 - so a token thrown away without a navigation leaves the
     * route rendered anyway. The route could stay put for the wrong reason, and the next navigation
     * anywhere would land on sign-in. So the token is checked directly.
     */
    const WRONG_CODE = problem(401, 'mfa-invalid-code', 'TOTP code is invalid');

    it('does not clear the access token', async () => {
      await confirmWith(WRONG_CODE);
      expect(accessToken.current()).toBe(TOKEN);
    });

    it('does not set the session-ended notice, which would state something false', async () => {
      /*
       * THE STORE ALONE CANNOT CARRY THIS CLAIM, and the mutation harness is what proved it. The first
       * version asserted only `takeSignInNotice() === null`, and it PASSED under every mutant that
       * restores the wrong sign-out - because `takeSignInNotice` is SINGLE-READ and the sign-in screen
       * the broken path navigates to consumes the notice to render its own copy. So the store is empty
       * either way, and the case was vacuous in exactly the direction it existed to guard.
       *
       * It is the same trap AC4's first draft fell into, arriving in the mirror image: there the notice
       * was expected and absent, here it was absent and meaningless. The observable that survives both
       * is the one the visitor has - whether that sentence is on the screen.
       */
      const { container } = await confirmWith(WRONG_CODE);
      expect(container.textContent, 'the visitor was told their session had ended, which is false')
        .not.toContain(en.signIn.sessionEnded);
      expect(takeSignInNotice()).toBeNull();
    });

    it('does not navigate away from the enrollment screen', async () => {
      const { container } = await confirmWith(WRONG_CODE);
      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${MFA_PATH}`);
      expect(router?.state.location.pathname).not.toContain(SIGN_IN_PATH);
      expect(heading(container)?.textContent).toBe(en.mfa.heading);
    });

    it('sends the confirm request EXACTLY ONCE, with no silent re-send', async () => {
      /*
       * ITS OWN CASE, because the thing it pins is currently unreachable for a second reason. The boundary
       * re-sends a 401'd request once AFTER a successful renewal (`sessionBoundary.ts:126-130`), and
       * renewal always rejects today - so a suite that only exercised today's behaviour would leave the
       * re-send latent until silent re-auth is built, and then a visitor's wrong code would be submitted
       * twice and audited twice for one mistake. Asserting the COUNT pins it now.
       */
      const { sent } = await confirmWith(WRONG_CODE);
      expect(confirmCalls(sent)).toHaveLength(1);
    });

    it('keeps the form mounted, and a second attempt succeeds on a 200', async () => {
      // THE PROOF THAT "ABLE TO RETRY" IS NOT A FIGURE OF SPEECH. The pending enrollment survives a wrong
      // code - `MfaService.confirm`'s own Javadoc: "A wrong code records mfa.failed and mutates nothing" -
      // so the retry is typing again, never beginning again.
      let answer: Answer = WRONG_CODE;
      const sent: Sent[] = [];
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        const path = new URL(request.url).pathname;
        sent.push({
          path, method: request.method,
          authorization: request.headers.get('Authorization'),
          body: await request.clone().text(),
        });
        if (path === BEGIN_PATH) {
          return new Response(JSON.stringify({ provisioningUri: URI }), {
            status: 201, headers: { 'Content-Type': 'application/json' },
          });
        }
        const reply = answer as { status: number; body?: string; headers?: Record<string, string> };
        return new Response(reply.body ?? null, { status: reply.status, headers: reply.headers ?? {} });
      }));

      const container = await arrive(MFA_PATH);
      await settleUntil(() => field(container) !== null);
      await type(field(container)!, '000000');
      await act(async () => { submitControl(container)!.click(); });
      await settleConfirmed(container);

      expect(region(container)?.textContent).toContain(en.mfa.confirmFailureMessage);
      expect(field(container), 'the field unmounted, so there is nothing to retry with').not.toBeNull();

      answer = { status: 200 };
      await type(field(container)!, LIVE_CODE);
      await act(async () => { submitControl(container)!.click(); });
      await settleConfirmed(container);

      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
      expect(confirmCalls(sent)).toHaveLength(2);
    });
  });

  // =================================================================================================
  describe('AC4 a 401 that is the RESOURCE SERVER still ends the session', () => {
    it('renews, and runs the session-ended path, when the 401 carries a bearer challenge', async () => {
      /*
       * THE CASE THAT MEASURES THE DECISION. `AUTH_FINAL_401_OPERATIONS` is necessary and not sufficient:
       * the boundary also requires that the 401 carry no `WWW-Authenticate`. Without this case, an
       * operation-keyed rule - the mechanism the freeze rejected - would pass this whole suite, and a
       * visitor whose token expired mid-enrollment would be told their code was wrong forever.
       *
       * The observable is the session-ended path running, not merely a failure on screen: a wrong
       * implementation shows a failure too.
       */
      const { container } = await confirmWith({
        status: 401, headers: { 'WWW-Authenticate': WWW_AUTHENTICATE },
      });

      expect(accessToken.current(), 'the token survived a genuinely rejected token').toBeNull();
      /*
       * READ AS THE VISITOR SEES IT, not out of the notice store. The first draft asserted
       * `takeSignInNotice() === 'session-ended'` and got `null` - because `takeSignInNotice` is SINGLE-READ
       * and the sign-in screen this path navigates to consumes it to render its own copy. So the store is
       * empty by the time a case can look, and the honest observable is the screen: the tab left the
       * enrollment route and is showing the session-ended line.
       */
      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
      expect(container.textContent).toContain(en.signIn.sessionEnded);
    });

    it('and the two shapes differ in NOTHING but the header, which is why the header is the test', async () => {
      // A CONTROL FOR THE CASE ABOVE AND FOR AC3's FOUR. Both are 401s on the same operation with the same
      // method and the same bearer. If the implementation keyed on anything else - the status, the path, a
      // body read - one of these two expectations would be impossible to satisfy at the same time.
      const challenged = await confirmWith({
        status: 401, headers: { 'WWW-Authenticate': WWW_AUTHENTICATE },
      });
      expect(accessToken.current()).toBeNull();
      expect(challenged.container.textContent).toContain(en.signIn.sessionEnded);

      clearAccessToken();
      resetTabSessionBoundary();
      takeSignInNotice();
      vi.unstubAllGlobals();
      installBrowserRequest();
      retainAccessToken(TOKEN);
      if (mounted) {
        const { root, container } = mounted;
        await act(async () => { root.unmount(); });
        container.remove();
        mounted = undefined;
      }

      const rejected = await confirmWith(problem(401, 'mfa-invalid-code', 'TOTP code is invalid'));
      expect(accessToken.current()).toBe(TOKEN);
      expect(rejected.container.textContent).not.toContain(en.signIn.sessionEnded);
      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${MFA_PATH}`);
    });

    it('scopes the rule to the OPERATION, not to the client: another 401 on the same client still renews',
      async () => {
        /*
         * THE MUTATION HARNESS ASKED FOR THIS CASE. TR-T67-5 replaces the set membership test with
         * `final401Operations !== undefined`, so EVERY 401 on the auth client becomes final - an expired
         * token on `/accounts/me` would stop renewing, and the tab would sit there showing stale data
         * instead of recovering or signing out. Six boundary suites catch it; THIS suite caught nothing,
         * because every 401 it produces is on the confirm path. A suite that cannot tell "this operation"
         * from "this client" has not measured the scoping, and the scoping is half of D1.
         *
         * Driven at the CLIENT rather than through the screen, because the screen calls two operations and
         * neither is a third one to compare against. The boundary is the real `createSessionBoundary`; only
         * the token source is a stub, so what is measured is the production decision.
         */
        const renew = vi.fn(async () => 'a-fresh-token');
        const boundary = createSessionBoundary({ current: () => TOKEN, renew }, () => undefined);
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));

        // A different operation on the SAME client, with a 401 in the same shape - no challenge header.
        await createAuthApi(boundary).GET('/accounts/me', {});
        expect(renew, 'a 401 outside the declared operation stopped renewing').toHaveBeenCalledTimes(1);

        renew.mockClear();
        await createAuthApi(boundary)
          .POST('/accounts/me/mfa/totp/confirm', { body: { code: LIVE_CODE }, parseAs: 'stream' });
        expect(renew, 'the declared operation renewed anyway').not.toHaveBeenCalled();
      });

    /*
     * **NARROWED BY T71, AND THE "ONLY" HALF IS WHY.** This case read
     * `toEqual(['POST /accounts/me/mfa/totp/confirm'])` with the note "One entry: a second would be
     * another task's claim about another endpoint's 401" - and T71 is that task. `DELETE
     * /accounts/me/mfa/totp` carries a password and a live code in its body (R12), so its 401 is a verdict
     * on that credential too, and it is now declared.
     *
     * What survives is the claim this suite can own: T67's operation IS declared. The exact CONTENTS of
     * the set belong to whoever last added to it, and `disableMfaRequiresPasswordAndCode` pins them.
     */
    it('declares the confirm operation as a final-401 operation (contents: T71)', () => {
      expect(AUTH_FINAL_401_OPERATIONS.has(`POST ${CONFIRM_PATH}`),
        'the confirm operation is no longer declared final, so a wrong code renews and then ends the '
        + 'session - the exact failure T67 D1 exists to prevent').toBe(true);
    });
  });

  // =================================================================================================
  describe('AC5 an empty code never leaves the browser', () => {
    it.each([['', 'empty'], ['   ', 'whitespace-only'], ['\t\n ', 'tabs and newlines']])(
      'refuses a %s code locally and sends no request', async (code) => {
        // The guard mirrors the server's own bound rather than inventing one: `TotpCodeRequest.code` is
        // `@NotBlank`, so a blank code 400s before `MfaService` is reached. What refusing locally saves is
        // the round trip - not an audit row, because a bound violation writes none either way.
        const { container, sent } = await confirmWith({ status: 200 }, code);

        expect(confirmCalls(sent)).toHaveLength(0);
        expect(region(container)?.textContent).toContain(en.mfa.confirmFailureMessage);
      });

    it('CONTROL: the same journey with a real code DOES send one, so the assertion above is not vacuous',
      async () => {
        const { sent } = await confirmWith({ status: 200 });
        expect(confirmCalls(sent)).toHaveLength(1);
      });

    it('sends the TRIMMED value, not the one the guard inspected and then passed over', async () => {
      /*
       * FOUND WHILE DESIGNING THE MUTATION HARNESS, not while writing the suite: TR-T67-14 sends `code`
       * rather than `trimmed`, and every case above would have passed it. The guard trims before deciding,
       * so a screen that then submits the raw value rejects a string it would have sent unchanged - and a
       * visitor who pasted a code with a trailing space from a password manager gets a 401 for a code that
       * was live. The two values differ ONLY when surrounding whitespace survived the guard, which is
       * exactly the input no other case supplies.
       */
      const { container, sent } = await confirmWith({ status: 200 }, '  123456  ');

      expect(JSON.parse(confirmCalls(sent)[0]!.body)).toEqual({ code: '123456' });
      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
    });
  });

  // =================================================================================================
  describe('AC6 one failure line, and it blames nothing it cannot see', () => {
    it('shows the catalogue line verbatim and leaks no field of the problem document', async () => {
      const { container } = await confirmWith(problem(401, 'mfa-invalid-code', 'TOTP code is invalid'));
      const text = container.textContent ?? '';

      expect(text).toContain(en.mfa.confirmFailureMessage);
      for (const leaked of ['mfa-invalid-code', 'TOTP code is invalid', '401']) {
        expect(text, 'a field of the problem document reached the screen').not.toContain(leaked);
      }
      expect(text, 'a catalogue key leaked, so the lookup failed').not.toMatch(/mfa\./);
    });

    it('says nothing about the CODE, because for two of its four statuses the code was never the problem',
      () => {
        /*
         * D5, and it is a claim about the words rather than about the render. 404 means no pending
         * enrollment exists and 409 means the enrollment is already confirmed; in both the visitor's code
         * is irrelevant, and the contract declares no `type` to tell them apart with. So copy asserting the
         * code was wrong would be false in half the cases it covers.
         */
        const copy = en.mfa.confirmFailureMessage.toLowerCase();
        for (const blame of ['that code was', 'wrong code', 'incorrect code', 'invalid code',
          'code was not', 'code is not']) {
          expect(copy, `the failure line blames the code with "${blame}"`).not.toContain(blame);
        }
        // and it offers BOTH routes out, because which one applies is the distinction it cannot make.
        expect(copy).toContain('try again');
        expect(copy).toContain('start the setup again');
      });

    it('shows the same line for all four statuses and the transport failure', async () => {
      const lines = new Set<string>();
      for (const answer of [
        problem(400, 'validation-error', 'Validation failed'),
        problem(401, 'mfa-invalid-code', 'TOTP code is invalid'),
        problem(404, 'mfa-not-enrolled', 'MFA is not enrolled'),
        problem(409, 'mfa-already-enrolled', 'MFA is already enrolled'),
      ] as Answer[]) {
        const { container } = await confirmWith(answer);
        lines.add(region(container)?.textContent ?? '');
        if (mounted) {
          const { root, container: host } = mounted;
          await act(async () => { root.unmount(); });
          host.remove();
          mounted = undefined;
        }
        clearAccessToken();
        resetTabSessionBoundary();
        vi.unstubAllGlobals();
        installBrowserRequest();
        retainAccessToken(TOKEN);
      }
      expect(lines.size, 'the four statuses are distinguishable on screen, which the contract cannot support')
        .toBe(1);
      expect([...lines][0]).toContain(en.mfa.confirmFailureMessage);
    });
  });

  // =================================================================================================
  describe('AC7 one request per action', () => {
    it('sends ONE request when submit is pressed twice before the first settles', async () => {
      /*
       * THE SCREEN'S GUARD, NOT THE BOUNDARY'S. Two mechanisms share this symptom: the in-flight guard in
       * `confirm`, and the boundary's single-flight renewal. Only the first can act here, because nothing
       * has 401'd - so a second request arriving would mean the guard is absent, whatever the boundary does.
       *
       * It matters to T68 rather than to tidiness: `MfaService.confirm` uses `confirmIfUnconfirmed`, an
       * atomic conditional update, because "two concurrent calls ... would otherwise both pass verification
       * and both generate/persist a full set of recovery codes". The second call answers 409, so a double
       * submit with a valid code produces a success AND a failure for one action, the failure last.
       */
      let release: (() => void) | undefined;
      const held = new Promise<void>((resolve) => { release = resolve; });
      const sent: Sent[] = [];
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        const path = new URL(request.url).pathname;
        sent.push({
          path, method: request.method,
          authorization: request.headers.get('Authorization'),
          body: await request.clone().text(),
        });
        if (path === BEGIN_PATH) {
          return new Response(JSON.stringify({ provisioningUri: URI }), {
            status: 201, headers: { 'Content-Type': 'application/json' },
          });
        }
        await held;
        return new Response(null, { status: 200 });
      }));

      const container = await arrive(MFA_PATH);
      await settleUntil(() => field(container) !== null);
      await type(field(container)!, LIVE_CODE);
      await act(async () => { submitControl(container)!.click(); });
      await act(async () => { submitControl(container)!.click(); });

      expect(confirmCalls(sent), 'the second press sent a second request').toHaveLength(1);

      release!();
      await settle();
      await settle();
      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
    });
  });

  // =================================================================================================
  describe('AC8 the code is stored nowhere', () => {
    it('writes no storage, sets no cookie and touches no clipboard', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
      const cookieBefore = document.cookie;

      await confirmWith({ status: 200, body: JSON.stringify({ recoveryCodes: RECOVERY_CODES }) });

      for (const call of setItem.mock.calls) {
        expect(JSON.stringify(call), 'the code or a recovery code was written to storage')
          .not.toContain(LIVE_CODE);
        for (const recovery of RECOVERY_CODES) expect(JSON.stringify(call)).not.toContain(recovery);
      }
      expect(removeItem.mock.calls.flat().join(' ')).not.toContain(LIVE_CODE);
      expect(document.cookie).toBe(cookieBefore);

      // THE CONTROL. A spy that is not intercepting reports exactly what a screen that writes nothing
      // reports, which is the vacuity this project has paid for before.
      globalThis.sessionStorage.setItem('control', 'seen');
      expect(setItem, 'the storage spy is not intercepting, so the assertions above were vacuous')
        .toHaveBeenCalledWith('control', 'seen');
      globalThis.sessionStorage.removeItem('control');
    });

    it('clears the code once it has been spent, and KEEPS it when the attempt failed', async () => {
      /*
       * F1, FROM PHASE 7's SELF-REVIEW - AND THIS CASE CANNOT SEE HALF OF WHAT IT ASSERTS, WHICH IS
       * WORTH SAYING OUT LOUD RATHER THAN DRESSING UP.
       *
       * On success the form unmounts (D4), so the field is gone and React state is not reachable from
       * jsdom: there is no DOM, no storage and no transport consequence to the code being cleared. The
       * honest instrument for the positive half is therefore a SOURCE SCAN, in the same shape AC12 uses
       * for `parseAs`, and TR-T67-30 is the row that keeps it from being decorative. A behavioural
       * assertion was looked for and does not exist - the one render that would show the field after
       * success is itself a mutant (TR-T67-22).
       *
       * The NEGATIVE half is fully observable, and it is the half a careless fix would break: clearing
       * on failure as well would make a visitor retype a code whose single wrong digit is still on
       * screen, which is worse than the leak being closed.
       */
      const source = stripComments(await read(SCREEN));
      expect(source, "the code is never cleared, so a spent one is held for the tab's life")
        .toMatch(/if \(response\.ok\) setCode\(''\)/);
      expect(source.match(/setCode\(''\)/g) ?? [], 'the code is cleared on a path other than success')
        .toHaveLength(1);

      const { container } = await confirmWith(problem(401, 'mfa-invalid-code', 'TOTP code is invalid'));
      expect(field(container)?.value, 'a rejected code was wiped, so the visitor must retype all of it')
        .toBe(LIVE_CODE);
    });

    /**
     * **T70 NARROWED THIS CASE FOR THE SAME REASON IT NARROWED T66's**, and the surviving claim is this
     * suite's own: T67's subject is the LIVE CODE, which is spent the moment the server accepts it, and
     * what this case can honestly forbid is the live code reaching a store or a clipboard - not the
     * existence of a clipboard call on a screen whose last clause requires one.
     *
     * `code` is the state holding what the visitor typed. The clipboard write takes
     * `recoveryCodes.join('\n')` and nothing else, which is asserted rather than assumed.
     */
    it('names no persistence API, and keeps the live code out of the clipboard', async () => {
      for (const file of [SCREEN, FIELD]) {
        const source = stripComments(await read(file));
        for (const api of [
          /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/,
        ]) {
          expect(source, `${file} names a persistence API`).not.toMatch(api);
        }
        for (const written of [...source.matchAll(/writeText\(((?:[^()]|\([^()]*\))*)\)/g)].map((m) => m[1])) {
          expect(written, `${file} hands the clipboard something other than the recovery codes, and the `
            + 'live code is spent material that has no business leaving this page')
            .toBe("recoveryCodes.join('\\n')");
        }
      }
      // Not vacuous: T70's one write exists, so the argument claim above measured a real call.
      expect(stripComments(await read(SCREEN)).match(/writeText\(/g) ?? [],
        'the screen makes no clipboard call, so the claim about its argument is empty').toHaveLength(1);
    });
  });

  // =================================================================================================
  describe('AC9 no second origin', () => {
    it('makes exactly two same-origin requests and adds no fetching element', async () => {
      const { container, sent } = await confirmWith({ status: 200 });

      // Two: begin and confirm. Both to this origin, both through the generated client.
      expect(sent.map((call) => call.path)).toEqual([BEGIN_PATH, CONFIRM_PATH]);
      for (const tag of ['img', 'iframe', 'script', 'link', 'object', 'embed', 'video', 'audio', 'source']) {
        expect(container.querySelectorAll(tag), `the screen renders a <${tag}>`).toHaveLength(0);
      }
    });

    it('names no off-origin URL in the sources this task added', async () => {
      for (const file of [SCREEN, FIELD]) {
        const code = stripComments(await read(file));
        expect(code, `${file} names an absolute URL`).not.toMatch(/https?:\/\//);
        expect(code, `${file} assembles a backend path`).not.toMatch(/`[^`]*\/accounts/);
      }
    });
  });

  // =================================================================================================
  describe('AC10 the field is labelled, operable and focus is managed', () => {
    it('labels the field from the catalogue, through a real label-for association', async () => {
      const { container } = await confirmWith({ status: 400 });
      const input = field(container)!;
      const label = container.querySelector<HTMLLabelElement>(`label[for="${input.id}"]`);

      expect(label?.textContent).toBe(en.mfa.totpCodeLabel);
      expect(input.id, 'the input has no id, so the label associates with nothing').not.toBe('');
    });

    it('is reachable and operable by keyboard, and its value is what was typed', async () => {
      // CHECKED BEFORE THE SUBMIT, because a 200 unmounts the field (D4) - the first draft of this case
      // asserted the field existed after a success and failed on its own fixture.
      const { sent } = installTransport({ status: 200 });
      const container = await arrive(MFA_PATH);
      await settleUntil(() => field(container) !== null);
      const input = field(container)!;

      expect(input.tabIndex, 'the field is not in the tab order').not.toBe(-1);
      expect(input.getAttribute('disabled'), 'the field is disabled, so no keyboard can reach it').toBeNull();
      expect(input.getAttribute('readonly')).toBeNull();

      // LEADING ZEROS SURVIVE, which is why the field is `type="text"`: a number input would drop them and
      // send a different code from the one the visitor read off their phone.
      await type(input, '00012345');
      await act(async () => { submitControl(container)!.click(); });
      await settleConfirmed(container);

      expect(JSON.parse(confirmCalls(sent)[0]!.body).code).toBe('00012345');
    });

    it('moves focus to the heading on arrival, to the FIELD on a confirm failure, and back on success',
      async () => {
        const arrived = await confirmWith({ status: 401, headers: { 'Content-Type': 'application/problem+json' }, body: '{}' });
        // L11's managed focus across MFA steps. On a confirm failure focus belongs on the field the visitor
        // is about to correct, NOT on the heading - moving it to the heading would take it off the control.
        expect(document.activeElement).toBe(field(arrived.container));

        if (mounted) {
          const { root, container: host } = mounted;
          await act(async () => { root.unmount(); });
          host.remove();
          mounted = undefined;
        }
        clearAccessToken();
        resetTabSessionBoundary();
        vi.unstubAllGlobals();
        installBrowserRequest();
        retainAccessToken(TOKEN);

        const succeeded = await confirmWith({ status: 200 });
        // On success the form UNMOUNTS, so focus would fall to <body> if nothing moved it.
        expect(document.activeElement).toBe(heading(succeeded.container));
      });

    it('points the field at the failure line while there is one, and at nothing when there is not',
      async () => {
        /*
         * BOTH HALVES, AND THE SECOND WAS MISSING UNTIL THE HARNESS ASKED FOR IT. This case's title
         * promised "at nothing when there is not" and its first draft asserted only the failure half, so
         * TR-T67-20 - `aria-describedby` hardcoded to the failure id - would have survived it. An
         * `aria-describedby` pointing at an element that is not rendered announces nothing, or announces
         * emptiness, on every single render before the visitor has done anything wrong.
         */
        const { sent } = installTransport({ status: 409 });
        const fresh = await arrive(MFA_PATH);
        await settleUntil(() => field(fresh) !== null);
        const before = field(fresh)!;
        expect(before.getAttribute('aria-describedby'),
          'the field describes itself by a failure line before any failure').toBeNull();
        expect(before.getAttribute('aria-invalid'),
          'the field is marked invalid before the visitor has done anything').not.toBe('true');

        await type(before, LIVE_CODE);
        await act(async () => { submitControl(fresh)!.click(); });
        await settle();
        await settle();
        expect(confirmCalls(sent)).toHaveLength(1);

        const failed = { container: fresh };
        const input = field(failed.container)!;
        const describedBy = input.getAttribute('aria-describedby');
        expect(describedBy, 'the field describes itself by nothing while a failure is shown').not.toBeNull();
        expect(failed.container.querySelector(`#${describedBy}`)?.textContent)
          .toBe(en.mfa.confirmFailureMessage);
        expect(input.getAttribute('aria-invalid')).toBe('true');
      });
  });

  // =================================================================================================
  describe('AC11 the client promises nothing the contract does not', () => {
    it('caps, patterns and filters nothing: a 20-character non-numeric code reaches the transport',
      async () => {
        /*
         * `TotpCodeRequest` is `code: string, maxLength: 20` with NO `minLength` and NO `pattern`, so the
         * contract never says a TOTP code is six digits and the client may not either. The structural half
         * of this is already enforced tree-wide - `screensRenderThroughDesignSystemPrimitivesOnly`'s "gives
         * NO primitive a length cap of its own" case reaches this field the moment it joins `PRIMITIVES` -
         * so what is owed here is the BEHAVIOUR: a value surviving the round trip is a different claim from
         * an attribute being absent.
         */
        const awkward = 'AB-cd_12.XY/no+caps!?';
        const { sent } = await confirmWith({ status: 200 }, awkward.slice(0, 20));

        expect(JSON.parse(confirmCalls(sent)[0]!.body).code).toBe(awkward.slice(0, 20));
      });

    it('declares no maxLength, pattern, minLength or digits-only filter in the field', async () => {
      const code = stripComments(await read(FIELD));
      for (const forbidden of [/maxLength/, /minLength/, /\bpattern\b/, /replace\(/, /\[^0-9\]/,
        /type="number"/]) {
        expect(code, 'the field constrains a value the contract leaves open').not.toMatch(forbidden);
      }
      // POSITIVE: the hints it DOES carry, which help without blocking.
      expect(code).toMatch(/inputMode="numeric"/);
      expect(code).toMatch(/autoComplete="one-time-code"/);
      expect(code).toMatch(/type="text"/);
    });
  });

  // =================================================================================================
  /*
   * AC12, AS NARROWED BY TASK 68 - AND WHAT WENT IS THE RECORD OF WHAT T68 WAS ALLOWED TO DO.
   *
   * This describe used to be called "the ten recovery codes are T68's, and T67 does not spend them", and it
   * held two cases whose entire subject was T67's restraint: one asserting no code reached the DOM, one
   * asserting the body was never parsed (`parseAs: 'stream'`, no `data` binding, `/recovery/i` forbidden in
   * the screen). **R11 clause 3 is the task that spends that restraint**, so both subjects no longer exist:
   * the codes ARE rendered now and the body IS parsed. Keeping either case would be asserting that T68 was
   * never built.
   *
   * WHAT REPLACED THEM, so this is a narrowing and not a deletion:
   *   - the storage half, which is still T67's to want and still true, survives below as its own case;
   *   - everything about SHOWING them moved to `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`, which
   *     owns it in far more detail than these two cases did - including that every code in the response is
   *     rendered, that no second showing is reachable, and that nothing reaches `console`;
   *   - AC15's unmount case below is untouched, because the provisioning URI is still secret material with
   *     no remaining use after confirmation.
   *
   * This is the THIRD consecutive MFA task to narrow its predecessor's scope-exclusion scan over the file
   * they share, which is why T68's Phase 13 carries the observation that such a scan is a standing
   * liability rather than three accidents.
   */
  describe('AC12 the confirm reply carries secrets, and T67 writes none of them down', () => {
    it('writes no recovery code to storage or a cookie, and still reaches the confirmed state', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const { container } = await confirmWith({
        status: 200,
        body: JSON.stringify({ recoveryCodes: RECOVERY_CODES }),
        headers: { 'Content-Type': 'application/json' },
      });

      // THE DOM ASSERTION IS GONE AND THE STORAGE ONES ARE NOT, which is exactly the T68 boundary: showing
      // the codes is R11 clause 3, and persisting them is forbidden by L16 whoever renders them. T69 owns
      // the full enumeration; this is the half T67 can still honestly claim.
      expect(JSON.stringify(setItem.mock.calls)).not.toContain('ZZQX');
      expect(document.cookie).not.toContain('ZZQX');

      // PAIRED WITH THE POSITIVE, in the same render. A negative alone passes when nothing renders at all,
      // which is the freeze's named risk for this case.
      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
    });

    it('unmounts the QR and the provisioning URI once confirmed, so a secret stops being displayed',
      async () => {
        // D4, and the reason is not tidiness: the provisioning URI IS the secret - the TOTP seed is encoded
        // inside it and `BeginEnrollResponse` returns no separate secret field. Once the authenticator app
        // holds it, leaving it rendered extends a secret's exposure for no remaining use.
        const { container } = await confirmWith({ status: 200 });

        expect(symbol(container), 'the QR is still rendered after confirmation').toBeNull();
        expect(container.textContent, 'the provisioning URI is still on screen after confirmation')
          .not.toContain('otpauth://');
        expect(field(container), 'the code field is still rendered after confirmation').toBeNull();
      });
  });

  // =================================================================================================
  describe('AC13 every word comes from the catalogue, and each in its own state', () => {
    it('uses exactly the mfa.* keys the catalogue declares, with no key unused and none invented',
      async () => {
        const code = stripComments(await read(SCREEN));
        const used = new Set([...code.matchAll(/t\('mfa\.([A-Za-z]+)'\)/g)].map((m) => m[1]!));
        const declared = new Set(Object.keys(en.mfa));
        // Set equality in both directions: an invented key would be a runtime miss, and a declared key the
        // screen never reaches is copy nobody will ever read.
        expect([...used].sort()).toEqual([...declared].sort());
      });

    it('renders each of T67\'s five keys in the state it is named for, which set equality cannot see',
      async () => {
        /*
         * The set-equality case above would pass just as well if `mfa.confirming` were rendered on the
         * success branch. Keys and states are different claims, and the cheapest wrong implementation is to
         * reuse `mfa.submitting` - "Preparing your setup code…" - for the confirm step, which set equality
         * would not notice at all.
         */
        const failed = await confirmWith(problem(409, 'mfa-already-enrolled', 'MFA is already enrolled'));
        expect(region(failed.container)?.textContent).toContain(en.mfa.confirmFailureMessage);
        expect(failed.container.textContent).toContain(en.mfa.totpCodeLabel);
        expect(submitControl(failed.container)?.textContent).toBe(en.mfa.confirmAction);
        expect(region(failed.container)?.textContent, 'the begin step\'s in-flight line is showing')
          .not.toContain(en.mfa.submitting);

        if (mounted) {
          const { root, container: host } = mounted;
          await act(async () => { root.unmount(); });
          host.remove();
          mounted = undefined;
        }
        clearAccessToken();
        resetTabSessionBoundary();
        vi.unstubAllGlobals();
        installBrowserRequest();
        retainAccessToken(TOKEN);

        const ok = await confirmWith({ status: 200 });
        expect(region(ok.container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
        expect(region(ok.container)?.textContent).not.toContain(en.mfa.confirming);
      });

    it('spells no sentence of its own in either file this task added', async () => {
      /*
       * TWO SHAPES, AND THE SECOND ONE IS THE ONE THAT ACTUALLY HAPPENS. The first version of this case
       * matched only a sentence inside QUOTES, and TR-T67-37 - written to kill it - survived: the mutant
       * puts the sentence in JSX TEXT, `<Text>Your authenticator app is set up now.</Text>`, which needs
       * no quotes at all. That is how copy really drifts out of a catalogue, so the scan that could not
       * see it was guarding the less likely half. Found by the per-case audit in Phase 10, not by review.
       */
      const SENTENCE = String.raw`[A-Z][a-z]+(?:\s+[A-Za-z,']+){2,}[.!?]`;
      for (const file of [SCREEN, FIELD]) {
        const code = stripComments(await read(file));
        expect(code, `${file} carries a literal sentence in a string`)
          .not.toMatch(new RegExp(`['"]${SENTENCE}['"]`));
        expect(code, `${file} carries a literal sentence as JSX text`)
          .not.toMatch(new RegExp(`>\\s*${SENTENCE}\\s*<`));
      }
    });
  });

  // =================================================================================================
  describe('AC14 the field is a design-system primitive, and the feature renders no element', () => {
    it('is exported from app/ui and renders exactly a label and an input, in that order', async () => {
      const barrel = await read('app/ui/index.ts');
      expect(barrel).toContain("export { TotpCodeField } from './TotpCodeField';");

      const code = stripComments(await read(FIELD));
      expect(lowercaseJsxTags(code)).toEqual(['label', 'input']);
    });

    it('is rendered by the screen, which spells no lowercase element of its own', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code).toContain('<TotpCodeField');
      expect(lowercaseJsxTags(code),
        'the feature renders a bare element, which app/ui/index.ts forbids').toEqual([]);
    });

    it('takes no className and no style, so no screen can style around the layer', async () => {
      const code = stripComments(await read(FIELD));
      // The props it accepts are typed; these two are ABSENT from the type, which is a stronger instrument
      // than any scan - a screen passing one fails `tsc`.
      expect(code).not.toMatch(/className\?:/);
      expect(code).not.toMatch(/style\?:/);
    });
  });

  // =================================================================================================
  describe('AC16 the task claims nothing T68 to T72 own', () => {
    /**
     * Cited by the verification name that owns each, so moving one breaks this case instead of letting T67
     * quietly annex it. T67 itself is no longer on this list - it is the task being built - and T66's own
     * suite dropped it from the equivalent list for the same reason.
     */
    const EXCLUDED: readonly [number, string][] = [
      // TASK 68 LEFT THIS LIST BY BEING BUILT, exactly as task 67 left T66's. The row is not loosened,
      // it is spent: R11 clause 3 is now `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`'s to verify.
      [69, 'recoveryCodesNeverPersistedClientSide'],
      [70, 'recoveryCodesRequireAcknowledgement'],
      [71, 'disableMfaRequiresPasswordAndCode'],
      [72, 'regenerateRecoveryCodesShowsOnce'],
    ];

    it('names each excluded task by the verification that owns it', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      for (const [number, verification] of EXCLUDED) {
        expect(tasks, `task ${number} no longer verifies ${verification}, so this exclusion is stale`)
          .toMatch(new RegExp(`^${number}\\. \\*\\*.*\`${verification}\``, 'm'));
      }
    });

    it('builds none of what those tasks own', async () => {
      const code = stripComments(await read(SCREEN));
      // TASK 68 REMOVED `/recovery/i`, and which needle went is the record of what it was allowed to add.
      // Everything T69 to T72 own is still forbidden: `/acknowledge/i` is T70's gate, `/\bdisable\b/i` is
      // T71's, `/regenerate/i` is T72's, and the two password needles are T71's as well.
      // TASK 70 REMOVED `/acknowledge/i` here and in both sibling scans at once - see T66's note and
      // `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12, which states the union all three of these
      // lists add up to and pins this one as its row.
      // TASK 71 REMOVED ITS OWN THREE NEEDLES - `/\bdisable\b/i`, `/currentPassword/` and
      // `/PasswordField/` - because R12 is now built on this screen and a scan forbidding it would be
      // refusing the specification. T72's stay. The union is re-stated in
      // `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12, which asserts this list is exactly its row.
      /*
       * **TASK 72 TOOK THE LAST NEEDLE, so this loop now forbids nothing and says so.** `/regenerate/i`
       * named R13, which is built on this screen; keeping it would be a scan refusing the specification,
       * which is the mistake T71's note above describes.
       *
       * An empty loop is not a rule, so the claim that replaces it is positive and falsifiable: T72 is
       * the LAST task in this sequence, so the screen should name exactly the three MFA paths the
       * contract has - and a fourth appearing means there is a later task again.
       */
      for (const forbidden of [] as RegExp[]) {
        expect(code, 'the screen reaches into a later task in the MFA sequence').not.toMatch(forbidden);
      }
      expect([...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)].map((m) => m[1]!))].sort(),
        'the screen names an MFA path outside the three this sequence ends with').toEqual([
        '/accounts/me/mfa/recovery-codes',
        '/accounts/me/mfa/totp',
        '/accounts/me/mfa/totp/confirm',
      ]);
      // THREE posts: begin (T66), confirm (T67) and regenerate (T72). A fourth would be a later task's.
      expect(code.match(/\.POST\(/g) ?? []).toHaveLength(3);
      /*
       * **`/\\.DELETE\\(/` WAS HERE AND T71 TOOK IT, AND FINDING IT EXPOSED A GAP IN T70's AC12.**
       *
       * That case states "the union of what the predecessor scans forbid" and pins each suite's list
       * against it - but it parses only the `for (const forbidden of [...])` LOOP. This needle sat
       * outside the loop, as do `/mfa\\/recovery-codes/` and the `.POST(` count, so three T71/T72 claims
       * were being enforced by a union that never stated them. The pin read something real and said it
       * about something else, which is the defect class T70 itself found four times.
       *
       * Recorded for T71's artifacts rather than fixed here: widening that parse is AC12's business.
       */
    });

    it('renders no password field, which is how T71 would arrive early', async () => {
      /*
       * ASSERTED WHERE THE FORM IS MOUNTED, which the first version was not. It used a `200`, and a `200`
       * UNMOUNTS the whole form (D4) - so it was checking the one render of this screen that contains no
       * field of any kind, and TR-T67-40 (a `PasswordField` added to the form) survived it. The case
       * asserted something true for a reason that had nothing to do with its claim.
       *
       * Both renders are checked now: the form while it is up, and the success state where nothing but
       * the heading and the line remain.
       */
      const failed = await confirmWith(problem(401, 'mfa-invalid-code', 'TOTP code is invalid'));
      expect(field(failed.container), 'the form is not mounted, so this proves nothing').not.toBeNull();
      expect(failed.container.querySelectorAll('input[type="password"]')).toHaveLength(0);
      expect(failed.container.querySelectorAll('input')).toHaveLength(1);

      if (mounted) {
        const { root, container: host } = mounted;
        await act(async () => { root.unmount(); });
        host.remove();
        mounted = undefined;
      }
      clearAccessToken();
      resetTabSessionBoundary();
      vi.unstubAllGlobals();
      installBrowserRequest();
      retainAccessToken(TOKEN);

      const ok = await confirmWith({ status: 200 });
      expect(ok.container.querySelectorAll('input')).toHaveLength(0);
    });
  });
});
