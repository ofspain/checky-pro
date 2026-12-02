import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBLEM_CURRENT_PASSWORD_MISMATCH, PROBLEM_VALIDATION_ERROR } from '@themistra/api-client';
import {
  ACCOUNT_PATH, APP_BASENAME, appRoutes, REGISTER_PATH, REGISTER_SENT_PATH,
} from '../../app/routes';
import { classifyRejection } from '../../api/problemDetail';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';

/**
 * T56 - R17 clause 1: **a breach rejection shows the server's message as returned.**
 *
 * **THE DISCRIMINATOR IS `type`, NOT THE STATUS**, and that is the whole shape of this task.
 * `/accounts/me/password` answers two different failures with the same `400`: a wrong current password
 * (`current-password-mismatch`, a title and **no** `detail`) and a rejected new one (`validation-error`,
 * carrying the `detail` R17 wants shown). A screen keying on the status cannot tell them apart; one
 * rendering `detail` unconditionally shows an **empty message** for the mismatch.
 *
 * **THE VERIFICATION NAME CARRIES T57'S CLAUSE TOO.** `spec/frontend/tasks.md:105` names
 * `breachRejectionShowsServerMessageWithoutClientLookup` - both that the message is shown AND that no
 * client lookup happened. T57 closed the second with a tree-wide scan over every root the SPA ships
 * from. AC9 **cites** it rather than re-proving it, the T173 pattern, so a rename breaks this suite.
 *
 * **THE BUG THIS TASK FIXES WAS MEASURED, NOT INFERRED.** `RegisterScreen` navigated to "Check your
 * email" on a 400, because `openapi-fetch` RESOLVES for every HTTP answer and rejects only on a parse
 * failure - which `parseAs: 'stream'` prevents. A probe through the real route table landed on
 * `/app/register/sent` for an account that was never created.
 *
 * **AND THE OBVIOUS REPAIR WAS WRONG.** `response.ok` would have broken two existing suites, which send
 * **409 and 500** and require this screen to navigate anyway, because R2's acknowledgement must be
 * identical and a conflict is exactly where a difference would leak that the email exists. So only a
 * recognised POLICY rejection stays on the form. AC5 is that claim and TR123 is the row for the mistake.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const BREACH = 'Password has appeared in a known data breach';
const TOKEN = 'a-token-this-tab-holds';

type Sent = { path: string };
let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** One reply for every request, so a case says only what it is about. */
function installTransport(status: number, body: string | null = null,
  contentType: string | null = 'application/problem+json'): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({ path: new URL(request.url).pathname });
    return new Response(body, {
      status,
      ...(contentType === null ? {} : { headers: { 'Content-Type': contentType } }),
    });
  }));
  return { sent };
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/** Arrives through the REAL route table, fills every field, submits. Drives either screen. */
async function drive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`],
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
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  for (const field of container.querySelectorAll<HTMLInputElement>('input')) {
    await act(async () => {
      setter.call(field, field.type === 'password' ? 'a-password-nobody-chose' : 'someone@example.test');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  await act(async () => { container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
  await settle();
  return container;
}

const problem = (type: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ type, status: 400, ...extra });

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => { root.unmount(); });
    container.remove();
  }
  mounted = undefined;
  router = undefined;
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('breachRejectionShowsServerMessageWithoutClientLookup', () => {
  describe('AC1 a policy rejection shows the server sentence, verbatim', () => {
    it('renders the breach sentence exactly as the server returned it (change password)', async () => {
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: BREACH }));
      const container = await drive(ACCOUNT_PATH);

      expect(container.textContent, 'the server sentence is not on the screen').toContain(BREACH);
      // NOT the generic line. Without this the case passes on a screen that shows both, which is the
      // shape a careless fallback produces.
      expect(container.textContent, 'the generic line is shown alongside the server copy')
        .not.toContain(en.account.failureMessage);
    });

    it('shows whatever the server said, not a breach-specific string', async () => {
      // OQ-T56-8: three policy reasons share `validation-error` and differ only in this sentence. A
      // screen that matched `detail` for the word "breach" would pass the case above and fail this one.
      const lengthReason = 'Password must be between 12 and 128 characters';
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: lengthReason }));
      const container = await drive(ACCOUNT_PATH);

      expect(container.textContent).toContain(lengthReason);
      expect(container.textContent).not.toContain('breach');
    });
  });

  describe('AC2 a mismatch shows OUR copy, because that problem carries no detail', () => {
    it('renders the mismatch line and never an empty message', async () => {
      installTransport(400, problem(PROBLEM_CURRENT_PASSWORD_MISMATCH,
        { title: 'Current password is incorrect' }));
      const container = await drive(ACCOUNT_PATH);

      expect(container.textContent).toContain(en.account.mismatchMessage);
      // THE POSITIVE ANCHOR IS NOT ENOUGH ON ITS OWN (D-T54-3): a screen rendering `detail`
      // unconditionally would show an EMPTY region here and this case must distinguish that from our
      // copy, so the region's text is asserted non-trivial rather than merely present.
      const text = container.textContent ?? '';
      expect(text.length, 'the failure renders nothing at all').toBeGreaterThan(
        en.account.heading.length + en.account.mismatchMessage.length - 1,
      );
      expect(text, 'the server title leaked instead of our copy').not.toContain('Current password is');
    });
  });

  describe('AC3, AC4, AC5 registration stays on the form for a policy rejection ONLY', () => {
    it('keeps the visitor on the register form and shows the server sentence', async () => {
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: BREACH }));
      const container = await drive(REGISTER_PATH);

      expect(router!.state.location.pathname,
        'a policy rejection still navigates to the acknowledgement, which is the bug T56 fixes')
        .toBe(`${APP_BASENAME}/${REGISTER_PATH}`);
      expect(container.textContent).toContain(BREACH);
      expect(container.querySelector('form'), 'the form is gone, so the visitor cannot correct it')
        .not.toBeNull();
    });

    it('leaves the password field filled so it can be edited (OQ-T56-7)', async () => {
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: BREACH }));
      const container = await drive(REGISTER_PATH);

      const field = container.querySelector<HTMLInputElement>('input[type="password"]');
      expect(field?.value, 'the password was cleared, discarding what the visitor typed')
        .toBe('a-password-nobody-chose');
    });

    it.each([
      ['202, the acknowledgement path (AC4)', 202, '{}'],
      ['409, which R2 requires to look identical (AC5)', 409, null],
      ['500 (AC5)', 500, null],
      ['a 400 whose type is not one we know', 400, '{"type":"https://example.test/problems/other"}'],
      ['a 400 validation-error with NO detail, so there is no message to show', 400,
        problem(PROBLEM_VALIDATION_ERROR)],
    ])('still navigates on %s', async (_label, status, body) => {
      /*
       * THE ROWS THAT WOULD HAVE BROKEN ON `response.ok`. T47 and R2 require the acknowledgement to be
       * identical whether or not the email exists, and `registrationAcknowledgementIsIdenticalFor
       * ExistingAndNewEmails` plus `registrationAcceptsTwelveAndOneTwentyEightCodePoints` already send
       * 409 and 500 for exactly that reason. The last two rows are the narrow ones: a 400 is not enough
       * to stay on the form - it must be a type we recognise carrying a sentence to show.
       */
      installTransport(status, body);
      await drive(REGISTER_PATH);

      expect(router!.state.location.pathname).toBe(`${APP_BASENAME}/${REGISTER_SENT_PATH}`);
    });
  });

  describe('AC6 the sentence came from the RESPONSE, not from the screen', () => {
    it('renders a sentence that exists nowhere in the source (provenance)', async () => {
      /*
       * PROVENANCE HAS TWO ENDS AND THE DOM SEES NEITHER - T45 measured a screen that passed 126/126 on
       * interpolated literals until the mutant was applied, and T52's TR50 is a hardcoded fallback
       * BESIDE the correct read. So this case does both halves: a sentence no source file could have
       * contained, and a scan proving neither screen spells breach copy of its own.
       */
      const impossible = 'zzq-provenance-sentinel-' + String(Date.now());
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: impossible }));
      const container = await drive(ACCOUNT_PATH);

      expect(container.textContent, 'the screen cannot be rendering what the response carried')
        .toContain(impossible);
    });

    it('neither screen spells any breach vocabulary of its own', async () => {
      for (const file of ['features/account/ChangePasswordScreen.tsx',
        'features/account/RegisterScreen.tsx', 'i18n/catalogue.ts']) {
        const code = await readFile(join(srcDir, file), 'utf8');
        const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
        for (const needle of [/breach/i, /pwned/i, /data breach/i]) {
          expect(stripped, `${file} composes breach copy, so R17's "as returned" is not what ships`)
            .not.toMatch(needle);
        }
      }
    });

    it('renders through Text, so React escapes it and no raw HTML path exists (OQ-T56-6)', async () => {
      for (const file of ['features/account/ChangePasswordScreen.tsx',
        'features/account/RegisterScreen.tsx']) {
        // COMMENTS STRIPPED, and this case is why: `RegisterScreen`'s own comment NAMES
        // `dangerouslySetInnerHTML` to record that it is forbidden, so the unstripped scan failed on the
        // prose that documents the rule. T52's lesson inverted - there a leak detector's needle was the
        // screen's own copy; here it is the scan's own explanation. The rule is about what the code DOES.
        const code = (await readFile(join(srcDir, file), 'utf8'))
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
        expect(code, `${file} can inject markup, and this string comes from a response body`)
          .not.toContain('dangerouslySetInnerHTML');
      }
      // And the escaping is real rather than assumed: a detail carrying markup renders as text.
      installTransport(400, problem(PROBLEM_VALIDATION_ERROR, { detail: '<img src=x onerror=alert(1)>' }));
      const container = await drive(ACCOUNT_PATH);
      expect(container.querySelector('img'), 'the server sentence was parsed as HTML').toBeNull();
      expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
    });
  });

  describe('AC7 the three shapes of `error`, all measured', () => {
    it.each([
      ['a malformed body, where the library hands back a STRING', 'not json at all', 'text/plain'],
      ['an empty body, where it hands back undefined', null, null],
      ['a body that is valid JSON but not an object', '"a bare string"', 'application/problem+json'],
    ])('falls back to the generic line on %s', async (_label, body, contentType) => {
      installTransport(400, body, contentType);
      const container = await drive(ACCOUNT_PATH);

      expect(container.textContent, 'the screen crashed or showed nothing').toContain(
        en.account.failureMessage);
    });

    it('CONTROL: the classifier is exhaustive over those shapes, without a render', () => {
      // The pure function exercised directly, so a change to it is measured even if both screens stop
      // calling it. `policy` requires a NON-EMPTY detail: a validation-error with none is not a message.
      expect(classifyRejection(undefined)).toEqual({ kind: 'unknown' });
      expect(classifyRejection('not json at all')).toEqual({ kind: 'unknown' });
      expect(classifyRejection(null)).toEqual({ kind: 'unknown' });
      expect(classifyRejection({ type: PROBLEM_VALIDATION_ERROR })).toEqual({ kind: 'unknown' });
      expect(classifyRejection({ type: PROBLEM_VALIDATION_ERROR, detail: '' })).toEqual({ kind: 'unknown' });
      expect(classifyRejection({ type: PROBLEM_VALIDATION_ERROR, detail: BREACH }))
        .toEqual({ kind: 'policy', message: BREACH });
      expect(classifyRejection({ type: PROBLEM_CURRENT_PASSWORD_MISMATCH })).toEqual({ kind: 'mismatch' });
      // A mismatch that somehow carries a detail is STILL a mismatch: the type decides, not the body.
      expect(classifyRejection({ type: PROBLEM_CURRENT_PASSWORD_MISMATCH, detail: 'leaked' }))
        .toEqual({ kind: 'mismatch' });
    });
  });

  describe('AC8 `parseAs: stream` is retained, so nothing parses on the success path', () => {
    it('both calls still pass it, which is T175 and must not be undone', async () => {
      /*
       * COMMENTS STRIPPED, AND THE HARNESS IS WHY. The first version read RAW source, and TR126 - which
       * deletes `parseAs: 'stream'` from the change-password call - scored `KILLED/inherited`: it killed
       * T175's pin and left THIS CASE STANDING, because `ChangePasswordScreen.tsx:96` is a COMMENT that
       * names `parseAs: 'stream'` to explain why it stays. The prose satisfied the regex after the code
       * was gone.
       *
       * Third time in this task that a needle matched an explanation instead of an instruction - the
       * `dangerouslySetInnerHTML` scan and the AC10 header case were the other two - and this one was
       * written AFTER both were fixed. The rule has no exceptions: a scan about what the code does must
       * not be able to read what the comments say.
       */
      for (const file of ['features/account/ChangePasswordScreen.tsx',
        'features/account/RegisterScreen.tsx']) {
        const code = (await readFile(join(srcDir, file), 'utf8'))
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
        expect(code, `${file} dropped parseAs, so a non-JSON success body makes the client reject`)
          .toMatch(/parseAs:\s*'stream'/);
      }
    });

    it('a success whose body is NOT JSON still succeeds, which is what the flag protects', async () => {
      /*
       * STRENGTHENED AFTER THE COVERAGE AUDIT. The first version replied `204` with a NULL body, and
       * nothing could falsify it: `openapi-fetch` skips parsing a body with `content-length: 0` whatever
       * `parseAs` says, so dropping the flag left this case passing - and the canary, which answers every
       * request with a 204, passed it too. A case the canary cannot kill and no row can kill is measuring
       * nothing.
       *
       * This is T175's ACTUAL bug condition: a 2xx carrying a body that is not valid JSON. Without
       * `parseAs: 'stream'` the client rejects, the screen takes its failure arm, and the visitor is told
       * the change failed for a change the server made. Now TR126 kills this case as well as the scan.
       */
      // ON REGISTRATION, NOT CHANGE-PASSWORD, and the first attempt here got that wrong. **A 204 cannot
      // carry a body** - the fetch spec forbids it - so no conforming fixture can reproduce the bug on an
      // endpoint that answers 204. That is T175's own finding, and it is why T175's defect was on the
      // REGISTRATION call, whose success is a `202`. Driving change-password made the case unfalsifiable
      // twice over: first by a null body, then by a status that cannot have one.
      installTransport(202, 'not json at all', 'text/plain');
      await drive(REGISTER_PATH);

      expect(router!.state.location.pathname,
        'a non-JSON success body was treated as a failure - T175 regressed, and the visitor sees the form '
        + 'again for a registration the server accepted')
        .toBe(`${APP_BASENAME}/${REGISTER_SENT_PATH}`);
    });
  });

  describe('AC9 T57 owns the no-client-lookup clause, and this suite cites it', () => {
    it('names T57\'s owning case by its exact assertion', async () => {
      // The verification name in the spec covers both clauses; duplicating T57's tree-wide scan would
      // give one claim two instruments. T173 declined exactly that and named the owner instead.
      const owner = await readFile(
        join(srcDir, 'features/account/noClientSideBreachLookup.test.tsx'), 'utf8');
      expect(owner, 'T57\'s suite was renamed, so nothing in T56 cites the clause it shares')
        .toContain('pins the channel list itself');
      expect(owner, 'T57 no longer scans every root the SPA ships from')
        .toContain('reaches BOTH frontend/src and the shared api-client');
    });
  });

  describe('AC10, AC11 the records this task had to correct', () => {
    it('NEITHER screen tells the next reader that nothing branches on the response', async () => {
      /*
       * BOTH SCREENS, AND KIMI'S PHASE 8 IS WHY. AC10 was written for `ChangePasswordScreen`'s header and
       * this case checked only that file - while `RegisterScreen.tsx:58` carried a FLATTER falsehood:
       * "NOTHING BRANCHES ON THE RESPONSE ... does not read the body, does not look at the status." T56
       * made that untrue and the review caught it, because the case asserting AC10 was scoped to one file
       * while the acceptance criterion was about this task's effect on the codebase's records.
       *
       * The same mistake T57 made with `SCAN_ROOTS`: an instrument that reads one location while its claim
       * is about every place the claim could be false.
       */
      const register = await readFile(join(srcDir, 'features/account/RegisterScreen.tsx'), 'utf8');
      expect(register, 'RegisterScreen still claims nothing branches on the response, which T56 ended')
        .not.toMatch(/\*\*NOTHING BRANCHES ON THE RESPONSE\*\*\s*\(R2, L4\), and that is still/);
      expect(register, 'RegisterScreen does not say which task changed it').toContain('TASK 56 IS WHY');

      const code = await readFile(join(srcDir, 'features/account/ChangePasswordScreen.tsx'), 'utf8');
      /*
       * THE NEEDLE CANNOT BE THE OLD INSTRUCTION, because the new header QUOTES it on purpose - recording
       * what was reversed is the point, and T54's precedent is REWRITTEN, NOT DELETED. The first version
       * of this case forbade that sentence and failed on the rewrite's own citation of it.
       *
       * So the falsifiable needle is the sentence that FRAMED the instruction as current - "It is generic
       * for an unrelated reason" - which the rewrite removed and which a revert would restore.
       */
      expect(code, 'the header still presents the generic line as the current state of affairs')
        .not.toContain('It is generic for an unrelated reason');
      expect(code, 'the header does not say which task changed it').toContain('TASK 56 IS WHY');
      expect(code, 'the header no longer records what it reversed, so the change looks accidental')
        .toContain('Tasks 56 and 57 own that copy');
    });

    it('D-T55-2 is discharged: the generic line keeps only its fallback role', async () => {
      const code = await readFile(join(srcDir, 'i18n/catalogue.ts'), 'utf8');
      expect(code, 'the stand-in note was never updated').toMatch(/D-T55-2 discharged/);
    });
  });
});
