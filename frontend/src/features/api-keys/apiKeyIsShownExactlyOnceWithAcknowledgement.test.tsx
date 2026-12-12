/**
 * T75 - R24's success clause: **"The `ck_live_` key is shown exactly once with an acknowledgement."**
 * (`tasks.md:144`)
 *
 * R24 (`requirements.md:81-82`): *"On success it SHALL show the `ck_live_` key exactly once with a copy action
 * and an acknowledgement."* `auth.yaml:375-376`: *"plaintextKey is returned exactly once and never
 * retrievable again."* So this render is the visitor's only chance, and every case here is about that.
 *
 * **"EXACTLY ONCE" IS COUNTED, NEVER PROBED** (frozen AC1): the key's occurrences in the screen's text are
 * split and counted, so a duplicate render fails where a presence check would pass.
 *
 * **WHAT THIS SUITE DOES NOT CLAIM, AND WHO DOES.**
 * - That nothing can bring the key back after dismiss (navigation, remount, history) is T76's
 *   (`apiKeyNotRedisplayedAfterDismiss`). AC4 proves only that dismiss removes it and the next create starts
 *   clean.
 * - The 403 and failure arms are T74's; that suite still runs unchanged except for frozen D10's lift.
 * - That the clipboard has exactly two callers in the tree is `recoveryCodesNeverPersistedClientSide`'s
 *   AC14, which cites this suite as the owner of the behavioural half.
 *
 * **THE SHIM AND THE TRANSPORT ARE THE EIGHTEENTH AND NINETEENTH COPIES** (`FU-T43-2`, still open).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_KEYS_PATH, APP_BASENAME, appRoutes } from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/api-keys/ApiKeysScreen.tsx';
const KEYS_PATH = '/api-keys';

/**
 * Two keys in the MEASURED shape (frozen §0): `ck_live_` + 24 + `.` + 32 base62. Each secret deliberately
 * holds `l`, `I`, `1`, `0` and `O`, the characters that make `font-mono` a requirement, and a distinctive
 * `ZQXJ`/`WVKP` run so no search can match by accident.
 */
const KEY_ONE = 'ck_live_ZQXJ0000000000000000lI10.ZQXJlI10Oabcdefghijklmnopqrstuvw';
const KEY_TWO = 'ck_live_WVKP1111111111111111Ol01.WVKPOl01Iabcdefghijklmnopqrstuvw';

type Answer = { status: number; body?: string; headers?: Record<string, string> };
const created = (plaintextKey: unknown): Answer => ({
  status: 201,
  body: JSON.stringify({
    keyUuid: '8ee53833-f8f9-40ba-895e-b484b2038e50', plaintextKey, name: 'ci deploys',
    createdAt: '2026-12-12T08:26:18.430423758Z',
  }),
  headers: { 'Content-Type': 'application/json' },
});

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** Answers successive `POST /api-keys` calls from `answers`, in order. */
function installTransport(...answers: Answer[]): { posts: () => number } {
  let count = 0;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    if (new URL(request.url).pathname !== KEYS_PATH || request.method !== 'POST') {
      return new Response(null, { status: 404 });
    }
    const answer = answers[Math.min(count, answers.length - 1)]!;
    count += 1;
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { posts: () => count };
}

let clipboardInstalled = false;
/** jsdom has NO `navigator.clipboard` (measured, T70); installed per case and removed in `afterEach`. */
function installClipboard(behaviour: 'resolves' | 'rejects' | 'absent' | 'held' = 'resolves'): {
  writeText: ReturnType<typeof vi.fn>; release: () => void;
} {
  let release = () => undefined as void;
  const writeText = vi.fn(async () => {
    if (behaviour === 'rejects') throw new DOMException('Write permission denied.', 'NotAllowedError');
    if (behaviour === 'held') await new Promise<void>((resolve) => { release = resolve; });
  });
  if (behaviour !== 'absent') {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    clipboardInstalled = true;
  }
  return { writeText, release: () => release() };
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

async function arrive(): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${API_KEYS_PATH}`],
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

/**
 * FOCUS FIRST, THEN CLICK - what a pointer or keyboard activation does in a browser. A bare `.click()` moves
 * no focus, so the heading kept the focus it took on mount and every "focus rests on the heading" claim
 * passed whether or not the screen moved it: Phase 7's TR-T75-10 survived for exactly that reason.
 */
async function click(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.focus();
    element.click();
  });
  await settle();
}

const text = (container: HTMLElement) => container.textContent ?? '';
const occurrences = (container: HTMLElement, needle: string) => text(container).split(needle).length - 1;
const nameField = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="text"]');
const box = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="checkbox"]');
const buttonNamed = (container: HTMLElement, name: string) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name);
const copyButton = (container: HTMLElement) => buttonNamed(container, en.apiKeys.copyAction);
const doneButton = (container: HTMLElement) => buttonNamed(container, en.apiKeys.dismissAction);
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[role="status"]') ?? container.querySelector('[aria-live]');
const keyElements = (container: HTMLElement) =>
  [...container.querySelectorAll('p')].filter((p) => p.className.includes('font-mono'));
const everyAttribute = (container: HTMLElement) =>
  [...container.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((a) => a.value)).join('\n');

async function create(container: HTMLElement, name = 'ci deploys'): Promise<void> {
  await act(async () => {
    const field = nameField(container)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, name);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    submit.focus();
    submit.click();
  });
  await settleUntil(() => !text(container).includes(en.apiKeys.submitting));
}

/**
 * **THE DRIVER ASSERTS IT REACHED THE KEY.** Every negative below - no storage, no duplicate, no outcome -
 * passes on a screen that never showed one, so the driver refuses to hand back a container without it.
 */
async function showKey(...answers: Answer[]): Promise<{ container: HTMLElement; posts: () => number }> {
  const { posts } = installTransport(...(answers.length ? answers : [created(KEY_ONE)]));
  const container = await arrive();
  expect(nameField(container), 'the API-key form never rendered').not.toBeNull();
  await create(container);
  const expected = answers.length ? JSON.parse(answers[0]!.body!).plaintextKey : KEY_ONE;
  expect(text(container), 'the 201\'s key never reached the screen, so nothing below is about it')
    .toContain(expected);
  return { container, posts };
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken('a-token-this-tab-holds');
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => {
      root.unmount();
    });
    container.remove();
    mounted = undefined;
  }
  if (clipboardInstalled) {
    delete (navigator as { clipboard?: unknown }).clipboard;
    clipboardInstalled = false;
  }
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('apiKeyIsShownExactlyOnceWithAcknowledgement', () => {
  // =================================================================================================
  describe('the fixtures are the measured shape', () => {
    it('pins 65 characters, ck_live_ + 24 + . + 32 base62, holding every confusable character', () => {
      for (const key of [KEY_ONE, KEY_TWO]) {
        expect(key).toHaveLength(65);
        expect(key).toMatch(/^ck_live_[0-9A-Za-z]{24}\.[0-9A-Za-z]{32}$/);
        const secret = key.slice(key.indexOf('.') + 1);
        for (const c of 'lI10O') expect(secret, `the fixture secret lacks "${c}"`).toContain(c);
      }
      expect(KEY_ONE.slice(0, 12)).not.toBe(KEY_TWO.slice(0, 12));
    });
  });

  // =================================================================================================
  describe('AC1 the key, once, after the warning that it is the only time', () => {
    it('shows the key byte-for-byte, exactly once in the text and in exactly one element', async () => {
      const { container } = await showKey();
      expect(occurrences(container, KEY_ONE), 'the key is not shown EXACTLY once').toBe(1);
      const elements = keyElements(container);
      expect(elements.map((p) => p.textContent), 'the key is not in one monospace element of its own')
        .toEqual([KEY_ONE]);
      expect(elements[0]!.className).toMatch(/\bbreak-all\b/);
    });

    it('puts the warning first, and the key and the box are described by it', async () => {
      const { container } = await showKey();
      const key = keyElements(container)[0]!;
      const warningId = key.getAttribute('aria-describedby');
      const warning = warningId ? container.querySelector(`[id="${warningId}"]`) : null;
      expect(warning?.textContent, 'the key is not described by the one-time warning').toBe(en.apiKeys.keyWarning);
      expect(warning!.compareDocumentPosition(key) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the key comes before the warning').toBeTruthy();
      expect(box(container)!.getAttribute('aria-describedby')).toBe(warningId);
    });

    it('leaves the key readable by a screen reader: no role and no label replacing it', async () => {
      const { container } = await showKey();
      const key = keyElements(container)[0]!;
      expect(key.getAttribute('role'), 'a role can make the key presentational').toBeNull();
      expect(key.getAttribute('aria-label'), 'a label would be announced INSTEAD of the key').toBeNull();
      expect(key.getAttribute('aria-hidden')).toBeNull();
    });

    it('does not duplicate the key when the view re-renders, and focus rests on the heading', async () => {
      installClipboard();
      const { container } = await showKey();
      expect(document.activeElement, 'focus is not on the heading after the 201')
        .toBe(container.querySelector('h1'));
      await click(box(container)!);
      await click(copyButton(container)!);
      await click(box(container)!);
      expect(occurrences(container, KEY_ONE), 're-rendering showed the key twice').toBe(1);
    });
  });

  // =================================================================================================
  describe('AC2 the copy action', () => {
    it('writes exactly the key, once, and announces that it was copied', async () => {
      const { writeText } = installClipboard('resolves');
      const { container } = await showKey();
      await click(copyButton(container)!);
      expect(writeText.mock.calls, 'writes exactly the key, once').toEqual([[KEY_ONE]]);
      expect(liveRegion(container)?.textContent).toContain(en.apiKeys.copiedMessage);
      expect(text(container)).not.toContain(en.apiKeys.copyFailedMessage);
    });

    it('announces "not copied" when the write is refused, and when there is no clipboard at all', async () => {
      for (const behaviour of ['rejects', 'absent'] as const) {
        installClipboard(behaviour);
        const { container } = await showKey();
        await click(copyButton(container)!);
        expect(liveRegion(container)?.textContent, `${behaviour}: no outcome announced`)
          .toContain(en.apiKeys.copyFailedMessage);
        expect(text(container)).not.toContain(en.apiKeys.copiedMessage);
        expect(occurrences(container, KEY_ONE), `${behaviour}: the key left the screen`).toBe(1);
        const { root, container: c } = mounted!;
        await act(async () => { root.unmount(); });
        c.remove();
        mounted = undefined;
        if (clipboardInstalled) {
          delete (navigator as { clipboard?: unknown }).clipboard;
          clipboardInstalled = false;
        }
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });

    it('moves no focus and ticks nothing', async () => {
      installClipboard('resolves');
      const { container } = await showKey();
      const copy = copyButton(container)!;
      copy.focus();
      await click(copy);
      expect(document.activeElement, 'copying moved focus').toBe(copy);
      expect(box(container)!.checked, 'copying acknowledged on the visitor\'s behalf').toBe(false);
      expect(doneButton(container)).toBeUndefined();
    });

    it('reports nothing about an earlier key when its write resolves after dismiss and a new create', async () => {
      const { release } = installClipboard('held');
      const { container } = await showKey(created(KEY_ONE), created(KEY_TWO));
      await click(copyButton(container)!);
      await click(box(container)!);
      await click(doneButton(container)!);
      await create(container);
      expect(text(container), 'the second key never rendered').toContain(KEY_TWO);
      release();
      await settle();
      await settle();
      expect(text(container), 'the NEW key is reported copied, but only the old one was')
        .not.toContain(en.apiKeys.copiedMessage);
    });
  });

  // =================================================================================================
  describe('AC3 the acknowledgement gates the way on', () => {
    it('starts unticked, and the dismiss exists only while it is ticked', async () => {
      const { writeText } = installClipboard();
      const { container } = await showKey();
      expect(box(container)!.checked).toBe(false);
      const label = container.querySelector(`label[for="${box(container)!.id}"]`) ?? box(container)!.closest('label');
      expect(label?.textContent).toBe(en.apiKeys.acknowledgeLabel);
      expect(doneButton(container), 'the way on is offered before the visitor says they saved the key')
        .toBeUndefined();
      await click(box(container)!);
      const done = doneButton(container);
      expect(done, 'ticking the box offered no way on').not.toBeUndefined();
      expect(done!.disabled || done!.getAttribute('aria-disabled') === 'true', 'rendered but inert').toBe(false);
      await click(box(container)!);
      expect(doneButton(container), 'unticking left the way on in place').toBeUndefined();
      expect(writeText, 'copying was made a precondition').not.toHaveBeenCalled();
    });
  });

  // =================================================================================================
  describe('AC4 dismiss returns to an empty form, and the next key starts clean', () => {
    it('removes the key, brings the form back empty, and focuses the heading', async () => {
      const { container } = await showKey();
      await click(box(container)!);
      await click(doneButton(container)!);
      expect(text(container), 'the key survived dismiss').not.toContain(KEY_ONE);
      expect(keyElements(container)).toEqual([]);
      expect(nameField(container), 'dismiss did not return to the form').not.toBeNull();
      expect(nameField(container)!.value, 'the old name was kept').toBe('');
      expect(document.activeElement).toBe(container.querySelector('h1'));
    });

    it('shows the second key alone, with no outcome and no acknowledgement carried over', async () => {
      installClipboard('resolves');
      const { container, posts } = await showKey(created(KEY_ONE), created(KEY_TWO));
      await click(copyButton(container)!);
      await click(box(container)!);
      await click(doneButton(container)!);
      await create(container);
      expect(posts()).toBe(2);
      expect(occurrences(container, KEY_TWO)).toBe(1);
      expect(text(container)).not.toContain(KEY_ONE);
      expect(box(container)!.checked, 'the acknowledgement for the old key carried over').toBe(false);
      expect(doneButton(container)).toBeUndefined();
      expect(text(container), 'the old copy outcome carried over').not.toContain(en.apiKeys.copiedMessage);
    });
  });

  // =================================================================================================
  describe('AC5 while shown, the key is on screen and nowhere else', () => {
    it('reaches no storage, console, URL or attribute', async () => {
      const logged: unknown[] = [];
      for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        vi.spyOn(console, method).mockImplementation((...args: unknown[]) => { logged.push(...args); });
      }
      installClipboard('resolves');
      const { container } = await showKey();
      await click(copyButton(container)!);
      await click(box(container)!);
      const secret = KEY_ONE.slice(KEY_ONE.indexOf('.') + 1);
      for (const needle of [KEY_ONE, secret]) {
        expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain(needle);
        expect(JSON.stringify(logged)).not.toContain(needle);
        const { pathname, search, hash } = router!.state.location;
        expect(pathname + search + hash).not.toContain(needle);
        expect(everyAttribute(container)).not.toContain(needle);
      }
    });
  });

  // =================================================================================================
  describe('AC6 a 201 with nothing usable to show', () => {
    it('says the key was created but could not be shown, offers no copy or box, and is not a failure', async () => {
      for (const answer of [
        { status: 201, body: 'not json', headers: { 'Content-Type': 'application/json' } },
        created(undefined), created(42), created(''),
      ]) {
        installTransport(answer);
        const container = await arrive();
        await create(container);
        const label = answer.body!.slice(0, 40);
        expect(text(container), `${label}: the unreadable message is missing`).toContain(en.apiKeys.keyUnreadableMessage);
        expect(text(container), `${label}: a created key reported as a failure`).not.toContain(en.apiKeys.failureMessage);
        expect(keyElements(container), `${label}: a key element rendered`).toEqual([]);
        expect(copyButton(container), `${label}: nothing to copy`).toBeUndefined();
        expect(box(container), `${label}: nothing to acknowledge`).toBeNull();
        const done = doneButton(container);
        expect(done, `${label}: no way back from a dead view`).not.toBeUndefined();
        await click(done!);
        expect(nameField(container), `${label}: dismiss did not return to the form`).not.toBeNull();
        const { root, container: c } = mounted!;
        await act(async () => { root.unmount(); });
        c.remove();
        mounted = undefined;
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });
  });

  // =================================================================================================
  describe('AC7 the words, the lift, and the next task', () => {
    it('renders every new apiKeys key through t(), each by its literal name', async () => {
      const code = stripComments(await read(SCREEN));
      for (const key of ['keyWarning', 'copyAction', 'copiedMessage', 'copyFailedMessage', 'acknowledgeLabel',
        'dismissAction', 'keyUnreadableMessage'] as const) {
        expect(en.apiKeys[key], `apiKeys.${key} is missing from the catalogue`).toBeTruthy();
        expect(code, `apiKeys.${key} is never rendered`).toContain(`t('apiKeys.${key}')`);
      }
    });

    it('keeps T74\'s storage, URL, console and attribute searches (frozen D10 lifted only two halves)', async () => {
      const t74 = stripComments(await read('features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx'));
      for (const kept of [/everyAttribute\(container\)\)\.not\.toContain\(needle\)/, /localStorage/,
        /location\.pathname/, /JSON\.stringify\(logged\)\)\.not\.toContain\(needle\)/,
        /parseAs: 'stream'/]) {
        expect(t74, `T74's suite lost ${kept}`).toMatch(kept);
      }
    });

    it('cites T76 by verification name, and it is still in tasks.md', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks).toMatch(/^76\. \*\*Key not redisplayed\.\*\*.*`apiKeyNotRedisplayedAfterDismiss`/m);
      expect(tasks).toMatch(/^75\. \*\*Plaintext shown once\.\*\*.*`apiKeyIsShownExactlyOnceWithAcknowledgement`/m);
    });
  });
});
