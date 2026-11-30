import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_BASENAME, appRoutes, PASSWORD_RESET_PATH, PASSWORD_RESET_REQUEST_PATH,
} from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T54 - R15's failure half: every way a reset can fail shows the SAME thing.
 *
 * The server already enforces this. `AccountService.resetPassword` throws ONE
 * `VerificationTokenRejectedException` for a bad token, an expired one, a used one, a vanished account row
 * and an ineligible account state; `AccountExceptionHandler:46-52` maps it to a fixed 400 with a fixed title
 * and NO detail, and its own comment says it "never distinguishes 'not found' from 'expired' from 'already
 * used' from 'wrong account state'." So the client is the only half of this that can break, which is what
 * this suite measures.
 *
 * Two things in here exist because of what they would MISS otherwise.
 *
 * The status loop is not nine copies of one assertion. A mutant that changes what ONE status renders (TR69)
 * must kill exactly ONE row - if it killed nine, the loop would be measuring a single thing nine times.
 *
 * The cross-origin comparison asserts three things, not one, and the extra two are the point. T48's
 * equivalent case recorded the reason in its own comment: it was written expecting to FAIL when task 49
 * landed, and it PASSED, because "sameness between two screens says nothing about what is on either of
 * them. Five empty strings are equal too." So each origin must also CONTAIN the failure message and be
 * non-empty, or deleting the whole failure branch would leave the case green.
 *
 * AC11 ("every new case fails before its claim is true") cannot mean a red-first run here: T53 already
 * shipped this screen, so every case below passes the moment it is written. The claims are held by the
 * mutation harness and by nothing else - a row per claim, or the claim is unmeasured (D-T54-2).
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** The source scans read CODE, not prose: T52 had two cases matching its own header comments. */
const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/account/PasswordResetScreen.tsx';
const TOKEN = 'reset-token-abc123';
const NEW_PASSWORD = 'a new password nobody has used';

/**
 * What the whole screen reads in the failure state: the heading, the message, the action, and an EMPTY
 * live region. The action is part of this string because of OQ-T54-4 - the owner decided R15 imports BOTH
 * halves of R4's uniform failure, so a missing action is a uniformity failure like any other and every
 * comparison below must see it.
 */
const FAILURE_TEXT =
  `${en.passwordReset.heading}${en.passwordReset.failureMessage}${en.passwordReset.failureAction}`;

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

type Sent = { path: string; method: string; body: string };

/** The FIFTH copy of this helper in `features/account/` (FU-T43-2, still open). */
function installTypedTransport(status = 200, body: string | null = '{"message":"server copy"}',
  contentType: string | null = 'application/json'): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({
      path: new URL(request.url).pathname,
      method: request.method,
      body: await request.clone().text(),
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
  // across a closure boundary, so inlining this JSX fails with `Router | undefined` - and the only thing
  // that catches it is `lintRejectsHandWrittenBackendFetch`, the end-to-end build gate.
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

const field = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="password"]')!;
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');

/** `await`ed, because calling it without one gets "'set value' called on an object that is not a valid
 *  instance of HTMLInputElement" on every arm after the first (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** The whole journey: arrive with a token through the real table, type a new password, submit, settle. */
async function send(options: { token?: string } = {}): Promise<HTMLElement> {
  const token = options.token ?? TOKEN;
  const container = await arrive(`${PASSWORD_RESET_PATH}?token=${encodeURIComponent(token)}`);
  await type(field(container), NEW_PASSWORD);
  await act(async () => {
    submitControl(container).click();
  });
  await settle();
  return container;
}

/** Unmounts the current tree so another origin can be mounted in the same case. */
async function teardownCurrent(): Promise<void> {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => root.unmount());
    container.remove();
    mounted = undefined;
  }
  router?.dispose?.();
  router = undefined;
}

beforeEach(() => {
  installBrowserRequest();
});

afterEach(async () => {
  await teardownCurrent();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe('passwordResetFailureUsesSameUniformMessage', () => {
  // ==========================================================================================================
  // AC1 — every origin of failure reaches the uniform message
  // ==========================================================================================================

  it('renders the uniform failure when the server rejects the token (R15, R4)', async () => {
    installTypedTransport(400, null, null);
    const container = await send();

    expect(container.textContent).toBe(FAILURE_TEXT);
  });

  it('renders the uniform failure for a tokenless arrival, and sends NOTHING', async () => {
    const { sent } = installTypedTransport(400, null, null);
    const container = await arrive(PASSWORD_RESET_PATH);

    expect(container.textContent).toBe(FAILURE_TEXT);
    expect(sent, 'a tokenless arrival asked the server about a token it does not have').toHaveLength(0);
  });

  it('renders the uniform failure for an EMPTY token, and sends NOTHING', async () => {
    // A distinct INPUT, not a distinct origin (D-T54-4): `missingToken` is `token === null || token === ''`,
    // so this takes the same branch as the case above. It is here because `?token=` is a URL shape a mail
    // client can really produce by truncating, and nothing else in the tree asserts what it does.
    const { sent } = installTypedTransport(400, null, null);
    const container = await arrive(`${PASSWORD_RESET_PATH}?token=`);

    expect(container.textContent).toBe(FAILURE_TEXT);
    expect(sent, 'an empty token was posted, and the server would reject it').toHaveLength(0);
  });

  it('renders the uniform failure when the connection drops', async () => {
    installTransportFailure();
    const container = await send();

    expect(container.textContent).toBe(FAILURE_TEXT);
  });

  // ==========================================================================================================
  // AC1 / AC2 — the status loop
  // ==========================================================================================================

  describe('AC1/AC2 every status renders the same thing', () => {
    // Each status is in this list for a reason, following T49's loop.
    //
    // 400 is what the server really sends - the single mapping for every token rejection reason. 401 and 403
    // are what a misconfigured gateway sends for a call with no credentials, which this one deliberately has.
    // 404 is a wrong deployment prefix. 409 is the handler's OTHER status, from InvalidAccountStateException.
    // 410 Gone is what a used token WOULD be if anyone ever gave the four reasons distinct statuses - the
    // thing AccountExceptionHandler's comment promises never to do. 500 and 503 are the edge and a cold start.
    //
    // 429 is the one that is uniform BY LUCK. `createRateLimitNotice` and `RateLimitNotice.tsx` exist, have
    // NO production consumer, and `createPublicAuthApi(rateLimit?)` takes an optional notice that all five
    // production call sites decline to pass. So nothing FORBIDS a rate-limited reset rendering something
    // else - this row is what fails if a later task wires that notice in (OQ-T54-3 said not to).
    for (const status of [400, 401, 403, 404, 409, 410, 429, 500, 503]) {
      it(`renders the uniform failure for every status - ${String(status)}`, async () => {
        installTypedTransport(status, null, null);
        const container = await send();

        expect(container.textContent,
          `a ${String(status)} renders something other than the uniform failure, so R4 is not uniform`)
          .toBe(FAILURE_TEXT);
      });
    }
  });

  it('shows none of the server problem document, however much of it there is', async () => {
    // The server's 400 carries a ProblemDetail. R4 is the client's promise that none of it is shown - and
    // the fixture carries words that WOULD identify the reason, plus an address, so a screen that rendered
    // `detail` would both name the cause and leak a third party's email.
    const problem = JSON.stringify({
      type: 'https://themistra.com/problems/invalid-token',
      title: 'Verification token is invalid or expired',
      detail: 'The token expired at 2026-11-28T09:14:00Z and had already been used once by owner@example.com',
      status: 400,
    });
    installTypedTransport(400, problem, 'application/problem+json');
    const container = await send();

    expect(container.textContent).toBe(FAILURE_TEXT);
    for (const leaked of ['invalid-token', 'expired', 'already been used', 'owner@example.com', '2026-11-28'])
      expect(container.innerHTML, `the screen rendered "${leaked}" from the server's problem document`)
        .not.toContain(leaked);
  });

  // ==========================================================================================================
  // AC4 — the three origins render the SAME thing, and it is not nothing
  // ==========================================================================================================

  it('renders byte-identical markup for all three failure origins, and none of them is empty', async () => {
    // THREE assertions, and the second and third are why this case is worth having. T48's equivalent was
    // written to fail when task 49 landed and passed instead, because what it asserted was a SAMENESS that
    // the change preserved - and five empty strings are equal too. Without the `toContain` and the
    // non-emptiness check below, deleting the entire failure branch would leave this case green.
    installTypedTransport(400, null, null);
    const rejected = {
      html: (await send()).innerHTML,
      focused: document.activeElement?.tagName,
      region: region(mounted!.container)?.textContent,
    };
    await teardownCurrent();

    const tokenlessContainer = await arrive(PASSWORD_RESET_PATH);
    const tokenless = {
      html: tokenlessContainer.innerHTML,
      focused: document.activeElement?.tagName,
      region: region(tokenlessContainer)?.textContent,
    };
    await teardownCurrent();

    installTransportFailure();
    const droppedContainer = await send();
    const dropped = {
      html: droppedContainer.innerHTML,
      focused: document.activeElement?.tagName,
      region: region(droppedContainer)?.textContent,
    };

    expect(tokenless, 'a tokenless arrival renders differently from a rejected token').toEqual(rejected);
    expect(dropped, 'a dropped connection renders differently from a rejected token').toEqual(rejected);

    expect(rejected.html, 'all three origins agree and ALL THREE ARE MISSING the failure message, which is '
      + 'how this case passes while the failure branch is gone').toContain(en.passwordReset.failureMessage);
    expect(rejected.html.length, 'the markup is empty, so the agreement above measures nothing')
      .toBeGreaterThan(en.passwordReset.failureMessage.length);
  });

  // ==========================================================================================================
  // AC3 — the failure names no reason
  // ==========================================================================================================

  // L4 forbids the copy differing by cause, and the way that breaks is not a different sentence but a
  // HELPFUL one. A vocabulary, not a sentence, for the reason T53 records: a screen can name a cause in a
  // hundred phrasings, and asserting one particular sentence is absent is a negative claim with no
  // instrument behind it.
  const REASON_WORDS = [
    'expired', 'already used', 'not found', 'no account', 'unknown account', 'deleted',
    'too short', 'breached', 'invalid password', 'wrong token', 'used token', 'try again later',
  ];

  it('names no reason for the failure, whatever the status (L4)', async () => {
    installTypedTransport(400, null, null);
    const container = await send();
    const shown = container.textContent!.toLowerCase();

    // THE POSITIVE ANCHOR COMES FIRST, and it is here because the canary left this case standing: TR74
    // replaces the failure state with the FORM, and a form contains no reason words either, so every
    // assertion below passed on a screen that was never in the failure state at all. An absence with no
    // anchor beside it is T42's vacuous storage claim in a new place.
    expect(shown, 'this case is not looking at the failure state, so the absences below mean nothing')
      .toContain(en.passwordReset.failureMessage.toLowerCase());

    for (const reason of REASON_WORDS)
      expect(shown, `the failure names "${reason}", which L4 forbids`).not.toContain(reason);
  });

  it('keeps the ACTION reason-free too, not just the message (OQ-T54-4, L4)', async () => {
    // The action arrived after the vocabulary existed, so it needs saying: L4's uniformity covers the
    // control as much as the sentence. 'Request a new link because that one expired' would pass every
    // assertion in the case above, which reads the whole screen - but only because the needle would then
    // be in `shown` for a reason the guard permits. This case puts the action's own copy under the list.
    const action = en.passwordReset.failureAction.toLowerCase();

    expect(action, 'the action is empty, so the absences below mean nothing').not.toBe('');
    for (const reason of REASON_WORDS)
      expect(action, `the action names "${reason}", which L4 forbids`).not.toContain(reason);
  });

  it('CONTROL - every reason word catches a real violation, and none is part of the screens own copy',
    async () => {
      // Two halves, and T52 needed both. The first proves the vocabulary has teeth. The second is the guard
      // T52 added after a leak detector reported a leak that was the catalogue doing its job: if a needle
      // were a substring of the screen's OWN failure copy, the case above would fail for a reason that has
      // nothing to do with naming a cause.
      const violations = [
        'This reset link has expired.', 'That link was already used.', 'Account not found.',
        'There is no account for this email.', 'That is an unknown account.', 'This account was deleted.',
        'That password is too short.', 'That password has been breached.', 'Invalid password.',
        'Wrong token.', 'That is a used token.', 'Please try again later.',
      ];
      for (const [index, reason] of REASON_WORDS.entries())
        expect(violations[index]!.toLowerCase(),
          `the needle "${reason}" does not catch the violation written for it`).toContain(reason);

      for (const reason of REASON_WORDS)
        expect(en.passwordReset.failureMessage.toLowerCase(),
          `"${reason}" is part of the screen's own failure copy, so the case above cannot `
          + 'distinguish a named reason from the message itself').not.toContain(reason);
    });

  // ==========================================================================================================
  // AC9 — the failure offers no action (OQ-T54-1)
  // ==========================================================================================================

  it('offers EXACTLY ONE action, the reset-request form, on every origin (OQ-T54-4)', async () => {
    // REVERSED BY THE OWNER, and the reversal is the point of the case rather than a note beside it.
    //
    // T54 shipped with no action and a case asserting the absence, because R4's neutral action is a
    // resend-VERIFICATION affordance a dead reset link has no use for. The owner decided OQ-T54-4 the other
    // way: R4's uniform failure has two halves, R15 imports "the uniform failure of R4", so it imports
    // both. Which also closes OQ-T52-3 - nothing else in the bundle linked to /app/reset/request.
    //
    // What survives from the first version is its SHAPE. The claim is still exact - one anchor, no button,
    // the same target on every origin - because "offers an action" would be satisfied by a link to
    // anywhere, and L4's uniformity covers the action as much as the message.
    const expectOneAction = (container: HTMLElement, origin: string) => {
      const links = container.querySelectorAll('a');
      expect(links, `the ${origin} failure does not offer exactly one action`).toHaveLength(1);
      expect(links[0]!.getAttribute('href'),
        `the ${origin} failure's action does not lead to the reset-request form`)
        .toBe(`${APP_BASENAME}/${PASSWORD_RESET_REQUEST_PATH}`);
      expect(links[0]!.textContent, `the ${origin} action is not the catalogue's copy`)
        .toBe(en.passwordReset.failureAction);
      expect(container.querySelectorAll('button'),
        `the ${origin} failure offers a button as well`).toHaveLength(0);
    };

    installTypedTransport(400, null, null);
    expectOneAction(await send(), 'rejected-token');
    await teardownCurrent();

    expectOneAction(await arrive(PASSWORD_RESET_PATH), 'tokenless');
    await teardownCurrent();

    installTransportFailure();
    expectOneAction(await send(), 'dropped-connection');
  });

  // ==========================================================================================================
  // AC5 — provenance, at both ends
  // ==========================================================================================================

  it('takes the failure copy from the catalogue, and keeps no English literal in the source', async () => {
    // Both ends, because either alone has a hole T52 measured: end one misses a hardcoded fallback sitting
    // BESIDE a correct lookup (TR50 killed exactly one case), and end two misses a key that stops being
    // looked up at all.
    const source = withoutComments(await read(SCREEN));

    expect(source, 'the failure message is no longer read from the catalogue')
      .toContain("t('passwordReset.failureMessage')");
    expect(source, 'the failure copy is hardcoded in the screen, which L11 forbids')
      .not.toContain(en.passwordReset.failureMessage);
  });

  // ==========================================================================================================
  // AC6 — the token is never rendered
  // ==========================================================================================================

  it('renders the token nowhere in the failure state', async () => {
    installTypedTransport(400, null, null);
    const container = await send();

    // Anchored for the same reason as the vocabulary case above: a form has no token in it either, so
    // without this line TR74 leaves this case green while the failure state does not exist.
    expect(container.textContent, 'this case is not looking at the failure state, so the absences below '
      + 'mean nothing').toContain(en.passwordReset.failureMessage);

    expect(container.textContent, 'the token is shown as text').not.toContain(TOKEN);
    expect(container.innerHTML, 'the token is in an attribute').not.toContain(TOKEN);
  });
});
