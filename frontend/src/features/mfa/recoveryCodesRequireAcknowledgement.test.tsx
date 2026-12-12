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
 * T70 - **R11's LAST CLAUSE: show the ten recovery codes exactly once "with an explicit acknowledgement".**
 *
 * `requirements.md:36` is the authority, and the grammar matters: the phrase modifies **show**. The codes
 * are shown WITH an acknowledgement, not BEFORE one and not AFTER one. `tasks.md:136`'s "before continuing"
 * is a gloss on the same line - `package.md` is what governs what this suite proves, and it maps
 * `recoveryCodesRequireAcknowledgement` to R11.
 *
 * **"ACKNOWLEDGEMENT" MEANS THE OPPOSITE THING EVERYWHERE ELSE IN THIS SPEC, WHICH IS WHY IT IS SAID HERE.**
 * `resend.acknowledgedHeading`, `passwordResetRequest.acknowledgedText` and `RegistrationAcknowledgement`
 * are all the SERVER acknowledging the VISITOR - "we have received your request". This one is the visitor
 * acknowledging the server. A reader who carries the other sense over will look for a response schema and
 * conclude the feature is unbuilt.
 *
 * **NOTHING CAN RECORD THIS ACKNOWLEDGEMENT, AND THAT SINGLE FACT DECIDES THE WHOLE DESIGN.**
 *
 * - **It cannot be sent.** `contracts/api/auth.yaml` has no operation for it. The only `Acknowledgement` in
 *   the file is `RegistrationAcknowledgement`, a response schema for a different flow. The MFA operations
 *   are begin, confirm and `POST /accounts/me/mfa/recovery-codes` (T72's regenerate), and none of them
 *   accepts an acknowledgement.
 * - **It cannot be stored.** T69 - `recoveryCodesNeverPersistedClientSide` - enforces R11's clause 5 across
 *   every client surface this tree has an instrument for, and L16's carve-out is `state`, `nonce`,
 *   `code_verifier`, the return target and non-sensitive form input, which it says "is the entire
 *   carve-out".
 * - **Therefore it cannot survive a remount**, and therefore **acknowledging MUST NOT remove the codes**.
 *   A gate that cleared the list on tick would be a one-way door with nothing on the other side: the
 *   visitor who mis-clicked would have lost ten codes the server kept only SHA-256 hashes of. This is the
 *   hardest question in the task and it is settled by elimination rather than by taste (AC4).
 *
 * **SO THE GATE IS A DELIBERATENESS DEVICE, NOT A BARRIER**, and the suite says so where a reader of a page
 * of green would otherwise infer the opposite (AC15). It cannot stop a visitor closing the tab; there is no
 * `beforeunload` (AC9) because a dialog that cannot be honest about what has been lost is worse than none,
 * and because the browser would show a generic string this application does not control. What the gate buys
 * is the half-second it costs to read what is being ticked, with the way onward withheld until then.
 *
 * **COPY-TO-CLIPBOARD IS BUILT HERE, AND THE ARGUMENT IS THE ACKNOWLEDGEMENT ITSELF.** Phase 3 overruled the
 * brief on this and was right: *a checkbox that says "I have saved these" when saving is practically
 * impossible is weaker than it looks.* Ten 43-character base64url strings containing `l`, `I`, `1`, `O` and
 * `0`, transcribed by hand, is the failure `RecoveryCodeList`'s `font-mono` exists to MITIGATE rather than
 * to make acceptable. `FU-T68-1` deferred the clipboard to this task; T69 recorded its absence as a
 * snapshot with a failure message saying to narrow that case here, which is what happened.
 *
 * **AND BUILDING IT TURNED A TEXT CLAIM INTO AN OBSERVABLE ONE.** jsdom provides **no
 * `navigator.clipboard`** (measured: `undefined`), so T69's AC14 could only ever have been a source scan -
 * there was no API to spy on. This suite installs a stub and watches it, which is why the behavioural half
 * of the clipboard claim lives here (AC14) and the structural half stays in T69.
 *
 * **COPYING IS NOT REQUIRED BEFORE ACKNOWLEDGING** (AC14). A visitor whose clipboard is blocked by policy,
 * or who is writing the codes on paper precisely because they do not trust a clipboard, must still be able
 * to say they have saved them. The box asks whether the codes are saved, not how.
 *
 * **WHAT THIS SUITE CANNOT DO:**
 * - It cannot prove the visitor saved anything. The acknowledgement is a claim they make; no software can
 *   check it. What is testable is that the claim is theirs, explicit, and revocable.
 * - It cannot read the clipboard back. After `writeText` resolves, the data belongs to the operating
 *   system; this suite observes the CALL, never the destination (AC15).
 * - It does not prove the gate is unavoidable. The onward link is withheld, not the browser's URL bar.
 *
 * **NOT THIS TASK'S:** disabling MFA and the password step (T71), regenerating the codes (T72), the
 * cross-tab channel payload (`FU-T69-1`), and the duplicated transport helper (`FU-T43-2` - whose own
 * count is wrong, measured below).
 */

// ===================================================================================================
// THE HARNESS
// ===================================================================================================

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases). */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const BOX = 'app/ui/Checkbox.tsx';
const T66_SUITE = 'features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx';
const T67_SUITE = 'features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx';
const T68_SUITE = 'features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx';
const T69_SUITE = 'features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx';
const TOKEN = 'a-token-this-tab-holds';
const BEGIN_PATH = '/accounts/me/mfa/totp';
const LIVE_CODE = '123456';
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';

/**
 * T68's and T69's fixture shape, for their reason: 43 characters of `[A-Za-z0-9_-]`, which is what 32 bytes
 * of `SecureRandom` become under `Base64.getUrlEncoder().withoutPadding()`. The confusables are deliberate -
 * `l I 1 O 0` are exactly why this task builds a copy control at all, so a fixture without them would test
 * the feature against a string nobody would struggle to transcribe.
 */
const CODES = Array.from({ length: 10 }, (_, i) =>
  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));

it('uses fixtures shaped like real recovery codes, with the confusables that motivate the copy control', () => {
  for (const code of CODES) {
    expect(code, `${code} is not 43 characters`).toHaveLength(43);
    expect(code, `${code} is not base64url`).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code, `${code} holds none of the characters a visitor mis-transcribes`).toMatch(/[lI1O0]/);
  }
  expect(new Set(CODES).size, 'two fixtures are equal, so a count could pass twice over').toBe(CODES.length);
});

let mounted: { root: Root; container: HTMLElement } | undefined;
/**
 * Held because **a memory router does not touch `window.location`**, which this suite measured the hard
 * way: `window.location.pathname` reads `/` under jsdom no matter where the router is, so an assertion
 * that the gate did not navigate would have passed against a router that had navigated anywhere at all.
 */
let router: ReturnType<typeof createMemoryRouter> | undefined;
let clipboardInstalled = false;

/** Node's `Request` rejects a relative URL; a browser resolves it against the document (task 49's T05). */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { path: string; method: string };
type Answer = { status: number; body?: string; headers?: Record<string, string> };

/*
 * **`FU-T43-2`'S OWN NUMBER IS WRONG, AND THE TALLY THAT PRODUCED IT CANNOT BE RIGHT.** Every suite
 * that writes one of these calls itself the next ordinal by hand - this file said "the ELEVENTH copy"
 * - and the tally is maintained in two incompatible ways at once: `features/account/` counts copies
 * *within that folder* ("the SIXTH copy of this helper in `features/account/`") while the MFA suites
 * count globally (seventh through eleventh). Nothing reconciles them and nothing measures either.
 *
 * **Measured across `src` (2026-12-05):** 16 definitions of `installTransport` plus 6 of
 * `installTransportFailure` = **22 definitions in 20 files**, of which **17 bodies are distinct**.
 *
 * So the follow-up is wrong in both directions, which changes what it is asking for:
 *
 *   - **understated as a count** - sixteen, not eleven; and
 *   - **overstated as a claim.** These are not copies of one helper. Fifteen of the sixteen signatures
 *     differ (`status = 401`, `(answer: Answer)`, `(codes, begin?)`, `(respond: (r: Request) => Reply)`,
 *     `(reply: () => Response)`, ...), because each suite answers a different set of operations. The
 *     only exactly-repeated bodies are three groups of the TRIVIAL failure variant and one pair of
 *     one-liners - **five redundant definitions out of twenty-two**, where a shared module buys almost
 *     nothing. Centralising sixteen distinct transports is a design job, not a deduplication.
 *
 * Recorded here rather than acted on: `FU-T43-2` is not this task's, and T70 is not the place to
 * redesign the package's test transport. But the number it carries should stop being recited.
 */

/** The seventeenth transport in this package; see above - it is not a "copy". */
function installTransport(codes: readonly string[], begin?: Answer): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    sent.push({ path, method: request.method });
    const answer = path === BEGIN_PATH
      ? begin ?? { status: 201, body: JSON.stringify({ provisioningUri: URI }),
        headers: { 'Content-Type': 'application/json' } }
      : { status: 200, body: JSON.stringify({ recoveryCodes: codes }),
        headers: { 'Content-Type': 'application/json' } };
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent };
}

const ALREADY_ENROLLED: Answer = {
  status: 409,
  // Corrected by T71 from `urn:themistra:...`/'MFA already enrolled', which the server never sent; see
  // the note on T68's `ALREADY_ENROLLED`, measured on the running stack 2026-12-05.
  body: JSON.stringify({
    type: 'https://checky.pro/problems/mfa-already-enrolled', title: 'MFA is already enrolled', status: 409,
  }),
  headers: { 'Content-Type': 'application/problem+json' },
};

/**
 * **THE CLIPBOARD HAS TO BE INSTALLED, NOT SPIED ON**, and that is the measurement this task's design rests
 * on: jsdom has no `navigator.clipboard` at all. `vi.spyOn(navigator.clipboard, 'writeText')` throws
 * `Cannot read properties of undefined`, and an assertion against the absent API would pass for the wrong
 * reason - which is exactly why T69 could only SCAN for a clipboard call and never observe one.
 *
 * `configurable: true` so `afterEach` can remove it: a property left behind would leak a working clipboard
 * into every later file in the run, and the production code's own absent-API branch would then be dead in
 * the one place it is reachable.
 */
function installClipboard(behaviour: 'resolves' | 'rejects' | 'absent' = 'resolves'): ReturnType<typeof vi.fn> {
  const writeText = vi.fn(async () => {
    if (behaviour === 'rejects') throw new DOMException('Write permission denied.', 'NotAllowedError');
  });
  if (behaviour !== 'absent') {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    clipboardInstalled = true;
  }
  return writeText;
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

const field = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const box = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[type="checkbox"]');
const copyControl = (container: HTMLElement) =>
  [...container.querySelectorAll('button')]
    .find((button) => button.textContent === en.mfa.recoveryCodesCopyAction);
const onward = (container: HTMLElement) =>
  [...container.querySelectorAll('a')].find((anchor) => anchor.textContent === en.mfa.accountLinkLabel);
const list = (container: HTMLElement) => container.querySelector<HTMLUListElement>('ul');
const text = (container: HTMLElement) => container.textContent ?? '';

/** `await`ed, or every arm after the first throws on a detached input (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** A real click on a real checkbox: jsdom toggles `checked` itself and React's handler reads the element. */
async function click(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.click();
  });
  await settle();
}

/**
 * Drives the whole enrollment to a settled confirmation, and **asserts the codes and the gate both
 * rendered** before any case reasons about them.
 *
 * T69's driver proved why this assertion is the difference between a suite and a page of green: every
 * negative claim below - no request, no storage, no focus move, no onward affordance - passes vacuously on
 * a screen that rendered nothing. `TR-T69-18` showed that a vacuity guard which is not itself guarded
 * cannot be killed behaviourally, so AC16 pins this function's assertions by source as well.
 */
async function enrolAndShowCodes(codes: readonly string[] = CODES): Promise<{ container: HTMLElement; sent: Sent[] }> {
  const { sent } = installTransport(codes);
  const container = await arrive(MFA_PATH);
  const input = field(container);
  expect(input, 'the confirm field never rendered, so nothing below would be measuring the flow').not.toBeNull();
  await type(input!, LIVE_CODE);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settleUntil(() => !text(container).includes(en.mfa.confirming));
  await settle();
  for (const code of codes) {
    expect(text(container), `${code} never rendered, so this case would be reasoning about an empty screen`)
      .toContain(code);
  }
  expect(box(container), 'the acknowledgement control never rendered, so every claim below is vacuous')
    .not.toBeNull();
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
  if (clipboardInstalled) {
    delete (navigator as { clipboard?: unknown }).clipboard;
    clipboardInstalled = false;
  }
  localStorage.clear();
  sessionStorage.clear();
});

// ===================================================================================================
describe('recoveryCodesRequireAcknowledgement', () => {
  // =================================================================================================
  describe('AC1 the codes and the acknowledgement arrive together', () => {
    /**
     * R11's grammar, asserted: the codes are shown **with** an acknowledgement. Not after one - there is
     * nothing to acknowledge before they exist - and not before one in a separate step.
     */
    it('renders the codes, the warning and the acknowledgement control in one render', async () => {
      const { container } = await enrolAndShowCodes();

      expect(list(container), 'the list is gone, so the gate is guarding nothing').not.toBeNull();
      expect(text(container)).toContain(en.mfa.recoveryCodesWarning);
      expect(box(container)!.checked, 'the box arrived ticked, which acknowledges on the visitor\'s behalf')
        .toBe(false);
      expect(text(container)).toContain(en.mfa.recoveryCodesAcknowledgeLabel);
    });

    /**
     * **THE ACCESSIBLE NAME IS THE REQUIREMENT, NOT A LABEL NEXT TO IT.** R11's word is "explicit": a box
     * whose name is "Continue" or "I understand" would acknowledge something the visitor never read.
     */
    it('names what is acknowledged, in the accessible name, and points at the one-time warning', async () => {
      const { container } = await enrolAndShowCodes();
      const control = box(container)!;

      const label = container.querySelector<HTMLLabelElement>(`label[for="${control.id}"]`);
      expect(label, 'the box has no label associated with it, so it announces as an unnamed checkbox')
        .not.toBeNull();
      expect(label!.textContent, 'the label does not say what is being acknowledged')
        .toContain(en.mfa.recoveryCodesAcknowledgeLabel);
      expect(control.getAttribute('aria-describedby'),
        'the box does not point at the one-time warning, so a visitor arriving by rotor is asked to '
        + 'confirm they saved something with no idea why it cannot be shown again')
        .toBe('mfa-recovery-warning');
      expect(container.querySelector('#mfa-recovery-warning')?.textContent,
        'the id the box describes itself with is not the warning').toBe(en.mfa.recoveryCodesWarning);
    });

    /**
     * **THE GAP THE MUTATION TABLE FOUND, AND IT IS T68's LESSON ARRIVING A SECOND TIME.** Every other case
     * here compares the rendered label against `en.mfa.recoveryCodesAcknowledgeLabel`, so a catalogue edit
     * moves BOTH sides of the comparison and nothing fails. T68 hit exactly this with the one-time warning
     * and answered it the same way: a claim about the WORDS, made against the catalogue value directly.
     *
     * **"I understand" IS THE MUTATION THAT MATTERS**, because it is the phrasing a well-meaning editor
     * reaches for. Understanding is not saving. R11 asks the visitor to acknowledge something they have
     * DONE, and a box that reports comprehension acknowledges nothing the requirement is about.
     */
    it('asks the visitor to claim they SAVED the codes, not that they understood something', () => {
      const label = en.mfa.recoveryCodesAcknowledgeLabel;
      for (const weaker of [/^I understand/i, /^I agree/i, /^OK\b/i, /^Continue/i, /^Got it/i, /^Done/i,
        /^Yes\b/i]) {
        expect(label, `the acknowledgement reports a feeling rather than an act: "${label}"`)
          .not.toMatch(weaker);
      }
      expect(label, 'the acknowledgement never says the codes were saved, so it claims nothing R11 asks for')
        .toMatch(/\bsaved\b|\bwritten (them )?down\b|\bkept\b/i);
      expect(label, 'the acknowledgement does not say WHAT was saved').toMatch(/recovery codes|codes/i);
      expect(label.startsWith('I '), 'the acknowledgement is not in the visitor\'s own voice, so it reads '
        + 'as an instruction rather than a claim they are making').toBe(true);
    });

    /**
     * **THE SAME DEFECT, ONE CASE LATER, AND THE HARNESS FOUND IT WHERE I HAD ALREADY FIXED IT ONCE.**
     * `TR-T70-21` was the row with nothing to kill - a catalogue edit moves both sides of a rendered
     * comparison - and the answer was a claim about the acknowledgement's words. `TR-T70-23` relabels the
     * onward link 'Finish' and SURVIVED, because I had applied the lesson to one of the two strings I
     * added that a reader acts on, and not to the other.
     *
     * **'Finish' IS THE MUTATION THAT MATTERS**, and it is the obvious wording. The enrollment finished
     * when the server confirmed it, before these codes were ever rendered. A control that claims to
     * complete something already complete invites the belief that it is the SAVE, and therefore that the
     * codes can be fetched again afterwards - the one belief this screen must not leave behind.
     */
    it('labels the way onward with its destination, not with completion', () => {
      const label = en.mfa.accountLinkLabel;
      for (const completion of [/^finish/i, /^done/i, /^complete/i, /^save\b/i, /^continue$/i, /^next$/i,
        /^ok$/i]) {
        expect(label, `the way onward claims to complete the enrollment the server already completed: `
          + `"${label}"`).not.toMatch(completion);
      }
      expect(label, 'the label does not name where it goes, so a visitor cannot tell what it will cost them')
        .toMatch(/account/i);
    });

    /** The gate has nothing to gate when the 200 carried no codes, and must not ask for a claim about them. */
    it('renders no gate when the reply carried no codes', async () => {
      installTransport([]);
      const container = await arrive(MFA_PATH);
      await type(field(container)!, LIVE_CODE);
      await act(async () => {
        submitControl(container)!.click();
      });
      await settleUntil(() => text(container).includes(en.mfa.recoveryCodesMissingMessage));

      expect(text(container), 'the no-codes branch did not render, so these absences mean nothing')
        .toContain(en.mfa.recoveryCodesMissingMessage);
      expect(box(container), 'the visitor is asked to confirm they saved codes that were never shown')
        .toBeNull();
      expect(copyControl(container), 'a copy control is offered for an empty list').toBeUndefined();
      expect(onward(container), 'the way onward is gated on an acknowledgement nobody can give')
        .toBeUndefined();
    });
  });

  // =================================================================================================
  describe('AC2/AC3 the way onward is withheld, revealed, and withheld again', () => {
    it('offers no onward affordance until the visitor acts', async () => {
      const { container } = await enrolAndShowCodes();

      expect(onward(container), 'the way onward is there before the visitor acknowledged anything')
        .toBeUndefined();
      expect(box(container)!.checked).toBe(false);
    });

    it('reveals it on a tick and takes it away again on an untick', async () => {
      const { container } = await enrolAndShowCodes();

      await click(box(container)!);
      expect(box(container)!.checked, 'the click did not reach the control').toBe(true);
      const link = onward(container);
      expect(link, 'ticking the box revealed nothing, so the gate opens onto nothing').toBeDefined();
      expect(link!.textContent).toBe(en.mfa.accountLinkLabel);

      await click(box(container)!);
      expect(box(container)!.checked).toBe(false);
      expect(onward(container),
        'unticking left the way onward in place, so the acknowledgement is a one-way action rather than '
        + 'the state R11 asks for').toBeUndefined();
      // AND NOT MERELY UNDER A DIFFERENT LABEL. `onward` is a text lookup, so on its own it cannot tell a
      // withdrawn link from a relabelled one - and the anchor set can.
      expect([...container.querySelectorAll('a')],
        'unticking left an anchor on the screen, so the affordance was relabelled rather than withdrawn')
        .toHaveLength(0);
    });

    /**
     * **RENDERED OR NOT RENDERED, NEVER INERT.** An `aria-disabled` link is a thing a visitor wonders
     * about and a screen reader announces; absence is unambiguous. This case is what stops the gate being
     * implemented as a styling change, which looks identical in a screenshot and is not the same claim.
     *
     * **ITS FIRST DRAFT COULD NOT FAIL, AND PHASE 10 MEASURED THAT.** It read
     * `querySelectorAll('a[aria-disabled], a[disabled]')).toHaveLength(0)` - and the confirmed screen
     * carries **zero anchors** before the tick (measured by making the assertion print its set), so the
     * selector matched nothing whatever the implementation did. A negative assertion over an empty set is
     * decoration: it reads as a claim about how the affordance is withheld while asserting nothing at all.
     *
     * The honest version is a claim about the anchor SET on both sides of the tick: none before, exactly
     * one after, and that one not inert. The "none before" half is also what makes every
     * `onward(...) === undefined` assertion in this block mean what it says - `onward` is a text lookup,
     * so it returns undefined for a link that exists under a different label just as readily as for one
     * that does not exist.
     */
    it('withholds the affordance by not rendering it, not by disabling it', async () => {
      const { container } = await enrolAndShowCodes();

      expect([...container.querySelectorAll('a')],
        'the confirmed screen carries a link before the visitor has acknowledged anything').toHaveLength(0);
      expect(text(container), 'the label of the withheld affordance is on screen before it is earned')
        .not.toContain(en.mfa.accountLinkLabel);

      await click(box(container)!);

      const anchors = [...container.querySelectorAll('a')];
      expect(anchors, 'ticking produced no link, or produced more than one').toHaveLength(1);
      expect(anchors[0]!.getAttribute('aria-disabled'),
        'the way onward is rendered inert rather than withheld, so a visitor meets a control that '
        + 'announces itself and does nothing').toBeNull();
      expect(anchors[0]!.hasAttribute('disabled'), 'the way onward carries a disabled attribute')
        .toBe(false);
    });

    /** D1/AC10: the affordance is on this screen. A gate that navigated would make the codes unreachable. */
    it('adds no route and leaves the visitor where the codes are', async () => {
      const { container } = await enrolAndShowCodes();
      await click(box(container)!);

      expect(onward(container)!.getAttribute('href'), 'the way onward leaves the app or invents a route')
        .toBe(`${APP_BASENAME}/account`);
      expect(router!.state.location.pathname, 'ticking the box navigated, so the codes are already gone')
        .toBe(`${APP_BASENAME}/${MFA_PATH}`);
      const routes = stripComments(await read('app/routes.tsx'));
      expect(routes, 'a route was added for the acknowledgement, which has no screen of its own')
        .not.toMatch(/acknowledge/i);
    });
  });

  // =================================================================================================
  describe('AC4 acknowledging does not take the codes away', () => {
    /**
     * **THE HARDEST QUESTION IN THE TASK, SETTLED BY ELIMINATION.** Clearing the list on tick would be a
     * one-way door with nothing behind it: no endpoint can re-send the codes (`MfaService.confirm` mints
     * them only on the atomic unconfirmed-to-confirmed transition and keeps only SHA-256 hashes), T72's
     * regenerate mints a DIFFERENT set and needs a password and a live code, and T69 forbids keeping a copy
     * anywhere. So a mis-click would cost the visitor ten codes permanently.
     */
    it('leaves every code on screen after the acknowledgement', async () => {
      const { container } = await enrolAndShowCodes();
      await click(box(container)!);

      expect(list(container), 'acknowledging removed the list, so a mis-click costs ten codes for ever')
        .not.toBeNull();
      for (const code of CODES) {
        expect(text(container), `${code} disappeared when the visitor acknowledged it`).toContain(code);
      }
      expect(text(container), 'the one-time warning went away while the codes stayed')
        .toContain(en.mfa.recoveryCodesWarning);
    });

    it('leaves every code on screen after a copy, too', async () => {
      installClipboard();
      const { container } = await enrolAndShowCodes();
      await click(copyControl(container)!);

      expect(list(container), 'copying removed the list, so a visitor who copied into a blocked clipboard '
        + 'has lost the codes with no way to know').not.toBeNull();
      for (const code of CODES) {
        expect(text(container), `${code} disappeared when it was copied`).toContain(code);
      }
    });
  });

  // =================================================================================================
  describe('AC6/AC7 nothing is sent and nothing is kept', () => {
    /**
     * There is no operation to send it to. This is asserted rather than assumed because the obvious
     * implementation of "require an acknowledgement" is to record one, and the first thing a reader will
     * look for is the call.
     */
    it('makes exactly the two requests the enrollment needs, and none for the acknowledgement', async () => {
      const { container, sent } = await enrolAndShowCodes();
      expect(sent.map((call) => call.path)).toEqual([BEGIN_PATH, '/accounts/me/mfa/totp/confirm']);

      installClipboard();
      await click(box(container)!);
      await click(copyControl(container)!);
      await click(box(container)!);

      expect(sent.map((call) => `${call.method} ${call.path}`),
        'the acknowledgement or the copy reached the network, which no contract operation accepts')
        .toEqual(['POST /accounts/me/mfa/totp', 'POST /accounts/me/mfa/totp/confirm']);
      const screen = stripComments(await read(SCREEN));
      /*
       * THREE SINCE TASK 72, AND THE BEHAVIOURAL CLAIM ABOVE IS THE ONE THAT MATTERS. That assertion -
       * the enrollment makes exactly its two requests and the acknowledgement and copy make none - is
       * untouched by T72, because a regeneration is a different action a visitor has to ask for. This
       * source count is the belt-and-braces half: a FOURTH `.POST(` would be a request this screen has
       * no endpoint for.
       */
      expect(screen.match(/\.POST\(/g) ?? [], 'a fourth request was added to this screen').toHaveLength(3);
      // T72 IS BUILT, so the endpoint is named - ONCE, by the regenerate call. The claim this line made
      // was that nothing here reaches it; what is still true and still worth pinning is that it is
      // reached from one place, so no second caller mints a set behind the acknowledgement gate.
      expect(screen.match(/mfa\/recovery-codes/g) ?? [], 'the recovery-codes endpoint is named more than '
        + 'once, so some second caller can mint a set this screen is not showing').toHaveLength(1);
    });

    /**
     * **THIS CASE CITES T69 RATHER THAN RESTATING IT**, which is the project's "nothing asserts this vs
     * HERE" lesson applied deliberately. T69 sweeps `setItem` keys AND values, `history.state`, the URL,
     * `document.cookie`, `window.name` and `document.title` with a control on each, and source-scans the
     * APIs jsdom lacks. Re-running a worse version of that here would be decoration.
     *
     * What belongs to T70 is the narrow half T69 could not have: that the GATE - a new piece of state,
     * which is the obvious thing to persist so it survives a reload - persists nothing either.
     */
    it('writes nothing to either store while the gate is used, and keeps T69 as the owner of the sweep', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      installClipboard();
      const { container } = await enrolAndShowCodes();
      await click(box(container)!);
      await click(copyControl(container)!);

      expect(setItem, 'the acknowledgement was stored, so it would survive a reload the codes cannot')
        .not.toHaveBeenCalled();
      expect(localStorage.length + sessionStorage.length).toBe(0);

      const t69 = await read(T69_SUITE);
      expect(t69, 'T69 no longer owns the persistence sweep this case defers to')
        .toContain('recoveryCodesNeverPersistedClientSide');
      const screen = stripComments(await read(SCREEN));
      for (const api of [/localStorage/, /sessionStorage/, /indexedDB/i, /document\s*\.\s*cookie/, /caches\b/]) {
        expect(screen, 'the screen reaches for a store to remember the acknowledgement in').not.toMatch(api);
      }
    });

    /** An acknowledgement nothing recorded cannot outlive the render. The visitor's reload is the test. */
    it('remembers no acknowledgement across a remount, and shows no codes either', async () => {
      const { container: first } = await enrolAndShowCodes();
      await click(box(first)!);
      expect(box(first)!.checked, 'the first acknowledgement did not happen').toBe(true);
      await unmount();

      installTransport(CODES, ALREADY_ENROLLED);
      const second = await arrive(MFA_PATH);
      await settleUntil(() => text(second).includes(en.mfa.beginFailureMessage));

      expect(box(second), 'the gate survived a remount, so something recorded it').toBeNull();
      expect(list(second)).toBeNull();
      expect(onward(second), 'the way onward survived a remount it was never earned in').toBeUndefined();
      for (const code of CODES) {
        expect(text(second), `${code} survived a remount`).not.toContain(code);
      }
    });
  });

  // =================================================================================================
  describe('AC9 no barrier, and navigating away is not an acknowledgement', () => {
    /**
     * **`beforeunload` IS THE OBVIOUS IMPLEMENTATION OF "REQUIRE" AND IT IS REFUSED.** The browser shows
     * its own generic sentence, which this application cannot word; it fires on the way out, when the codes
     * are already lost; and it would make the gate a barrier rather than the deliberateness device R11's
     * clause actually asks for. The scan is over the screen's source because a listener that is never
     * registered has no runtime trace to assert against.
     */
    it('registers no unload handler of any kind', async () => {
      const addEventListener = vi.spyOn(window, 'addEventListener');
      const { container } = await enrolAndShowCodes();
      await click(box(container)!);

      /*
       * **`beforeunload` ONLY, AND THE BREADTH THIS CASE STARTED WITH IS WHY.** The first draft forbade
       * `unload|pagehide|visibilitychange` over every listener on the window and failed: react-router
       * registers `pagehide` itself, for its own history bookkeeping. A runtime sweep over the window
       * cannot attribute a listener to the screen, so what it can honestly forbid is the ONE event that
       * exists to interrupt a departure - and the source scan below covers the rest for this file.
       */
      const events = addEventListener.mock.calls.map(([event]) => String(event));
      /*
       * **THE SPY SAW SOMETHING, WHICH IS THE HALF A FILTERED NEGATIVE CANNOT PROVE ABOUT ITSELF.** A
       * filter over an EMPTY list of calls is empty whatever the screen did - so a spy installed after the
       * render, or one restored by a sibling case, would make the assertion below pass forever. This is
       * the shape "every spy mistake in this package has taken", recorded in T31's console watcher. It is
       * non-empty today because react-router registers its own `pagehide` during the mount.
       */
      expect(events.length, 'the spy recorded no registrations at all, so the filter below is empty for a '
        + 'reason that has nothing to do with this screen').toBeGreaterThan(0);
      expect(events.filter((event) => /beforeunload/.test(event)),
        'the screen tries to stop the visitor leaving, which it cannot do honestly').toEqual([]);
      const screen = stripComments(await read(SCREEN));
      expect(screen, 'the screen names an unload event').not.toMatch(/beforeunload|onbeforeunload|pagehide/);
      expect(screen, 'the screen blocks navigation through the router instead').not.toMatch(/useBlocker|unstable_usePrompt/);
    });

    /**
     * The other half: leaving is not consent. A visitor who navigates away without ticking has not
     * acknowledged, and nothing anywhere may record that they did - which is trivially true while nothing
     * records it at all, and is asserted so that a later task adding a record has to come here first.
     */
    it('treats leaving as leaving, not as an acknowledgement', async () => {
      const { container } = await enrolAndShowCodes();
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      await unmount();

      expect(setItem, 'unmounting recorded something, so closing the tab counts as acknowledging')
        .not.toHaveBeenCalled();
      expect(text(container), 'the screen is still rendered after unmount, so this case measures nothing')
        .toBe('');
    });
  });

  // =================================================================================================
  describe('AC11 the keyboard, and whose position the focus is', () => {
    /**
     * **THE ACKNOWLEDGEMENT MOVES NO FOCUS, AND THAT IS A DECISION RATHER THAN AN OMISSION.** T68 settled
     * that focus rests on the heading after confirmation so the visitor reads from the top. Moving it to
     * the box - or to the link when it appears - would skip the warning the acknowledgement is ABOUT, and
     * would take the visitor's position away from them twice in one render.
     */
    it('leaves focus where the visitor put it, before and after the tick', async () => {
      const { container } = await enrolAndShowCodes();
      expect(document.activeElement, 'confirmation no longer focuses the heading, which T68 settled')
        .toBe(container.querySelector('h1'));

      const control = box(container)!;
      control.focus();
      await click(control);

      expect(document.activeElement, 'the affordance appearing stole focus from the control the visitor '
        + 'was using').toBe(control);
      const screen = stripComments(await read(SCREEN));
      expect(screen, 'the screen autofocuses something, which takes the visitor\'s position away')
        .not.toMatch(/autoFocus/);
      /*
       * **THE PRIMITIVE TOO, AND `TR-T70-24` IS WHY.** That row put `autoFocus` on the `<input>` inside
       * `Checkbox` and SURVIVED: the box does seize focus on mount, and then the heading effect takes it
       * back on the same commit, so by the time any case looks the activeElement is correct again. The
       * theft is real and invisible at rest - a screen reader announces the box, then the heading - and
       * only a claim about the two files' source can see it.
       *
       * It is also a layer claim: WHOSE focus it is belongs to the screen, exactly as `role` and `type` do
       * (rule 2). A primitive that focuses itself has taken a decision no consumer can undo.
       */
      expect(stripComments(await read(BOX)), 'the primitive seizes focus for itself, which is a decision '
        + 'the screen cannot undo and which no case can see at rest').not.toMatch(/autoFocus/);
      /*
       * **FOUR NOW, AND T71 ADDED TWO.** The two T70 counted are the heading on arrival and the code
       * field on a rejected code. T71's disable form has two fields, so a rejection has to land on the
       * one that was refused: the code field for a 401, the password field for a 400 or for the local
       * refusal. T67's rule is what both follow - "the form stays mounted so the visitor can retry, and
       * moving focus to the heading would take it off the field they are about to correct."
       *
       * **SIX NOW, AND T72 ADDED TWO MORE - with one arm it deliberately does NOT focus.** The regenerate
       * form has the same two fields, so a rejection lands on the one that was refused: the code field
       * for a 401, the password field for a 400 `current-password-mismatch` or a local refusal. The
       * `not-enrolled` arm moves focus NOWHERE, which is why this is two and not three: the password was
       * accepted and the code was never reached, so there is no field to correct and taking focus to one
       * would invite a visitor to retype a credential the server already accepted.
       *
       * The count is still the instrument, not the number: a seventh call is a focus decision somebody
       * should have to argue for.
       */
      expect((screen.match(/\.focus\(\)/g) ?? []).length,
        'a seventh focus call was added; the six are the heading on arrival, the code field on a '
        + 'rejected code, T71\'s two on a rejected password or an incomplete disable form, and T72\'s '
        + 'two on the same pair for a rejected regeneration').toBe(6);
    });

    /** The box follows the list in document order, so a visitor tabbing down meets the codes first. */
    it('puts the control after the codes it is about, in document order', async () => {
      const { container } = await enrolAndShowCodes();
      const order = [...container.querySelectorAll('ul, input[type="checkbox"], button, a')];

      expect(order.indexOf(list(container)!), 'the list is not in the walk, so the order claim is empty')
        .toBeGreaterThanOrEqual(0);
      expect(order.indexOf(box(container)!),
        'the acknowledgement comes before the codes it acknowledges')
        .toBeGreaterThan(order.indexOf(list(container)!));
      expect(order.indexOf(copyControl(container)!),
        'the copy control comes after the box, so the visitor is asked to confirm before being offered '
        + 'the means').toBeLessThan(order.indexOf(box(container)!));
    });

    /** A real keyboard activation, not a synthesised click: space is how a checkbox is operated. */
    it('is operable from the keyboard', async () => {
      const { container } = await enrolAndShowCodes();
      const control = box(container)!;
      control.focus();

      await act(async () => {
        control.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        control.click();
      });
      await settle();

      expect(control.checked, 'the box cannot be ticked from the keyboard').toBe(true);
      expect(onward(container), 'a keyboard tick revealed nothing').toBeDefined();
    });
  });

  // =================================================================================================
  describe('AC14 the clipboard, which this task is the first to observe rather than scan', () => {
    /**
     * **EVERY CODE, EXACTLY ONCE, IN ONE CALL.** The failure this guards against is a copy that writes the
     * first code, or the rendered `textContent` of the list with its warning and heading mixed in, or ten
     * separate writes of which only the last survives.
     */
    it('writes every code exactly once, in a single call', async () => {
      const writeText = installClipboard();
      const { container } = await enrolAndShowCodes();

      await click(copyControl(container)!);

      expect(writeText, 'the copy control wrote to the clipboard more than once, so nine codes were '
        + 'overwritten by the tenth').toHaveBeenCalledTimes(1);
      const written = String(writeText.mock.calls[0]![0]);
      for (const code of CODES) {
        expect(written.split(code), `${code} was written ${written.split(code).length - 1} times`)
          .toHaveLength(2);
      }
      expect(written.split('\n'), 'the codes are not one per line, so pasting them produces one long string')
        .toHaveLength(CODES.length);
      expect(written, 'the copy carried the heading or the warning as well as the codes')
        .not.toContain(en.mfa.recoveryCodesWarning);
    });

    /** Copying is an offer, not a precondition: a blocked clipboard must not be able to trap a visitor. */
    it('is not required before acknowledging, and does not acknowledge by itself', async () => {
      const writeText = installClipboard();
      const { container } = await enrolAndShowCodes();

      await click(box(container)!);
      expect(onward(container), 'the gate refuses to open until the codes have been copied, which a '
        + 'permissions policy can prevent').toBeDefined();
      expect(writeText, 'acknowledging wrote to the clipboard on the visitor\'s behalf').not.toHaveBeenCalled();

      await click(box(container)!);
      await click(copyControl(container)!);
      expect(box(container)!.checked, 'copying ticked the box, so the acknowledgement is not the '
        + 'visitor\'s own').toBe(false);
      expect(onward(container), 'copying opened the gate, which is not what R11 asks the visitor for')
        .toBeUndefined();
    });

    /** The visitor cannot see whether the write worked, so the screen says - and says nothing false. */
    it('reports the outcome, and reports failure when the write rejects', async () => {
      const writeText = installClipboard('rejects');
      const { container } = await enrolAndShowCodes();

      expect(text(container), 'an outcome is reported before anything was copied')
        .not.toContain(en.mfa.recoveryCodesCopiedMessage);

      await click(copyControl(container)!);
      await settleUntil(() => text(container).includes(en.mfa.recoveryCodesCopyFailedMessage));

      expect(writeText).toHaveBeenCalledTimes(1);
      expect(text(container), 'a rejected write was reported as a success, which is the one thing this '
        + 'line must never say').not.toContain(en.mfa.recoveryCodesCopiedMessage);
      expect(text(container)).toContain(en.mfa.recoveryCodesCopyFailedMessage);
    });

    it('reports failure when the browser provides no clipboard at all', async () => {
      const { container } = await enrolAndShowCodes();
      expect((navigator as { clipboard?: unknown }).clipboard,
        'jsdom grew a clipboard, so this case no longer measures the absent-API branch').toBeUndefined();

      await click(copyControl(container)!);

      expect(text(container), 'an absent clipboard API was reported as a successful copy')
        .not.toContain(en.mfa.recoveryCodesCopiedMessage);
      expect(text(container)).toContain(en.mfa.recoveryCodesCopyFailedMessage);
    });

    /**
     * **THE ROW THAT SURVIVED THE FIRST HARNESS RUN, AND WHY IT COULD.** `TR-T70-13` reports success
     * OPTIMISTICALLY - `setCopyOutcome('copied')` before the promise settles - and every case above it
     * passed, because the rejection arm then overwrites the state and the FINAL render is identical. The
     * lie is only visible in the window between the click and the settle, so this is the one case here
     * that deliberately does **not** settle: a synchronous `act` flushes the click's own state update and
     * leaves the clipboard promise's microtask unrun.
     *
     * It matters beyond the mutant. A real clipboard write is asynchronous and can take a visible moment
     * behind a permissions prompt, and "Your recovery codes were copied." shown while the prompt is still
     * open is a sentence the visitor acts on - they navigate away - before it is true.
     */
    it('reports nothing at all until the write settles', async () => {
      installClipboard();
      const { container } = await enrolAndShowCodes();

      act(() => {
        copyControl(container)!.click();
      });

      expect(text(container), 'success was reported before the clipboard write settled, so the visitor '
        + 'may act on a sentence that is not yet true').not.toContain(en.mfa.recoveryCodesCopiedMessage);
      expect(text(container), 'failure was reported before the write settled')
        .not.toContain(en.mfa.recoveryCodesCopyFailedMessage);

      await settle();
      expect(text(container), 'the outcome never arrived, so the case above measured a screen that never '
        + 'reports anything').toContain(en.mfa.recoveryCodesCopiedMessage);
    });

    it('reports success when the write resolves', async () => {
      installClipboard();
      const { container } = await enrolAndShowCodes();

      await click(copyControl(container)!);
      await settleUntil(() => text(container).includes(en.mfa.recoveryCodesCopiedMessage));

      expect(text(container)).toContain(en.mfa.recoveryCodesCopiedMessage);
      expect(text(container)).not.toContain(en.mfa.recoveryCodesCopyFailedMessage);
    });

    /**
     * **THE GAP PHASE 9 FOUND, AND EVERY CASE ABOVE READS PAST IT.** They all assert through
     * `text(container)`, which is satisfied by the sentence rendering **anywhere on the screen** - including
     * somewhere no assistive technology will ever announce it. And announcing it is the entire reason the
     * outcome is reported: the codes stay on screen whether the write succeeded or not, so a visitor who
     * cannot see the screen has NO other signal that their recovery codes did or did not reach the
     * clipboard. A line they are never told about is the same as no line.
     *
     * So this is a claim about WHERE: inside `StatusRegion`, which sets `role="status"` and
     * `aria-live="polite"` itself (rule 2, set inside the primitive and not a prop).
     *
     * **AND THE CONFIRMATION MUST SURVIVE IT.** The copy outcome is rendered BESIDE
     * `mfa.confirmSuccessMessage`, not instead of it - the enrollment is still confirmed and that sentence
     * is still true. A region that swapped one for the other would announce that the copy failed while
     * silently withdrawing the only line saying the authenticator app is set up.
     */
    it('announces the outcome in the live region, beside the confirmation and not instead of it', async () => {
      installClipboard();
      const { container } = await enrolAndShowCodes();
      const region = container.querySelector('[role="status"]');
      expect(region, 'there is no live region, so nothing here could be announced at all').not.toBeNull();
      expect(region!.getAttribute('aria-live'), 'the region announces nothing politely or otherwise')
        .toBe('polite');

      await click(copyControl(container)!);
      await settleUntil(() => text(container).includes(en.mfa.recoveryCodesCopiedMessage));

      expect(container.querySelector('[role="status"]')!.textContent,
        'the copy outcome is rendered outside the live region, so a visitor who cannot see the screen is '
        + 'never told whether their recovery codes reached the clipboard - which is the only reason this '
        + 'line exists').toContain(en.mfa.recoveryCodesCopiedMessage);
      expect(container.querySelector('[role="status"]')!.textContent,
        'the copy outcome displaced the confirmation, so the one sentence saying the authenticator app is '
        + 'set up was withdrawn without being contradicted').toContain(en.mfa.confirmSuccessMessage);
    });

    /**
     * **T69's AC14 WAS A SNAPSHOT AND THIS IS THE OTHER HALF OF ITS NARROWING.** Its failure message said:
     * narrow this case to that file and assert the gate - do not delete it. T69 now permits exactly one
     * clipboard caller; this asserts the same thing from this side, so neither suite can be the only
     * witness.
     */
    // TASK 75 RENAMED THIS AND MOVED ONE PIN. T69's census now admits a SECOND caller, the API-key screen,
    // with its own argument (R24 names a copy action) and its own pins. What this case holds is unchanged:
    // T69 still asserts the caller list, and still names this screen in it.
    it('is one of exactly two clipboard callers in the tree, and T69 still says so', async () => {
      /*
       * **THE CASE TITLE IS NOT THE CLAIM, AND `TR-T70-33` PROVED IT.** This read
       * `.toMatch(/permits exactly one clipboard caller/)` - T69's case NAME - and survived a mutant that
       * gutted the case while leaving its title in place. A title is a promise; the assertion is the
       * instrument. So what is pinned now is the assertion itself, over the stripped source so T69's own
       * prose about the narrowing cannot satisfy it.
       */
      const t69 = stripComments(await read(T69_SUITE));
      expect(t69, 'T69 stopped asserting which files may call the clipboard, so nothing holds the '
        + 'tree-wide half of this claim any more')
        .toMatch(/expect\(callers\.map\(\(\{ path \}\) => path\)\.sort\(\),[\s\S]*?\.toEqual\(\[API_KEYS_SCREEN, SCREEN\]\.sort\(\)\);/);
      expect(t69, 'T69 no longer names the one file permitted to call it').toContain(SCREEN);
      const screen = stripComments(await read(SCREEN));
      expect(screen.match(/writeText\(/g) ?? [],
        'the screen makes more than one clipboard write').toHaveLength(1);
      expect(screen, 'the clipboard write reads something other than the codes in state')
        .toMatch(/writeText\(recoveryCodes\.join\('\\n'\)\)/);
    });
  });

  // =================================================================================================
  describe('AC12 one scope table, because three lists against one file are not three rules', () => {
    /**
     * **THE FINDING THIS CASE EXISTS FOR.** T66, T67 and T68 each scan for words a later task owns, and all
     * three scan the SAME FILE - `stripComments(await read(SCREEN))`, where `SCREEN` is
     * `MfaEnrollmentScreen.tsx` in all three. They run three DIFFERENT needle lists against it, so the
     * effective rule on that file is their UNION, which no single list states and no reader can discover
     * without opening all three. T66's list permits `currentPassword` while T67's and T68's forbid it in
     * that same file.
     *
     * Two consequences decided this task's design:
     *
     * 1. **Removing a needle from fewer than all three narrows nothing.** T70 built the acknowledgement, so
     *    `/acknowledge/i` had to leave all three at once - the union would otherwise still forbid the
     *    feature the spec requires. That is `FU-T68-2`'s "narrowing only works in triplicate", measured.
     * 2. **A reader of any one suite is misinformed** about what the screen may contain.
     *
     * **THE TABLE IS HERE RATHER THAN IN A SHARED MODULE, AND THAT IS A DEVIATION FROM THE FREEZE (D9),
     * TAKEN ON THREE MEASUREMENTS.** A shared module has exactly three possible homes and each costs
     * something real: a `.test.ts` the suites import re-registers its own cases inside every importer,
     * because vitest collects `describe`/`it` at import time; a plain `.ts` under `src/` joins
     * `productionFiles()` - every non-`.test` file under `src` - and would be swept as production code
     * nothing in production imports; and a file outside `src/` is neither type-checked nor linted, because
     * `tsconfig.json`'s `include` is `["src", "vite.config.ts"]` and the gate is `oxlint src`.
     *
     * So the table lives in the suite that owns the union, and this case does three things a shared module
     * would not have done better: it **states** the union once, it **applies** it, and it **pins every
     * predecessor's row in both directions**. That is stronger than each suite asserting its own row,
     * because a suite cannot state a union it does not hold.
     */
    const LATER_TASKS: ReadonlyArray<
      { task: string; verifies: string; needles: readonly string[]; why: string }> = [
      /*
       * **T71 IS BUILT, SO ITS ROW IS GONE RATHER THAN EMPTIED** - and this is the mechanism T70 built
       * for exactly this moment, used rather than worked around.
       *
       * The row forbade `/\\bdisable\\b/i`, `/currentPassword/` and `/PasswordField/` on
       * `MfaEnrollmentScreen.tsx`, because R12 arriving early would have been the tell. R12 has now
       * arrived on purpose: `disableMfaRequiresPasswordAndCode` owns the disable form, the password field
       * is the one the requirement asks for by name, and a scan still forbidding them would be refusing
       * the specification. An EMPTY `needles` array would have been worse than removal: the pin below
       * reads every predecessor's list and demands the union contain it, so an empty row would quietly
       * permit the three words everywhere while still reading like a rule.
       *
       * **AND TASK 72 TOOK THE LAST ROW, SO THE TABLE IS EMPTY - WHICH CHANGES WHAT THESE CASES CAN
       * CLAIM.** The row forbade `/regenerate/i` and `/recovery-codes/` because R13 arriving early would
       * have been the tell; R13 is now built, so forbidding them would be refusing the specification for
       * the second time in two tasks.
       *
       * An empty table cannot be applied, and a loop over it asserts nothing - this project's
       * "assertion over an empty set" defect exactly. So the three cases below INVERT rather than
       * shrink: each one now claims that the sequence is OVER and proves it positively, instead of
       * claiming a union holds. The mechanism is not being worked around; it has finished its job, and
       * the cases say so in terms that can still fail.
       */
    ];

    /** The union, stated once. Everything any predecessor forbids is one of these and nothing else. */
    const UNION = LATER_TASKS.flatMap((row) => row.needles);

    it('applies the union to the screen, which is the rule no single predecessor states', async () => {
      const code = stripComments(await read(SCREEN));
      /*
       * **THE GUARD CAME DOWN FROM 4 TO 1 BECAUSE T71 SHIPPED, AND THAT IS THE GUARD WORKING.** It exists
       * so an emptied table cannot make this case pass by applying nothing; it was never a claim that the
       * union has a particular size. T70 wrote `> 4` against five needles across two unbuilt tasks; T71
       * is built, so only T72's two remain, and the number has to follow the table rather than the table
       * follow the number.
       */
      /*
       * **THE UNION IS EMPTY, AND THAT IS NOW THE CLAIM RATHER THAN THE FAILURE.** This read
       * `toBeGreaterThan(1)` so an emptied table could not make the case pass by applying nothing. With
       * T72 built there is no later task in this sequence at all, so the guard would now be demanding
       * that a rule exist for tasks that do not.
       *
       * What has to be proven instead is that the sequence really is over - otherwise "the table is
       * empty" is indistinguishable from "the table rotted". The screen is the evidence: it calls
       * exactly the three MFA paths `auth.yaml` declares, across the four operations T66, T67, T71 and
       * T72 own. A fourth path appearing means a later task exists again and this table needs a row.
       */
      expect(UNION, 'the union is not empty, so some predecessor still forbids a word - apply it below '
        + 'rather than asserting the sequence is over').toEqual([]);
      expect([...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)].map((m) => m[1]!))].sort(),
        'the screen names a set of MFA paths this table does not recognise, so the MFA sequence is not '
        + 'the four operations this task believes it to be').toEqual([
        '/accounts/me/mfa/recovery-codes',
        '/accounts/me/mfa/totp',
        '/accounts/me/mfa/totp/confirm',
      ]);
      for (const needle of UNION) {
        const body = needle.slice(1, needle.lastIndexOf('/'));
        const flags = needle.slice(needle.lastIndexOf('/') + 1);
        expect(code, `the screen reaches into a later task in the MFA sequence: ${needle}`)
          .not.toMatch(new RegExp(body, flags));
      }
    });

    /**
     * Both directions, and **over the stripped source**, which this pin needed on its first run for the
     * reason T68's remainder pin needed it: the predecessors DISCUSS the needles they dropped at length in
     * their comments, so a comment-blind check matches their own explanation rather than their code.
     */
    it('pins every predecessor to exactly the union, in both directions', async () => {
      const sources = new Map<string, string>();
      for (const suite of [T66_SUITE, T67_SUITE, T68_SUITE]) {
        sources.set(suite, stripComments(await read(suite)));
      }

      for (const [suite, source] of sources) {
        /*
         * **ANCHORED ON THE CASE, NOT ON THE FIRST `for (const forbidden of [`.** This pin's first run
         * read T66's OFF-ORIGIN scan - which is also spelled `for (const forbidden of [` and holds
         * `/https?:\/\//` and `/sendBeacon/` - and reported them as needles no later task owns. A
         * structural claim parsed from the first textual match is the same defect class as a file-scoped
         * needle for a one-declaration claim: it reads something real and says it about something else.
         */
        const scoped = source.slice(source.indexOf("it('builds none of what those tasks own'"));
        expect(scoped, `${suite} no longer has a scope-scan case at all`).not.toBe('');
        const scan = scoped.slice(scoped.indexOf('for (const forbidden of ['));
        const listed = scan.slice(scan.indexOf('[') + 1, scan.indexOf(']'));
        /*
         * **INVERTED BY TASK 72: EVERY LIST MUST NOW BE EMPTY.** This read `.not.toBe('')` - each suite
         * must forbid something - which was right while later tasks existed and is wrong now that none
         * does. A needle left behind would forbid a word the specification requires.
         *
         * The needle check below is kept and is NOT vacuous: it fires on exactly the case this inversion
         * could otherwise hide, a suite that still lists something.
         */
        expect(listed.trim(), `${suite}'s scope scan still forbids something, but every task that owns `
          + 'words on THIS SCREEN is built - a needle here now refuses the specification').toBe('');
        for (const needle of listed.split(',').map((item) => item.trim()).filter(Boolean)) {
          expect(UNION, `${suite} forbids ${needle}, which no later task owns - either a task was built `
            + 'and this table was not told, or the needle protects nothing').toContain(needle);
        }
        /*
         * AND THE EMPTY LOOP IS REPLACED, NOT SIMPLY EMPTIED. Each predecessor now carries the positive
         * claim the needles were standing in for: the screen names exactly the three MFA paths the
         * sequence ends with. An emptied scan that dropped this too would forbid nothing AND claim
         * nothing, which is the state this case exists to prevent.
         */
        expect(scoped, `${suite} dropped its scope scan's needles without taking on the positive claim `
          + 'that replaces them, so it now permits anything on this screen')
          .toContain("'/accounts/me/mfa/recovery-codes',");
      }

      // AND THE WORD THIS TASK TOOK IS GONE FROM ALL THREE. Removing it from fewer than all three would
      // narrow nothing, because the union is what holds.
      for (const [suite, source] of sources) {
        expect(source, `${suite} still forbids the word T70 exists to build`).not.toContain('/acknowledge/i');
      }
      /*
       * **THE OTHER DIRECTION, INVERTED TWICE OVER.** This asserted each predecessor still forbids
       * SOMETHING, so a list emptied one needle at a time would fail rather than silently pass. Both
       * remaining tasks have now shipped, so the same five spellings must be absent from all three -
       * and "all three" is the load-bearing part, because the union is what holds: a needle that leaves
       * one list and stays in two has not been removed at all (`FU-T68-2`, measured by T70).
       */
      for (const [suite, source] of sources) {
        for (const built of ['/regenerate/i', '/recovery-codes/', '/\\bdisable\\b/i', '/currentPassword/',
          '/PasswordField/']) {
          expect(source, `${suite} still forbids ${built}, which a built task owns - the union is what `
            + 'holds, so a needle surviving in one list of three narrows nothing')
            .not.toContain(`${built},`);
        }
      }
    });

    /**
     * The table may not rot: each row must still name a task the spec has not reached.
     *
     * **A NUMBER THAT EXISTS IS NOT THE RIGHT TASK, AND `TR-T70-42` PROVED IT.** That row changes `T71` to
     * `T99` and SURVIVED the first version of this case, which asserted only that a line beginning `99. `
     * exists in `tasks.md` - and it does: task 99 is `invoiceAmountRenderedAsDecimalStringOnly`. A
     * citation check that counts rather than reads will accept any number the spec happens to have.
     *
     * So each row now carries the VERIFICATION NAME the spec gives its task, which is the identifier
     * `package.md` keys on, and the row is checked against the line for its own number. T68's AC14 learned
     * the same thing - it caught three verification names written from memory incorrectly.
     */
    it('cites later tasks that still exist, by the verification name the spec gives them', async () => {
      const tasks = await readFile(join(srcDir, '../../spec/frontend/tasks.md'), 'utf8');
      /*
       * **THE TABLE IS EMPTY, SO THE LOOP BELOW ASSERTS NOTHING - and an empty loop left alone would be
       * this suite's own "assertion over an empty set".** What is checkable is the reason it is empty:
       * the last task it cited, T72, is built, and the spec still gives it the verification name the row
       * carried. If the table ever gains a row again the loop resumes its original work unchanged.
       */
      expect(LATER_TASKS, 'the table has rows again, so the sequence is not over and the inverted claims '
        + 'above need to go back to applying the union').toEqual([]);
      expect(tasks, 'task 72 no longer verifies `regenerateRecoveryCodesShowsOnce`, so the task this '
        + 'table emptied itself for is not the one the spec describes')
        .toMatch(/^72\. \*\*.*`regenerateRecoveryCodesShowsOnce`/m);
      /*
       * **TWO LATER TASKS NAME MFA, AND NEITHER EARNS A ROW - which is a narrower claim than "the
       * sequence is over", and the only one a reader cannot falsify with one grep of `tasks.md`.**
       *
       * T73 EXERCISES THIS VERY SCREEN: `design.md:31` calls the bootstrap path "the SPA's own wizard",
       * which is this file's subject. It owns no WORDS here, though - it asserts the wizard works for an
       * account destined for MERCHANT or ADMIN, and that the SIGN-IN surface shows no enrollment hint,
       * which `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` already scans.
       *
       * T74 owns no endpoint here either, and it does NOT read whether MFA is confirmed, which is what this
       * line said until T74 measured it: nothing in `auth.yaml` reads MFA status, and `POST /api-keys`
       * answers one 403 for "no confirmed MFA" and "not a MERCHANT" alike. T74's API-key screen links to this
       * screen's route when that 403 arrives, and adds no word to it.
       *
       * A table that forbids words a later task owns ON THIS SCREEN is therefore correctly empty - and
       * if either verification name changes, this is where it shows.
       */
      expect(tasks, 'task 73 no longer verifies the privileged bootstrap path, so the later task that '
        + 'exercises this screen is not the one this table has judged')
        .toMatch(/^73\. \*\*.*`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`/m);
      expect(tasks, 'task 74 no longer verifies the API-key copy, so the other later task naming MFA is '
        + 'not the one this table has judged')
        .toMatch(/^74\. \*\*.*`apiKeyCreationRejectedWithoutMfaShowsFixedCopy`/m);
      for (const row of LATER_TASKS) {
        const number = Number(row.task.slice(1, row.task.indexOf(' ')));
        expect(tasks, `task ${number} no longer verifies \`${row.verifies}\`, so this row either cites `
          + 'the wrong task or guards one nobody will build')
          .toMatch(new RegExp(`^${number}\\. \\*\\*.*\\\`${row.verifies}\\\``, 'm'));
        expect(number, `${row.task} is not AFTER this task, so the needles guard something already built`)
          .toBeGreaterThan(70);
        expect(row.why.length, `${row.task} has no reason recorded`).toBeGreaterThan(40);
      }
      expect(LATER_TASKS.map((row) => row.task.slice(0, 3)), 'the table names T70, which is this task')
        .not.toContain('T70');
    });
  });

  // =================================================================================================
  describe('AC13 T68 keeps the half of its claim that is still true', () => {
    /**
     * T68's case was `gates completion on nothing, which is T70's to add and not T68's`, and only one of
     * its three assertions stopped being true: the checkbox exists now. `submitControl` is
     * `button[type="submit"]` and the copy control is a `type="button"` - set inside `ActionButton`, which
     * is rule 2 of the design-system layer doing real work - so T68's "no control is still awaiting the
     * visitor" survives T70 untouched.
     *
     * This pins the narrowing rather than trusting it, because a case rewritten by a later task is exactly
     * where a claim quietly becomes decoration.
     */
    it('still asserts the codes are not themselves gated, and cites this task for the gate', async () => {
      const t68 = await read(T68_SUITE);
      expect(t68, 'T68 deleted its gating case instead of narrowing it, so nothing says the codes render '
        + 'without interaction').toMatch(/renders the codes with no interaction at all/);
      expect(stripComments(t68), 'T68 still claims the screen has no checkbox, which T70 made false')
        .not.toMatch(/querySelector\('input\[type="checkbox"\]'\)\)\s*\.toBeNull\(\)/);
      expect(t68, 'T68 no longer names the task that owns the gate').toMatch(/T70/);
    });

    /** And the behaviour T68 asserts is still the behaviour: no submit awaits the visitor. */
    it('leaves no submit control on screen after confirmation', async () => {
      const { container } = await enrolAndShowCodes();
      expect(submitControl(container), 'a submit control is still awaiting the visitor after confirmation')
        .toBeNull();
      await click(box(container)!);
      expect(submitControl(container), 'acknowledging produced a submit').toBeNull();
    });
  });

  // =================================================================================================
  describe('AC15/AC16 what is written down, and what it is written down against', () => {
    /**
     * **A PAGE OF GREEN INVITES THE WRONG CONCLUSION**, so the limits are in the header and pinned here.
     * The header slice is derived from the file rather than taken as a character count: T69's equivalent
     * pins used `.slice(0, 6000)` and silently stopped covering whatever was written below the cut.
     */
    it('states the limits in the header: no barrier, no record, no reading the clipboard back', async () => {
      const whole = await read('features/mfa/recoveryCodesRequireAcknowledgement.test.tsx');
      const header = whole.slice(0, whole.indexOf('// ====='));

      /*
       * **FLATTENED FIRST, AND THAT IS NOT A CONVENIENCE.** A pin that matches across a comment's line
       * wrapping asserts where the prose BREAKS, so re-wrapping a paragraph - which changes nothing - fails
       * it, and the fix a hurried reader reaches for is to delete the pin. The same family as T69's
       * `.slice(0, 6000)` header anchors, which silently stopped covering whatever was written below the
       * cut. This collapses the comment markers and the whitespace, then matches sentences.
       */
      const flat = header.replace(/\n\s*\*/g, ' ').replace(/\s+/g, ' ');
      for (const limit of [
        /deliberateness device, not a barrier/i,
        /cannot prove the visitor saved anything/i,
        /belongs to the operating system/i,
        /there is no `beforeunload`/i,
        /nothing can record this acknowledgement/i,
        /jsdom provides \*\*no `navigator\.clipboard`\*\*/i,
      ]) {
        expect(flat, `the header no longer records this limit: ${limit}`).toMatch(limit);
      }
    });

    /** The authority, and the sense of the word, both of which a reader can get wrong in the same minute. */
    it('cites R11\'s clause as it is actually worded, and distinguishes the other sense of the word', async () => {
      const whole = await read('features/mfa/recoveryCodesRequireAcknowledgement.test.tsx');
      const header = whole.slice(0, whole.indexOf('// ====='));
      expect(header, 'the header no longer quotes the clause this suite enforces')
        .toMatch(/with an explicit acknowledgement/);
      expect(header, 'the header no longer records that the word means the opposite elsewhere')
        .toMatch(/RegistrationAcknowledgement/);

      const requirements = await readFile(join(srcDir, '../../spec/frontend/requirements.md'), 'utf8');
      expect(requirements, 'R11 is no longer worded as this suite quotes it')
        .toMatch(/with an explicit acknowledgement/);
      const auth = await readFile(join(srcDir, '../../contracts/api/auth.yaml'), 'utf8');
      expect(auth.match(/Acknowledgement/g) ?? [],
        'the contract grew a second Acknowledgement, so the header\'s claim that the only one belongs to '
        + 'registration needs re-checking').toHaveLength(
        (auth.match(/RegistrationAcknowledgement/g) ?? []).length);
    });

    /**
     * **THE VACUITY GUARD, PINNED BY SOURCE.** `TR-T69-18` proved a guard that is not itself guarded cannot
     * be killed behaviourally: removing the driver's assertions changes no observable behaviour while
     * making every negative claim in the file free.
     */
    it('keeps the driver asserting that the codes and the gate rendered', async () => {
      const whole = await read('features/mfa/recoveryCodesRequireAcknowledgement.test.tsx');
      expect(whole, 'the driver stopped asserting every code rendered, so every claim below is free')
        .toMatch(/for \(const code of codes\) \{\s*\n\s*expect\(text\(container\)/);
      expect(whole, 'the driver stopped asserting the gate rendered')
        .toMatch(/expect\(box\(container\), 'the acknowledgement control never rendered/);
      expect(whole, 'the driver stopped asserting the confirm field rendered')
        .toMatch(/expect\(input, 'the confirm field never rendered/);
    });
  });

  // =================================================================================================
  describe('AC17 the seventeenth primitive obeys the layer', () => {
    it('takes no className, no style, and sets its own type and association', async () => {
      const code = stripComments(await read(BOX));
      expect(code, 'the checkbox accepts a className, so a screen can style around the layer')
        .not.toMatch(/className\?:|style\?:/);
      expect(code, 'the checkbox accepts its own type as a prop').not.toMatch(/type\?:/);
      expect(code, 'the checkbox does not set type="checkbox" itself').toMatch(/type="checkbox"/);
      expect(code, 'the association is no longer made inside the primitive').toMatch(/htmlFor=\{id\}/);
      expect(code, 'the id is no longer generated inside the primitive').toMatch(/useId\(\)/);
      expect(code, 'the checkbox carries copy of its own').not.toMatch(/'[A-Z][a-z]+ [a-z]+ [a-z]+/);
      expect(code, 'checked became optional, so the screen can no longer read the gate it owns')
        .toMatch(/checked: boolean;/);
      expect(code, 'the primitive hands back the event rather than the state')
        .toMatch(/onChange: \(next: boolean\) => void;/);
    });

    it('is counted in the design-system census, not merely added to the layer', async () => {
      const census = await read('app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx');
      /*
       * **SLICED TO THE LIST, AND THE own/inherited COLUMN IS WHAT CAUGHT THIS.** `TR-T70-30` misspells
       * the entry in `PRIMITIVES` and came back KILLED/**inherited**: the census suite caught it and this
       * case did not, because `/'Checkbox',/` also matches the `FOCUSABLE` list further down the same
       * file - which T70 itself added. A file-scoped needle for a claim about one list, which is the
       * FOURTH instance of that defect class in this task alone, and the kill count could not see it.
       */
      const primitives = census.slice(census.indexOf('const PRIMITIVES = ['));
      expect(primitives.slice(0, primitives.indexOf('] as const')),
        'the primitive list does not name it, so nothing counts the seventeenth primitive')
        .toMatch(/'Checkbox',/);
      expect(census, 'the focus-ring list does not name it, so nothing asserts the one control standing '
        + 'between a visitor and a secret shown once has a visible ring').toMatch(/'ActionButton', 'Checkbox'/);
      expect(census, 'the element-count exception table does not name it')
        .toMatch(/'app\/ui\/Checkbox\.tsx': 2,/);
      expect(census, 'the labelled-pair order case does not cover it')
        .toMatch(/'app\/ui\/Checkbox\.tsx', 'app\/ui\/EmailField\.tsx'/);
      expect(census, 'the ref-forwarding census does not name its element').toMatch(/Checkbox: 'INPUT',/);
      expect(census, 'the utility-token table does not name it').toMatch(/Checkbox: \['h-6', 'w-6', 'shrink-0'\]/);
      const barrel = await read('app/ui/index.ts');
      expect(barrel, 'the barrel does not export it').toMatch(/export \{ Checkbox \} from '\.\/Checkbox';/);
    });
  });
});
