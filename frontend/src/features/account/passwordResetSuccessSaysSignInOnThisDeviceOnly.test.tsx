import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, PASSWORD_RESET_PATH, PUBLIC_ROUTE_PATHS } from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T53 - the password-reset CONFIRMATION screen, and R15's claim that its success message is true.
 *
 * R15 forbids claiming other devices are signed out, and that prohibition is a statement of FACT rather
 * than a matter of tone: backend R14 revokes refresh-token families only, and for a `checky-spa` login no
 * family is ever created, so the claim would simply be false. `auth-decisions.md:386` (D-032) records the
 * decision to make it true as DECIDED AND NOT BUILT - phase 0 confirmed it by measurement.
 *
 * Which is why AC5 is held by a VOCABULARY and not by a sentence. A screen can claim cross-device sign-out
 * in a hundred phrasings, and asserting that one particular sentence is absent would be a negative
 * assertion with no instrument behind it - the shape T42's storage claim had while it was vacuous. The
 * control below is what turns the list into evidence.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** The source scans read CODE, not prose: T52 had two cases matching its own header comments. */
const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/account/PasswordResetScreen.tsx';
const TOKEN = 'reset-token-abc123';
const NEW_PASSWORD = 'a new password nobody has used';
const SUCCESS_TEXT = en.passwordReset.success;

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

/**
 * The transport every arm is built from. `contentType` is a parameter because it is the obvious suspect for
 * what makes a reply parseable, and it is **not** the thing that decides: `openapi-fetch` parses on its own
 * behalf, so a body that is not valid JSON rejects under `application/json`, `text/html` and no header
 * alike. The FIFTH copy of this helper in `features/account/` (FU-T43-2, still open).
 */
function installTypedTransport(status = 200, body: string | null = '{"message":"server copy"}',
  contentType: string | null = 'application/json'): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({
      path: new URL(request.url).pathname,
      method: request.method,
      body: await request.clone().text(),
      authorization: request.headers.get('authorization'),
    });
    return new Response(body, {
      status,
      ...(contentType === null ? {} : { headers: { 'Content-Type': contentType } }),
    });
  }));
  return { sent };
}

/** A transport that never answers, for the in-flight assertions. */
function installNeverAnswering(): void {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
}

/** A transport that fails the way a dropped connection does: the promise REJECTS. */
function installTransportFailure(): { calls: () => number } {
  const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetchMock);
  return { calls: () => fetchMock.mock.calls.length };
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/** Mounts the REAL route table at an `/app` location, so no case can pass on an unreachable screen. */
async function arrive(path: string, options: { strict?: boolean } = {}): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  const tree = (
    <I18nextProvider i18n={createI18n()}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
  await act(async () => {
    root.render(options.strict === true ? <StrictMode>{tree}</StrictMode> : tree);
  });
  await settle();
  return container;
}

const field = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="password"]')!;
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');

/** `await`ed, because `type` is async and calling it without one gets "'set value' called on an object that
 *  is not a valid instance of HTMLInputElement" on every arm after the first (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** The whole journey: arrive with a token through the real table, type a new password, submit, settle. */
async function send(options: { strict?: boolean; token?: string; password?: string } = {}): Promise<HTMLElement> {
  const token = options.token ?? TOKEN;
  const container = await arrive(`${PASSWORD_RESET_PATH}?token=${encodeURIComponent(token)}`, options);
  await type(field(container), options.password ?? NEW_PASSWORD);
  await act(async () => {
    submitControl(container).click();
  });
  await settle();
  return container;
}

beforeEach(() => {
  installBrowserRequest();
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => root.unmount());
    container.remove();
    mounted = undefined;
  }
  router?.dispose?.();
  router = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe('passwordResetSuccessSaysSignInOnThisDeviceOnly', () => {
  // ==========================================================================================================
  // AC1 / AC2 / AC3 — one correct, public call from a real route
  // ==========================================================================================================

  it('resolves through the real route table and stays in the public set (AC1)', async () => {
    expect(PUBLIC_ROUTE_PATHS, 'the reset path left the public set, so the screen needs a session')
      .toContain(PASSWORD_RESET_PATH);

    installTypedTransport();
    const container = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);

    expect(container.textContent, 'the route resolved to nothing').toContain(en.passwordReset.heading);
    expect(router!.state.location.pathname, 'the basename is missing - `useLocation()` would not carry it')
      .toBe(`${APP_BASENAME}/${PASSWORD_RESET_PATH}`);
  });

  it('posts the token and the new password once to the declared path (AC3)', async () => {
    const { sent } = installTypedTransport(204, null, null);
    await send();

    expect(sent).toHaveLength(1);
    expect(sent[0]!.path, 'the screen called a path the contract does not declare')
      .toBe('/accounts/password-reset');
    expect(sent[0]!.method).toBe('POST');
    expect(JSON.parse(sent[0]!.body), 'the body is not the contract\'s PasswordResetConfirmRequest')
      .toEqual({ token: TOKEN, newPassword: NEW_PASSWORD });
  });

  it('sends no Authorization header EVEN WITH A SESSION SEEDED (AC2)', async () => {
    // The contract says `security: []`. Seeding storage is the only way to tell a screen that CANNOT attach a
    // bearer from one that simply had none to attach.
    window.sessionStorage.setItem('oidc.state', 'seeded');
    window.localStorage.setItem('anything', 'seeded');
    const { sent } = installTypedTransport(204, null, null);
    await send();

    expect(sent[0]!.authorization, 'a bearer reached a public endpoint').toBeNull();
  });

  it('sends exactly one request for one click, under StrictMode (AC3)', async () => {
    // THIS MEASURES SOMETHING DIFFERENT FROM `VerifyScreen`'S CASE OF THE SAME NAME, and the difference is
    // why D-T53-1 removed Kimi's `handled` ref. StrictMode double-invokes EFFECTS; this screen's request
    // leaves from a CLICK, so an effect guard would have had nothing to guard. What is at risk here is a
    // double render producing a double submit, which is a different mistake.
    const { sent } = installTypedTransport(204, null, null);
    await send({ strict: true });

    expect(sent, 'one click produced more than one reset').toHaveLength(1);
  });

  // ==========================================================================================================
  // AC4 / AC5 — the task: the success message is true
  // ==========================================================================================================

  it('tells the visitor to sign in again ON THIS DEVICE (AC4, R15)', async () => {
    const container = await (async () => {
      installTypedTransport(204, null, null);
      return send();
    })();

    expect(container.textContent, 'the success state does not carry R15\'s sentence').toContain(SUCCESS_TEXT);
    expect(SUCCESS_TEXT.toLowerCase(), 'R15 requires the message to bound itself to THIS device')
      .toContain('this device');
    expect(container.querySelector('form'), 'the form survived, so a second reset could be submitted')
      .toBeNull();
  });

  /**
   * THE FORBIDDEN VOCABULARY. Each entry is a way of saying the thing R15 forbids, and the list is the
   * instrument because no single sentence is. A screen could say "you have been signed out everywhere" or
   * "all your other devices are now signed out" and an assertion naming only the first would pass.
   */
  const CROSS_DEVICE_WORDS = [
    'other device', 'other devices', 'all devices', 'all your devices', 'every device',
    'everywhere', 'all sessions', 'other sessions', 'every session',
    'other browser', 'other browsers', 'signed out of', 'logged out of',
  ];

  it('makes NO cross-device claim, in any of the words that would make one (AC5, R15)', async () => {
    installTypedTransport(204, null, null);
    const container = await send();
    const text = container.textContent!.toLowerCase();

    for (const words of CROSS_DEVICE_WORDS)
      expect(text, `the success state claims something about ${words}, which R15 forbids because backend R14 `
        + 'revokes refresh-token families only and a checky-spa login has no family at all')
        .not.toContain(words);
  });

  it('CONTROL: the forbidden vocabulary CATCHES a real cross-device claim (AC5)', () => {
    // WITHOUT THIS, THE CASE ABOVE IS A NEGATIVE ASSERTION WITH NOTHING BEHIND IT. Every phrasing a real
    // violation would plausibly use is run through the same list the screen is run through; a list that
    // caught none of them would pass the case above for the wrong reason, forever.
    const violations = [
      'You have been signed out everywhere.',
      'All your other devices are now signed out.',
      'We signed you out of all sessions.',
      'Every device has been logged out of your account.',
      'Your other browsers will need to sign in again.',
    ];

    for (const violation of violations) {
      const text = violation.toLowerCase();
      expect(CROSS_DEVICE_WORDS.some((words) => text.includes(words)),
        `the vocabulary does not catch "${violation}", so it would not catch it on the screen either`)
        .toBe(true);
    }

    expect(CROSS_DEVICE_WORDS.some((words) => SUCCESS_TEXT.toLowerCase().includes(words)),
      'a forbidden word is part of R15\'s OWN sentence, so the case above can never pass - the needle is '
      + 'in the haystack, which is the mistake T52 made twice in one sitting').toBe(false);
  });

  // ==========================================================================================================
  // AC6 — provenance, at both ends
  // ==========================================================================================================

  it('takes every word it renders from the catalogue, and holds NO English of its own (AC6, L11)', async () => {
    // BOTH ENDS, because T52 measured that end one alone lets a hardcoded fallback ship: a screen keeping
    // `t(...) || 'the same English'` passed every behavioural case in that suite and died only here.
    const source = withoutComments(await read(SCREEN));
    const entries = Object.entries(en.passwordReset);

    // SEVEN UNTIL OQ-T54-4, which added `failureAction` when the owner decided R15 imports BOTH halves of
    // R4's uniform failure. This pin is the only instrument in the tree that noticed - the key-set pin in
    // `screensRenderThroughDesignSystemPrimitivesOnly` lists keys and was updated by hand, while this one
    // counts them, which is why the amendment's file list was wrong by one until the suite said so.
    expect(entries.length, 'the catalogue section is empty or gone, so both loops below are vacuous').toBe(8);

    for (const [key] of entries)
      expect(source, `${key} is not looked up through t(), so its words come from somewhere else`)
        .toContain(`t('passwordReset.${key}')`);

    for (const [key, value] of entries)
      expect(source, `the English for ${key} is written into the screen, so a second locale would not see it`)
        .not.toContain(value);
  });

  // ==========================================================================================================
  // AC7 / AC8 / AC9 — the token and the password are credentials, and go nowhere
  // ==========================================================================================================

  it('writes neither the token nor the password to either storage, and the spy is PROVEN to intercept (AC7, L16)', async () => {
    // L16 is an ALLOW-LIST: sessionStorage may hold the OIDC values and R29's mid-task input, and nothing
    // else. A reset token is on neither list and neither is a new password. The spy is on `Storage.prototype`
    // because an INSTANCE spy on jsdom storage does not intercept at all - T42's claim was vacuous from birth.
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    installTypedTransport(204, null, null);
    await send();

    const written = setItem.mock.calls.map((call) => String(call[1]));
    for (const secret of [TOKEN, NEW_PASSWORD])
      expect(written.join('\u0000'), 'a credential was written to storage').not.toContain(secret);

    window.sessionStorage.setItem('control', 'the spy sees this');
    expect(setItem, 'the spy does not intercept, so the assertion above measured nothing').toHaveBeenCalledWith(
      'control', 'the spy sees this');
  });

  it('puts neither the token nor the password in any URL the router or the browser can see (AC8)', async () => {
    installTypedTransport(204, null, null);
    await send();

    // The TOKEN legitimately arrives in the query - that is the contract's shape - so what is asserted is
    // that the screen ADDS nothing, and that the PASSWORD never appears at all.
    // EVERY URL IS DECODED BEFORE IT IS SEARCHED, and this was a real hole rather than a precaution.
    // `NEW_PASSWORD` contains spaces, so a screen that put it in a query would produce `a%20new%20password...`
    // and a raw `toContain(NEW_PASSWORD)` would MISS IT - the case would pass over an actual credential leak.
    // Found by designing phase 10's mutant for this very case: writing the attack is what showed the
    // assertion could not see it.
    const decode = (url: string) => decodeURIComponent(url).replaceAll('+', ' ');

    expect(router!.state.location.search, 'the screen rewrote the query').toBe(`?token=${TOKEN}`);
    expect(router!.state.location.hash, 'something reached the router\'s hash').toBe('');
    expect(decode(window.location.search), 'a credential reached the real query string')
      .not.toContain(NEW_PASSWORD);
    expect(decode(window.location.hash), 'a credential reached the real hash fragment')
      .not.toContain(NEW_PASSWORD);
    expect(decode(window.location.href), 'the new password reached the real browser URL')
      .not.toContain(NEW_PASSWORD);
    expect(decode(window.location.href), 'the reset token reached the real browser URL, where history keeps it')
      .not.toContain(TOKEN);
  });

  it('CONTROL: window.location CAN move in this suite, so the assertions above are not reading a constant', () => {
    // The window half reads the same thing on every passing run, which is the shape T175 caught when a probe
    // column carried no information. It is not redundant with the router half: a `navigate()` leak moves the
    // router, while a `history.replaceState` leak is INVISIBLE to a memory router and moves this one.
    const before = window.location.href;
    try {
      window.history.replaceState({}, '', `?leaked=${NEW_PASSWORD.replaceAll(' ', '+')}#x`);
      expect(window.location.search, 'window.location.search cannot move, so asserting it proves nothing')
        .toContain('leaked');
      expect(window.location.hash).toBe('#x');
    } finally {
      window.history.replaceState({}, '', before);
    }
    expect(window.location.search, 'the control leaked into the suite').toBe('');
  });

  it('never renders the token, in ANY state (AC9)', async () => {
    installTypedTransport(204, null, null);
    const success = await send();
    expect(success.textContent, 'the token is on screen in the success state').not.toContain(TOKEN);
    expect(success.innerHTML, 'the token is in the markup in the success state').not.toContain(TOKEN);

    installTypedTransport(400, null, null);
    const failure = await send();
    expect(failure.textContent, 'the token is on screen in the failure state').not.toContain(TOKEN);
    expect(failure.innerHTML, 'the token is in the markup in the failure state').not.toContain(TOKEN);

    installNeverAnswering();
    const form = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);
    expect(form.innerHTML, 'the token is in the markup of the form state').not.toContain(TOKEN);
  });

  // ==========================================================================================================
  // AC10 — the client does not parse a body it never reads
  // ==========================================================================================================

  it('asks the generated client not to parse a body it never reads (AC10, T175)', async () => {
    const source = withoutComments(await read(SCREEN));

    expect(source, 'the call omits parseAs, so an edge answering 200 with HTML would REJECT and the visitor '
      + 'would be told a good reset failed').toMatch(/parseAs:\s*'stream'/);
    expect(source, 'the screen reads the response BODY, which it has no contract to read - only `response` '
      + 'may be consulted, and only for `ok`').not.toMatch(/\.\s*json\s*\(|\bdata\b/);
  });

  // ==========================================================================================================
  // AC12 — focus, which is where this screen's two parents disagree
  // ==========================================================================================================

  it('focuses the heading on arrival (AC12)', async () => {
    installNeverAnswering();
    const container = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);

    expect(document.activeElement, 'nothing was focused on arrival')
      .toBe(container.querySelector('h1'));
  });

  it('moves focus to the heading on success (AC12)', async () => {
    installTypedTransport(204, null, null);
    const container = await send();

    expect(document.activeElement, 'the submit button unmounted and focus fell to the body - the L11 failure '
      + 'neither parent screen can have, because neither replaces a form after focusing on mount')
      .toBe(container.querySelector('h1'));
  });

  it('moves focus to the heading on failure (AC12)', async () => {
    installTypedTransport(400, null, null);
    const container = await send();

    expect(document.activeElement).toBe(container.querySelector('h1'));
  });

  it('does NOT steal focus while the request is in flight (AC12, D-T53-2)', async () => {
    // THE CLAUSE D-T53-2 ADDS, AND THE ONE AN UNCONDITIONAL EFFECT WOULD BREAK. The form is still mounted
    // while submitting, so moving focus to the heading mid-flight would yank it out from under the visitor.
    installNeverAnswering();
    const container = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);
    await type(field(container), NEW_PASSWORD);
    const button = submitControl(container);
    await act(async () => {
      button.focus();
      button.click();
    });
    await settle();

    expect(container.querySelector('form'), 'the form left while the request was in flight').not.toBeNull();
    expect(document.activeElement, 'focus was taken to the heading mid-flight')
      .not.toBe(container.querySelector('h1'));
  });

  it('announces the in-flight state in the live region, and shows no success yet (AC12)', async () => {
    installNeverAnswering();
    const container = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);
    await type(field(container), NEW_PASSWORD);
    await act(async () => {
      submitControl(container).click();
    });
    await settle();

    expect(region(container)?.textContent, 'nothing was announced while the request was in flight')
      .toContain(en.passwordReset.submitting);
    expect(container.textContent, 'the success copy appeared before the server answered')
      .not.toContain(SUCCESS_TEXT);
  });

  it('holds exactly one h1 in every state (AC12)', async () => {
    installNeverAnswering();
    const form = await arrive(`${PASSWORD_RESET_PATH}?token=${TOKEN}`);
    expect(form.querySelectorAll('h1')).toHaveLength(1);

    installTypedTransport(204, null, null);
    const success = await send();
    expect(success.querySelectorAll('h1')).toHaveLength(1);

    installTypedTransport(400, null, null);
    const failure = await send();
    expect(failure.querySelectorAll('h1')).toHaveLength(1);
  });

  // ==========================================================================================================
  // AC13 — primitives only
  // ==========================================================================================================

  it('renders through design-system primitives only (AC13)', async () => {
    const source = withoutComments(await read(SCREEN));
    const tags = [...source.matchAll(/<\s*([a-z][a-z0-9-]*)\b/g)].map((match) => match[1]!);

    expect([...new Set(tags)], 'the screen renders a bare element instead of a primitive').toEqual([]);
  });

  // ==========================================================================================================
  // Token handling — the half inherited from VerifyScreen
  // ==========================================================================================================

  it('shows the uniform failure for a tokenless arrival, and sends nothing (R15, T49)', async () => {
    // T49 pinned that a tokenless arrival and a rejected token render the SAME uniform failure, so a visitor
    // cannot learn anything by removing the token from the link.
    const { sent } = installTypedTransport(204, null, null);
    const container = await arrive(PASSWORD_RESET_PATH);

    expect(sent, 'a request left with no token to send').toHaveLength(0);
    expect(container.textContent, 'a tokenless arrival does not show the uniform failure')
      .toContain(en.passwordReset.failureMessage);
    expect(container.querySelector('form'), 'a form was offered with no token to submit it with').toBeNull();
  });

  it('still submits a token that arrives AFTER a tokenless one', async () => {
    // THE BUG D-T53-1 REMOVED. Kimi's design latched a `handled` ref on arrival, which would make this
    // navigation inert - the mistake `VerifyScreen`'s own header documents.
    const { sent } = installTypedTransport(204, null, null);
    const container = await arrive(PASSWORD_RESET_PATH);
    await act(async () => {
      // THE TARGET IS BASENAME-RELATIVE. Passing `${APP_BASENAME}/reset` here resolves to `/app/app/reset`,
      // the form never appears, and the failure arrives as "'set value' called on an object that is not a
      // valid instance of HTMLInputElement" from the helper below - which says nothing about the cause. T41
      // learned the same thing from the other direction: `useLocation().pathname` is basename-RELATIVE while
      // `router.state.location.pathname` carries it.
      await router!.navigate(`/${PASSWORD_RESET_PATH}?token=${TOKEN}`);
    });
    await settle();

    await type(field(container), NEW_PASSWORD);
    await act(async () => {
      submitControl(container).click();
    });
    await settle();

    expect(sent, 'a token arriving after a tokenless visit was ignored').toHaveLength(1);
    expect(JSON.parse(sent[0]!.body).token).toBe(TOKEN);
  });

  it('leaves the uniformity proof to the case that owns it, and fails if that case is renamed away',
    async () => {
      // REWRITTEN, NOT DELETED. This case used to assert the uniform failure at 400 with a five-word reason
      // list - which task 54's nine-status loop and twelve-word vocabulary now cover, so leaving it would be
      // the duplicate instrument T173 forbids. Deleting it outright would lose the only record that this
      // screen's failure behaviour is proven SOMEWHERE.
      //
      // It is not rewritten into T48's cross-origin equality claim, which is what task 49 did to its
      // predecessor's case, because task 54's AC4 IS that claim, held with the non-emptiness assertions
      // T48's own comment says it needed. So this becomes the attribution pin instead (T175's pattern): an
      // executable statement of WHERE the proof lives, which fails if the proof is renamed away.
      const owner = await read('features/account/passwordResetFailureUsesSameUniformMessage.test.tsx');

      expect(owner, "the case that owns this screen's uniform-failure proof was renamed or removed, so the "
        + 'failure behaviour this suite stopped asserting is now unproven')
        .toContain('renders the uniform failure for every status');
    });

  it('shows the uniform failure when the connection drops', async () => {
    installTransportFailure();
    const container = await send();

    expect(container.textContent, 'a dropped connection left the visitor with no outcome at all')
      .toContain(en.passwordReset.failureMessage);
  });
});
