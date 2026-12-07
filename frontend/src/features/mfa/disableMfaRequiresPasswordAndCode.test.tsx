/**
 * **T71 — `disableMfaRequiresPasswordAndCode`. R12: "require the current password and a valid TOTP code
 * before calling the disable operation."**
 *
 * **THE WHOLE REQUIREMENT IS IN THE WORD "BEFORE", AND IT IS AN OBLIGATION ON THIS CLIENT.** The server
 * would refuse an incomplete body too - `PasswordAndTotpRequest` requires both fields - so a suite that
 * only checked the server's answer would measure nothing R12 asks for. What R12 asks is that the request
 * **does not leave**, and that is observable here with no server at all: AC2.
 *
 * **WHAT THIS SUITE CANNOT PROVE, AND NEITHER CAN THE SCREEN.**
 *
 * - It does not prove the visitor is enrolled. `AccountResponse` carries no MFA field and `amr`/`acr`
 *   describe the LOGIN rather than the enrollment, so a visitor who enrolled earlier in this same session
 *   carries `["pwd"]` and looks unenrolled. **The 409 from `begin` is the only signal this client has**,
 *   and it is the one the screen reads. If the server stopped sending it the disable form would never
 *   appear, and no test here would fail - which is why AC13 pins the fixture to the measured shape.
 * - It does not prove the password was right. A 400 and a 401 are the server's verdicts, reported; this
 *   screen never evaluates a credential and must never look as though it did.
 * - It does not prove MFA is off afterwards. The 204 is the server's claim and the screen repeats it.
 *   Nothing here re-reads state, because there is no operation that would answer.
 *
 * **WHY THE TWO REJECTION LINES ARE SEPARATE, which is the one place this suite asserts a distinction a
 * sibling task deliberately refused.** `confirmFailureMessage` uses ONE line for four failures, and says
 * why in the catalogue: "there is no declared `type` to tell them apart with". T71's case is the
 * opposite, and measured against the running stack on 2026-12-05: a wrong password answers **400**, a
 * wrong code answers **401**. One line would discard what the server gives and send a visitor to re-read
 * their authenticator app when their password was the problem. L4's enumeration-safety is not in play -
 * the visitor is authenticated and acting on their own account, and learns nothing about anyone else's.
 *
 * **AND THE 401 MUST NOT END THE SESSION.** `DELETE /accounts/me/mfa/totp` carries a credential in its
 * body, so its 401 is a verdict on that credential. Without an entry in `AUTH_FINAL_401_OPERATIONS` the
 * boundary renews, re-sends, takes the second 401 as final and signs the visitor out - telling them their
 * session expired when they mistyped six digits. AC7 asserts the MEMBERSHIP, not merely that the
 * behaviour happened to hold, because the behaviour is also what a renewal that happens to succeed looks
 * like.
 *
 * **NOT THIS TASK'S:** regenerating the recovery codes (T72), the transport helper's copies
 * (`FU-T43-2` - whose own count T70 measured as wrong in both directions), `FU-T70-1`, and T67's `F6`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_FINAL_401_OPERATIONS, createAuthApi } from '../../api/client';
import { createSessionBoundary } from '../../api/sessionBoundary';
import { APP_BASENAME, appRoutes, MFA_PATH } from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases). */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const CLIENT = 'api/client.ts';
const T66_SUITE = 'features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx';
const T67_SUITE = 'features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx';
const T68_SUITE = 'features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx';
const T70_SUITE = 'features/mfa/recoveryCodesRequireAcknowledgement.test.tsx';
const BUDGET = 'auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx';
const TOKEN = 'a-token-this-tab-holds';
const TOTP_PATH = '/accounts/me/mfa/totp';
const PASSWORD = 'the-password-this-account-has';
const CODE = '123456';
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

/**
 * jsdom's `Request` refuses a relative URL, and the generated client builds one. The eleventh copy of
 * this shim and the twelfth of the transport below (`FU-T43-2`, whose own number T70 measured: 22
 * definitions in 20 files, 17 distinct bodies, so they are not "copies" of one helper at all).
 */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { path: string; method: string; body: string };
type Answer = { status: number; body?: string; headers?: Record<string, string> };

/**
 * **THE FIXTURE T71 HAD TO CORRECT BEFORE IT COULD BRANCH ON IT.** Two suites in this package sent
 * `urn:themistra:mfa-already-enrolled`, titled 'MFA already enrolled'. Measured against the running stack
 * on 2026-12-05, `POST /accounts/me/mfa/totp` on a confirmed account sends the `checky.pro/problems/`
 * prefix every other problem-type literal in this tree uses, titled 'MFA is already enrolled'.
 *
 * It was invisible because nothing read the `type` on this path. T71 reads this exact response, so a
 * fixture carrying a string the server never sends would have let the screen branch on it with every test
 * green. AC13 pins the shape in both this file and the two that had it wrong.
 */
const ALREADY_ENROLLED: Answer = {
  status: 409,
  body: JSON.stringify({
    type: 'https://checky.pro/problems/mfa-already-enrolled', title: 'MFA is already enrolled', status: 409,
  }),
  headers: { 'Content-Type': 'application/problem+json' },
};

const PROVISIONED: Answer = {
  status: 201,
  body: JSON.stringify({ provisioningUri: URI }),
  headers: { 'Content-Type': 'application/json' },
};

/** The two rejections, in the shapes the server was measured sending. */
const WRONG_PASSWORD: Answer = {
  status: 400,
  body: JSON.stringify({
    type: 'https://checky.pro/problems/current-password-mismatch',
    title: 'Current password is incorrect', status: 400,
  }),
  headers: { 'Content-Type': 'application/problem+json' },
};
const WRONG_CODE: Answer = {
  status: 401,
  body: JSON.stringify({
    type: 'https://checky.pro/problems/mfa-invalid-code', title: 'TOTP code is invalid', status: 401,
  }),
  headers: { 'Content-Type': 'application/problem+json' },
};

function installTransport(begin: Answer, remove: Answer = { status: 204 }): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    // The body is read HERE rather than asserted from a clone, because a request whose body this suite
    // never reads is a request whose body no case can check.
    const body = request.method === 'DELETE' ? await request.text() : '';
    sent.push({ path, method: request.method, body });
    const answer = request.method === 'DELETE' ? remove : begin;
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent };
}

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

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = undefined;
  router = undefined;
}

const passwordField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[type="password"]');
const codeField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const text = (container: HTMLElement) => container.textContent ?? '';
const removals = (sent: Sent[]) => sent.filter((one) => one.method === 'DELETE');

/** `await`ed, or every arm after the first throws on a detached input (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/**
 * Arrives on an ENROLLED account and **asserts the disable form rendered** before any case reasons about
 * it.
 *
 * Every claim in AC2 and AC6 is negative - no request, nothing stored, nothing left in the DOM - and all
 * of them pass vacuously on a screen that rendered nothing at all. T69's driver proved that a vacuity
 * guard which is not itself guarded cannot be killed behaviourally, so AC12 pins these assertions by
 * source as well as relying on them here.
 */
async function arriveEnrolled(remove: Answer = { status: 204 }): Promise<{
  container: HTMLElement; sent: Sent[];
}> {
  const { sent } = installTransport(ALREADY_ENROLLED, remove);
  const container = await arrive(MFA_PATH);
  await settleUntil(() => passwordField(container) !== null);
  expect(passwordField(container),
    'the password field never rendered, so every claim below would be about an empty screen').not.toBeNull();
  expect(codeField(container),
    'the code field never rendered, so nothing below would be measuring R12 at all').not.toBeNull();
  expect(submitControl(container), 'there is no way to submit, so AC2 would measure nothing').not.toBeNull();
  return { container, sent };
}

/** Fills whichever fields are given and submits. Values are passed as typed, never trimmed here. */
async function submitDisable(
  container: HTMLElement, values: { password?: string; code?: string },
): Promise<void> {
  if (values.password !== undefined) await type(passwordField(container)!, values.password);
  if (values.code !== undefined) await type(codeField(container)!, values.code);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settle();
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  await unmount();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('disableMfaRequiresPasswordAndCode', () => {
  it('FIXTURE: the 409 carries the shape the server was measured sending', () => {
    // A guard on this suite's own premise. Every case below arrives through `ALREADY_ENROLLED`, so if the
    // fixture drifted back to a `type` the server never sends, the screen could branch on that string and
    // this whole file would stay green. The status is what production reads; the document is pinned here
    // so a reader of the fixture is not misinformed about what the server says.
    const problem = JSON.parse(ALREADY_ENROLLED.body!) as { type: string; title: string };
    expect(ALREADY_ENROLLED.status).toBe(409);
    expect(problem.type, 'the fixture sends a problem type the server does not')
      .toBe('https://checky.pro/problems/mfa-already-enrolled');
    expect(problem.title).toBe('MFA is already enrolled');
  });

  // =================================================================================================
  describe('AC1 a 409 means enrolled, and that is the only signal there is', () => {
    it('offers the disable form, with both credentials and the words that explain them', async () => {
      const { container } = await arriveEnrolled();

      expect(text(container), 'the heading still offers to SET UP an app the visitor already has')
        .toContain(en.mfa.disableHeading);
      expect(text(container), 'the heading says both things at once').not.toContain(en.mfa.heading);
      expect(text(container), 'nothing says why a password and a code are being asked for')
        .toContain(en.mfa.disableIntro);
      expect(text(container)).toContain(en.mfa.disablePasswordLabel);
      expect(text(container), 'the code field lost the label it shares with the confirm step')
        .toContain(en.mfa.totpCodeLabel);
      expect(submitControl(container)!.textContent, 'the submit does not name what it does')
        .toBe(en.mfa.disableAction);
    });

    it('shows no setup material, because a 409 carries no provisioning URI', async () => {
      const { container } = await arriveEnrolled();

      // Not merely "the URI is absent": the whole enroll block would render an EMPTY QR and a blank setup
      // link, which looks like a broken screen rather than a management one.
      expect(text(container)).not.toContain(en.mfa.manualEntryHint);
      expect(text(container)).not.toContain(en.mfa.provisioningUriLabel);
      expect(container.querySelector('svg'), 'a QR code rendered for an enrollment that already exists')
        .toBeNull();
    });

    it('still shows the enrollment flow on a 201, which is the other half of the branch', async () => {
      installTransport(PROVISIONED);
      const container = await arrive(MFA_PATH);
      await settleUntil(() => text(container).includes(URI));

      expect(text(container), 'T66 and T67 lost their screen to T71\'s branch').toContain(en.mfa.heading);
      expect(text(container)).toContain(URI);
      expect(passwordField(container), 'an unenrolled visitor is asked for a password to disable nothing')
        .toBeNull();
    });

    it('shows the begin failure on any other answer, which T66 still owns', async () => {
      installTransport({ status: 500 });
      const container = await arrive(MFA_PATH);
      await settleUntil(() => text(container).includes(en.mfa.beginFailureMessage));

      expect(text(container)).toContain(en.mfa.beginFailureMessage);
      expect(passwordField(container), 'a server error was read as "enrolled"').toBeNull();
    });
  });

  // =================================================================================================
  describe('AC2 nothing leaves the browser without both credentials - R12\'s "before"', () => {
    /**
     * **THE CENTRAL CLAIM, AND THE ONLY ONE IN THIS SUITE THAT NEEDS NO SERVER TO BE TRUE.** R12 says
     * "require the current password and a valid TOTP code BEFORE calling the disable operation". The
     * server refuses an incomplete body too, so what is specific to the client is that the call does not
     * happen - no round trip spent, and no server verdict the visitor has to interpret for a mistake the
     * screen could already see.
     */
    it.each([
      ['neither', {}],
      ['only a password', { password: PASSWORD }],
      ['only a code', { code: CODE }],
      ['a password and a whitespace-only code', { password: PASSWORD, code: '   ' }],
      ['a password and a tab-and-newline code', { password: PASSWORD, code: '\t\n ' }],
    ])('sends nothing with %s, and says what is missing', async (_label, values) => {
      const { container, sent } = await arriveEnrolled();
      await submitDisable(container, values);

      expect(removals(sent), 'a request left the browser without both credentials, which is the one '
        + 'thing R12 forbids this client to do').toHaveLength(0);
      expect(region(container)?.textContent, 'nothing told the visitor why nothing happened')
        .toContain(en.mfa.disableIncompleteMessage);
      // AND IT IS NOT REPORTED AS A VERDICT. No request was sent, so no credential was judged; saying
      // "not accepted" would attribute to the server a judgement it never made.
      expect(region(container)?.textContent)
        .not.toContain(en.mfa.disablePasswordRejectedMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.disableCodeRejectedMessage);
    });

    it('keeps the form usable after refusing, because the visitor has to finish it', async () => {
      const { container, sent } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD });

      expect(passwordField(container), 'the form vanished on a local refusal').not.toBeNull();
      expect(passwordField(container)!.value, 'the password the visitor typed was thrown away')
        .toBe(PASSWORD);

      await submitDisable(container, { code: CODE });
      expect(removals(sent), 'completing the form did not send the request').toHaveLength(1);
    });

    /**
     * **A WHITESPACE-ONLY PASSWORD IS SENT, AND THAT IS THE DELIBERATE ASYMMETRY.**
     *
     * The code is trimmed; the password is not. A leading or trailing space can BE part of a password -
     * nothing forbids one and a password manager may hold one - so trimming would send a credential the
     * visitor did not type and then report a rejection they could not account for. The server is the
     * authority on whether a password is right, and this screen does not guess.
     *
     * The code has no such case: `TotpCodeRequest.code` is `@NotBlank`, and T67's confirm step trims for
     * exactly that reason.
     */
    it('sends a whitespace-only password, because only the server can judge a password', async () => {
      const { container, sent } = await arriveEnrolled(WRONG_PASSWORD);
      await submitDisable(container, { password: '   ', code: CODE });

      expect(removals(sent), 'the client trimmed the password and refused locally, which decides a '
        + 'question that is the server\'s').toHaveLength(1);
      expect(JSON.parse(removals(sent)[0]!.body) as { currentPassword: string })
        .toMatchObject({ currentPassword: '   ' });
    });

    it('sends the code trimmed, as the confirm step does', async () => {
      const { container, sent } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: `  ${CODE}  ` });

      expect(JSON.parse(removals(sent)[0]!.body) as { code: string }).toMatchObject({ code: CODE });
    });
  });

  // =================================================================================================
  describe('AC3 one request, carrying exactly the two credentials', () => {
    it('sends one DELETE to the enrollment path with both fields and nothing else', async () => {
      const { container, sent } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });

      expect(removals(sent)).toHaveLength(1);
      expect(removals(sent)[0]!.path).toBe(TOTP_PATH);
      // `toEqual`, not `toMatchObject`: an extra field would be this screen sending something R12 did not
      // ask for, and a partial match is exactly the assertion that would not notice.
      expect(JSON.parse(removals(sent)[0]!.body) as unknown)
        .toEqual({ currentPassword: PASSWORD, code: CODE });
    });

    it('refuses a second submit while the first is in flight', async () => {
      // One request per action, and the reason is sharper here than for confirm: a double submit whose
      // first call succeeds would send the second against an enrollment that no longer exists.
      const { sent } = installTransport(ALREADY_ENROLLED);
      const container = await arrive(MFA_PATH);
      await settleUntil(() => passwordField(container) !== null);
      await type(passwordField(container)!, PASSWORD);
      await type(codeField(container)!, CODE);
      act(() => {
        submitControl(container)!.click();
        submitControl(container)!.click();
      });
      await settle();

      expect(removals(sent), 'a double submit sent two removals for one action').toHaveLength(1);
      // NOT an assertion about the in-flight line here: this transport answers 204 immediately, so by the
      // time the act settles the screen has already moved to 'disabled'. The in-flight state is measured
      // in AC4, against a response that has not arrived.
      expect(text(container)).toContain(en.mfa.disableSuccessMessage);
    });
  });

  // =================================================================================================
  describe('AC4 the 204, announced and then over', () => {
    it('reports success in the live region and stops offering to disable', async () => {
      const { container } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableSuccessMessage));

      // IN THE LIVE REGION, not merely on the screen. The form disappearing is the only other signal, and
      // a visitor who cannot see the screen has no way to notice an absence.
      expect(region(container)?.textContent, 'the outcome rendered somewhere nothing announces it')
        .toContain(en.mfa.disableSuccessMessage);
      expect(passwordField(container), 'the form still offers to disable what is already disabled')
        .toBeNull();
      expect(codeField(container)).toBeNull();
      expect(submitControl(container)).toBeNull();
    });

    it('says what changes next time, not merely that something happened', async () => {
      // The words are the claim: 'Two-factor authentication is off' alone leaves the visitor to work out
      // whether they can still sign in. They can - with their password - and the sentence says so.
      expect(en.mfa.disableSuccessMessage.toLowerCase(), 'the success line does not say it is off')
        .toContain('off');
      expect(en.mfa.disableSuccessMessage.toLowerCase(), 'the success line does not say what happens at '
        + 'the next sign-in, which is the one thing the visitor needs to know next').toContain('password');
    });

    it('reports the request in flight before it settles', async () => {
      // A response that never arrives, so the in-flight state is observable at rest. Without this, the
      // only evidence `disabling` exists is that the catalogue declares it.
      const sent: Sent[] = [];
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        const path = new URL(request.url).pathname;
        if (request.method === 'DELETE') {
          sent.push({ path, method: 'DELETE', body: await request.text() });
          return new Promise<Response>(() => undefined);
        }
        return new Response(ALREADY_ENROLLED.body!, { status: 409, headers: ALREADY_ENROLLED.headers });
      }));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => passwordField(container) !== null);
      await submitDisable(container, { password: PASSWORD, code: CODE });

      expect(sent, 'the request never left, so there is nothing in flight to report').toHaveLength(1);
      expect(region(container)?.textContent, 'the screen says nothing while the request is in flight')
        .toContain(en.mfa.disabling);
      expect(region(container)?.textContent, 'the screen claims an outcome it cannot know yet')
        .not.toContain(en.mfa.disableSuccessMessage);
    });
  });

  // =================================================================================================
  describe('AC5 the two rejections, kept apart because the server keeps them apart', () => {
    it('reports a wrong password on a 400, and says MFA is still on', async () => {
      const { container } = await arriveEnrolled(WRONG_PASSWORD);
      await submitDisable(container, { password: 'not-the-password', code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disablePasswordRejectedMessage));

      expect(region(container)?.textContent).toContain(en.mfa.disablePasswordRejectedMessage);
      expect(region(container)?.textContent, 'a wrong password was reported as a wrong code, which sends '
        + 'the visitor to re-read an app that was never the problem')
        .not.toContain(en.mfa.disableCodeRejectedMessage);
      expect(passwordField(container), 'the form vanished, so the visitor cannot correct it').not.toBeNull();
    });

    it('reports a wrong code on a 401, and does not say the session ended', async () => {
      const { container } = await arriveEnrolled(WRONG_CODE);
      await submitDisable(container, { password: PASSWORD, code: '000000' });
      await settleUntil(() => text(container).includes(en.mfa.disableCodeRejectedMessage));

      expect(region(container)?.textContent).toContain(en.mfa.disableCodeRejectedMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.disablePasswordRejectedMessage);
      // THE 401 IS THE RISK THIS WHOLE TASK CARRIES. The screen must not be on a sign-in route and must
      // not have been replaced by one: a mistyped digit that ends the session is the failure T67's D1
      // exists to prevent, and AC7 pins the declaration that keeps it from happening.
      expect(router!.state.location.pathname, 'a mistyped code navigated the visitor away, which is a '
        + 'session ending in all but name').toBe(`${APP_BASENAME}/${MFA_PATH}`);
      expect(codeField(container), 'the form is gone, so the visitor cannot retype the code').not.toBeNull();
    });

    it.each([
      ['an undeclared status', { status: 500 }],
      ['a 404, which no measurement produced', { status: 404 }],
    ])('reports the unknown arm on %s, claiming only that nothing changed', async (_label, answer) => {
      const { container } = await arriveEnrolled(answer);
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableFailureMessage));

      expect(region(container)?.textContent).toContain(en.mfa.disableFailureMessage);
      // It must not guess which credential was wrong: nothing told it.
      expect(region(container)?.textContent).not.toContain(en.mfa.disablePasswordRejectedMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.disableCodeRejectedMessage);
    });

    it('reports the unknown arm on a transport failure, where no server judged anything', async () => {
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        if (request.method === 'DELETE') throw new TypeError('Failed to fetch');
        return new Response(ALREADY_ENROLLED.body!, { status: 409, headers: ALREADY_ENROLLED.headers });
      }));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => passwordField(container) !== null);
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableFailureMessage));

      expect(region(container)?.textContent).toContain(en.mfa.disableFailureMessage);
      expect(passwordField(container)!.value, 'a failed request threw away what the visitor typed')
        .toBe(PASSWORD);
    });

    it('keeps the fields for a retry, and lets the retry succeed', async () => {
      const { container, sent } = await arriveEnrolled(WRONG_CODE);
      await submitDisable(container, { password: PASSWORD, code: '000000' });
      await settleUntil(() => text(container).includes(en.mfa.disableCodeRejectedMessage));

      // The ref guard must not have latched: a rejected attempt is exactly when a second one is needed.
      await submitDisable(container, { code: CODE });
      expect(removals(sent), 'the form refused a retry after a rejection, which is when a visitor needs '
        + 'one most').toHaveLength(2);
    });
  });

  // =================================================================================================
  describe('AC6 neither credential is kept, anywhere', () => {
    it('writes nothing to storage, and leaves nothing in either store', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const { container } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableSuccessMessage));

      // L16's carve-out is `state`/`nonce`/`code_verifier`/return target and non-sensitive form input, and
      // says "This list is the entire carve-out". A password is in neither bucket and the second excludes
      // it twice over. T69 holds this claim for the recovery codes; this is the same claim for the two
      // credentials R12 asks the visitor to type.
      expect(setItem.mock.calls.map(([key]) => String(key)),
        'something was written to storage during a disable').toEqual([]);
      expect(localStorage.length + sessionStorage.length).toBe(0);
    });

    it('leaves neither value in the DOM once the action has succeeded', async () => {
      const { container } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableSuccessMessage));

      // The form is gone, so a value still held in state would be a password kept for a form nobody can
      // see. Scanned over the whole subtree, including every attribute, not just the text.
      expect(container.innerHTML, 'the password survives in the rendered tree after the action')
        .not.toContain(PASSWORD);
      expect(container.innerHTML, 'the code survives in the rendered tree after the action')
        .not.toContain(CODE);
      // AND WHAT THIS CASE CANNOT SEE, stated rather than implied: the form has unmounted, so both
      // assertions above hold whether or not the state behind it was cleared. `TR-T71-19` SURVIVED
      // against them. The next case is the one that measures the clearing.
      expect(passwordField(container), 'the form is still mounted, so these two claims would be about '
        + 'the live form rather than about what survived it').toBeNull();
    });

    it('clears both values in the success arm, which no behavioural claim above can see', async () => {
      /*
       * **A SOURCE CLAIM, AND THE HONEST REASON IS THAT THERE IS NO OBSERVABLE DIFFERENCE.** After a 204
       * the form is unmounted and `status` is terminal - nothing brings it back - so a password still
       * held in state reaches no DOM, no URL and no store. `TR-T71-19` deletes the two setters and every
       * behavioural case in this file passes.
       *
       * The clearing is still worth doing and worth pinning: it is the difference between a credential
       * living as long as the component and living as long as the request. But a test that claimed to
       * OBSERVE it would be claiming something it cannot, so this one says what it is.
       */
      const code = stripComments(await read(SCREEN));
      const success = code.slice(code.indexOf("if (response.status === 204)"));
      const arm = success.slice(0, success.indexOf('return;'));
      expect(arm, 'the success arm no longer clears the password, so it is held for the life of the '
        + 'component with no form that could ever submit it').toContain("setDisablePassword('')");
      expect(arm, 'the success arm no longer clears the code').toContain("setDisableCode('')");
      // The slice has to be the SUCCESS arm and not the whole file: the setters also appear in the
      // onChange handlers, so a pin over `code` would pass with the success arm empty.
      expect(arm.length, 'the slice found no success arm, so both claims above are about an empty string')
        .toBeGreaterThan(0);
      expect(arm, 'the slice ran past the success arm into the rejection path, where these setters would '
        + 'mean the opposite thing').not.toContain('setDisableRejection');
    });

    it('puts neither value in the URL', async () => {
      const { container } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableSuccessMessage));

      const location = router!.state.location;
      const whole = `${location.pathname}${location.search}${location.hash}`;
      expect(whole, 'a credential reached the URL, where it survives in history and in logs')
        .not.toContain(PASSWORD);
      expect(whole).not.toContain(CODE);
      // AND THE REQUEST ITSELF: a DELETE with a body is unusual enough that a query parameter would be a
      // tempting shape, and it is the one shape that writes a password into every intermediary's logs.
      expect(whole).toBe(`${APP_BASENAME}/${MFA_PATH}`);
    });

    it('names no storage API on the path at all, which the DOM scan cannot see', async () => {
      // A behavioural spy proves what happened on one route through the code. This proves there is no
      // other route: T69's instrument, applied to T71's values.
      const code = stripComments(await read(SCREEN));
      for (const forbidden of [/localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/]) {
        expect(code, 'the screen names a storage API, so some path through it can persist a credential')
          .not.toMatch(forbidden);
      }
    });
  });

  // =================================================================================================
  describe('AC7 a rejected credential is not a lost session', () => {
    it('declares the disable operation final-401, which is the half that lives outside this screen', () => {
      // THE DECLARATION, NOT THE BEHAVIOUR. A case that only watched for a renewal would pass against a
      // boundary that renewed and happened to succeed - and would then be green on exactly the day a
      // visitor gets signed out for a typo.
      expect(AUTH_FINAL_401_OPERATIONS.has(`DELETE ${TOTP_PATH}`),
        'the disable operation is not declared final, so a wrong code renews the session and then ends '
        + 'it - telling the visitor their session expired when they mistyped six digits').toBe(true);
    });

    it('does not renew on a 401 that carries no challenge, which is the measured shape', async () => {
      /*
       * The boundary is the REAL `createSessionBoundary`; only the token source is a stub, so what is
       * measured is the production decision rather than a copy of it. T67 built this shape for its own
       * operation; this is the second operation to need it and the first non-POST.
       *
       * The 401 carries NO `WWW-Authenticate`, because that is what the server was measured sending for a
       * wrong code: `problem+json`, `mfa-invalid-code`, no challenge.
       */
      const renew = vi.fn(async () => 'a-fresh-token');
      const boundary = createSessionBoundary({ current: () => TOKEN, renew }, () => undefined);
      vi.stubGlobal('fetch', vi.fn(async () => new Response(WRONG_CODE.body!, {
        status: 401, headers: WRONG_CODE.headers,
      })));

      await createAuthApi(boundary).DELETE(TOTP_PATH, {
        body: { currentPassword: PASSWORD, code: CODE }, parseAs: 'stream',
      });

      expect(renew, 'the declared operation renewed anyway, so a wrong code is about to end the session')
        .not.toHaveBeenCalled();
    });

    it('DOES renew when the same 401 carries a challenge, which is the other half of isFinal401', async () => {
      /*
       * **BOTH HALVES, OR THE DECLARATION ABOVE WOULD BE TOO STRONG.** `isFinal401` is membership AND the
       * absence of `WWW-Authenticate`. A malformed or expired bearer on this very path answers 401 WITH
       * `Bearer error="invalid_token"` and an empty body - measured on the running stack - and that 401
       * really does mean the session is over, so it must still renew.
       *
       * Without this case, declaring an operation final would silently disable renewal for it entirely,
       * and a visitor whose token expired mid-form would be told their code was wrong, forever. That is
       * the exact failure T67's D1 was chosen over an operation-keyed rule to avoid.
       */
      const renew = vi.fn(async () => 'a-fresh-token');
      const boundary = createSessionBoundary({ current: () => TOKEN, renew }, () => undefined);
      vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {
        status: 401,
        headers: { 'WWW-Authenticate': 'Bearer error="invalid_token"' },
      })));

      await createAuthApi(boundary).DELETE(TOTP_PATH, {
        body: { currentPassword: PASSWORD, code: CODE }, parseAs: 'stream',
      });

      expect(renew, 'a token-rejection 401 on this path stopped renewing, so an expired token now looks '
        + 'like a wrong code and the visitor can never recover').toHaveBeenCalledTimes(1);
    });
  });

  // =================================================================================================
  describe('AC8 the keyboard, and whose position the focus is', () => {
    it('moves focus to the heading when the screen becomes a disable screen', async () => {
      const { container } = await arriveEnrolled();

      // The screen became a DIFFERENT screen under the visitor - they asked for MFA settings and were
      // given a form that turns it off - so the heading is what orients them. T67 settled this for
      // 'confirmed'; the same reason applies to a view switch the visitor did not initiate.
      expect(document.activeElement, 'focus was left wherever the previous view had it')
        .toBe(container.querySelector('h1'));
    });

    it.each([
      ['a wrong password', WRONG_PASSWORD, 'password' as const],
      ['a wrong code', WRONG_CODE, 'code' as const],
    ])('focuses the field that was refused on %s, not the heading', async (_label, answer, which) => {
      /*
       * T67's rule, applied to a form with two fields: "the form stays mounted so the visitor can retry,
       * and moving focus to the heading would take it off the field they are about to correct." With two
       * credentials, the rule only means something if focus lands on the one the SERVER refused.
       */
      const { container } = await arriveEnrolled(answer);
      await submitDisable(container, { password: 'whatever', code: '000000' });
      await settleUntil(() => text(container).includes(
        which === 'password' ? en.mfa.disablePasswordRejectedMessage : en.mfa.disableCodeRejectedMessage));

      const expected = which === 'password' ? passwordField(container) : codeField(container);
      expect(document.activeElement, `focus is not on the ${which} field the server refused`)
        .toBe(expected);
    });

    it('focuses the password field when the form was incomplete, where the visitor starts', async () => {
      const { container } = await arriveEnrolled();
      await submitDisable(container, {});

      expect(document.activeElement, 'a local refusal left focus nowhere useful')
        .toBe(passwordField(container));
    });

    it('marks the refused field invalid, and only that one', async () => {
      const { container } = await arriveEnrolled(WRONG_CODE);
      await submitDisable(container, { password: PASSWORD, code: '000000' });
      await settleUntil(() => text(container).includes(en.mfa.disableCodeRejectedMessage));

      expect(codeField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(passwordField(container)!.getAttribute('aria-invalid'),
        'the password is marked invalid although the server accepted it').not.toBe('true');
      // AND BOTH POINT AT THE ONE EXPLANATION, so a field reached by rotor carries its reason with it.
      expect(codeField(container)!.getAttribute('aria-describedby')).toBe('mfa-disable-failure');
      expect(container.querySelector('#mfa-disable-failure')?.textContent)
        .toBe(en.mfa.disableCodeRejectedMessage);
    });

    it('is operable from the keyboard alone: both fields and the submit are reachable', async () => {
      const { container } = await arriveEnrolled();

      /*
       * **`not.toBe('-1')` WAS THE WEAK HALF, AND THE MEASUREMENT SAYS WHY.** A fresh `<input>` returns
       * `null` for `getAttribute('tabindex')` - measured, not assumed - and the design system sets the
       * attribute on none of these three. So the old assertion compared against a value that is never
       * present: it read like a check on the tab order and was satisfied by the attribute's absence
       * whatever the implementation did. The T70 lesson in a new disguise.
       *
       * Stated as the fact instead: the attribute is ABSENT, which is what puts these controls in the
       * natural tab order. A mutant that sets it to '0' now fails here too, and that is deliberate -
       * an explicit tabindex on a form control is a thing somebody should have to justify.
       */
      for (const control of [passwordField(container)!, codeField(container)!, submitControl(container)!]) {
        expect(control.getAttribute('tabindex'),
          'a control carries an explicit tabindex, so its place in the tab order is no longer the '
          + 'document order the design system gives it').toBeNull();
        control.focus();
        expect(document.activeElement, 'a control cannot be focused').toBe(control);
      }
    });
  });

  // =================================================================================================
  describe('AC9/AC10 the words are the catalogue\'s, and the screen is where it was', () => {
    it('renders no sentence the catalogue does not declare', async () => {
      const code = stripComments(await read(SCREEN));
      const keys = [...code.matchAll(/t\('mfa\.([A-Za-z]+)'\)/g)].map((match) => match[1]!);
      const declared = new Set(Object.keys(en.mfa));
      for (const key of keys) {
        expect(declared.has(key), `the screen reads mfa.${key}, which the catalogue does not declare`)
          .toBe(true);
      }
      // THE TEN T71 ADDED ARE ALL USED, in both directions: a declared key nothing renders is a sentence
      // nobody will ever read, and the catalogue is where that rots unnoticed.
      for (const key of ['disableHeading', 'disableIntro', 'disablePasswordLabel', 'disableAction',
        'disabling', 'disableSuccessMessage', 'disableIncompleteMessage',
        'disablePasswordRejectedMessage', 'disableCodeRejectedMessage', 'disableFailureMessage']) {
        expect(keys, `mfa.${key} is declared but the screen never renders it`).toContain(key);
      }
    });

    it('spells no user-facing sentence in the screen itself', async () => {
      const code = stripComments(await read(SCREEN));
      // Three or more words in a quoted string is the shape of a sentence. Rule 3 keeps copy in the
      // catalogue; this is the screen's half of it.
      expect(code, 'the screen carries copy of its own, which no translation will ever reach')
        .not.toMatch(/'[A-Z][a-z]+ [a-z]+ [a-z]+/);
    });

    it('adds no route: the disable surface is the MFA route it was already on', async () => {
      const { container } = await arriveEnrolled();
      await submitDisable(container, { password: PASSWORD, code: CODE });
      await settleUntil(() => text(container).includes(en.mfa.disableSuccessMessage));

      // L14 lists the authenticated route set verbatim in design.md 4c and a new path needs an ADR. The
      // whole flow - offer, submit, succeed - happens at one location.
      expect(router!.state.location.pathname).toBe(`${APP_BASENAME}/${MFA_PATH}`);
      const routes = await read('app/routes.tsx');
      expect(stripComments(routes), 'a disable route was added, which L14 requires an ADR for')
        .not.toMatch(/'disable|\/disable/);
    });

    it('calls the operation through the generated client, never a hand-written fetch', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code, 'the screen calls fetch itself, which L6 forbids and the lint gate catches')
        .not.toMatch(/\bfetch\s*\(/);
      expect(code, 'the disable call does not go through the generated client').toMatch(
        /\.DELETE\('\/accounts\/me\/mfa\/totp'/);
    });
  });

  // =================================================================================================
  describe('AC11 the predecessors stop forbidding what T71 was built to do', () => {
    /**
     * **T70 BUILT THIS MECHANISM FOR THIS EXACT MOMENT, AND THIS IS THE CASE THAT USES IT.**
     *
     * Three MFA suites scan `MfaEnrollmentScreen.tsx` with three different needle lists, so the effective
     * rule is their UNION - which `recoveryCodesRequireAcknowledgement`'s AC12 states in one place. T71's
     * row forbade `disable`, `currentPassword` and `PasswordField`, because R12 arriving early would have
     * been the tell. R12 has now arrived on purpose, so the row is GONE rather than emptied: the pin in
     * AC12 reads each predecessor's list and demands the union contain it, and an empty row would quietly
     * permit the three words everywhere while still reading like a rule.
     */
    it('no predecessor still forbids the three words R12 requires', async () => {
      for (const suite of [T66_SUITE, T67_SUITE, T68_SUITE]) {
        const code = stripComments(await read(suite));
        // THE READ IS PROBED FIRST. Nine `.not.toContain` assertions over an empty string all pass, so
        // without this the case would be green against a path that no longer resolves - and the three
        // needles are the only thing standing between this task and a sibling suite that contradicts it.
        expect(code, `${suite} read as nothing, so the nine claims below would assert over an empty `
          + 'string').toContain('MfaEnrollmentScreen.tsx');
        for (const needle of ['/\\bdisable\\b/i', '/currentPassword/', '/PasswordField/']) {
          expect(code, `${suite} still forbids ${needle} on the screen, which now has to contain it - so `
            + 'this suite and the implementation cannot both be right').not.toContain(needle);
        }
      }
    });

    it('T70\'s union no longer names T71, and still names T72', async () => {
      const code = stripComments(await read(T70_SUITE));
      expect(code, 'T70 still lists T71 as unbuilt, so the union forbids what R12 requires')
        .not.toContain('disableMfaRequiresPasswordAndCode');
      expect(code, 'T72 fell out of the union along with T71, so nothing guards the regenerate endpoint')
        .toContain('regenerateRecoveryCodesShowsOnce');
    });

    it('the predecessors still forbid T72, which is what the union is for', async () => {
      /*
       * BOTH DIRECTIONS - and the first version of this case was too weak to be worth having.
       *
       * It counted the suites still carrying the needle and asserted `toBeGreaterThan(0)`. `TR-T71-38`
       * removes it from TWO of the three, which leaves the count at 1 and the case green; the row was
       * killed by T70's union pin instead, from OUTSIDE this suite. One suite out of three is not a rule,
       * and a threshold of zero-or-more is the `per-case-audit-beats-kill-count` mistake in one line.
       *
       * Each of the three is now named, because each of the three really does carry it - measured, twice
       * per file.
       */
      /*
       * **TASK 72 SHIPPED, SO THIS CASE ASSERTS THE OPPOSITE - and the inversion is the point rather
       * than a concession.** It required all three predecessors to forbid `/regenerate/i`, measured
       * twice per file, because R13 arriving unannounced on this screen was the thing to catch. R13 has
       * now arrived on purpose, so the needle would be refusing the specification - the same move T71
       * made for its own three needles one task earlier, and the reason T70 built the union table.
       *
       * The "both directions" discipline survives the inversion: all three are still named individually,
       * so a needle surviving in one list of three fails here rather than passing on a count.
       */
      for (const suite of [T66_SUITE, T67_SUITE, T68_SUITE]) {
        const source = stripComments(await read(suite));
        expect(source, `${suite} still forbids T72's word, which is now built - the union is what holds, `
          + 'so one list of three keeping it narrows nothing').not.toContain('/regenerate/i,');
        /*
         * AND THE REPLACEMENT CLAIM IS REQUIRED, because a scan that drops its needles and takes on
         * nothing permits everything while still reading like a rule. T70's union pin states this for
         * the three together; this asserts each one carries its own half.
         */
        expect(source, `${suite} dropped T72's needle without taking on the positive claim that `
          + 'replaces it').toContain("'/accounts/me/mfa/recovery-codes',");
      }
    });

    it('the screen reaches T72 exactly as far as T72 goes, and no further', async () => {
      const code = stripComments(await read(SCREEN));
      /*
       * **INVERTED WITH THE CASE ABOVE.** This asserted the screen named neither the endpoint nor the
       * action. Both are now here by design, so what is still checkable - and still worth checking from
       * THIS suite, because the disable form shares one `<Form>` with the regenerate form - is that T72
       * reached this screen once rather than leaking into the disable path.
       */
      expect(code.match(/mfa\/recovery-codes/g) ?? [], 'the recovery-codes endpoint is named more than '
        + 'once').toHaveLength(1);
      expect(code, 'the disable call no longer goes to the begin path, so T72 has moved it')
        .toMatch(/\.DELETE\('\/accounts\/me\/mfa\/totp'/);
      // THE DISABLE CREDENTIALS ARE NOT THE REGENERATE CREDENTIALS. One `<Form>` holds both pairs, so a
      // shared state would make a refused regeneration pre-fill the disable form with a password the
      // visitor typed for a different purpose - and T71's own clearing pin would be measuring the wrong
      // field.
      expect(code, 'the regenerate form reuses the disable credential state')
        .toMatch(/const \[regeneratePassword, setRegeneratePassword\] = useState\(''\);/);
      expect(code, 'the disable call sends a credential the regenerate form owns')
        .not.toMatch(/\.DELETE\([\s\S]{0,260}regeneratePassword/);
    });
  });

  // =================================================================================================
  describe('AC12/AC13 what is written down, and what it is written down against', () => {
    it('quotes R12 and records what the client cannot know', async () => {
      const header = (await read(`features/mfa/${'disableMfaRequiresPasswordAndCode'}.test.tsx`))
        .slice(0, (await read('features/mfa/disableMfaRequiresPasswordAndCode.test.tsx')).indexOf('*/'));
      // Flattened before matching: a pin that matches across a comment's line wrapping asserts where the
      // PROSE breaks, which is T69's lesson about `.slice(0, 6000)` anchors.
      const flat = header.replace(/\n\s*\*/g, ' ').replace(/\s+/g, ' ');

      expect(flat, 'the requirement is not quoted, so a reader cannot check the suite against it')
        .toContain('before calling the disable operation');
      expect(flat, 'the header does not say that enrollment is unobservable, which is the one thing a '
        + 'reader would otherwise assume this suite proves').toMatch(/only signal this client has/);
      expect(flat, 'the header does not record that the 401 must not end the session')
        .toMatch(/verdict on that credential/);
      expect(flat, 'the header does not say why the two rejection lines are separate, which looks like a '
        + 'contradiction of the confirm step until it is explained').toMatch(/one line for four failures/i);
    });

    it('pins the corrected problem shape in the two suites that had it wrong', async () => {
      // THE FIXTURE CORRECTION IS A CLAIM, SO IT IS ASSERTED. Without this, a future copy-paste restores
      // `urn:themistra:` and nothing fails - which is exactly how it survived two tasks.
      // **STRIPPED, OR THE NOTE EXPLAINING THE CORRECTION SATISFIES THE SCAN.** Both suites now carry a
      // comment quoting the wrong value, which is the right thing for a reader and the wrong thing for a
      // needle - T56's three cases, met again in the pin written to prevent the drift.
      for (const suite of [T68_SUITE, T70_SUITE]) {
        const code = stripComments(await read(suite));
        expect(code, `${suite} still sends a problem type the server has never sent`)
          .not.toContain('urn:themistra:mfa-already-enrolled');
        expect(code, `${suite} no longer carries the measured problem type at all`)
          .toContain('problems/mfa-already-enrolled');
      }
    });

    it('pins the driver\'s own guards, which no mutant can kill behaviourally', async () => {
      // T69's lesson: a vacuity guard that is not itself guarded cannot be killed by a behavioural
      // mutation, because removing it makes other cases pass rather than fail.
      const self = await read('features/mfa/disableMfaRequiresPasswordAndCode.test.tsx');
      const driver = self.slice(self.indexOf('async function arriveEnrolled'));
      // Anchored on the NEXT declaration, not on the first `\n}`: this function's return type annotation
      // closes with a brace of its own, so the obvious slice cut the body off before a single assertion.
      const body = driver.slice(0, driver.indexOf('/** Fills whichever fields'));
      expect(body, 'the driver is no longer followed by the submit helper, so this slice is guessing')
        .not.toBe('');
      expect(body, 'the driver stopped checking that the password field rendered')
        .toContain('expect(passwordField(container)');
      expect(body, 'the driver stopped checking that the code field rendered')
        .toContain('expect(codeField(container)');
      expect(body, 'the driver stopped checking that there is a way to submit')
        .toContain('expect(submitControl(container)');
    });
  });

  // =================================================================================================
  describe('AC14 one form, because the credential budget counts spellings', () => {
    it('spells `<Form>` exactly once in the screen', async () => {
      /*
       * **A SOURCE CLAIM, NOT A RENDER CLAIM.** `loginChallengeRunsInsideSasFlow…` budgets
       * credential-shaped hits per file with a case-insensitive `/<\s*form\b/`, and permits this file
       * exactly ONE. Two conditionally-rendered forms would still read as two, so the enroll and disable
       * fields are children of one `<Form>` whose `onSubmit` switches.
       */
      const code = stripComments(await read(SCREEN));
      expect(code.match(/<\s*Form\b/g) ?? [], 'a second <Form> spelling appeared, which the L2 credential '
        + 'budget counts as a second credential-collecting form on this screen').toHaveLength(1);
      expect(code, 'the single form no longer switches its submit, so one of the two steps cannot submit')
        .toMatch(/<Form onSubmit=\{[^}]*\?[^}]*:[^}]*\}>/);
    });

    it('is still permitted exactly one form in the budget that counts them', async () => {
      // BOTH SIDES. The count above is this screen's; this is the table's, and a mismatch in either
      // direction means the gate and the screen disagree about what is allowed.
      const budget = await read(BUDGET);
      const row = budget.slice(budget.indexOf("file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element'"));
      expect(row, 'the MfaEnrollmentScreen form row is gone from the credential budget').not.toBe('');
      expect(row.slice(0, row.indexOf('why:')), 'the budget now permits more than one form on this screen')
        .toMatch(/count: 1,/);
    });

    it('states why this form is permitted, and no longer states it falsely', async () => {
      /*
       * **THE PHASE 8 CONCERN, AND IT WAS OLDER THAN THE REVIEW THOUGHT.** That table's header said the
       * SPA "collects a password exactly once, to create an account, and never to authenticate one".
       * R12 makes it false - and R16's change-password form had already made it false at task 55, while a
       * row in the same table, two screens below, said so in its own words.
       *
       * The counts were right the whole time. The sentence explaining them was not, and NOTHING COULD
       * FAIL because of it: a reason has no behaviour. That is the shape this project has been bitten by
       * before - a record case exempted as unreachable, hiding a stale header for a task - so the reason
       * is pinned here, where a future task that adds a third re-authentication has to come and say so.
       */
      /*
       * **NOT STRIPPED, AND THE FIRST DRAFT OF THIS CASE WAS - WHICH MADE IT INCAPABLE.**
       *
       * `stripComments` exists because a scan asserting what code DOES must not be satisfied by the
       * comment explaining it (T56's three cases). This case asserts the opposite kind of thing: what the
       * DOCUMENTATION says. The sentence it guards lives in a block-comment header, so stripping removed
       * the very text under examination and left three assertions over a string the header was gone from.
       * (A JSDoc opener cannot be quoted here: its closing delimiter would end this comment.)
       *
       * `TR-T71-53` restores the false sentence and SURVIVED against the stripped version. The pin written
       * to stop a reason going stale was itself a claim with no behaviour behind it - the exact defect it
       * was written about, one level up.
       *
       * The two `toContain` lines were passing for a second wrong reason: `R12` and `R16` also appear in
       * the rows' `why` STRINGS, which survive stripping, so they said nothing about the header at all.
       * They are now scoped to the header.
       */
      const whole = await read(BUDGET);
      const header = whole.slice(0, whole.indexOf('const PERMITTED_CREDENTIAL_HITS'));
      expect(header, 'the slice found no header, so every claim below is about an empty string')
        .toContain('AND L2 IS NOT RELAXED BY ANY ROW HERE');
      expect(header, 'the false sentence is back: this SPA collects a password three ways, and two of '
        + 'them re-authenticate an account that is already signed in')
        .not.toMatch(/exactly once, to create an account/);
      expect(header, 'the header no longer names R12 as a re-authentication, so T71 reads as a login')
        .toContain('R12');
      expect(header, 'the header no longer names R16, which is the row that falsified the old sentence '
        + 'first').toContain('R16');
      const budget = stripComments(whole);

      /*
       * ANCHORED ON THE PAIR, because the file name alone is AMBIGUOUS: that suite holds two tables and
       * this screen has a row in both - a credential-hit row and a copy-budget row. The first draft of
       * this case sliced from the file name and landed in the copy table, where it asserted the absence
       * of 'R12' in a row about the word "mfa" and failed for a reason that had nothing to do with the
       * claim. The `what` line is what makes it the credential row.
       */
      const row = budget.slice(budget.indexOf(
        "file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element'"));
      const why = row.slice(0, row.indexOf('},'));
      expect(why, 'the credential row for this screen is gone, so the slice is asserting over nothing')
        .toContain('a form element');
      expect(why, 'the row for this screen credits only task 67, so the form reads as a confirm step '
        + 'that somehow also collects a password').toContain('R12');
      expect(why, 'the row stopped naming R11 clause 2, which is the OTHER requirement this one form '
        + 'serves').toContain('R11 clause 2');
    });

    it('renders no element of its own: every control comes from the design system', async () => {
      const code = stripComments(await read(SCREEN));
      // The layer's rule, and T71's two fields are the test of it: a bare <input type="password"> would
      // be the easiest thing in the world to write here, and it would also be the one spelling that puts
      // a password input into this file for the L2 scan to find.
      expect(code, 'the screen renders a bare input, which puts a credential element in a feature file')
        .not.toMatch(/<input\b/);
      expect(code, 'the password field is not the primitive').toMatch(/<PasswordField\b/);
      expect(code, 'the code field is not the primitive').toMatch(/<TotpCodeField\b/);
    });
  });
});
