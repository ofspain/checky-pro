import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, MFA_PATH } from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T68 - R11, clause 3: **the recovery codes are shown exactly once.**
 *
 * **"EXACTLY ONCE" HAS TWO HALVES PULLING AGAINST EACH OTHER, AND ONLY ONE OF THEM IS OBVIOUS.** Not twice
 * is the half everybody writes a test for. Not ZERO times is the half that loses a visitor their account,
 * and it is the harder one, because every way of being careful with a secret - clearing it, unmounting it,
 * refusing to re-render it - pushes toward showing it less. AC1, AC2 and AC6 are the not-zero half; AC4 is
 * the not-twice half.
 *
 * **THE SERVER HAS NO BACKSTOP HERE, WHICH IS WHY THIS SUITE IS THE WHOLE ENFORCEMENT.** Measured in
 * `services/auth/src/main/java/com/themistra/auth/mfa/MfaService.java`:
 *
 *   - `:302` mints a code as 32 `SecureRandom` bytes through `Base64.getUrlEncoder().withoutPadding()`;
 *   - `confirm` persists only `Hashing.sha256(rawCode)`, so the raw code exists nowhere after the response;
 *   - codes are minted only on the atomic `confirmIfUnconfirmed` transition, and a second attempt throws
 *     `MfaAlreadyEnrolledException` (`:133`) **before any code is generated**;
 *   - `ConfirmResult.toString()` is overridden to `"ConfirmResult[REDACTED]"`.
 *
 * So the server cannot show a code twice and can never show one again. It also cannot un-show what this
 * render displayed. `agents.md:58` is the only standing rule in the package with no server half, and
 * `agents.md:82` - "Never log or send to analytics: tokens, PINs, **recovery codes**, ..." - is the only
 * one that names this task's subject outright. AC7 is that rule, and Phase 3's AC list dropped it.
 *
 * **THE COUNT IS NOT TEN AS FAR AS THIS CLIENT IS CONCERNED.** `contracts/api/auth.yaml:244`'s
 * `RecoveryCodesResponse` is `required: [recoveryCodes]`, an array of string, with **no `minItems`, no
 * `maxItems`, no `pattern` and no `format`**. Ten is `MfaService:38`'s constant and the prose of the `200`'s
 * description; it is not a promise the schema makes. AC2 is what stops this screen asserting it - with 1,
 * 10 and 17 codes, all rendered in full.
 *
 * **AND A 200 CAN CARRY NO CODES AT ALL**, which is not a hypothetical: `openapi-fetch` surfaces an
 * unparseable body as `data === undefined` with `response.ok === true`, and the field is only `required` in
 * a schema the server might violate. The visitor is then told the enrollment worked and the codes could not
 * be shown - which is true - rather than that the enrollment failed, which would not be. AC6 enumerates all
 * three ways in.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases). */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

/**
 * The canonical shape, not a fourth hand-rolled copy. T68 found T67's copy of this scan reporting
 * `useState<readonly string[]>` as a bare `<readonly>` element, because it lacked both guards that
 * `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:235` records finding by measurement.
 */
const lowercaseJsxTags = (code: string) =>
  [...code.matchAll(/(?<![A-Za-z0-9_$])<([a-z][a-zA-Z0-9-]*)(?=[\s/>])/g)].map((m) => m[1]!);

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const LIST = 'app/ui/RecoveryCodeList.tsx';
const TOKEN = 'a-token-this-tab-holds';
const BEGIN_PATH = '/accounts/me/mfa/totp';
const CONFIRM_PATH = '/accounts/me/mfa/totp/confirm';
const LIVE_CODE = '123456';
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';

/**
 * Codes shaped like the real thing: 43 characters of `[A-Za-z0-9_-]`, which is what 32 bytes of
 * `SecureRandom` become under `Base64.getUrlEncoder().withoutPadding()`.
 *
 * **EVERY ONE CONTAINS THE CONFUSABLE SET `I l 1 O 0` ON PURPOSE** (freeze risk 4). Base64url really can
 * emit all five, and they are indistinguishable in a proportional face - which is why the primitive owes
 * `font-mono` and why AC9 asserts it. A fixture of short, speakable placeholders would let a case pass that
 * depended on a code being readable, and would let the monospace claim be true about nothing.
 *
 * `ZQXJ` leads each one so no assertion over them can match anything else in the tree by accident.
 */
const CODES = Array.from({ length: 10 }, (_, i) =>
  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));

/** The three claims about a fixture that a case could otherwise depend on without saying so. */
it('uses fixtures shaped like real recovery codes, which several cases depend on', () => {
  for (const code of CODES) {
    expect(code, `${code} is not 43 characters, so no case may reason about a code's length`)
      .toHaveLength(43);
    expect(code, `${code} is not base64url`).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code, `${code} carries none of the confusable characters the monospace claim is about`)
      .toMatch(/[lI1O0]/);
  }
  expect(new Set(CODES).size, 'two fixtures are equal, so a per-code assertion could pass twice over')
    .toBe(CODES.length);
});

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

type Sent = { path: string; method: string; body: string };
type Answer = { status: number; body?: string; headers?: Record<string, string> } | 'reject';

/**
 * The NINTH copy of this transport helper (FU-T43-2, still open), and the first that has to answer the
 * BEGIN call differently per case - because AC4's not-twice half is a remount, and what a remount gets back
 * from begin is the whole point of it.
 */
function installTransport(confirm: Answer, begin?: Answer): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    sent.push({ path, method: request.method, body: await request.clone().text() });
    const answer = path === BEGIN_PATH
      ? begin ?? { status: 201, body: JSON.stringify({ provisioningUri: URI }),
        headers: { 'Content-Type': 'application/json' } }
      : confirm;
    if (answer === 'reject') throw new TypeError('Failed to fetch');
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent };
}

/** A 200 carrying exactly these codes, as the server sends one. */
const codesReply = (codes: readonly string[]) => ({
  status: 200,
  body: JSON.stringify({ recoveryCodes: codes }),
  headers: { 'Content-Type': 'application/json' },
});

/** An RFC 9457 document, as the application sends one. `MfaAlreadyEnrolledException` is a 409. */
const problem = (status: number, type: string, title: string) => ({
  status,
  body: JSON.stringify({ type, title, status }),
  headers: { 'Content-Type': 'application/problem+json' },
});
/*
 * **CORRECTED BY T71, WHICH MEASURED IT.** This fixture sent `urn:themistra:mfa-already-enrolled`,
 * titled 'MFA already enrolled'. The server sends neither: measured against the running stack on
 * 2026-12-05, `POST /accounts/me/mfa/totp` on a confirmed account answers
 * `https://checky.pro/problems/mfa-already-enrolled`, titled 'MFA is already enrolled' - the scheme every
 * other problem-type literal in this tree already uses, and the one `api/problemDetail.ts` compares
 * against in production.
 *
 * It was invisible because nothing read the `type` on this path: the screen collapsed every non-ok begin
 * response into one failure. T71 branches on this exact response, so a fixture carrying a string the
 * server never sends would have let the screen branch on it with every test passing.
 */
const ALREADY_ENROLLED = problem(
  409, 'https://checky.pro/problems/mfa-already-enrolled', 'MFA is already enrolled');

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
}

const field = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const heading = (container: HTMLElement) => container.querySelector('h1');
const list = (container: HTMLElement) => container.querySelector<HTMLUListElement>('ul');
const items = (container: HTMLElement) => [...container.querySelectorAll('li')];
const text = (container: HTMLElement) => container.textContent ?? '';

/** `await`ed, or every arm after the first throws "'set value' called on an object that is not a valid
 *  instance of HTMLInputElement" (T51). */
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
async function enrol(confirm: Answer, begin?: Answer): Promise<{ container: HTMLElement; sent: Sent[] }> {
  const { sent } = installTransport(confirm, begin);
  const container = await arrive(MFA_PATH);
  await settleUntil(() => field(container) !== null);
  await type(field(container)!, LIVE_CODE);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settleConfirmed(container);
  return { container, sent };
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

// ===================================================================================================
describe('voluntaryEnrollmentShowsRecoveryCodesExactlyOnce', () => {
  // =================================================================================================
  describe('AC1 every code the server sent is on the screen', () => {
    it('renders all ten, compared against the response rather than against a constant', async () => {
      const { container } = await enrol(codesReply(CODES));

      // COMPARED AGAINST THE RESPONSE. The loop is over the array the stub answered with, so a screen that
      // rendered nine of ten, or the first five, fails here - which `toContain` on a joined string would
      // not reliably catch, and which a hard-coded expected count would stop measuring the moment the
      // fixture changed.
      for (const code of CODES) {
        expect(text(container), `the server sent ${code} and the visitor cannot see it`).toContain(code);
      }
      expect(items(container).map((item) => item.textContent)).toEqual([...CODES]);

      // PAIRED WITH THE OUTCOME, in the same render: the enrollment is confirmed, not merely un-failed.
      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
    });

    it('renders the warning, which is the only thing telling the visitor this will not happen again',
      async () => {
        const { container } = await enrol(codesReply(CODES));
        expect(text(container)).toContain(en.mfa.recoveryCodesWarning);
        expect(text(container)).toContain(en.mfa.recoveryCodesHeading);
      });
  });

  // =================================================================================================
  describe('AC2 the client asserts no count', () => {
    it.each([1, 10, 17])('renders all %i of them, because the contract declares no bound', async (count) => {
      const codes = Array.from({ length: count }, (_, i) => `${CODES[i % CODES.length]}${i}`);
      const { container } = await enrol(codesReply(codes));

      expect(items(container), `the screen rendered a number other than the ${count} it was sent`)
        .toHaveLength(count);
      for (const code of codes) expect(text(container)).toContain(code);
    });

    it('declares no count anywhere in the screen or the primitive', async () => {
      for (const file of [SCREEN, LIST]) {
        const code = stripComments(await read(file));
        // `.slice(` would truncate, `length === 10` would reject, and a literal 10 in a layout would size
        // for a count the schema does not promise. `RecoveryCodesResponse` has no `minItems`/`maxItems`.
        for (const forbidden of [/\.slice\(/, /length\s*[=<>!]==?\s*10/, /\bten\b/i, /\b10\b/]) {
          expect(code, `${file} asserts a recovery-code count the contract does not declare`)
            .not.toMatch(forbidden);
        }
      }
    });
  });

  // =================================================================================================
  describe('AC3 the codes are absent until the server sends them', () => {
    it('shows none before the code is submitted, while the form is still on screen', async () => {
      installTransport(codesReply(CODES));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => field(container) !== null);

      // THE POSITIVE FIRST, so the negative cannot pass on an empty render: the form IS up.
      expect(field(container), 'the confirm form never rendered, so this case measures nothing').not.toBeNull();
      expect(list(container)).toBeNull();
      for (const code of CODES) expect(text(container)).not.toContain(code);
    });

    it('never offers the missing-codes line before a confirmation has happened', async () => {
      /*
       * `codesMissing` IS `status === 'confirmed' && recoveryCodes.length === 0`, and the status term is
       * the half that is easy to drop - the array is empty from the first paint, so a `codesMissing` that
       * forgot the status would make "we could not show your codes" the screen's RESTING state, under a
       * form the visitor has not submitted yet. TR-T68-6 does exactly that and was killed only by an
       * unrelated control case in another suite, which is no measurement of this claim at all.
       */
      installTransport(codesReply(CODES));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => field(container) !== null);

      expect(field(container), 'the form never rendered, so this case measures nothing').not.toBeNull();
      expect(text(container), 'the screen reports codes as unshowable before anything was confirmed')
        .not.toContain(en.mfa.recoveryCodesMissingMessage);
      expect(text(container)).not.toContain(en.mfa.recoveryCodesHeading);
    });

    it.each([
      ['a wrong code', problem(401, 'about:blank', 'Unauthorized')],
      ['no pending enrollment', problem(404, 'about:blank', 'Not Found')],
      ['an already-confirmed enrollment', ALREADY_ENROLLED],
      ['a malformed request', problem(400, 'about:blank', 'Bad Request')],
      ['a transport failure', 'reject' as const],
    ])('shows none when the confirm fails with %s', async (_label, answer) => {
      const { container } = await enrol(answer);

      // THE POSITIVE: the failure line is up, so the screen did reach a decision.
      expect(region(container)?.textContent, 'no failure was reported, so this case measures nothing')
        .toContain(en.mfa.confirmFailureMessage);
      expect(list(container)).toBeNull();
      expect(text(container)).not.toContain(en.mfa.recoveryCodesWarning);
      for (const code of CODES) expect(text(container)).not.toContain(code);
    });
  });

  // =================================================================================================
  describe('AC4 there is no second showing', () => {
    /*
     * THE STRONGER TEST, AND PHASE 3 IS WHY IT IS THIS ONE. The brief proposed asserting that no second
     * request for the codes is made. That measures the client's restraint and nothing about the visitor:
     * it would pass equally if the codes were kept in a module variable and re-rendered from memory. So
     * this case REMOUNTS the screen as a reload would, lets begin answer what the real server answers once
     * an enrollment is confirmed - `MfaAlreadyEnrolledException`, a 409 (`MfaService:90`) - and asserts the
     * codes are gone from the second render. That is what the visitor experiences, and it is true for every
     * mechanism rather than for the one the implementation happens to use.
     */
    it('shows nothing on a remount, because a confirmed enrollment cannot be begun again', async () => {
      const { container: first } = await enrol(codesReply(CODES));
      expect(text(first), 'the first showing did not happen, so the second cannot be the absent one')
        .toContain(CODES[0]!);
      await unmount();

      installTransport(codesReply(CODES), ALREADY_ENROLLED);
      const second = await arrive(MFA_PATH);
      await settleUntil(() => region(second)?.textContent?.includes(en.mfa.beginFailureMessage) === true);

      expect(list(second)).toBeNull();
      expect(text(second)).not.toContain(en.mfa.recoveryCodesWarning);
      for (const code of CODES) {
        expect(text(second), `${code} survived a remount, so it was shown twice`).not.toContain(code);
      }
    });

    it('asks for nothing on the second visit beyond the begin call every mount makes', async () => {
      const { container: first } = await enrol(codesReply(CODES));
      expect(text(first)).toContain(CODES[0]!);
      await unmount();

      const { sent } = installTransport(codesReply(CODES), ALREADY_ENROLLED);
      await arrive(MFA_PATH);
      await settle();

      // ONE call, and it is begin. A screen reaching for the codes again - a GET of a recovery-codes
      // endpoint, a replayed confirm - would show here, and T72's regenerate is a later task's.
      expect(sent.map((call) => `${call.method} ${call.path}`)).toEqual([`POST ${BEGIN_PATH}`]);
    });

    it('is reachable only through the confirm reply: no storage read puts a code back on screen', async () => {
      const { container } = await enrol(codesReply(CODES));
      expect(text(container)).toContain(CODES[0]!);

      // Seed BOTH stores with the codes, then remount. If the screen ever read them back, this is the
      // render where they would reappear - and seeding is the only way to tell "does not read" from
      // "nothing was written", which AC8's spies cannot distinguish on their own.
      localStorage.setItem('recoveryCodes', JSON.stringify(CODES));
      sessionStorage.setItem('recoveryCodes', JSON.stringify(CODES));
      await unmount();

      installTransport(codesReply(CODES), ALREADY_ENROLLED);
      const second = await arrive(MFA_PATH);
      await settleUntil(() => region(second)?.textContent?.includes(en.mfa.beginFailureMessage) === true);
      for (const code of CODES) expect(text(second)).not.toContain(code);
    });
  });

  // =================================================================================================
  describe('AC5 the confirm request is still sent exactly once', () => {
    it('sends one confirm and one begin, across the change from a streamed body to a parsed one', async () => {
      const { sent } = await enrol(codesReply(CODES));
      expect(sent.map((call) => call.path)).toEqual([BEGIN_PATH, CONFIRM_PATH]);
      expect(sent.filter((call) => call.path === CONFIRM_PATH)).toHaveLength(1);
      expect(JSON.parse(sent[1]!.body)).toEqual({ code: LIVE_CODE });
    });
  });

  // =================================================================================================
  describe('AC6 a 200 with no codes is a success with nothing to show', () => {
    it.each([
      ['an empty array', codesReply([])],
      ['no recoveryCodes field', { status: 200, body: JSON.stringify({}),
        headers: { 'Content-Type': 'application/json' } }],
      ['a body that is not JSON', { status: 200, body: 'not json at all',
        headers: { 'Content-Type': 'application/json' } }],
    ])('reports the enrollment as confirmed, and the codes as unshowable, for %s', async (_label, answer) => {
      const { container } = await enrol(answer);

      // THE SUCCESS LINE, NOT THE FAILURE LINE. The server confirmed the enrollment; saying otherwise
      // would be false and would invite a retry that answers 409.
      expect(region(container)?.textContent).toContain(en.mfa.confirmSuccessMessage);
      expect(region(container)?.textContent).not.toContain(en.mfa.confirmFailureMessage);
      expect(text(container)).toContain(en.mfa.recoveryCodesMissingMessage);
      // and NO list, not an empty one: a `<ul>` announcing "list, 0 items" is worse than none.
      expect(list(container)).toBeNull();
      expect(text(container)).not.toContain(en.mfa.recoveryCodesWarning);
    });

    /*
     * D8, AND NOTHING MEASURED IT UNTIL A MUTANT SURVIVED. `TR-T68-23` rewrites the warning to "Save these
     * somewhere safe. You can always view them again later." - and every case in this suite passed, because
     * they all compare the rendered text to `en.mfa.recoveryCodesWarning` and the mutation moves both sides
     * together. A catalogue value can be assigned any sentence at all; set equality and render assertions
     * cannot see the difference.
     *
     * The sentence is false in the direction that matters. `MfaService.confirm` persists only
     * `Hashing.sha256(rawCode)`, so nothing can show a code again; T72's regenerate mints a DIFFERENT set
     * and needs a password and a live code to do it. Copy promising a second look is an invitation not to
     * bother saving them, which is precisely the harm `agents.md:58` exists to prevent.
     */
    it('promises no second look, because there is none to promise', () => {
      const warning = en.mfa.recoveryCodesWarning;
      for (const promise of [/\bagain\b/i, /\blater\b/i, /retrieve/i, /\bview\b/i, /\bsupport\b/i,
        /\bre-?send\b/i, /\brecover them\b/i, /\banytime\b/i, /\bany time\b/i]) {
        expect(warning, `the one-time warning offers a remedy that does not exist: "${warning}"`)
          .not.toMatch(promise);
      }
      // POSITIVE, in the same case: it must actually SAY this is the only showing. A warning that merely
      // avoids promising a remedy, while saying nothing about scarcity, passes the loop above and tells
      // the visitor nothing.
      expect(warning, 'the warning never says this is the only time the codes are shown')
        .toMatch(/only time|\bonce\b/i);
    });

    it('shows the warning and no missing line when codes DO arrive, which is the other half', async () => {
      const { container } = await enrol(codesReply(CODES));
      expect(text(container)).toContain(en.mfa.recoveryCodesWarning);
      expect(text(container), 'the missing line is showing while codes are on screen')
        .not.toContain(en.mfa.recoveryCodesMissingMessage);
    });

    it('derives the empty case rather than storing it, so the two cannot disagree', async () => {
      const code = stripComments(await read(SCREEN));
      // D4, and Phase 3 proposed the opposite. A second `useState` could hold `missing === false` while the
      // array is empty; a derived value cannot. There is exactly one state for the codes.
      expect(code.match(/useState<readonly string\[\]>/g) ?? []).toHaveLength(1);
      /*
       * **NARROWED BY T70, AND THE OLD SHAPE WAS A FILE-SCOPED NEEDLE FOR A ONE-DECLARATION CLAIM.** This
       * read `.not.toMatch(/useState(<[^>]*>)?\(\s*(false|true)\s*\)/)` - no boolean state ANYWHERE in
       * the file - and T70 broke it with `useState(false)` for the acknowledgement, a state that has
       * nothing to do with the empty-codes case and cannot contradict the array. The claim was never "this
       * screen holds no boolean"; it was "the empty case is not a state of its own". So the needle now
       * keys on the NAME, which is what makes a declaration the thing this case is about.
       *
       * This is the project's recurring defect class, found a third time: a scan that reads something real
       * and says it about something else (T69's AC8 searched a whole suite for `/recovery/i` and matched
       * its own prose; T70's own union pin parsed the first `for (const forbidden of [` in T66 and read the
       * off-origin scan).
       */
      expect(code, 'the empty case is stored in its own state, which can contradict the array')
        .not.toMatch(/\[\s*\w*(?:[Mm]issing|[Ee]mpty|[Hh]asCodes|[Nn]oCodes)\w*\s*,/);
      expect(code, 'a setter for the empty case exists, so something can set it independently of the array')
        .not.toMatch(/setCodesMissing|setMissing|setHasCodes/);
      /*
       * THE WHOLE EXPRESSION IS PINNED, INCLUDING THE STATUS TERM, AND THAT TERM IS WHY THIS IS A SOURCE
       * CLAIM RATHER THAN A BEHAVIOURAL ONE. `codesMissing` is read in exactly one place - inside the
       * `status === 'confirmed' ?` branch - so dropping `status === 'confirmed' &&` from the derivation
       * changes NOTHING a visitor or a render can observe. TR-T68-6 does exactly that and survived a
       * behavioural case written specifically for it, because the term is structurally redundant with the
       * render guard.
       *
       * It is kept, and pinned, for the reason belt-and-braces is ever worth keeping: the predicate is
       * then TRUE ON ITS OWN, so a later task that reads `codesMissing` anywhere else - a second render
       * site, an effect, a log line - inherits a correct value instead of one that silently depends on
       * where it is used. A source pin is the only instrument that can protect a claim with no
       * observable effect, which is also why the harness row for it expects to die here and nowhere else.
       */
      /*
       * **TASK 72 WIDENED THE STATUS TERM AND DID NOT DROP IT, which is the distinction this pin exists
       * to police.** The term was `status === 'confirmed'`; it is now `showingCodes`, which is
       * `status === 'confirmed' || status === 'regenerated'` - the same display reached from a second
       * cause. The reasoning above is untouched: the predicate is still TRUE ON ITS OWN, so a later
       * reader still inherits a correct value rather than one depending on where it is used.
       *
       * Both halves are pinned, because `showingCodes` naming a status term is the whole point - a
       * `showingCodes` derived from anything but the status would satisfy the first line and gut the claim.
       */
      expect(code, 'the empty case is not derived from the array, status and all')
        .toMatch(/const codesMissing = showingCodes && recoveryCodes\.length === 0;/);
      expect(code, 'showingCodes is no longer derived from the status, so the status term has been '
        + 'dropped from the empty case by indirection rather than by deletion')
        .toMatch(/const showingCodes = status === 'confirmed' \|\| status === 'regenerated';/);
    });

    /*
     * THE RESET IS UNCONDITIONAL, AND THIS PIN EXISTS BECAUSE PHASE 8 SAID IT ALREADY DID.
     *
     * Kimi's I14 credited "the source pin for `setRecoveryCodes(body?.recoveryCodes ?? [])`" as the real
     * protection for TR-T68-7. There was no such pin - not in this suite and not anywhere in the tree.
     * The claim was invented, and it is the kind of invention worth acting on rather than only correcting:
     * TR-T68-7's only killer was `loginChallenge`'s permitted-HIT-COUNT scans moving because the mutated
     * source spells `recoveryCodes` a different number of times, which measures nothing about behaviour.
     *
     * NO BEHAVIOURAL CASE CAN REPLACE IT WHILE D7 HOLDS: keeping a stale array across a failure needs a
     * success followed by a failure, and the form unmounts the moment the status is `confirmed`, so there
     * is no second submit to fail. A source pin is therefore the only honest instrument available - the
     * same conclusion the derivation pin above reached, for the same reason.
     *
     * What it pins is that the assignment is a STATEMENT and not a guarded one. `if (body?.recoveryCodes)`
     * would leave the previous array in place on a response that carried none, which is the whole defect.
     */
    it('resets the codes on every settled confirm, not only when the reply carried some', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code, 'the reset is guarded, so a response with no codes leaves the previous array in place')
        .toMatch(/\n\s*setRecoveryCodes\(body\?\.recoveryCodes \?\? \[\]\);/);
      expect(code, 'the assignment became conditional').not.toMatch(/if\s*\([^)]*\)\s*setRecoveryCodes/);
      /*
       * **TWO SITES SINCE TASK 72, AND THE CLAIM IS NOW ABOUT THEIR SHAPE RATHER THAN THEIR NUMBER.**
       * This read `toHaveLength(1)` to stop an unconstrained second writer appearing. R13 adds a
       * legitimate one - a regeneration replaces the set - so counting alone would either forbid the
       * specification or, if simply bumped to 2, permit a second writer of any shape at all.
       *
       * So both sites are required to be the same guarded assignment: `?? []`, unconditional on a settled
       * response. That is what keeps "no earlier response survives into a later state" true for the
       * regenerate call as well as the confirm call.
       */
      const assignments = code.match(/setRecoveryCodes\([^)]*\)/g) ?? [];
      expect(assignments, 'the assignment sites are not the two this screen should have')
        .toHaveLength(2);
      for (const assignment of assignments) {
        expect(assignment, 'an assignment site does not default an absent array to empty, so a reply '
          + 'carrying no codes would leave the previous set rendered').toContain('?? []');
      }
    });
  });

  // =================================================================================================
  describe('AC7 no code reaches the console (agents.md:82)', () => {
    it('logs nothing on the happy path, and the spy is proven to intercept', async () => {
      const spies = (['log', 'info', 'warn', 'error', 'debug'] as const)
        .map((name) => vi.spyOn(console, name).mockImplementation(() => undefined));

      const { container } = await enrol(codesReply(CODES));
      expect(text(container), 'the codes never rendered, so nothing could have been logged')
        .toContain(CODES[0]!);

      const logged = JSON.stringify(spies.map((spy) => spy.mock.calls));
      for (const code of CODES) {
        expect(logged, `${code} was written to the console, which agents.md:82 forbids outright`)
          .not.toContain(code);
      }
      expect(logged, 'a fragment of a code was logged').not.toContain('ZQXJ');

      // THE CONTROL. A spy that intercepts nothing makes every assertion above vacuous, and this is the
      // only way to tell "nothing was logged" from "nothing was watched".
      console.warn('ZQXJ-control');
      expect(JSON.stringify(spies.map((spy) => spy.mock.calls)), 'the console spies intercept nothing')
        .toContain('ZQXJ-control');
    });

    it('names no logging or analytics call in either new file', async () => {
      for (const file of [SCREEN, LIST]) {
        const code = stripComments(await read(file));
        for (const forbidden of [/console\./, /\bgtag\b/, /analytics/i, /\btrack\(/, /Sentry/]) {
          expect(code, `${file} reaches for a log or an analytics sink`).not.toMatch(forbidden);
        }
      }
    });
  });

  // =================================================================================================
  describe('AC8 the codes reach no storage API', () => {
    it('writes no code to localStorage, sessionStorage, a cookie or IndexedDB', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const { container } = await enrol(codesReply(CODES));
      expect(text(container), 'the codes never rendered, so nothing could have been stored')
        .toContain(CODES[0]!);

      const written = JSON.stringify(setItem.mock.calls);
      for (const code of CODES) expect(written).not.toContain(code);
      expect(written).not.toContain('ZQXJ');
      expect(document.cookie).not.toContain('ZQXJ');
      expect(JSON.stringify(localStorage)).not.toContain('ZQXJ');
      expect(JSON.stringify(sessionStorage)).not.toContain('ZQXJ');

      // THE CONTROL, for the same reason AC7 has one.
      sessionStorage.setItem('control', 'ZQXJ-control');
      expect(JSON.stringify(sessionStorage)).toContain('ZQXJ-control');
    });

    it('names no persistence API in either new file, which T69 will own in full', async () => {
      for (const file of [SCREEN, LIST]) {
        const code = stripComments(await read(file));
        for (const forbidden of [/localStorage/, /sessionStorage/, /document\.cookie/, /indexedDB/i]) {
          expect(code, `${file} names a persistence API, which L16's carve-out does not cover`)
            .not.toMatch(forbidden);
        }
      }
    });
  });

  // =================================================================================================
  describe('AC9 the codes are a real list, described by the warning', () => {
    it('is a ul with one li per code and an accessible name from the catalogue', async () => {
      const { container } = await enrol(codesReply(CODES));
      const ul = list(container);

      expect(ul, 'the codes are not in a list, so a screen reader announces unrelated paragraphs')
        .not.toBeNull();
      expect(ul!.getAttribute('aria-label')).toBe(en.mfa.recoveryCodesAccessibleName);
      expect(items(container)).toHaveLength(CODES.length);
      // every item is INSIDE that list, not merely in the document
      expect([...ul!.querySelectorAll('li')]).toHaveLength(CODES.length);
    });

    it('points aria-describedby at the element that renders the warning, not at a missing id', async () => {
      const { container } = await enrol(codesReply(CODES));
      const described = list(container)!.getAttribute('aria-describedby');

      expect(described, 'the list carries no description, so a rotor user can skip the warning')
        .not.toBeNull();
      const target = container.querySelector(`#${described!}`);
      expect(target, `aria-describedby points at #${described}, which nothing renders`).not.toBeNull();
      expect(target!.textContent, 'the description is not the one-time warning')
        .toBe(en.mfa.recoveryCodesWarning);
    });

    it('renders each code in a monospace, breakable item, which is a correctness claim', async () => {
      const { container } = await enrol(codesReply(CODES));
      for (const item of items(container)) {
        // base64url contains l, I, 1, O and 0 - indistinguishable in a proportional face, and a visitor
        // who mis-transcribes one is locked out with no way to learn which character was wrong.
        expect(item.className, 'a recovery code is rendered in a proportional face').toContain('font-mono');
        // 43 characters with no spaces do not wrap without this, and overflow a phone viewport.
        expect(item.className, 'a 43-character unbroken token will overflow a narrow viewport')
          .toContain('break-all');
      }
    });
  });

  // =================================================================================================
  describe('AC10 focus and reading order', () => {
    it('leaves focus on the heading, so the codes are read from the top', async () => {
      const { container } = await enrol(codesReply(CODES));
      expect(document.activeElement, 'focus moved off the heading, so the warning can be missed')
        .toBe(heading(container));
    });

    it('puts the warning before the list in document order', async () => {
      const { container } = await enrol(codesReply(CODES));
      const warning = container.querySelector(`#${list(container)!.getAttribute('aria-describedby')}`)!;
      // `DOCUMENT_POSITION_FOLLOWING` on the warning means the list comes after it in reading order.
      expect(warning.compareDocumentPosition(list(container)!)
        & Node.DOCUMENT_POSITION_FOLLOWING, 'the list is read before the warning that explains it')
        .toBeTruthy();
    });

    it('unmounts the field, the QR and the provisioning URI, which T67 made exclusive', async () => {
      const { container } = await enrol(codesReply(CODES));
      expect(field(container), 'the confirm form is still up beside the codes').toBeNull();
      expect(container.querySelector('svg[role="img"]')).toBeNull();
      expect(text(container)).not.toContain(URI);
      expect(list(container), 'nothing rendered at all, so these absences mean nothing').not.toBeNull();
    });
  });

  // =================================================================================================
  describe('AC11 every word comes from the catalogue', () => {
    it('declares exactly the mfa keys the screen uses, in both directions', async () => {
      const code = await read(SCREEN);
      const used = new Set([...code.matchAll(/t\('(mfa\.[A-Za-z]+)'\)/g)].map((m) => m[1]!));
      const declared = new Set(Object.keys(en.mfa).map((key) => `mfa.${key}`));

      expect([...used].sort(), 'the screen reads a key the catalogue does not declare')
        .toEqual([...used].filter((key) => declared.has(key)).sort());
      expect([...declared].sort(), 'the catalogue declares an mfa key nothing renders')
        .toEqual([...declared].filter((key) => used.has(key)).sort());
      for (const key of ['mfa.recoveryCodesHeading', 'mfa.recoveryCodesWarning',
        'mfa.recoveryCodesAccessibleName', 'mfa.recoveryCodesMissingMessage']) {
        expect(used, `${key} is declared but never read`).toContain(key);
      }
    });

    it('spells no catalogue sentence in either new file, as a string OR as JSX text', async () => {
      /*
       * BOTH SHAPES, which is T67's Phase 10 lesson: its first version of this scan matched only quoted
       * sentences, so `<Text>Your recovery codes</Text>` - the likeliest way copy drifts out of the
       * catalogue - went straight through it and a mutation row survived. The lookarounds stop a sentence
       * matching inside a longer identifier.
       */
      const spelled = (sentence: string) => new RegExp(
        `(?<![A-Za-z0-9_$])${sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_$])`);
      for (const file of [SCREEN, LIST]) {
        const code = stripComments(await read(file));
        for (const sentence of Object.values(en.mfa)) {
          expect(code, `${file} spells "${sentence}" instead of reading it from the catalogue`)
            .not.toMatch(spelled(sentence));
        }
      }
    });

    it('keeps the codes themselves out of the catalogue, as the provisioning URI is', () => {
      for (const sentence of Object.values(en.mfa)) {
        expect(sentence, 'a recovery code is in the catalogue, which is server-issued secret material')
          .not.toMatch(/^[A-Za-z0-9_-]{40,}$/);
      }
    });
  });

  // =================================================================================================
  describe('AC12 the list is a design-system primitive', () => {
    it('is exported from the barrel and renders exactly a ul and an li', async () => {
      const barrel = await read('app/ui/index.ts');
      expect(barrel).toContain("export { RecoveryCodeList } from './RecoveryCodeList';");
      expect([...new Set(lowercaseJsxTags(stripComments(await read(LIST))))].sort())
        .toEqual(['li', 'ul']);
    });

    it('is rendered by the screen, which spells no lowercase element of its own', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code).toContain('<RecoveryCodeList');
      expect(lowercaseJsxTags(code), 'the feature renders a bare element, which app/ui forbids')
        .toEqual([]);
    });

    it('takes no className and no style, so a consumer cannot restyle a secret', async () => {
      const code = await read(LIST);
      for (const forbidden of [/className\??:/, /style\??:/]) {
        expect(code, 'the primitive accepts styling from its caller, which rule 2 forbids')
          .not.toMatch(forbidden);
      }
      // POSITIVE: the three props it DOES take.
      expect(code).toMatch(/codes: readonly string\[\]/);
      expect(code).toMatch(/label: string/);
      expect(code).toMatch(/'aria-describedby'\?: string/);
    });

    it('keys each item by the code, not by its index', async () => {
      const code = stripComments(await read(LIST));
      expect(code, 'items are keyed by index, so two renders of different sets share DOM nodes')
        .toMatch(/key=\{code\}/);
      expect(code).not.toMatch(/key=\{(i|index|idx)\}/);
    });
  });

  // =================================================================================================
  describe('AC13 nothing new is reached for', () => {
    it('adds no route, and the screen is still the one the route table attaches', async () => {
      const routes = stripComments(await read('app/routes.tsx'));
      for (const forbidden of [/recovery/i, /backup/i]) {
        expect(routes, 'a route was added for something that is part of the enrollment screen')
          .not.toMatch(forbidden);
      }
      const { container } = await enrol(codesReply(CODES));
      expect(list(container), 'the codes did not render through the real route table').not.toBeNull();
    });

    it('calls nothing off-origin, and names no absolute URL in either new file', async () => {
      const { sent } = await enrol(codesReply(CODES));
      expect(sent.map((call) => call.path)).toEqual([BEGIN_PATH, CONFIRM_PATH]);
      for (const file of [SCREEN, LIST]) {
        expect(stripComments(await read(file)), `${file} names an absolute URL`)
          .not.toMatch(/https?:\/\//);
      }
    });
  });

  // =================================================================================================
  describe('AC14 the task claims nothing T69 to T72 own', () => {
    const EXCLUDED: readonly [number, string][] = [
      // READ FROM `spec/frontend/tasks.md:135-138`, NOT RECALLED - and the case below is what forced that.
      // Three of these four were written from memory first and three were wrong: T70 as
      // `recoveryCodeAcknowledgementGatesCompletion`, T71 as `mfaDisableRequiresPasswordAndCode` (the two
      // words swapped), T72 as `recoveryCodeRegenerationInvalidatesOldCodes`. Only T69's was right. This
      // is the project's "recited tables are wrong" failure in its purest form, and it is the reason this
      // exclusion list is asserted against the spec file rather than merely written down.
      [69, 'recoveryCodesNeverPersistedClientSide'],
      [70, 'recoveryCodesRequireAcknowledgement'],
      [71, 'disableMfaRequiresPasswordAndCode'],
      [72, 'regenerateRecoveryCodesShowsOnce'],
    ];

    it('CITES each later task by the verification name the spec gives it', async () => {
      const tasks = await readFile(join(srcDir, '../../spec/frontend/tasks.md'), 'utf8');
      for (const [number, verification] of EXCLUDED) {
        expect(tasks, `task ${number} no longer carries the verification this exclusion cites`)
          .toMatch(new RegExp(`^${number}\\. \\*\\*.*\`${verification}\``, 'm'));
      }
    });

    it('builds none of what those tasks own', async () => {
      const code = stripComments(await read(SCREEN));
      // `/recovery/i` IS NOT HERE AND CANNOT BE: it is this task's own subject, which is exactly why T66
      // and T67 both carried it and why both dropped it now. What is left is the four later tasks.
      // TASK 70 REMOVED `/acknowledge/i`, from all three of these scans in one edit. See T66's note:
      // three lists against one file make the UNION the effective rule, so a needle that leaves one list
      // and stays in two has not been removed at all. `recoveryCodesRequireAcknowledgement.test.tsx`'s
      // AC12 is where that union is now stated, applied and pinned row by row.
      // TASK 71 REMOVED ITS OWN THREE NEEDLES - `/\bdisable\b/i`, `/currentPassword/` and
      // `/PasswordField/` - because R12 is now built on this screen and a scan forbidding it would be
      // refusing the specification. T72's stay. The union is re-stated in
      // `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12, which asserts this list is exactly its row.
      /*
       * **TASK 72 TOOK THE LAST TWO, AND THERE IS NO LATER TASK LEFT TO FORBID.** `/regenerate/i` and
       * `/recovery-codes/` named R13, now built on this screen, so keeping them would be this scan
       * refusing the specification - the mistake T71's note above describes for its own three.
       *
       * An empty list is not a rule. What replaces it is the positive claim the list was always standing
       * in for: this screen names exactly the three MFA paths the sequence ends with, so a FOURTH means a
       * later task exists again and these scans need a needle for it once more.
       */
      for (const forbidden of [] as RegExp[]) {
        expect(code, 'the screen reaches into a later task in the MFA sequence').not.toMatch(forbidden);
      }
      expect([...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)].map((m) => m[1]!))].sort(),
        'the screen names an MFA path beyond the three this sequence ends with').toEqual([
        '/accounts/me/mfa/recovery-codes',
        '/accounts/me/mfa/totp',
        '/accounts/me/mfa/totp/confirm',
      ]);
      // THREE SINCE TASK 72: begin, confirm and regenerate. A FOURTH would be a request this sequence
      // has no endpoint for - the paths asserted just above are the whole of it.
      expect(code.match(/\.POST\(/g) ?? [], 'a fourth request was added to this screen').toHaveLength(3);
    });

    /*
     * THE THIRD CONSECUTIVE TASK HAS NOW NARROWED THE SAME SCAN, AND NOTHING WAS WATCHING THE REMAINDER.
     * `TR-T68-27` deletes `/regenerate/i` from T66's forbidden list and SURVIVED - so a fourth task could
     * have emptied that scan one needle at a time and no instrument would have noticed. T66 dropped two
     * needles for T67 and T67 dropped one for T68, each time leaving a comment rather than a check.
     *
     * This pins the REMAINDER rather than the history: whatever T68 did not take must still be forbidden
     * in both predecessors. It is deliberately a claim about their source, because the alternative -
     * re-asserting their behaviour here - would duplicate two suites that already pass.
     */
    /*
     * **SUPERSEDED BY T70's AC12, AND NARROWED RATHER THAN DELETED.** This case pinned the REMAINDER: that
     * both predecessors still forbade the three needles T68 did not take. T70 found the stronger version of
     * the same claim - all three scans read the SAME file with DIFFERENT lists, so the effective rule is
     * their UNION, which no list states - and `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12 now
     * states that union, applies it, and pins each of the three lists to its row in both directions.
     *
     * What survives here is the half that is about THIS task: the word T68 was allowed to take is gone from
     * both predecessors, which is the direction that says T68 was really built. The remainder half is
     * delegated by name so a reader of this file is not left believing nothing watches it.
     */
    it('leaves both predecessors no longer forbidding the word T68 took (remainder: T70 AC12)', async () => {
      // COMMENTS STRIPPED, and this case needed it on its first run: both predecessors DISCUSS
      // `/recovery/i` at length in the comments recording why they dropped it, so the check below
      // matched their own explanation rather than their code - the project's "scans must strip comments"
      // failure, in a scan whose whole subject is other files' scans.
      const t66 = stripComments(await read('features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx'));
      const t67 = stripComments(await read('features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx'));

      const t70 = await read('features/mfa/recoveryCodesRequireAcknowledgement.test.tsx');
      expect(t70, 'the suite this case delegates the remainder to no longer pins the predecessors, so a '
        + 'scope scan could be emptied one needle at a time again')
        .toMatch(/pins every predecessor to exactly the union, in both directions/);
      // AND THE ONE THEY BOTH GAVE UP IS GONE FROM BOTH, which is the other direction: a predecessor still
      // forbidding `/recovery/i` would mean T68 was never built.
      expect(t66, 'T66 still forbids the word this task exists to render').not.toContain('/recovery/i');
      expect(t67, 'T67 still forbids the word this task exists to render').not.toContain('/recovery/i');
    });

    /*
     * **NARROWED BY T70, NOT DELETED, AND ONLY ONE OF ITS THREE ASSERTIONS STOPPED BEING TRUE.** This case
     * read "gates completion on nothing, which is T70's to add and not T68's" and asserted no checkbox, no
     * submit control and a rendered list. T70 built the checkbox, so that line is gone; the other two
     * survive untouched, and `submitControl` surviving is a small piece of evidence that the design-system
     * layer's rule 2 does real work - T70's copy control is an `ActionButton`, which sets `type="button"`
     * INSIDE itself, so it cannot become the submit this case forbids.
     *
     * What is left is T68's own claim rather than a statement about T70: **the codes are not themselves
     * gated.** They render on confirmation with no interaction at all, and nothing must be clicked for
     * them to appear. T70's gate stands between the visitor and the way ONWARD, never between them and the
     * codes - and `recoveryCodesRequireAcknowledgement`'s AC4 is where that is asserted from the other
     * side.
     */
    it('renders the codes with no interaction at all, because only the way onward is T70\'s to gate', async () => {
      const { container } = await enrol(codesReply(CODES));
      expect(list(container), 'nothing rendered, so these claims mean nothing').not.toBeNull();
      for (const code of CODES) {
        expect(text(container), `${code} needed an interaction to appear`).toContain(code);
      }
      expect(submitControl(container), 'a control is still awaiting the visitor after confirmation')
        .toBeNull();
    });
  });
});
