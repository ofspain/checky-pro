/**
 * TASK 72 — `regenerateRecoveryCodesShowsOnce`. R13: "the account owner can regenerate their recovery
 * codes, and the new set is shown exactly once, as in R11."
 *
 * **WHAT MAKES R13 DIFFERENT FROM R11, AND IT IS NOT THE DISPLAY.** T68 built the one-time display, T70
 * built the acknowledgement gate and the copy control, and R13 reuses all of it. What R13 adds is a
 * SECOND set arriving over a first — so the things this suite is really about are the ones no predecessor
 * could have: that the old ten stop being rendered, that the gate and the copy outcome re-arm for codes
 * the visitor has not seen, and that a second request cannot mint a third set while the second is on
 * screen being copied down.
 *
 * **MEASURED AGAINST THE RUNNING STACK on 2026-12-07**, with a freshly enrolled account created by
 * `infra/local/bin/dev-account`. Every fixture below is one of these, and the credentials themselves were
 * never echoed:
 *
 * | request | answer |
 * |---|---|
 * | right password + live code | `200`, `{ recoveryCodes: [ten strings of 43 characters] }`, keys `['recoveryCodes']` |
 * | the same again | `200`, and the two sets overlapped in **0 of 10** codes |
 * | wrong password | `400` `…/problems/current-password-mismatch` |
 * | wrong code | `401` `…/problems/mfa-invalid-code` |
 * | missing or whitespace-only code | `400` `…/problems/validation-error` |
 * | not enrolled, right password | `404` `…/problems/mfa-not-enrolled` |
 * | not enrolled, wrong password | `400` `…/problems/current-password-mismatch` |
 * | any failure | NO `www-authenticate` header |
 *
 * **THE 400 IS AMBIGUOUS, AND THAT IS WHY THIS SCREEN READS A PROBLEM TYPE WHERE T71 READ A STATUS.** A
 * wrong password and a blank code both answer 400. T71's disable path has no such collision, so it maps
 * the status and is right to; here mapping the status alone would tell a visitor their password was wrong
 * in the one case where the server never looked at it. AC8 holds both 400s apart.
 *
 * **WHY `'regenerated'` IS A STATUS OF ITS OWN (the frozen brief's D1, overruling Phase 3 §3.3).** Phase 3
 * proposed reusing `'confirmed'`. Reusing it would have announced `mfa.confirmSuccessMessage` — "Your
 * authenticator app is set up" — and headed the screen `mfa.heading` — "Set up an authenticator app" —
 * after a regeneration, when nothing was set up and the app has been set up for some time. Twelve
 * assertions in three predecessor suites reference that copy, so a dozen enrollment claims would have
 * begun passing for a regeneration path. **AC15 exists to catch exactly that mistake**, and it is the one
 * AC here that would fail against the design this task was handed.
 *
 * **THE SHIM AND THE TRANSPORT ARE THE TWELFTH AND THIRTEENTH COPIES** (`FU-T43-2`, still open, not T72's
 * to fix). The transport dispatches on PATH rather than method, which earlier copies could do, because
 * begin and regenerate are both `POST`.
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
/**
 * Every `for (const forbidden of [...])` list, read to the `]) {` that closes the loop header - never to
 * the first `]`, which a list of regexes spells inside its members (`TR-T72-70`). Anchored to the start
 * of a line because T70 spells the loop header inside a STRING, as the anchor of its own scan.
 */
const needleLists = (code: string) =>
  [...code.matchAll(/^\s*for \(const forbidden of (\[[\s\S]*?\])(?:\s*as RegExp\[\])?\)\s*\{/gm)].map((m) => m[1]!);

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const CLIENT = 'api/client.ts';
const CATALOGUE = 'i18n/catalogue.ts';
const ROUTES = 'app/routes.tsx';
const T66_SUITE = 'features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx';
const T67_SUITE = 'features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx';
const T68_SUITE = 'features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx';
const T70_SUITE = 'features/mfa/recoveryCodesRequireAcknowledgement.test.tsx';
const T71_SUITE = 'features/mfa/disableMfaRequiresPasswordAndCode.test.tsx';
const BUDGET = 'auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx';

const TOKEN = 'a-token-this-tab-holds';
const TOTP_PATH = '/accounts/me/mfa/totp';
const CODES_PATH = '/accounts/me/mfa/recovery-codes';
const PASSWORD = 'the-password-this-account-has';
const CODE = '123456';

/**
 * **DISJOINT ON PURPOSE, AND THAT IS WHAT MAKES AC5 MEASURABLE.** Measured: two successive regenerations
 * on the real server shared 0 of 10 codes. If the two fixtures shared even one string, "no old code is
 * rendered" could pass while the old array was still on screen — the shared string would be found and
 * attributed to the new set. The lengths match the measurement (43 characters) because a fixture that
 * cannot be told from the real thing is the only kind worth asserting against.
 */
const FIRST_CODES = Array.from({ length: 10 }, (_, i) => `first-${i}-${'a'.repeat(36 - String(i).length)}`);
const SECOND_CODES = Array.from({ length: 10 }, (_, i) => `second-${i}-${'b'.repeat(35 - String(i).length)}`);

type Sent = { path: string; method: string; body: string };
type Answer = { status: number; body?: string; headers?: Record<string, string> };

const problem = (status: number, type: string, title: string): Answer => ({
  status,
  body: JSON.stringify({ type: `https://checky.pro/problems/${type}`, title, status }),
  headers: { 'Content-Type': 'application/problem+json' },
});

const ALREADY_ENROLLED = problem(409, 'mfa-already-enrolled', 'MFA is already enrolled');
const WRONG_PASSWORD = problem(400, 'current-password-mismatch', 'Current password is incorrect');
const BLANK_CODE = problem(400, 'validation-error', 'code must not be blank');
const WRONG_CODE = problem(401, 'mfa-invalid-code', 'TOTP code is invalid');
const NOT_ENROLLED = problem(404, 'mfa-not-enrolled', 'MFA is not enrolled');
const codesReply = (codes: readonly string[]): Answer => ({
  status: 200,
  body: JSON.stringify({ recoveryCodes: codes }),
  headers: { 'Content-Type': 'application/json' },
});

/**
 * `openapi-fetch` builds a `Request` with a relative URL, which Node's constructor rejects. Every suite in
 * this feature installs the same shim; `FU-T43-2` tracks the duplication.
 */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/**
 * Dispatches on PATH, not method: begin and regenerate are both `POST`, so a method switch would answer
 * the regenerate call with the 409 and every case below would be measuring the probe.
 */
function installTransport(
  regenerate: Answer | Answer[] | 'rejects', hold?: Promise<void>,
): { sent: Sent[] } {
  const sent: Sent[] = [];
  const queue = Array.isArray(regenerate) ? [...regenerate] : regenerate;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    // Read HERE rather than from a clone: a body this suite never reads is a body no case can check.
    const body = path === CODES_PATH ? await request.text() : '';
    sent.push({ path, method: request.method, body });
    if (path !== CODES_PATH) {
      return new Response(ALREADY_ENROLLED.body, {
        status: ALREADY_ENROLLED.status, headers: ALREADY_ENROLLED.headers,
      });
    }
    // THE HOLD IS HERE RATHER THAN IN A WRAPPER AROUND `fetch`. L6 restricts `globalThis.fetch`, and a
    // case that reaches for it to delay a reply trips the lint gate that exists to stop hand-written
    // backend calls - so the delay belongs to the transport this suite already owns.
    if (hold) await hold;
    if (queue === 'rejects') throw new TypeError('Failed to fetch');
    const answer = Array.isArray(queue) ? queue.shift() ?? { status: 500 } : queue;
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent };
}

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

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

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const passwordField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[type="password"]');
const codeField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const affordance = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLButtonElement>('button[type="button"]')]
    .find((button) => button.textContent === en.mfa.regenerateAction);
const heading = (container: HTMLElement) => container.querySelector('h1');
const box = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="checkbox"]');
const copyControl = (container: HTMLElement) =>
  [...container.querySelectorAll('button')]
    .find((button) => button.textContent === en.mfa.recoveryCodesCopyAction);
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[role="status"]') ?? container.querySelector('[aria-live]');

function installClipboard(): ReturnType<typeof vi.fn> {
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
}

/**
 * **THE DRIVER ASSERTS WHAT IT REACHED BEFORE ANY CASE CLAIMS ANYTHING ABOUT IT.** A negative assertion
 * over a screen that never rendered passes for the wrong reason; this is the lesson `TR-T71-41` was built
 * to keep, and the same canary applies here.
 */
async function arriveEnrolled(regenerate: Answer | Answer[] | 'rejects' = codesReply(SECOND_CODES)): Promise<{
  container: HTMLElement; sent: Sent[];
}> {
  const { sent } = installTransport(regenerate);
  const container = await arrive(MFA_PATH);
  await settleUntil(() => affordance(container) !== undefined);
  expect(affordance(container),
    'the regenerate affordance never rendered, so every claim below would be about a screen that does '
    + 'not offer the action this task exists to add').not.toBeUndefined();
  return { container, sent };
}

/** Opens the regenerate form from the enrolled view, asserting both fields arrived. */
async function openRegenerateForm(container: HTMLElement): Promise<void> {
  await act(async () => {
    affordance(container)!.click();
  });
  await settle();
  expect(passwordField(container),
    'the regenerate form has no password field, so AC2 would measure nothing').not.toBeNull();
  expect(codeField(container),
    'the regenerate form has no code field, so AC2 would measure nothing').not.toBeNull();
  expect(submitControl(container),
    'there is no way to submit the regenerate form').not.toBeNull();
}

async function submitRegenerate(
  container: HTMLElement, values: { password?: string; code?: string },
): Promise<void> {
  if (values.password !== undefined) await type(passwordField(container)!, values.password);
  if (values.code !== undefined) await type(codeField(container)!, values.code);
  await act(async () => {
    submitControl(container)!.click();
  });
  /*
   * **SETTLED UNTIL THE IN-FLIGHT LINE IS GONE, NOT A FIXED NUMBER OF TICKS.** `settle()` flushes two
   * microtasks, which was enough for every earlier call in this feature. This handler reads TWO bodies -
   * the 200's codes and the 400's problem type - so the failure arms resolve a tick later than the
   * success arm, and four cases read `mfa.regenerating` and reported the outcome missing. A fixed depth
   * makes a case's verdict depend on how many `await`s the implementation happens to have.
   */
  await settleUntil(() => !(liveRegion(container)?.textContent ?? '').includes(en.mfa.regenerating));
}

/** Arrives enrolled, opens the form and submits good credentials. The happy path, in one call. */
async function regenerate(regenerateAnswer: Answer | Answer[] | 'rejects' = codesReply(SECOND_CODES)): Promise<{
  container: HTMLElement; sent: Sent[];
}> {
  const { container, sent } = await arriveEnrolled(regenerateAnswer);
  await openRegenerateForm(container);
  await submitRegenerate(container, { password: PASSWORD, code: CODE });
  return { container, sent };
}

const requestsTo = (sent: Sent[], path: string) => sent.filter((call) => call.path === path);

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

describe('regenerateRecoveryCodesShowsOnce', () => {
  // =================================================================================================
  describe('the fixtures are the shapes the server really sends', () => {
    it('pins every measured problem type and the disjointness the replacement claim rests on', () => {
      // MEASURED, not assumed. A fixture asserting a shape the server never sends is a case that passes
      // for a reason the production path will never meet - T71 found two such fixtures in T68 and T70.
      for (const [answer, status, type] of [
        [ALREADY_ENROLLED, 409, 'mfa-already-enrolled'],
        [WRONG_PASSWORD, 400, 'current-password-mismatch'],
        [BLANK_CODE, 400, 'validation-error'],
        [WRONG_CODE, 401, 'mfa-invalid-code'],
        [NOT_ENROLLED, 404, 'mfa-not-enrolled'],
      ] as const) {
        expect(answer.status, `the ${type} fixture no longer carries its measured status`).toBe(status);
        expect(JSON.parse(answer.body!).type, `the ${type} fixture's problem type drifted`)
          .toBe(`https://checky.pro/problems/${type}`);
      }
      // THE TWO 400s SHARE A STATUS AND DIFFER ONLY BY TYPE. This is the measurement AC8 turns on.
      expect(WRONG_PASSWORD.status, 'the two 400 fixtures no longer collide, so AC8 measures nothing')
        .toBe(BLANK_CODE.status);
      expect(JSON.parse(WRONG_PASSWORD.body!).type).not.toBe(JSON.parse(BLANK_CODE.body!).type);
      // AND NO FAILURE CARRIES A CHALLENGE HEADER, which is the half of `isFinal401` AC9 relies on.
      for (const answer of [WRONG_PASSWORD, BLANK_CODE, WRONG_CODE, NOT_ENROLLED]) {
        expect(Object.keys(answer.headers ?? {}).map((name) => name.toLowerCase()))
          .not.toContain('www-authenticate');
      }
      // THE FIXTURES ARE DISJOINT, asserted rather than assumed: AC5's "no old code is rendered" cannot
      // mean anything if a string belongs to both sets.
      expect(FIRST_CODES).toHaveLength(10);
      expect(SECOND_CODES).toHaveLength(10);
      expect(FIRST_CODES.filter((code) => SECOND_CODES.includes(code)),
        'the two fixtures overlap, so a rendered old code could be attributed to the new set').toEqual([]);
      expect(new Set([...FIRST_CODES, ...SECOND_CODES]).size).toBe(20);
      for (const code of [...FIRST_CODES, ...SECOND_CODES]) expect(code).toHaveLength(43);
    });
  });

  // =================================================================================================
  describe('AC1 the affordance is offered where there is something to replace, and nowhere else', () => {
    it('offers it on the enrolled view, which is where a 409 puts the visitor', async () => {
      const { container } = await arriveEnrolled();
      expect(affordance(container)!.textContent).toBe(en.mfa.regenerateAction);
      // AND IT IS NOT A SUBMIT. It sits inside the one `<Form>` the disable flow owns, so a submit here
      // would send the disable request instead of opening this form.
      expect(affordance(container)!.type,
        'the affordance submits the form it sits inside, so clicking it would disable MFA').toBe('button');
    });

    it('offers nothing to regenerate on the enrollment path, where no codes exist yet', async () => {
      const sent: Sent[] = [];
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        sent.push({ path: new URL(request.url).pathname, method: request.method, body: '' });
        return new Response(JSON.stringify({ provisioningUri: 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP' }),
          { status: 201, headers: { 'Content-Type': 'application/json' } });
      }));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => codeField(container) !== null);
      // PROBE: the enrollment view really did render, so the negative below is not about a blank screen.
      expect(codeField(container), 'the enrollment form never rendered').not.toBeNull();
      expect(affordance(container),
        'an unenrolled visitor is offered a replacement for codes they do not have').toBeUndefined();
    });

    it('withdraws it once the form it opens is on screen', async () => {
      const { container } = await arriveEnrolled();
      await openRegenerateForm(container);
      expect(affordance(container),
        'the affordance is still offered while its own form is open, so a second click could reset the '
        + 'credentials the visitor has already typed').toBeUndefined();
    });

    it('offers nothing beside the gate for a set the visitor has not yet saved', async () => {
      /*
       * **THE CASE `TR-T72-17` FOUND MISSING.** AC1's enrollment case above lands on the enrollment FORM
       * - a 201 begin, nothing confirmed - so it says nothing about the view one step later, where a
       * confirmed enrollment has just handed over ten codes behind T70's acknowledgement gate.
       *
       * That view must not offer to destroy them. The gate is asking the visitor to confirm they have
       * saved this set; a control beside it that replaces the set with a different one is the one place
       * on this screen where a misclick costs something irrecoverable.
       */
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        const path = new URL(request.url).pathname;
        if (path === `${TOTP_PATH}/confirm`) {
          return new Response(JSON.stringify({ recoveryCodes: FIRST_CODES }),
            { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({ provisioningUri: 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP' }),
          { status: 201, headers: { 'Content-Type': 'application/json' } });
      }));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => codeField(container) !== null);
      await type(codeField(container)!, CODE);
      await act(async () => {
        submitControl(container)!.click();
      });
      await settleUntil(() => box(container) !== null);
      // PROBE: the enrollment really completed and the gate really is on screen, so the negative below
      // is about the confirmed view rather than about a screen that never got there.
      expect(box(container), 'the acknowledgement gate never rendered, so this case is not about the '
        + 'view it claims to be about').not.toBeNull();
      expect(container.textContent).toContain(FIRST_CODES[0]);
      expect(affordance(container),
        'a just-enrolled visitor is offered a replacement for the set they are still being asked to '
        + 'confirm they have saved').toBeUndefined();
    });

    it('withdraws it when the reply carried no codes at all', async () => {
      const { container } = await regenerate(codesReply([]));
      // The empty-array case is T68's `codesMissing`, reached through a REGENERATION. There is nothing to
      // acknowledge and nothing to copy, and the affordance must not reappear mid-outcome.
      expect(container.textContent).toContain(en.mfa.recoveryCodesMissingMessage);
      expect(box(container), 'an empty set is gated as though there were codes to read').toBeNull();
    });
  });

  // =================================================================================================
  describe('AC2 both credentials before the request, because the client owns that refusal', () => {
    it('sends nothing when neither credential is given, and says which are needed', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, {});
      expect(requestsTo(sent, CODES_PATH),
        'an empty form reached the server, which R13 requires the client to refuse').toEqual([]);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateIncompleteMessage);
    });

    it('sends nothing with a password and no code', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD });
      expect(requestsTo(sent, CODES_PATH)).toEqual([]);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateIncompleteMessage);
    });

    it('sends nothing with a code and no password', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, { code: CODE });
      expect(requestsTo(sent, CODES_PATH)).toEqual([]);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateIncompleteMessage);
    });

    it('refuses a whitespace-only code locally, which is what keeps a measured 400 unreachable', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: '   ' });
      // MEASURED: a blank code answers 400 `validation-error`, which SHARES ITS STATUS with a wrong
      // password. Refusing locally means the visitor never sees a password verdict for a code they did
      // not type - the refusal is not politeness, it removes an ambiguity.
      expect(requestsTo(sent, CODES_PATH),
        'a whitespace-only code was sent, so the server answers 400 and the screen must guess which '
        + 'credential that 400 is about').toEqual([]);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateIncompleteMessage);
    });

    it('sends a whitespace-only PASSWORD, because only the server may judge one', async () => {
      const { container, sent } = await arriveEnrolled(WRONG_PASSWORD);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: '   ', code: CODE });
      // THE ASYMMETRY IS DELIBERATE, and it is T71's. A password may legitimately begin, end or consist
      // of spaces; a TOTP code cannot. Trimming the password would make a valid credential unusable.
      expect(requestsTo(sent, CODES_PATH),
        'the client refused a password it is not entitled to judge').toHaveLength(1);
      expect(JSON.parse(requestsTo(sent, CODES_PATH)[0]!.body).currentPassword).toBe('   ');
    });

    it('leaves the form usable after a local refusal, which a latched guard would not', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD });
      expect(requestsTo(sent, CODES_PATH)).toEqual([]);
      // THE REF IS RAISED AFTER THE COMPLETENESS CHECK, not before. T71 measured the alternative: a ref
      // latched before the local refusal wedges the form shut for the rest of the screen's life, and the
      // visitor's only recovery is a reload that signs them out.
      await submitRegenerate(container, { code: CODE });
      expect(requestsTo(sent, CODES_PATH),
        'the form is wedged shut after one local refusal, so a visitor who forgot a field cannot '
        + 'complete the action at all').toHaveLength(1);
    });
  });

  // =================================================================================================
  describe('AC3 exactly one request, carrying exactly the contract body', () => {
    it('posts once to the recovery-codes path with both credentials and the code trimmed', async () => {
      const { sent } = await regenerate();
      const calls = requestsTo(sent, CODES_PATH);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.method).toBe('POST');
      expect(JSON.parse(calls[0]!.body)).toEqual({ currentPassword: PASSWORD, code: CODE });
      // AND NOTHING ELSE WENT OUT. The begin probe is the only other request this screen makes.
      expect(sent.map((call) => `${call.method} ${call.path}`))
        .toEqual([`POST ${TOTP_PATH}`, `POST ${CODES_PATH}`]);
    });

    it('trims the code it sends, so a pasted value with a newline is still the code', async () => {
      const { container, sent } = await arriveEnrolled();
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: ` ${CODE} ` });
      expect(JSON.parse(requestsTo(sent, CODES_PATH)[0]!.body).code).toBe(CODE);
    });

    it('refuses a second submit while the first is in flight, which a render guard could not', async () => {
      const { container, sent } = await arriveEnrolled(codesReply(SECOND_CODES));
      await openRegenerateForm(container);
      await type(passwordField(container)!, PASSWORD);
      await type(codeField(container)!, CODE);
      // TWO CLICKS IN ONE REACT BATCH. A `status === 'regenerating'` guard reads a render value, and both
      // clicks read the value from before React committed the first `setStatus`. The cost here is worse
      // than a duplicate request: the second POST mints a THIRD set, so the codes the visitor is reading
      // off the screen would silently stop working.
      await act(async () => {
        submitControl(container)!.click();
        submitControl(container)!.click();
      });
      await settle();
      expect(requestsTo(sent, CODES_PATH),
        'two clicks sent two requests, so the set on screen was invalidated by the second').toHaveLength(1);
    });
  });

  // =================================================================================================
  describe('AC4 the new set is shown, once, and the outcome is announced', () => {
    it('renders all ten new codes, each exactly once', async () => {
      const { container } = await regenerate();
      for (const code of SECOND_CODES) {
        expect(container.textContent!.split(code), `${code} is not rendered exactly once`).toHaveLength(2);
      }
    });

    it('announces the new set in the live region, in its own words', async () => {
      const { container } = await regenerate();
      // PINNED INSIDE THE LIVE REGION, not merely somewhere on screen: a sentence rendered outside it is
      // never announced, and whole-screen text says nothing about announcement.
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateSuccessMessage);
    });

    it('announces the in-flight state before the reply arrives', async () => {
      let release: (() => void) | undefined;
      const held = new Promise<void>((resolve) => { release = resolve; });
      installTransport(codesReply(SECOND_CODES), held);
      const container = await arrive(MFA_PATH);
      await settleUntil(() => affordance(container) !== undefined);
      await openRegenerateForm(container);
      await type(passwordField(container)!, PASSWORD);
      await type(codeField(container)!, CODE);
      await act(async () => {
        submitControl(container)!.click();
      });
      await settle();
      expect(liveRegion(container)!.textContent,
        'nothing is announced between the submit and the reply').toContain(en.mfa.regenerating);
      release!();
      await settle();
    });
  });

  // =================================================================================================
  describe('AC5 the new set REPLACES the old, which is the part no predecessor could claim', () => {
    it('renders the second set and not one code of the first', async () => {
      const { container } = await arriveEnrolled([codesReply(FIRST_CODES), codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      // PROBE FIRST: the first set really was rendered, so the negative below is a replacement rather
      // than a screen that never showed anything.
      for (const code of FIRST_CODES) expect(container.textContent).toContain(code);
      await act(async () => { affordance(container)!.click(); });
      await settle();
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      for (const code of SECOND_CODES) expect(container.textContent).toContain(code);
      for (const code of FIRST_CODES) {
        expect(container.textContent, `${code} survived the regeneration, so two sets are on screen and `
          + 'the visitor cannot tell which ten still work').not.toContain(code);
      }
    });

    it('clears the previous set when the new reply carries none, rather than keeping it', async () => {
      /*
       * **THE CASE `TR-T72-19` FOUND MISSING, and AC1's empty-reply case could not be it.** That one
       * regenerates once, from an enrolled view where `recoveryCodes` is already empty - so a GUARDED
       * assignment (`if (body?.recoveryCodes)`) changes nothing and the row survived this suite entirely.
       *
       * The guard only shows itself when there is something to keep. Here the first regeneration lands
       * ten codes and the second carries none: an unguarded assignment empties the array and says so,
       * while a guarded one leaves ten DEAD codes on screen under a line announcing that the old ones no
       * longer work.
       */
      /*
       * **BOTH SHAPES OF "NO CODES", AND `TR-T72-19` IS WHY THE SECOND ONE HAD TO BE ADDED.** The row
       * makes the assignment `if (body?.recoveryCodes) setRecoveryCodes(body.recoveryCodes)` and it
       * survived a case that used `recoveryCodes: []` - because **an empty array is truthy**, so the
       * guard passed and the array was replaced anyway. The row described a bug the mutation did not
       * actually cause on that input, which is a harness fault rather than a suite fault, and only the
       * key being ABSENT distinguishes a guarded assignment from an unguarded one.
       *
       * A 200 with an unexpected body is also the realistic shape: a proxy or a gateway can return one,
       * and the alternative to defaulting is ten dead codes rendered as the new set.
       */
      const EMPTY_SHAPES: Answer[] = [
        codesReply([]),
        { status: 200, body: '{}', headers: { 'Content-Type': 'application/json' } },
      ];
      for (const empty of EMPTY_SHAPES) {
        const { container } = await arriveEnrolled([codesReply(FIRST_CODES), empty]);
        await openRegenerateForm(container);
        await submitRegenerate(container, { password: PASSWORD, code: CODE });
        for (const code of FIRST_CODES) expect(container.textContent).toContain(code);
        await act(async () => { affordance(container)!.click(); });
        await settle();
        await submitRegenerate(container, { password: PASSWORD, code: CODE });
        for (const code of FIRST_CODES) {
          expect(container.textContent, `${code} survived a reply that carried no codes, so ten dead `
            + 'secrets are presented as the new set').not.toContain(code);
        }
        expect(container.textContent).toContain(en.mfa.recoveryCodesMissingMessage);
        await unmount();
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });

    it('offers the action again after a regeneration, so a third set is reachable', async () => {
      const { container } = await regenerate();
      expect(affordance(container),
        'the action is offered only once per page load, so a visitor who loses the new list has no way '
        + 'to replace it without signing out').not.toBeUndefined();
    });

    it('clears both credentials in the success arm (source, because the form unmounts)', async () => {
      const code = stripComments(await read(SCREEN));
      // NO BEHAVIOURAL CASE CAN SEE THIS. The form is gone once the codes render, so there is no input to
      // read back. T71 settled the technique: state it, source-pin it, and say why it cannot be behavioural.
      const arm = code.slice(code.indexOf("setStatus('regenerated')") - 1400,
        code.indexOf("setStatus('regenerated')"));
      expect(arm, 'the success arm could not be sliced, so the two pins below assert nothing')
        .toContain('setRecoveryCodes');
      expect(arm, 'the regenerate password is left in state after the set has been replaced')
        .toContain("setRegeneratePassword('')");
      expect(arm, 'the regenerate code is left in state after the set has been replaced')
        .toContain("setRegenerateCode('')");
    });

    it('does not touch the disable credentials, which share the one form', async () => {
      const code = stripComments(await read(SCREEN));
      const arm = code.slice(code.indexOf("setStatus('regenerated')") - 1400,
        code.indexOf("setStatus('regenerated')"));
      // SHARED STATE WOULD HAVE MADE T71'S OWN PIN MEASURE THE WRONG FIELD, and would pre-fill the
      // disable form with a password typed for a different purpose.
      expect(arm, 'the regenerate success arm clears the DISABLE credentials, so the two flows share state')
        .not.toContain('setDisablePassword');
    });
  });

  // =================================================================================================
  describe('AC6 the gate and the copy outcome re-arm, because the codes are new to the visitor', () => {
    it('unticks the acknowledgement the visitor gave for the previous set', async () => {
      const { container } = await arriveEnrolled([codesReply(FIRST_CODES), codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      await act(async () => { box(container)!.click(); });
      await settle();
      // PROBE: the gate really was satisfied for the first set.
      expect(box(container)!.checked, 'the acknowledgement never took, so the reset below proves nothing')
        .toBe(true);
      await act(async () => { affordance(container)!.click(); });
      await settle();
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      expect(box(container)!.checked,
        'the new set is shown under an acknowledgement the visitor gave for ten DIFFERENT codes')
        .toBe(false);
    });

    it('resets the copy outcome, so "Copied" does not describe the previous set', async () => {
      installClipboard();
      const { container } = await arriveEnrolled([codesReply(FIRST_CODES), codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      await act(async () => { copyControl(container)!.click(); });
      await settle();
      expect(container.textContent, 'the copy never reported success, so the reset proves nothing')
        .toContain(en.mfa.recoveryCodesCopiedMessage);
      await act(async () => { affordance(container)!.click(); });
      await settle();
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      expect(container.textContent,
        '"Copied" survived the regeneration, so it describes a clipboard holding the OLD ten')
        .not.toContain(en.mfa.recoveryCodesCopiedMessage);
    });

    it('copies the new codes, not the ones the clipboard was last given', async () => {
      const writeText = installClipboard();
      const { container } = await arriveEnrolled([codesReply(FIRST_CODES), codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      await act(async () => { copyControl(container)!.click(); });
      await settle();
      await act(async () => { affordance(container)!.click(); });
      await settle();
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      await act(async () => { copyControl(container)!.click(); });
      await settle();
      expect(writeText).toHaveBeenCalledTimes(2);
      expect(writeText.mock.calls[1]![0]).toBe(SECOND_CODES.join('\n'));
      expect(writeText.mock.calls[1]![0]).not.toContain(FIRST_CODES[0]);
    });
  });

  // =================================================================================================
  describe('AC7 nothing leaves the tab, and nothing of the old set is left behind', () => {
    it('writes no code to any browser store', async () => {
      const { container } = await regenerate();
      expect(container.textContent).toContain(SECOND_CODES[0]);
      for (const store of [localStorage, sessionStorage]) {
        const dump = JSON.stringify(Object.entries({ ...store }));
        for (const code of SECOND_CODES) {
          expect(dump, 'a recovery code was written to a browser store').not.toContain(code);
        }
        expect(dump, 'the password typed to regenerate was written to a browser store')
          .not.toContain(PASSWORD);
      }
    });

    it('names no storage API on the screen at all', async () => {
      const code = stripComments(await read(SCREEN));
      for (const api of ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'openDatabase']) {
        expect(code, `the screen reaches for ${api}`).not.toContain(api);
      }
    });

    it('puts no credential and no code in the URL', async () => {
      const { container } = await regenerate();
      expect(container.textContent).toContain(SECOND_CODES[0]);
      const url = `${router!.state.location.pathname}${router!.state.location.search}`
        + `${router!.state.location.hash}${window.location.href}`;
      for (const secret of [PASSWORD, CODE, ...SECOND_CODES]) {
        expect(url, 'a secret reached the URL, where it joins history and any referrer')
          .not.toContain(secret);
      }
    });

    it('leaves no old code in the DOM, in any attribute, after the replacement', async () => {
      const { container } = await arriveEnrolled([codesReply(FIRST_CODES), codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      await act(async () => { affordance(container)!.click(); });
      await settle();
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      // `textContent` would miss a value, a title or an aria-label. The whole serialisation would not.
      const markup = container.innerHTML;
      expect(markup, 'the new set never rendered, so this scan proves nothing').toContain(SECOND_CODES[0]!);
      for (const code of FIRST_CODES) {
        expect(markup, `${code} is still in the DOM after the replacement`).not.toContain(code);
      }
      expect(markup, 'the password is still in the DOM after the replacement').not.toContain(PASSWORD);
    });
  });

  // =================================================================================================
  describe('AC8 each measured outcome gets the line that is true of it', () => {
    it('reads a 400 by problem TYPE, so current-password-mismatch blames the password', async () => {
      const { container } = await regenerate(WRONG_PASSWORD);
      expect(liveRegion(container)!.textContent)
        .toContain(en.mfa.regeneratePasswordRejectedMessage);
      expect(container.textContent, 'the codes were replaced on a refusal')
        .not.toContain(en.mfa.regenerateSuccessMessage);
    });

    it('does NOT blame the password for the other measured 400, which is a validation error', async () => {
      const { container } = await regenerate(BLANK_CODE);
      // THE CASE THE WHOLE TYPE-READING EXISTS FOR. Both 400s are measured; mapping the status alone
      // would tell this visitor their password was wrong when the server never looked at it.
      expect(liveRegion(container)!.textContent,
        'a validation error is reported as a wrong password, which is a verdict the server never gave')
        .not.toContain(en.mfa.regeneratePasswordRejectedMessage);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateFailureMessage);
    });

    it('blames the code on the measured 401', async () => {
      const { container } = await regenerate(WRONG_CODE);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateCodeRejectedMessage);
    });

    it('says the account is not enrolled on the measured 404, and does not say "try again"', async () => {
      const { container } = await regenerate(NOT_ENROLLED);
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateNotEnrolledMessage);
      /*
       * **AND WHAT THE LINE SAYS, NOT JUST WHICH LINE IT IS - because `TR-T72-63` rewords the catalogue
       * entry to "please try again" and this case READ THE COPY FROM THE CATALOGUE IT MUTATES.** Both
       * sides of the comparison moved together, so the assertion above passed against the exact copy
       * `FU-T71-1` records as wrong. The row was killed only by a copy budget, which is not detection.
       *
       * So the claim is pinned as a property: the sentence must say the account is not switched on and
       * what to do instead, and must NOT invite a retry that cannot succeed. There is no enrollment to
       * mint codes against, so "try again" is advice that can never work.
       */
      const announced = liveRegion(container)!.textContent!;
      expect(announced, 'the 404 line invites a retry, which cannot succeed - there is no enrollment to '
        + 'mint codes against').not.toMatch(/try again/i);
      expect(announced, 'the 404 line no longer says the protection is off, so a visitor cannot tell '
        + 'this refusal from a server fault').toMatch(/not switched on|not enabled|is off/i);
      expect(announced, 'the 404 line no longer says what to do instead').toMatch(/set up|enable/i);
      // NOT THE GENERIC LINE. There is no enrollment to mint codes against, so advice to retry can never
      // work - and `FU-T71-1` records T71 making the opposite choice on its own 404.
      expect(liveRegion(container)!.textContent,
        'a 404 is reported with copy that invites a retry which cannot succeed')
        .not.toContain(en.mfa.regenerateFailureMessage);
    });

    it('falls back to the unknown arm on an undeclared status', async () => {
      const { container } = await regenerate({ status: 500 });
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateFailureMessage);
    });

    it('reports a transport failure as unknown, never as success', async () => {
      const { container } = await regenerate('rejects');
      expect(liveRegion(container)!.textContent).toContain(en.mfa.regenerateFailureMessage);
      expect(container.textContent, 'a request that never arrived was reported as a replacement')
        .not.toContain(en.mfa.regenerateSuccessMessage);
    });

    it('keeps both typed values after a failure, which is what a retry is made of', async () => {
      /*
       * **THE CASE `TR-T72-27` FOUND MISSING.** The retry case below proves the form is still THERE and
       * that a second submit leaves - it never reads the fields, so a handler that wiped them on the way
       * to the failure arm passed every case in this suite.
       *
       * BOTH FAILURE PATHS, because they are different code: a 401 settles the promise and runs the
       * fulfilled handler, while a transport failure runs the rejection handler, and only one of the two
       * was targeted at all.
       */
      for (const answer of [WRONG_CODE, 'rejects'] as const) {
        const { container } = await regenerate(answer);
        expect(passwordField(container), 'the form is gone after a failure').not.toBeNull();
        expect(passwordField(container)!.value,
          'the password the visitor typed was cleared by a failure, so retrying means typing it again - '
          + 'at the moment they are holding ten codes they were about to replace').toBe(PASSWORD);
        expect(codeField(container)!.value, 'the code was cleared by a failure').toBe(CODE);
        await unmount();
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });

    it('keeps the form and the typed code usable after a server refusal', async () => {
      const { container, sent } = await arriveEnrolled([WRONG_CODE, codesReply(SECOND_CODES)]);
      await openRegenerateForm(container);
      await submitRegenerate(container, { password: PASSWORD, code: CODE });
      expect(passwordField(container), 'the form is gone after a refusal, so there is no way to retry')
        .not.toBeNull();
      // THE REF WAS LOWERED, which is the half a never-lowered guard would hide.
      await submitRegenerate(container, { code: '654321' });
      expect(requestsTo(sent, CODES_PATH),
        'the second attempt never left, so the in-flight guard was never lowered').toHaveLength(2);
      expect(container.textContent).toContain(SECOND_CODES[0]);
    });
  });

  // =================================================================================================
  describe('AC9 a 401 from this operation is a verdict on the code, not on the session', () => {
    it('declares the operation final-401 at the boundary', async () => {
      expect([...AUTH_FINAL_401_OPERATIONS]).toContain(`POST ${CODES_PATH}`);
      // AND THE DECLARATION IS IN THE BOUNDARY'S FILE, not in the screen: `agents.md:64` puts this
      // decision at the boundary, and a screen opting out of renewal case by case would be the leak.
      expect(stripComments(await read(CLIENT))).toContain(`'POST ${CODES_PATH}'`);
      expect(stripComments(await read(SCREEN)),
        'the screen decides renewal for itself').not.toContain('AUTH_FINAL_401_OPERATIONS');
    });

    it('does not renew on a 401 with no challenge header, which is what was measured', async () => {
      // MEASURED: a wrong code answers 401 `problem+json` `mfa-invalid-code` with NO challenge header.
      const renew = vi.fn(async () => 'a-fresh-token');
      const boundary = createSessionBoundary({ current: () => TOKEN, renew }, () => undefined);
      vi.stubGlobal('fetch', vi.fn(async () => new Response(WRONG_CODE.body!, {
        status: 401, headers: WRONG_CODE.headers,
      })));
      await createAuthApi(boundary).POST(CODES_PATH, {
        body: { currentPassword: PASSWORD, code: CODE }, parseAs: 'stream',
      });
      // A renewal would have re-sent the same wrong code, read the second 401 as final and ended the
      // session - mid-way through replacing ten single-use secrets.
      expect(renew, 'the declared operation renewed anyway, so a mistyped digit is about to end the '
        + "tab's session").not.toHaveBeenCalled();
    });

    it('still treats a 401 CARRYING a challenge header as renewable, which is the other half', async () => {
      // BOTH HALVES ARE LOAD-BEARING: `isFinal401` is membership AND the absence of `www-authenticate`.
      // A rule that keyed on membership alone would strand an expired bearer token on this operation.
      // The boundary is the REAL `createSessionBoundary`; only the token source is a stub, so what is
      // measured is the production decision rather than a copy of it.
      const renew = vi.fn(async () => 'a-fresh-token');
      const boundary = createSessionBoundary({ current: () => TOKEN, renew }, () => undefined);
      vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {
        status: 401, headers: { 'WWW-Authenticate': 'Bearer error="invalid_token"' },
      })));
      await createAuthApi(boundary).POST(CODES_PATH, {
        body: { currentPassword: PASSWORD, code: CODE }, parseAs: 'stream',
      });
      expect(renew, 'an expired bearer on this operation stopped renewing, so the declaration is acting '
        + 'on membership alone and a visitor whose token expired mid-form is told their code was wrong')
        .toHaveBeenCalledTimes(1);
    });
  });

  // =================================================================================================
  describe('AC10 focus follows the outcome, and the heading changes with the view', () => {
    it('heads the regenerate view with its own heading, and focuses it', async () => {
      const { container } = await arriveEnrolled();
      /*
       * **FOCUS IS MOVED OFF THE HEADING FIRST, AND `TR-T72-46` IS WHY.** That row deletes
       * `'regenerating'` from the heading-focus effect and SURVIVED this case twice, because the heading
       * was already focused from the `'offering'` view and the `<h1>` is the same node re-rendered with
       * new text. The assertion was true before the click and said nothing about the click.
       *
       * Focusing the affordance is also what really happens: a visitor who clicks it, or reaches it with
       * the keyboard and presses Enter, has focus on that button when the view changes - and the button
       * is one of the controls that stops existing.
       */
      affordance(container)!.focus();
      expect(document.activeElement, 'focus could not be moved onto the affordance, so the claim below '
        + 'would be true before the click as well as after it').toBe(affordance(container));
      await act(async () => {
        affordance(container)!.click();
      });
      await settle();
      expect(passwordField(container), 'the regenerate form never opened').not.toBeNull();
      expect(heading(container)!.textContent).toBe(en.mfa.regenerateHeading);
      expect(document.activeElement,
        'the view changed without moving focus, so a screen-reader visitor is left on a button that is '
        + 'no longer there and the codes they were reading have left the screen')
        .toBe(heading(container));
    });

    it('focuses the password on a password rejection and marks only that field invalid', async () => {
      const { container } = await regenerate(WRONG_PASSWORD);
      expect(document.activeElement).toBe(passwordField(container));
      expect(passwordField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(codeField(container)!.getAttribute('aria-invalid'),
        'the code is marked invalid for a password rejection').not.toBe('true');
    });

    it('focuses the code on a code rejection and marks only that field invalid', async () => {
      const { container } = await regenerate(WRONG_CODE);
      expect(document.activeElement).toBe(codeField(container));
      expect(codeField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(passwordField(container)!.getAttribute('aria-invalid'),
        'the password is marked invalid for a code rejection').not.toBe('true');
    });

    it('wires both fields to the one failure line, and focuses the heading on success', async () => {
      /*
       * **EVERY ARM, BECAUSE `TR-T72-38` REMOVED THE `id` FROM ONE OF THEM AND THIS CASE ONLY READ THE
       * CODE ARM.** The row was killed from outside - by a copy budget - which is not the same as being
       * detected. Five lines share one `id` and only one can render, so each has to be checked where it
       * renders.
       */
      for (const [answer, line] of [
        [WRONG_PASSWORD, en.mfa.regeneratePasswordRejectedMessage],
        [WRONG_CODE, en.mfa.regenerateCodeRejectedMessage],
        [NOT_ENROLLED, en.mfa.regenerateNotEnrolledMessage],
        [{ status: 500 }, en.mfa.regenerateFailureMessage],
      ] as const) {
        const { container } = await regenerate(answer);
        const described = container.querySelector('#mfa-regenerate-failure');
        expect(described, `the refusal line for ${line.slice(0, 24)} renders under no id, so the fields' `
          + 'aria-describedby points at nothing and a screen-reader visitor hears a refusal with no '
          + 'reason').not.toBeNull();
        expect(described!.textContent).toContain(line);
        for (const field of [passwordField(container)!, codeField(container)!]) {
          expect(field.getAttribute('aria-describedby'),
            'a field is not wired to the line explaining the refusal').toBe('mfa-regenerate-failure');
        }
        await unmount();
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
      // AND THE LOCAL REFUSAL, which reaches the fifth line without a server at all.
      const local = await arriveEnrolled();
      await openRegenerateForm(local.container);
      await submitRegenerate(local.container, { password: PASSWORD });
      expect(local.container.querySelector('#mfa-regenerate-failure')?.textContent,
        'the incomplete line renders under no id').toContain(en.mfa.regenerateIncompleteMessage);
      await unmount();
      vi.unstubAllGlobals();
      installBrowserRequest();
      /*
       * **ONE MOUNT, AND FOCUS PUT ON THE SUBMIT CONTROL FIRST - `TR-T72-69` IS WHY.** This tail used to
       * call `regenerate()` twice, leaking the first mount into `document.body` (Kimi, Phase 8 §4.1), and
       * its assertion was true before the click: opening the form already focuses the heading, and
       * neither `type()` nor `.click()` moves focus in jsdom. Deleting `'regenerated'` from the focus
       * effect passed all sixty cases. A real click leaves focus on the submit button, which the success
       * view does not render - so that is where focus has to start for the claim to say anything.
       */
      const { container } = await arriveEnrolled();
      await openRegenerateForm(container);
      await type(passwordField(container)!, PASSWORD);
      await type(codeField(container)!, CODE);
      submitControl(container)!.focus();
      expect(document.activeElement, 'focus could not be put on the submit control, so the claim below '
        + 'would be true before the click as well as after it').toBe(submitControl(container));
      await submitRegenerate(container, {});
      expect(liveRegion(container)!.textContent, 'the regeneration never succeeded, so the focus claim '
        + 'below would be about some other view').toContain(en.mfa.regenerateSuccessMessage);
      expect(document.activeElement, 'focus stayed on a control the success view no longer renders')
        .toBe(heading(container));
    });
  });

  // =================================================================================================
  describe('AC11 every word from the catalogue, no new route, primitives only', () => {
    it('uses exactly the mfa.regenerate keys the catalogue declares, in both directions', async () => {
      const code = stripComments(await read(SCREEN));
      const catalogue = await read(CATALOGUE);
      const declared = [...catalogue.matchAll(/^\s{4}(regenerate\w*|regenerating):/gm)]
        .map((match) => `mfa.${match[1]!}`).sort();
      expect(declared, 'the catalogue declares no regenerate copy, so both directions below are vacuous')
        .toHaveLength(11);
      const used = [...new Set([...code.matchAll(/t\('(mfa\.regenerat\w*)'\)/g)].map((m) => m[1]!))].sort();
      expect(used, 'the screen uses a set of regenerate keys that is not the set the catalogue declares - '
        + 'either a key is dead or a line is rendered from a literal').toEqual(declared);
    });

    it('renders no literal sentence of its own', async () => {
      const code = stripComments(await read(SCREEN));
      // A LITERAL IS A STRING WITH A SPACE IN IT OUTSIDE `t()`. Copy that bypasses the catalogue bypasses
      // the budgets in two suites and cannot be translated.
      for (const value of [en.mfa.regenerateIntro, en.mfa.regenerateSuccessMessage,
        en.mfa.regenerateNotEnrolledMessage, en.mfa.regenerateAction]) {
        expect(code, 'a catalogue sentence is also spelled in the screen').not.toContain(value);
      }
    });

    it('adds no route, and renders through the design system only', async () => {
      const routes = stripComments(await read(ROUTES));
      expect(routes, 'the route table never mentions this screen, so the negative below is vacuous')
        .toContain('MfaEnrollmentScreen');
      expect(routes, 'T72 added a route of its own, when R13 is an action on a screen that exists')
        .not.toMatch(/regenerat/i);
      const code = stripComments(await read(SCREEN));
      // §6e(3): a feature renders primitives, never bare elements. `<Form>`, `<PasswordField>` and the
      // rest are the design system's; a `<button>` or an `<input>` here would be this screen's own.
      for (const bare of ['<button', '<input', '<form', '<label', '<select', '<textarea']) {
        expect(code, `the screen renders a bare ${bare}>`).not.toContain(bare);
      }
    });
  });

  // =================================================================================================
  describe('AC12 the predecessors were told, and no later task owns words here', () => {
    it('no longer forbids the words R13 required, in any of the five', async () => {
      /*
       * **THE PARSER IS PROBED BEFORE IT IS TRUSTED - `TR-T72-70` IS WHY.** It used to be
       * `\[[^\]]*\]`, which stops at the FIRST `]` - and these lists are lists of regexes, which spell `]`
       * all the time. T67's `/\[^0-9\]/` list was read as ending inside that regex, so `/regenerate/i`
       * appended to it was invisible: measured 107 of 107 passing across this suite and T67's own. The
       * list now runs to the `]) {` that closes the loop header, and a synthetic list with a `]` BEFORE
       * the needle must come back whole.
       */
      const probe = needleLists('for (const forbidden of [/\\[x\\]/, /a[bc]d/, /regenerate/i]) {');
      expect(probe, 'the needle parser cannot see past a `]` inside a regex, so a needle written after one '
        + 'is invisible to every claim below').toEqual(['[/\\[x\\]/, /a[bc]d/, /regenerate/i]']);
      const suites = [T66_SUITE, T67_SUITE, T68_SUITE, T70_SUITE, T71_SUITE];
      let scanned = 0;
      for (const suite of suites) {
        const source = stripComments(await read(suite));
        expect(source, `${suite} was not read, so every claim about it below is vacuous`)
          .toContain('MfaEnrollmentScreen');
        /*
         * **SCOPED TO THE NEEDLE LIST, BECAUSE THE WHOLE FILE IS NOT A SELECTOR.** The first version of
         * this case scanned each suite entire and failed on T71, which contains the string
         * `'/regenerate/i,'` inside an ASSERTION - the very assertion that checks the needle is gone.
         * A scan that reads something real and says it about something else, for the third time in this
         * pipeline; the fix is to parse the list rather than search the text.
         *
         * THE UNION IS WHAT HOLDS. A needle that leaves one list and stays in two has not been removed
         * at all - `FU-T68-2`, measured by T70 and applied by T71.
         */
        /*
         * **NO PER-SUITE "HAS A LIST" GUARD, BECAUSE ONE OF THE FIVE HAS NONE AND THE GUARD NEVER KNEW.**
         * T70 has no `for (const forbidden of` loop in its code - its scope rule is the `LATER_TASKS`
         * table, which the next case pins empty. The old guard passed for T70 only because the old parser
         * matched T70's STRING `'for (const forbidden of ['` and returned a fragment of it. The parser is proven by the synthetic probe above; the count below proves it found real
         * lists in these files.
         */
        const lists = needleLists(source);
        scanned += lists.length;
        for (const list of lists) {
          for (const needle of ['regenerate', 'recovery-codes']) {
            expect(list, `${suite} still forbids ${needle}, which R13 now requires`).not.toContain(needle);
          }
        }
      }
      expect(scanned, 'the five suites hold no needle list between them, so every claim above was over '
        + 'an empty set').toBeGreaterThan(4);
    });

    it('states in T70 why the empty table is empty, naming both later tasks that mention MFA', async () => {
      const t70 = stripComments(await read(T70_SUITE));
      // T70's union mechanism was built for this moment. An empty table cannot be APPLIED, so the cases
      // that applied it now assert the sequence is over and prove it from the screen's own paths.
      expect(t70, "T70's union table still has rows, so the sequence is not over")
        .toMatch(/expect\(UNION,[\s\S]{0,300}?\.toEqual\(\[\]\);/);
      expect(t70, 'T70 no longer proves WHY the table is empty, so an empty table is '
        + 'indistinguishable from a rotted one').toContain("'/accounts/me/mfa/recovery-codes',");
      /*
       * **AND IT MUST NAME BOTH LATER TASKS THAT MENTION MFA, because "the sequence is over" was my own
       * wording and a grep of `tasks.md` falsifies it.** T73 exercises this screen - L5 calls the
       * bootstrap path "the SPA's own wizard" - and T74 reads whether MFA is confirmed from an API-key
       * screen. Neither owns a word or an endpoint here, which is the claim that is actually true, and
       * T70 is where it is pinned against the spec.
       */
      /*
       * **ANCHORED ON THE ASSERTION'S OWN MESSAGE, BECAUSE `TR-T72-60` DELETES THE BLOCK AND SURVIVED A
       * PIN ON THE PATH LITERAL.** That literal appears in three places in T70 - the apply case, the
       * both-directions pin and this one - so removing one block left the others and the `toContain`
       * passed. A name is not a selector when the name appears more than once, which is this project's
       * recurring defect in its smallest form.
       */
      expect(t70, "T70's positive replacement claim was deleted, so its scope scan now forbids nothing "
        + 'AND claims nothing - an emptied rule that still reads like one, which is the state T70 built '
        + 'its union pin to prevent')
        .toContain('the screen names a set of MFA paths this table does not recognise');
      for (const later of ['privilegedBootstrapPathEnrollsWithoutEnrollmentHint',
        'apiKeyCreationRejectedWithoutMfaShowsFixedCopy']) {
        expect(t70, `T70 no longer judges ${later}, so a later task that names MFA has gone unexamined `
          + 'and the empty table rests on nothing').toContain(later);
      }
    });

    it('leaves the three MFA paths the contract declares, and no fourth', async () => {
      const code = stripComments(await read(SCREEN));
      const paths = [...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)].map((m) => m[1]!))].sort();
      expect(paths, 'the screen names a fourth MFA path, so there is a later task after T72 and every '
        + 'predecessor needs a forbidden needle for it again').toEqual([
        CODES_PATH, TOTP_PATH, `${TOTP_PATH}/confirm`,
      ]);
    });
  });

  // =================================================================================================
  describe('AC13 what is written down, and what it is written down against', () => {
    it('quotes R13 and records the measurements the client cannot derive', async () => {
      const whole = await read('features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx');
      const header = whole.slice(0, whole.indexOf('*/')).replace(/\s+/g, ' ');
      // READ RAW, NOT STRIPPED: this pin asserts what the DOCUMENTATION SAYS, and `stripComments` would
      // delete the very text it checks. T71's Phase 9 pin passed for the wrong reason until it was split.
      expect(header, 'the header no longer quotes R13').toContain('shown exactly once, as in R11');
      for (const measurement of ['0 of 10', 'validation-error', 'mfa-not-enrolled',
        'NO `www-authenticate`']) {
        expect(header, `the header stopped recording ${measurement}`).toContain(measurement);
      }
      expect(header, 'the header no longer records that the 400 is ambiguous').toContain('AMBIGUOUS');
    });

    it('records that the budget rows were measured rather than recited', async () => {
      const budget = await read(BUDGET);
      // THE ROW FOR THIS FILE'S NEW DECLARATION, read raw because the claim is about its `why` prose.
      expect(budget, "the client's recovery row lost its reason").toMatch(/hit: 'recovery',[\s\S]{0,900}?R13/);
      const screen = stripComments(await read(BUDGET));
      expect(screen, 'the autofill pattern was widened back, so a problem type is reported as a '
        + 'credential-collecting shape again').toContain('(?<![\\w/-])(?:current-password|new-password)(?!-)');
      /*
       * **AND THE CENSUS ROW'S OWN SHAPE, BECAUSE `TR-T72-49` WAS KILLED ONLY BY THE CENSUS SUITE.** That
       * suite is the row's owner and catching it there is not wrong - but this task added the row, and a
       * claim this task made should fail here too. A false `non-reader` is the direction that suite calls
       * dangerous: its invariant is about non-readers that fail to STREAM, so mislabelling a reader is
       * how a call escapes the rule rather than satisfies it.
       */
      const census = stripComments(await read('api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts'));
      const rows = [...census.matchAll(
        /\{ file: 'features\/mfa\/MfaEnrollmentScreen\.tsx', method: 'POST', kind: '(\w[\w-]*)'/g)]
        .map((match) => match[1]!);
      expect(rows, 'the census no longer holds three POST rows for this screen - begin, confirm and '
        + 'regenerate - so one of the three calls is uncounted').toEqual(['reader', 'reader', 'reader']);
    });
  });

  // =================================================================================================
  describe('AC13b the drivers assert what they reached, which nothing else can check', () => {
    /**
     * **THE CASE THE CANARY FOUND MISSING, AND THE CANARY IS THE WHOLE POINT OF HAVING ONE.**
     * `TR-T72-50` deletes `arriveEnrolled`'s rendered assertion and SURVIVED the first fifty rows: the
     * driver then returns whatever the screen happened to render, and every negative claim in this file
     * - "no request left", "no old code is on screen", "the affordance is gone" - becomes free, because
     * a screen that rendered nothing satisfies all of them.
     *
     * No behavioural case can protect a driver's probe: a suite cannot notice that its own setup stopped
     * checking. So the probes are source-pinned, which is the same instrument T71's AC13 used for the
     * same reason, and these two cases are what make `TR-T72-50` die here instead of nowhere.
     */
    it('pins the enrolled driver to a probe that the affordance really rendered', async () => {
      const own = stripComments(await read('features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx'));
      const driver = own.slice(own.indexOf('async function arriveEnrolled'),
        own.indexOf('async function openRegenerateForm'));
      expect(driver, 'the enrolled driver could not be sliced, so the pins below assert nothing')
        .toContain('installTransport');
      expect(driver, 'the enrolled driver no longer asserts the affordance rendered, so every negative '
        + 'claim in this file is satisfied by a screen that rendered nothing')
        .toContain('expect(affordance(container),');
      expect(driver, 'the probe is no longer an assertion about the affordance being present')
        .toContain('.not.toBeUndefined();');
    });

    it('pins the form driver to probes for both fields and the submit', async () => {
      const own = stripComments(await read('features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx'));
      const driver = own.slice(own.indexOf('async function openRegenerateForm'),
        own.indexOf('async function submitRegenerate'));
      expect(driver, 'the form driver could not be sliced').toContain('affordance(container)!.click()');
      for (const probe of ['expect(passwordField(container),', 'expect(codeField(container),',
        'expect(submitControl(container),']) {
        expect(driver, `the form driver no longer probes ${probe} - so AC2's refusals could be measured `
          + 'against a form that never opened').toContain(probe);
      }
    });
  });

  // =================================================================================================
  describe('AC14 one form, because the budget counts spellings', () => {
    it('spells <Form> exactly once, for three different submits', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code.match(/<Form\b/g) ?? [],
        'a second form was added, which the L2 credential budget counts as a second '
        + 'credential-collecting form on this screen').toHaveLength(1);
      // THREE SUBMITS THROUGH ONE MOUNT, which is what the single spelling costs and buys.
      expect(code, 'the one form no longer switches between all three submits')
        .toMatch(/onSubmit=\{offeringRegenerate \? regenerate : offeringDisable \? disable : confirm\}/);
    });

    it('still permits exactly one form for this file in the budget', async () => {
      const budget = stripComments(await read(BUDGET));
      const at = budget.indexOf("file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element'");
      // THE INDEX, NOT THE SLICE: a missing row gives `-1`, and `slice(-1)` is the file's last character -
      // never `''` - so the guard this replaced could not fire, and the count below failed with the wrong
      // reason (Phase 10).
      expect(at, 'the row for this screen could not be found, so the count below is unasserted')
        .toBeGreaterThan(-1);
      const row = budget.slice(at);
      expect(row.slice(0, 200), 'the budget now permits more than one form on this screen')
        .toMatch(/count: 1,/);
    });
  });

  // =================================================================================================
  describe('AC15 the state is distinct, which is the mistake this task was handed', () => {
    /**
     * **THE ONE AC HERE THAT WOULD FAIL AGAINST PHASE 3's DESIGN.** §3.3 proposed `setStatus('confirmed')`
     * on a successful regeneration, on the correct observation that the DISPLAY is identical. The display
     * is reused — `showingCodes` is exactly that — but the STATE is not, because `'confirmed'` also drives
     * two sentences that are false after a regeneration.
     */
    it('says nothing about having just set up an authenticator app', async () => {
      const { container } = await regenerate();
      expect(container.textContent).toContain(en.mfa.regenerateSuccessMessage);
      // "Your authenticator app is set up." NOTHING WAS SET UP. The app has been set up for some time;
      // the visitor replaced ten codes.
      expect(container.textContent,
        'a regeneration announces the enrollment success line, which is false - and twelve assertions in '
        + 'three predecessor suites reference that sentence as proof of an ENROLLMENT')
        .not.toContain(en.mfa.confirmSuccessMessage);
    });

    it('does not head the replacement with the enrollment heading', async () => {
      const { container } = await regenerate();
      expect(heading(container)!.textContent, 'the screen is headed "Set up an authenticator app" after a '
        + 'regeneration, which describes something that did not happen').toBe(en.mfa.regenerateHeading);
      expect(heading(container)!.textContent).not.toBe(en.mfa.heading);
    });

    it('keeps the two states separate in source, and derives the shared display from both', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code, "the regenerate success arm sets 'confirmed', so the enrollment copy is reachable from "
        + 'a regeneration').toContain("setStatus('regenerated')");
      expect(code, 'the shared display is no longer derived from both states')
        .toContain("const showingCodes = status === 'confirmed' || status === 'regenerated';");
      // AND THE ENROLLMENT SENTENCE IS STILL GATED ON THE ENROLLMENT STATE ALONE. Widening this one
      // condition is all it would take to undo the distinction, so it is pinned where it is read.
      expect(code, "the enrollment success line is no longer gated on 'confirmed' alone")
        .toMatch(/status === 'confirmed' \? <Text>\{t\('mfa\.confirmSuccessMessage'\)\}/);
    });
  });
});
