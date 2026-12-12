import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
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
 * T69 - **R11, clause 5: "The SPA SHALL NOT store them afterwards."**
 *
 * `requirements.md:36` is the ONLY "SHALL NOT store" in the whole requirements file. R7 and L3 cover tokens,
 * but they are phrased as a positive duty ("SHALL hold the access token in memory only"). This is the single
 * explicit non-persistence prohibition in the SPA spec, and this file is the only thing that verifies it.
 *
 * **L3 IS NOT THIS SUITE'S AUTHORITY, THOUGH `tasks.md:135` CITES IT.** L3 reads "[ALL] Tokens in memory
 * only. Access tokens are never written to storage, logs, or analytics" - its subject is TOKENS and it says
 * nothing about recovery codes. `package.md:194` maps `recoveryCodesNeverPersistedClientSide` to **R11 and
 * nothing else**. So R11 clause 5 is the authority; L3 contributes its METHOD - the two-instrument structure
 * (runtime sweep plus source scan), the controls, and the written statement of what a sweep cannot see.
 * Widening a spec line by reading it generously is how a verification suite ends up asserting something no
 * requirement says, so AC15 pins this distinction rather than leaving it to a reader's goodwill.
 *
 * **THE RISK IN THIS TASK IS NOT A BUG. IT IS THAT THIS FILE IS DECORATION.** The claim is already true, and
 * three instruments already stand between a recovery code and a storage surface:
 *
 * - `auth/sessionStorageHoldsOnlyTheL16Items.test.tsx` (task 26) pins the carve-out at exactly four keys and
 *   fails on any key written or removed outside it.
 * - `auth/tokensAreNeverWrittenToAnyStorage.test.tsx` (task 22) fails on any storage call from a file its
 *   `STORAGE_ALLOWLIST` does not sanction - and `MfaEnrollmentScreen.tsx` is not in it.
 * - `features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` (T68) spies `setItem` with a
 *   control, and seeds both stores before a remount to catch a READ.
 *
 * A suite that re-asserted "the codes are not in sessionStorage" would pass forever, look like protection,
 * and protect nothing. **So this file is built on the five surfaces nothing covers:**
 *
 * 1. **Stored VALUES under permitted keys** (AC1). Every existing sweep filters KEYS.
 *    `expectNoKeyOutsideInventory` filters `writtenKeys()` and `removedKeys()`; T22's allowlist governs which
 *    FILE may call which METHOD. A code packed into the return-target's value passes task 26 (the key is in
 *    the inventory), passes T22 (the writer is sanctioned) and passes T68 (the write is outside its flow).
 * 2. **`history.state`** (AC2). Measured across the tree before writing this: the only hits for
 *    `pushState|replaceState|history.state` in any suite are setup calls and two mutation rows. Nothing
 *    asserts that secret material never reaches it - though it is serialised into the session history entry
 *    and readable by any later script in the origin.
 * 3. **The URL** (AC3). T68's AC13 forbids off-origin URLs, not codes IN a URL.
 * 4. **`window.name` and `document.title`** (AC5), which Kimi's Phase 3 added and the brief had missed.
 *    `window.name` survives a same-origin navigation; a title lands in the history entry and the tab.
 * 5. **`caches` and `cookieStore`** (AC6), named in no scan anywhere in the tree.
 *
 * **WHAT THIS SUITE CANNOT DO**, said here because a page of green invites the opposite conclusion (AC12):
 * - It does not build the bundle. A leak introduced at runtime by a dependency - an import side effect, an
 *   unexercised error path, telemetry inside minified code - is covered by neither instrument here and
 *   remains `bundleContainsNoSecretEnvKeys`' and dependency review's concern.
 * - **jsdom provides neither `indexedDB` nor `caches` nor `cookieStore`.** Measured in a fresh window this
 *   task: all three `undefined`. An assertion that no database was opened, against an API that does not
 *   exist, would pass for the wrong reason. Those three are proven STRUCTURALLY and AC6 says so.
 * - The cookie claim is a sweep of `document.cookie`. It is not proof against a `Set-Cookie` response header
 *   or an `httpOnly` cookie, neither of which a jsdom document can see. The SAS session cookie is `httpOnly`
 *   and outside SPA control by design.
 * - A control proves a sweep READS a surface. It cannot prove that a leak which does not exist would have
 *   reached that surface. That is the honest maximum, and each case says which of the two it is doing.
 *
 * **NOT THIS SUITE'S**, and asserted here only where its own claims met them: the full L16 inventory and
 * R29's TTL (task 26), Cache Storage at runtime and receipts (task 116), the authorization `code` SAS leaves
 * in the callback URL (task 24), `console.*` output (T68's AC7, which has the controls for it), and
 * **the clipboard - which is T70's** (AC14). `FU-T68-1` defers copy-to-clipboard to T70, which owns the
 * acknowledgement gate. The clipboard IS a persistence surface outside the page, so forbidding it here would
 * annex T70's decision space, the mirror of the mistake T68 avoided by not building it. AC14 therefore
 * records today's ABSENCE as a snapshot for T70 to narrow, not as a ban.
 *
 * **`FU-T69-1` - THE ONE SURFACE THIS SUITE FOUND AND DELIBERATELY DID NOT CLAIM.** `api/crossTabRenewal.ts`
 * and `api/crossTabSignOut.ts` both construct a `BroadcastChannel` and `postMessage` to sibling tabs. That
 * is the same keyless class as `window.name` - no key for an inventory to reject, no `setItem` for an
 * allowlist to catch - and jsdom has no `BroadcastChannel` at all, so only a text claim is possible.
 * **Nothing sweeps a channel's PAYLOAD for a recovery code:** T22 covers tokens there, and task 26's
 * `A_RECOVERY_CODE` needle never drives MFA, so it has nothing to find. AC9 takes the narrow half that is
 * R11 clause 5's - these two MFA files reach for no channel API - and the payload question belongs with
 * T22's channel cases or with whoever next touches `crossTab*`. It is written HERE, in the code, rather
 * than only in a phase artifact, because that is where the next person editing those modules will look.
 *
 * **NO PRODUCTION CODE CHANGED FOR THIS TASK, and AC9 is why that is a finding rather than an assumption.**
 * Kimi's Phase 3 accepted the conclusion only on the condition that the suite prove it. AC9 is that proof.
 */

// ===================================================================================================
// THE HARNESS
// ===================================================================================================

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/**
 * Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases).
 *
 * **THIS IS NOT A PRECAUTION HERE, IT IS LOAD-BEARING, AND IT WAS MEASURED.** Kimi's Phase 3 asked for a
 * scan proving the MFA files name no `localStorage`, `sessionStorage`, IndexedDB, cookie or clipboard API.
 * That scan FAILS today without this function: `MfaEnrollmentScreen.tsx:40` is T68's own documentation of
 * this very claim, reading "...`localStorage`, `sessionStorage`, IndexedDB, a cookie or the clipboard, and
 * the QR is encoded locally". A comment-blind scan matches the honest prose written to explain the absence.
 */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const LIST = 'app/ui/RecoveryCodeList.tsx';
const T22_SUITE = 'auth/tokensAreNeverWrittenToAnyStorage.test.tsx';
const T26_SUITE = 'auth/sessionStorageHoldsOnlyTheL16Items.test.tsx';
const TOKEN = 'a-token-this-tab-holds';
const BEGIN_PATH = '/accounts/me/mfa/totp';
const LIVE_CODE = '123456';
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';

/**
 * **TWO DISTINCT FIXTURE SETS, WHICH IS A FREEZE DECISION (D10) AND NOT A FLOURISH.** A sweep that
 * hard-coded one constant - or asserted against `CODES[0]` alone - would pass while missing nine. Every
 * sweep below searches for ALL of them and the two sets are used by different cases.
 *
 * The shape is T68's and for T68's reason: 43 characters of `[A-Za-z0-9_-]`, which is what 32 bytes of
 * `SecureRandom` become under `Base64.getUrlEncoder().withoutPadding()`. A fixture of short, speakable
 * placeholders would let a sweep match unrelated text in the tree and call it a leak - or match nothing and
 * call it clean. `ZQXJ`/`WVTK` lead them so no assertion over them can collide with anything else.
 */
const CODES = Array.from({ length: 10 }, (_, i) =>
  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));
const OTHER_CODES = Array.from({ length: 10 }, (_, i) =>
  `WVTK${i}O0lI1-_${'nopqrstuvwxyzABCDEFGHJKLMNabcdefghijkm'}`.slice(0, 43));

/**
 * The fixture properties the sweeps depend on, asserted rather than assumed (**AC11**).
 *
 * **AC10 has no `describe` of its own on purpose.** The freeze's AC10 - "every sweep reports DIRTY when a
 * code is planted" - is not a separate claim, it is the control that sits beside each sweep inside AC1 to
 * AC5 and AC9. A sweep and its control belong in the same block, because reading one without the other is
 * what lets a vacuous instrument look finished.
 */
it('uses two distinct sets of fixtures shaped like real recovery codes', () => {
  for (const code of [...CODES, ...OTHER_CODES]) {
    expect(code, `${code} is not 43 characters, so no sweep may reason about a code's length`)
      .toHaveLength(43);
    expect(code, `${code} is not base64url, so it is not shaped like a real code`)
      .toMatch(/^[A-Za-z0-9_-]+$/);
  }
  expect(new Set([...CODES, ...OTHER_CODES]).size, 'two fixtures are equal, so a sweep could pass twice over')
    .toBe(CODES.length + OTHER_CODES.length);
  expect(CODES.some((code) => OTHER_CODES.includes(code)), 'the two sets overlap, so they are not distinct')
    .toBe(false);
});

let mounted: { root: Root; container: HTMLElement } | undefined;

/** Node's `Request` rejects a relative URL; a browser resolves it against the document (task 49's T05). */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** The TENTH copy of this transport helper (FU-T43-2, still open). */
function installTransport(codes: readonly string[]): void {
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    return path === BEGIN_PATH
      ? new Response(JSON.stringify({ provisioningUri: URI }),
        { status: 201, headers: { 'Content-Type': 'application/json' } })
      : new Response(JSON.stringify({ recoveryCodes: codes }),
        { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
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
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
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
const text = (container: HTMLElement) => container.textContent ?? '';

/** `await`ed, or every arm after the first throws on a detached input (T51). */
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/**
 * Drives the whole enrollment to a settled confirmation, and **asserts the codes actually rendered**.
 *
 * That assertion is the difference between this suite and a vacuous one. Every case below sweeps a surface
 * for a code; if the flow never produced a code, every sweep would find nothing and every case would pass.
 * So the flow proves it reached the state whose secrets it is about to go looking for - the project's
 * "outcome reached beats non-trivial" lesson, applied to a negative claim.
 */
async function enrolAndShowCodes(codes: readonly string[] = CODES): Promise<HTMLElement> {
  installTransport(codes);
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
    expect(text(container), `${code} never rendered, so this case would sweep for a secret that never existed`)
      .toContain(code);
  }
  return container;
}

/** Every production file under `src`, which is the subject of the source scans (AC6, AC9). */
async function productionFiles(): Promise<{ path: string; code: string }[]> {
  const found: { path: string; code: string }[] = [];
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        found.push({
          path: relative(srcDir, full).split(/[\\/]/).join('/'),
          code: stripComments(await readFile(full, 'utf8')),
        });
      }
    }
  };
  await walk(srcDir);
  return found;
}

/** Everything sitting in a store, keys AND values, which is the distinction this suite exists for. */
const storeContents = (store: Storage): string[] => {
  const out: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i)!;
    out.push(key, store.getItem(key) ?? '');
  }
  return out;
};

/**
 * Everything a `setItem` spy saw, **keys and values both**, as one searchable string.
 *
 * **IT IS A HELPER BECAUSE THE HARNESS PROVED IT HAD TO BE.** The sweep and its control first held
 * separate copies of this mapping, and `TR-T69-14` - which reverts it to reading keys only, the way every
 * pre-existing sweep in the tree does - SURVIVED, because mutating one copy left the other proving the
 * instrument still worked. A control that does not share the code it vouches for is not a control.
 */
const writtenThrough = (spy: { mock: { calls: unknown[][] } }): string =>
  spy.mock.calls.map((call) => `${call[0]}\u0000${call[1]}`).join('\u0000');

const codesIn = (haystack: string, codes: readonly string[] = CODES) =>
  codes.filter((code) => haystack.includes(code));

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
  window.name = '';
  history.replaceState(null, '', window.location.href);
});

// ===================================================================================================
describe('recoveryCodesNeverPersistedClientSide', () => {
  // =================================================================================================
  describe('AC1 no code is a stored VALUE, under any key, in either store', () => {
    /**
     * **THE CLAIM NOTHING ELSE IN THE TREE MAKES.** Task 26 filters `writtenKeys()` and `removedKeys()`;
     * T22's allowlist governs which file may call which method. Both are about KEYS and WRITERS. A code
     * packed into a permitted key's value satisfies every one of them.
     */
    it('writes no code through setItem, in the argument of any call, either store', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      await enrolAndShowCodes();
      expect(codesIn(writtenThrough(setItem)),
        'a recovery code was written to storage as a key or a VALUE').toEqual([]);
    });

    it('leaves no code sitting in either store once the codes are on the screen', async () => {
      await enrolAndShowCodes();
      const sitting = [...storeContents(localStorage), ...storeContents(sessionStorage)].join('\u0000');
      expect(codesIn(sitting), 'a recovery code was sitting in a store after the flow').toEqual([]);
    });

    /**
     * **THE CONTROL FOR THE SPY'S VALUE READING, WHICH THE HARNESS PROVED NOTHING MEASURED.**
     * `TR-T69-14` reverts the spy sweep to reading KEYS only - what every pre-existing sweep in the tree
     * does - and it SURVIVED the first full run. The sibling control below plants into the store and reads
     * it back with `storeContents`, so it never touched the `setItem` mapping at all. A control for one
     * instrument is not a control for the other, and a kill count could never have told me that.
     */
    it('reports a code passed to setItem as a VALUE, which is the mapping the sweep depends on', () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      sessionStorage.setItem('checky.return-target', `/app/account?c=${CODES[6]}`);
      expect(codesIn(writtenThrough(setItem)),
        'the setItem sweep does not read the VALUE argument, so AC1\'s first case '
        + 'is blind to every leak that uses a key the carve-out already permits').toEqual([CODES[6]]);
    });

    /**
     * The control, and the only reason the two cases above are worth anything. L3's own suite records why:
     * a leak is invisible by nature, so the whole value of a sweep is its ability to report DIRTY.
     */
    it('reports a code planted under a PERMITTED-looking key, which is the shape nothing else catches', () => {
      sessionStorage.setItem('checky.return-target', `/app/account?x=${CODES[3]}`);
      const sitting = [...storeContents(localStorage), ...storeContents(sessionStorage)].join('\u0000');
      expect(codesIn(sitting), 'the sweep did not read stored VALUES, so AC1 measures nothing')
        .toEqual([CODES[3]]);
    });
  });

  // =================================================================================================
  describe('AC2 no code reaches history.state', () => {
    /**
     * Measured before writing this: the only `pushState|replaceState|history.state` hits in any suite are
     * setup calls and two mutation rows. Nothing asserted on this surface. It is a real one - the state
     * object is serialised into the session history entry and readable by any later script in the origin -
     * and `react-router` puts data there by design, which is what makes a "show the codes" navigation a
     * plausible way to leak them.
     */
    it('passes no code to pushState or replaceState during the whole flow', async () => {
      const push = vi.spyOn(history, 'pushState');
      const replace = vi.spyOn(history, 'replaceState');
      await enrolAndShowCodes();
      const passed = [...push.mock.calls, ...replace.mock.calls]
        .map((call) => JSON.stringify(call ?? null)).join('\u0000');
      expect(codesIn(passed), 'a recovery code was passed to a history API').toEqual([]);
    });

    it('leaves no code in history.state once the codes are on the screen', async () => {
      await enrolAndShowCodes();
      expect(codesIn(JSON.stringify(history.state ?? null)), 'a recovery code was in history.state')
        .toEqual([]);
    });

    it('reports a code planted in history.state', () => {
      history.replaceState({ leaked: CODES[5] }, '', window.location.href);
      expect(codesIn(JSON.stringify(history.state ?? null)), 'the sweep does not read history.state')
        .toEqual([CODES[5]]);
    });
  });

  // =================================================================================================
  describe('AC3 no code reaches the URL', () => {
    /** T68's AC13 forbids off-origin URLs. This is about a code IN a same-origin one. */
    it('puts no code in the path, query or fragment at any point in the flow', async () => {
      const seen: string[] = [];
      const record = () => seen.push(window.location.href);
      record();
      const container = await enrolAndShowCodes();
      record();
      expect(codesIn(seen.join('\u0000')), 'a recovery code appeared in the URL').toEqual([]);
      expect(text(container), 'the flow did not reach the codes, so the sweep saw an idle URL')
        .toContain(CODES[0]);
    });

    it('reports a code planted in the query string', () => {
      history.replaceState(null, '', `${window.location.pathname}?code=${CODES[7]}`);
      expect(codesIn(window.location.href), 'the sweep does not read the URL').toEqual([CODES[7]]);
    });
  });

  // =================================================================================================
  describe('AC4 no code reaches document.cookie', () => {
    it('writes no code to a cookie', async () => {
      await enrolAndShowCodes();
      expect(codesIn(document.cookie), 'a recovery code was in document.cookie').toEqual([]);
    });

    /**
     * The control. It also marks this claim's ceiling: `document.cookie` cannot see a `Set-Cookie` header
     * or an `httpOnly` cookie, so this is a sweep of what a script could write, not proof of what exists.
     */
    it('reports a code planted in a cookie', () => {
      document.cookie = `leaked=${CODES[2]}`;
      expect(codesIn(document.cookie), 'the sweep does not read document.cookie').toEqual([CODES[2]]);
      document.cookie = 'leaked=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    });
  });

  // =================================================================================================
  describe('AC5 no code reaches window.name or document.title', () => {
    /**
     * Kimi's Phase 3 added both, and the brief had missed both. `window.name` survives a same-origin
     * navigation, which makes it a persistence surface with no key and no inventory to appear in - so
     * neither task 26 nor T22 could ever have caught it. A title lands in the history entry and the tab.
     */
    it('writes no code to window.name, which no key inventory could ever have caught', async () => {
      await enrolAndShowCodes();
      expect(codesIn(window.name), 'a recovery code was in window.name').toEqual([]);
    });

    it('writes no code into the document title', async () => {
      await enrolAndShowCodes();
      expect(codesIn(document.title), 'a recovery code was in document.title').toEqual([]);
    });

    it('reports a code planted in window.name or the title', () => {
      window.name = `leaked-${CODES[1]}`;
      document.title = `leaked-${CODES[4]}`;
      expect(codesIn(window.name), 'the sweep does not read window.name').toEqual([CODES[1]]);
      expect(codesIn(document.title), 'the sweep does not read document.title').toEqual([CODES[4]]);
      document.title = '';
    });
  });

  // =================================================================================================
  describe('AC6 the three APIs jsdom does not have are claimed as TEXT', () => {
    /**
     * **THIS IS A SOURCE SCAN AND SAYS SO.** Measured in a fresh jsdom window for this task: `indexedDB`,
     * `caches` and `cookieStore` are all `undefined`. A runtime assertion that no database was opened,
     * against an API that does not exist, passes for the wrong reason - the vacuity class this project has
     * been burned by repeatedly. `caches` and `cookieStore` are named in no scan anywhere else in the tree;
     * task 116 owns the Cache Storage RUNTIME.
     */
    it('names no durable-storage API anywhere in production source', async () => {
      const offenders = (await productionFiles()).filter(({ code }) =>
        /\bindexedDB\b|\bopenDatabase\b|\bcaches\b|\bcookieStore\b/.test(code));
      expect(offenders.map(({ path }) => path),
        'a production file names a durable-storage API. This is a TEXT claim, not a runtime one: jsdom has '
          + 'none of these three, so nothing here could have caught the call behaviourally.').toEqual([]);
    });
  });

  // =================================================================================================
  describe('AC7 no code survives in module scope', () => {
    /**
     * **THIS BLOCK CLAIMED MORE THAN IT CAN DELIVER, AND THE HARNESS CAUGHT ME.** It first said AC7 was
     * "the only instrument that can see" a module-scope cache of the codes. Measured, twice, it sees
     * nothing of the kind:
     *
     * - **The codes render is gated on `status === 'confirmed'`** (`MfaEnrollmentScreen.tsx:267`), and
     *   `status` is component state that resets on every mount. So a module-scope cache read back into
     *   `useState` renders NOTHING on a fresh arrival, and by the time the second enrollment confirms, the
     *   reply has overwritten it. The defect is invisible to any render assertion.
     * - **`auth/signOutClearsMemoryAndEndsSasSession.test.tsx:670` already owns this claim** - "finds
     *   mutable state only where sign-out clears it or this list excuses it" - as a package-wide scan, and
     *   it is what actually kills `TR-T69-9`.
     *
     * So the row is recorded as `inherited` with that reason, and this block keeps the one claim it can
     * honestly make: **the screen shows no code from a previous enrollment in the same tab.** That is a
     * statement about what renders, which is this suite's business; the module-scope surface itself belongs
     * to the scan that already sweeps for it. Citing an existing instrument beats restating it - and
     * claiming sole ownership of a surface I could not reach would have been the decoration this whole
     * task was built to avoid.
     */
    it('shows no code on a fresh mount after the tree carrying them is gone', async () => {
      await enrolAndShowCodes();
      await unmount();
      const container = await enrolAndShowCodes(OTHER_CODES);
      expect(codesIn(text(container)), 'a code from the FIRST enrollment survived in module scope')
        .toEqual([]);
      expect(text(container), 'the second enrollment never rendered, so nothing was measured')
        .toContain(OTHER_CODES[0]);
    });
  });

  // =================================================================================================
  describe('AC8 this task widens no existing permission', () => {
    /**
     * A task could satisfy every sweep above by adding itself to the tables that sanction storage writes.
     * These two pins are what make that visible. They are the predecessor-remainder shape T68 used, and the
     * reason is the same: three MFA tasks narrowed one shared scan a needle at a time and only a pin noticed.
     */
    it('adds no writer to T22 storage allowlist and no key to the L16 carve-out', async () => {
      const t22 = await read(T22_SUITE);
      expect(t22, 'the MFA screen was added to the storage allowlist, which sanctions a write rather than '
        + 'forbidding one').not.toMatch(/MfaEnrollmentScreen/);
      expect(t22, 'RecoveryCodeList was added to the storage allowlist').not.toMatch(/RecoveryCodeList/);
      const t26 = await read(T26_SUITE);
      expect(t26, 'the L16 carve-out is no longer pinned at four keys, so a fifth was admitted')
        .toMatch(/pins the carve-out at four/);
      /**
       * Scoped to the PERMITTED_WRITERS table, not the file. The first draft of this pin searched the
       * whole of task 26 for `/recovery/i` and FAILED - on that suite's own honest prose and on its
       * `A_RECOVERY_CODE` needle. A file-scoped needle for a claim about a STRUCTURE is the exact mistake
       * T68 found five times in other people's instruments, committed here in my own.
       */
      const writers = t26.slice(t26.indexOf('const PERMITTED_WRITERS'));
      const table = writers.slice(0, writers.indexOf('\n];'));
      expect(table, 'an MFA file was admitted to the list of files permitted to write to sessionStorage')
        .not.toMatch(/MfaEnrollmentScreen|RecoveryCodeList|recovery/i);
    });
  });

  // =================================================================================================
  describe('AC9 the no-production-change conclusion, proven rather than assumed', () => {
    /**
     * **KIMI'S PHASE 3 ACCEPTED "no production change" ONLY ON CONDITION THAT THE SUITE PROVE IT, AND THIS
     * IS THAT PROOF.** It is also the case that cannot run without `stripComments`:
     * `MfaEnrollmentScreen.tsx:40` is T68's own prose saying the codes reach "`localStorage`,
     * `sessionStorage`, IndexedDB, a cookie or the clipboard" - none of them. A comment-blind scan matches
     * the documentation written to explain the absence, which is the project's recorded lesson exactly.
     */
    it('leaves both MFA production files naming no storage API at all', async () => {
      for (const path of [SCREEN, LIST]) {
        const code = stripComments(await read(path));
        expect(code, `${path} names a storage API. T69 changed no production code, so this is a regression `
          + 'in something else - or this suite\'s central premise is wrong and the freeze must change.')
          .not.toMatch(/localStorage|sessionStorage|indexedDB|openDatabase|caches|cookieStore/);
        expect(code, `${path} touches document.cookie`).not.toMatch(/document\s*\.\s*cookie/);
        /**
         * **THE CROSS-TAB CHANNEL, ADDED IN PHASE 9 AND THE ONLY PART OF THAT FINDING THAT IS THIS
         * TASK'S.** Phase 7 asked whether further keyless surfaces exist; `api/crossTabRenewal.ts` and
         * `api/crossTabSignOut.ts` both construct a `BroadcastChannel` and `postMessage` to sibling tabs.
         * That is the same class as `window.name` - no key, no inventory, nothing for task 26 or T22 to
         * filter - and jsdom has no `BroadcastChannel` at all (measured: `undefined`), so a runtime sweep
         * would pass for the wrong reason exactly as it would for `indexedDB`.
         *
         * What this suite may honestly claim is the narrow half: **the MFA files reach for no channel.**
         * Whether `crossTabRenewal`'s own payload could ever carry a code is that module's business and
         * T22's, not R11 clause 5's, and Phase 9 records it as a finding rather than annexing it here.
         */
        expect(code, `${path} reaches for a cross-tab channel, which is a keyless surface no storage `
          + 'inventory could filter').not.toMatch(/BroadcastChannel|SharedWorker|postMessage/);
      }
    });

    /** The control for the one above: the comment it must look past is really there. */
    it('is reading past a comment that names those very APIs, not past an empty file', async () => {
      const raw = await read(SCREEN);
      expect(raw, 'the comment this scan must strip is gone, so the scan no longer proves it strips anything')
        .toMatch(/localStorage.*sessionStorage.*IndexedDB/s);
      expect(stripComments(raw), 'stripComments did not remove it, so AC9 passes on prose')
        .not.toMatch(/IndexedDB/);
    });
  });

  // =================================================================================================
  describe('AC10 the vacuity guard is itself guarded', () => {
    /**
     * **A SOURCE PIN, AND THE HARNESS IS WHY IT EXISTS.** `TR-T69-18` stops the flow driver asserting that
     * the codes RENDERED, and it SURVIVED the first full run: every sweep then searches a screen that may
     * never have shown a code, thirteen blocks pass on an empty page, and nothing anywhere notices.
     *
     * It cannot be killed behaviourally. The guard's only effect is to fail when the flow is broken, and
     * the flow is not broken - so removing it changes no observable outcome in a green tree. That is the
     * same shape as T68's `TR-T68-6` and `TR-T68-7`, and it takes the same answer: pin the source, and say
     * at the pin why no behavioural case can stand here.
     *
     * This is the single most important case in the file. Every other claim is a negative, and a negative
     * claim about a screen that rendered nothing is free.
     */
    it('asserts every code reached the screen before any sweep looks for it', async () => {
      const code = stripComments(await read('features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx'));
      const driver = code.slice(code.indexOf('async function enrolAndShowCodes'));
      const body = driver.slice(0, driver.indexOf('\n}'));
      expect(body, 'the flow driver no longer loops over every code, so a sweep can run against a screen '
        + 'that showed one code, or none').toMatch(/for \(const code of codes\) \{/);
      expect(body, 'the driver no longer asserts the code is in the rendered text, so every negative claim '
        + 'in this file is free').toMatch(/expect\(text\(container\)[\s\S]{0,200}\.toContain\(code\)/);
      expect(body, 'the driver no longer asserts the confirm field rendered, so the flow could have failed '
        + 'before it began').toMatch(/not\.toBeNull\(\)/);
    });
  });

  // =================================================================================================
  describe('AC12 the boundaries and the limits are written down', () => {
    it('states every surface it cannot see, so a page of green is not read as proof', async () => {
      /** The header is everything above the harness banner - not a magic character count, which this
       *  case outgrew the moment `FU-T69-1` was written in below it. */
      const whole = await read('features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx');
      const header = whole.slice(0, whole.indexOf('// ====='));
      for (const limit of [/does not build the bundle/, /Set-Cookie/, /httpOnly/,
        /neither .indexedDB. nor .caches. nor .cookieStore./, /honest maximum/,
        // FU-T69-1. Pinned so the one surface this task found and did not claim cannot quietly vanish
        // from the code and survive only in a phase artifact nobody reads while editing `crossTab*`.
        /FU-T69-1/, /crossTabRenewal/, /Nothing sweeps a channel's PAYLOAD/]) {
        expect(header, `the header no longer states the limit ${limit}`).toMatch(limit);
      }
    });
  });

  // =================================================================================================
  describe('AC13 T22 deferral names this suite as the owner', () => {
    /**
     * T22's header deferred recovery codes to "task 69" in PROSE - there was no asserted row, which is why
     * `FU-T68-2` does not apply to that file. A sentence erodes silently, so this task replaces it with a
     * named owner and pins it here.
     */
    it('hands the claim to this file by name rather than to a task number', async () => {
      const t22 = await read(T22_SUITE);
      expect(t22, 'T22 no longer names this suite as the owner of the recovery-code claim, so the deferral '
        + 'has gone back to being a sentence about a task number').toMatch(/recoveryCodesNeverPersistedClientSide/);
    });
  });

  // =================================================================================================
  describe('AC14 the clipboard is T70 to decide, and that is recorded, not assumed', () => {
    /**
     * **T70 ARRIVED AND THIS CASE WAS NARROWED EXACTLY AS ITS OWN FAILURE MESSAGE INSTRUCTED** - *"if this
     * is T70 building copy-to-clipboard behind the acknowledgement gate, narrow this case to that file and
     * assert the gate - do not delete it."* The snapshot has become an allowlist of one.
     *
     * **WHY THE STRUCTURAL HALF STAYS HERE AND THE BEHAVIOURAL HALF DOES NOT.** jsdom provides no
     * `navigator.clipboard` (measured: `undefined`), so this suite could never spy on a write - which is
     * the whole reason AC14 was a text claim to begin with. T70 installs a stub and watches it: what was
     * written, how many times, and that the codes stayed on screen. So the claim this file can still make
     * alone is the TREE-WIDE one - that exactly one production file reaches for the clipboard at all, and
     * that what it hands over is the codes in React state rather than anything read back out of a store.
     */
    it('permits exactly two clipboard callers, and only the secret in state reaches either', async () => {
      /*
       * THE SECOND CALLER CAME WITH ITS ARGUMENT, AS THIS CASE DEMANDED. Task 75: R24 itself says the API
       * key is shown "with a copy action", and the key is 65 characters whose base62 secret contains `l`,
       * `I`, `1`, `0` and `O` (measured, T75 frozen §0). Its write is pinned below as tightly as T70's, and
       * its behaviour is owned by `apiKeyIsShownExactlyOnceWithAcknowledgement`. A THIRD caller still needs
       * its own argument.
       */
      const API_KEYS_SCREEN = 'features/api-keys/ApiKeysScreen.tsx';
      const callers = (await productionFiles()).filter(({ code }) =>
        /navigator\s*\.\s*clipboard|\bclipboard\s*\.\s*write/.test(code));
      expect(callers.map(({ path }) => path).sort(),
        'a production file other than the MFA enrollment screen and the API-key screen now calls a clipboard '
          + 'API. T70 built a copy control for ten 43-character recovery codes and T75 one for a 65-character '
          + 'key R24 names; each argued it. A third caller is a new decision and needs a new argument - not '
          + 'a row added here.').toEqual([API_KEYS_SCREEN, SCREEN].sort());

      const keys = stripComments(await read(API_KEYS_SCREEN));
      expect(keys.match(/writeText\(/g) ?? [], 'the API-key screen makes more than one clipboard write')
        .toHaveLength(1);
      expect(keys, 'the API-key write reads something other than the key held in state')
        .toMatch(/writeText\(createdKey\)/);
      expect(keys).toMatch(/function copyKey\(\): void \{/);
      const t75 = await read('features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx');
      expect(t75, 'T75 no longer observes the clipboard write').toMatch(/writes exactly the key, once/);

      const screen = stripComments(await read(SCREEN));
      expect(screen.match(/writeText\(/g) ?? [], 'the screen makes more than one clipboard write')
        .toHaveLength(1);
      expect(screen, 'the clipboard write reads something other than the recovery codes held in state - a '
        + 'store, the rendered DOM, or the provisioning URI, none of which may leave this page')
        .toMatch(/writeText\(recoveryCodes\.join\('\\n'\)\)/);
      expect(screen, 'the clipboard call is reachable outside the confirmed branch, where no code exists')
        .toMatch(/function copyCodes\(\): void \{/);

      // AND THE BEHAVIOURAL HALF IS OWNED, NOT ORPHANED. A text claim about a write nobody observes is how
      // a feature ends up with a scan and no test.
      const t70 = await read('features/mfa/recoveryCodesRequireAcknowledgement.test.tsx');
      expect(t70, 'T70 no longer observes the clipboard write, so nothing in the tree watches what the '
        + 'copy control actually hands over').toMatch(/writes every code exactly once, in a single call/);
    });
  });

  // =================================================================================================
  describe('AC15 the authority is R11 clause 5, not L3', () => {
    /**
     * `tasks.md:135` says "Cites R11, L3". L3's own text is about tokens. `package.md:194` maps this
     * verification name to R11 alone. The distinction is pinned because it is the kind that quietly
     * disappears into "it's all the same rule really", and then a suite is enforcing a line nobody wrote.
     */
    it('cites the clause it enforces and the one it only borrows a method from', async () => {
      const whole = await read('features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx');
      const header = whole.slice(0, whole.indexOf('// ====='));
      expect(header, 'the header no longer quotes R11 clause 5, which is the only thing this suite enforces')
        .toMatch(/SHALL NOT store them afterwards/);
      expect(header, 'the header no longer records that L3 is a TOKEN rule').toMatch(/Tokens in memory\s*\n?\s*\*? ?only/);
      expect(header, 'the header no longer records that package.md maps this name to R11 alone')
        .toMatch(/package\.md:194/);
      const requirements = await readFile(
        join(srcDir, '../../spec/frontend/requirements.md'), 'utf8');
      expect(requirements, 'R11 clause 5 is no longer worded as this suite quotes it')
        .toContain('SHALL NOT store them afterwards');
      const packageDoc = await readFile(join(srcDir, '../../spec/frontend/package.md'), 'utf8');
      expect(packageDoc, 'package.md no longer maps this verification name to R11')
        .toMatch(/recoveryCodesNeverPersistedClientSide.*R11/);
    });
  });
});
