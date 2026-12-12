/**
 * T76 - R24: **"After the user dismisses the key, it cannot be displayed again."** (`tasks.md:145`)
 *
 * `auth.yaml:375-376`: `plaintextKey` is *"never retrievable again"*, so the server cannot redisplay it. Only the
 * client could, and only if it still holds it. This suite proves the client does not, on every path the SPA
 * controls.
 *
 * **THE INSTRUMENT T75 LACKED.** T75's TR-T75-33 (dismiss leaves the key in `createdKey`) survived every render
 * case, because `'idle'` hides it. A key the screen hides is still a key the screen holds. So AC1 reads **the
 * hook state of React's committed fiber tree** and searches it for the key (frozen D1). Three measured facts
 * shape it (frozen §0):
 *
 * - It reads `FiberRoot.current`, never the fiber stored on the container: React swaps its two buffers on
 *   every commit, so the stored one is the current one only by commit parity.
 * - **The alternate buffer still holds the key after a correct dismiss**, until the next render reuses it. That is
 *   React's memory, not the application's, and no application code can clear it (`OQ-T76-3`). The claim here is
 *   about the application's state.
 * - It reads React internals, so it is **sentinel-probed**: the same walk must FIND the key before dismiss. A
 *   React upgrade that changes the shape turns the case red, never green.
 *
 * **WHAT THIS SUITE DOES NOT CLAIM.** The operating system's clipboard keeps whatever Copy put there; the SPA can
 * neither read nor clear it (`OQ-T76-1`). The service worker never caches an API response; that is pinned by
 * `serviceWorkerNeverCachesApiResponses` and cited, not re-proved (an in-suite `caches` search would run over
 * nothing in jsdom).
 *
 * **THE SHIM AND THE TRANSPORT ARE THE TWENTIETH AND TWENTY-FIRST COPIES** (`FU-T43-2`, still open).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_KEYS_PATH, APP_BASENAME, appRoutes, HOME_PATH } from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { NETWORK_ONLY_PATH_PREFIXES } from '../../pwa/apiRequestPolicy';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/api-keys/ApiKeysScreen.tsx';
const KEYS_PATH = '/api-keys';

/** The measured shape (T75 frozen §0), with a `ZQXJ` run no other string on the page contains. */
const KEY_ONE = 'ck_live_ZQXJ0000000000000000lI10.ZQXJlI10Oabcdefghijklmnopqrstuvw';
const SECRET_ONE = KEY_ONE.slice(KEY_ONE.indexOf('.') + 1);

type Answer = { status: number; body?: string; headers?: Record<string, string> } | 'rejects';
const created = (plaintextKey: unknown): Answer => ({
  status: 201,
  body: JSON.stringify({
    keyUuid: '8ee53833-f8f9-40ba-895e-b484b2038e50', plaintextKey, name: 'ci deploys',
    createdAt: '2026-12-12T08:26:18.430423758Z',
  }),
  headers: { 'Content-Type': 'application/json' },
});
const PROBLEM = { 'Content-Type': 'application/problem+json' };
/** Measured in T74 §0. */
const NOT_AUTHORIZED: Answer = {
  status: 403, headers: PROBLEM,
  body: JSON.stringify({ type: 'https://checky.pro/problems/api-key-not-authorized', title: 'Not authorized to perform this action', status: 403, instance: KEYS_PATH }),
};
const SERVER_ERROR: Answer = { status: 500 };
const UNREADABLE: Answer = { status: 201, body: 'not json', headers: { 'Content-Type': 'application/json' } };

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** Answers successive `POST /api-keys` from `answers`; anything else is a 404. */
function installTransport(...answers: Answer[]): { posts: () => number } {
  let count = 0;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    if (new URL(request.url).pathname !== KEYS_PATH || request.method !== 'POST') {
      return new Response(null, { status: 404 });
    }
    const answer = answers[Math.min(count, answers.length - 1)]!;
    count += 1;
    if (answer === 'rejects') throw new TypeError('Failed to fetch');
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { posts: () => count };
}

let clipboardInstalled = false;
function installClipboard(): void {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
  clipboardInstalled = true;
}

const mounts: { root: Root; container: HTMLElement }[] = [];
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
  mounts.push({ root, container });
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

async function unmountAll(): Promise<void> {
  for (const { root, container } of mounts.splice(0)) {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
}

/** Focus, then click: a bare `.click()` moves no focus (T75 Phase 7). */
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
const everyAttribute = (container: HTMLElement) =>
  [...container.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((a) => a.value)).join('\n');

/**
 * FROZEN D1. Every string reachable from every hook's `memoizedState` in the COMMITTED fiber tree.
 *
 * `container.__reactContainer$<random>` is the HostRoot fiber React stored at `createRoot`; its `stateNode` is
 * the FiberRoot, whose `current` is the tree on screen NOW. Each function component's `memoizedState` is a linked
 * list of hooks (`next`), and each hook's own `memoizedState` is the value: a `useState` value, a `useRef`'s
 * `{ current }`, an effect record. Strings are collected to a depth of six; DOM nodes are skipped, because the
 * rendered text is searched separately and a node would drag the whole document in.
 *
 * Every missing link throws BY NAME, so a React that stores this differently fails the case rather than
 * returning an empty set that every negative below would pass over.
 */
function committedHookStrings(container: HTMLElement): string {
  const rootKey = Object.keys(container).find((key) => key.startsWith('__reactContainer$'));
  if (!rootKey) throw new Error('no __reactContainer$ key on the container: React changed how it marks a root');
  const stored = (container as unknown as Record<string, { stateNode?: { current?: Fiber } }>)[rootKey];
  const current = stored?.stateNode?.current;
  if (!current) throw new Error('the container\'s fiber has no stateNode.current: React changed its FiberRoot shape');
  const strings: string[] = [];
  const seen = new Set<unknown>();
  const visit = (value: unknown, depth: number): void => {
    if (depth > 6 || value === null || value === undefined) return;
    if (typeof value === 'string') {
      strings.push(value);
      return;
    }
    if (typeof value !== 'object' || seen.has(value) || value instanceof Node) return;
    seen.add(value);
    for (const inner of Object.values(value as object)) visit(inner, depth + 1);
  };
  const walk = (first: Fiber | null): void => {
    for (let fiber = first; fiber; fiber = fiber.sibling) {
      for (let hook = fiber.memoizedState as { memoizedState?: unknown; next?: unknown } | null;
        hook !== null && typeof hook === 'object' && 'next' in hook;
        hook = hook.next as typeof hook) {
        visit(hook.memoizedState, 0);
      }
      walk(fiber.child);
    }
  };
  walk(current.child);
  return strings.join('\n');
}
type Fiber = { child: Fiber | null; sibling: Fiber | null; memoizedState: unknown };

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
 * Shows KEY_ONE, proves it is on screen AND in committed state (the sentinel for D1), ticks the box and presses
 * Done. Every case below starts from here, so no negative is ever about a key that was never held.
 */
async function showThenDismiss(...later: Answer[]): Promise<{ container: HTMLElement; posts: () => number }> {
  const { posts } = installTransport(created(KEY_ONE), ...later);
  const container = await arrive();
  expect(nameField(container), 'the API-key form never rendered').not.toBeNull();
  await create(container);
  expect(occurrences(container, KEY_ONE), 'the key was never shown, so nothing below is about it').toBe(1);
  expect(committedHookStrings(container),
    'SENTINEL: the state walk does not find the key while it is SHOWN, so it would not find it after dismiss '
      + 'either - React\'s fiber shape has changed and this instrument is blind').toContain(KEY_ONE);
  await click(box(container)!);
  const done = buttonNamed(container, en.apiKeys.dismissAction);
  expect(done, 'no Done button after acknowledging').not.toBeUndefined();
  await click(done!);
  expect(nameField(container), 'Done did not return to the form').not.toBeNull();
  return { container, posts };
}

function expectNoKeyAnywhere(container: HTMLElement, where: string): void {
  expect(occurrences(container, KEY_ONE), `${where}: the key is displayed`).toBe(0);
  expect(text(container), `${where}: the secret half is displayed`).not.toContain(SECRET_ONE);
  expect(everyAttribute(container), `${where}: the key is in an attribute`).not.toContain(SECRET_ONE);
  expect(committedHookStrings(container), `${where}: the key is still held in component state`).not.toContain(SECRET_ONE);
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken('a-token-this-tab-holds');
});

afterEach(async () => {
  await unmountAll();
  router = undefined;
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

describe('apiKeyNotRedisplayedAfterDismiss', () => {
  // =================================================================================================
  describe('the instrument', () => {
    it('finds a string held only in component state, and throws by name on a container React never rendered', async () => {
      installTransport(created(KEY_ONE));
      const container = await arrive();
      await act(async () => {
        const field = nameField(container)!;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, 'held-only-in-state-QWZX');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      });
      // The typed name is in `useState` and in the input's DOM value. The walk visits hook state only - never
      // props, never DOM nodes - so finding it here is finding it in STATE.
      expect(committedHookStrings(container)).toContain('held-only-in-state-QWZX');
      // AND A STRING NESTED INSIDE A HOOK'S VALUE, not only one that IS the value. The router keeps its state
      // object in a hook, with the pathname two levels down; a `useRef` stash is `{ current }`, one level down.
      // Phase 7's TR-T76-12 (strings at depth 0 only) survived until this line existed.
      expect(committedHookStrings(container), 'the walk sees no nested string, so a ref stash would be invisible')
        .toContain(`${APP_BASENAME}/${API_KEYS_PATH}`);
      expect(() => committedHookStrings(document.createElement('div'))).toThrow(/__reactContainer\$/);
    });
  });

  // =================================================================================================
  describe('AC1 after dismiss the key is gone from the screen and from state', () => {
    it('is in no text, attribute or committed hook state', async () => {
      const { container } = await showThenDismiss();
      expectNoKeyAnywhere(container, 'after dismiss');
    });

    it('is cleared by name in dismiss() (the secondary pin)', async () => {
      const code = stripComments(await read(SCREEN));
      const body = code.slice(code.indexOf('function dismiss(): void {'));
      expect(body.slice(0, body.indexOf('\n  }')), 'dismiss() no longer clears the key by name')
        .toContain("setCreatedKey('');");
    });
  });

  // =================================================================================================
  describe('AC2 nothing done afterwards on the same screen brings it back', () => {
    for (const [label, answer, outcome] of [
      ['a 403', NOT_AUTHORIZED, en.apiKeys.requirementMessage],
      ['a 500', SERVER_ERROR, en.apiKeys.failureMessage],
      ['a transport failure', 'rejects', en.apiKeys.failureMessage],
      ['an unreadable 201', UNREADABLE, en.apiKeys.keyUnreadableMessage],
    ] as const) {
      it(`a second create answered with ${label} shows its own outcome and never the first key`, async () => {
        const { container, posts } = await showThenDismiss(answer);
        await create(container);
        expect(posts(), 'the second create was not sent').toBe(2);
        expect(text(container), `${label}: its own outcome never rendered, so the absence below is free`)
          .toContain(outcome);
        expectNoKeyAnywhere(container, label);
      });
    }

    it('a second submit with a blank name is refused locally and never shows the first key', async () => {
      const { container, posts } = await showThenDismiss();
      await create(container, '   ');
      expect(posts(), 'a blank name was sent').toBe(1);
      expect(text(container)).toContain(en.apiKeys.nameRequired);
      expectNoKeyAnywhere(container, 'invalid name');
    });
  });

  // =================================================================================================
  describe('AC3 leaving and coming back brings back an empty form', () => {
    it('to /app/home and back', async () => {
      const { container } = await showThenDismiss();
      await act(async () => { await router!.navigate(`/${HOME_PATH}`); });
      await settle();
      expect(router!.state.location.pathname, 'never left').toBe(`${APP_BASENAME}/${HOME_PATH}`);
      await act(async () => { await router!.navigate(`/${API_KEYS_PATH}`); });
      await settle();
      expect(nameField(container)?.value, 'the form did not come back empty').toBe('');
      expectNoKeyAnywhere(container, 'after away and back');
    });

    it('back, then forward', async () => {
      const { container } = await showThenDismiss();
      await act(async () => { await router!.navigate(`/${HOME_PATH}`); });
      await settle();
      await act(async () => { await router!.navigate(-1); });
      await settle();
      expect(router!.state.location.pathname).toBe(`${APP_BASENAME}/${API_KEYS_PATH}`);
      expectNoKeyAnywhere(container, 'after back');
      await act(async () => { await router!.navigate(1); });
      await settle();
      await act(async () => { await router!.navigate(-1); });
      await settle();
      expect(nameField(container), 'back did not land on the form').not.toBeNull();
      expectNoKeyAnywhere(container, 'after forward and back');
    });

    it('a fresh mount of /app/api-keys', async () => {
      await showThenDismiss();
      await unmountAll();
      installTransport(SERVER_ERROR);
      const fresh = await arrive();
      expect(nameField(fresh), 'the fresh mount rendered no form').not.toBeNull();
      expectNoKeyAnywhere(fresh, 'fresh mount');
    });
  });

  // =================================================================================================
  describe('AC4 history has nothing to restore', () => {
    it('leaves the router location deep-equal, key and state included, from before create to after dismiss', async () => {
      installClipboard();
      installTransport(created(KEY_ONE));
      const container = await arrive();
      const before = structuredClone(router!.state.location);
      await create(container);
      expect(text(container), 'the key was never shown').toContain(KEY_ONE);
      await click(buttonNamed(container, en.apiKeys.copyAction)!);
      await click(box(container)!);
      await click(buttonNamed(container, en.apiKeys.dismissAction)!);
      expect(nameField(container), 'Done did not return to the form').not.toBeNull();
      expect(router!.state.location, 'the flow navigated, so history holds an entry for it').toEqual(before);
      expect(router!.state.historyAction, 'the flow pushed or replaced a history entry').toBe('POP');
    });
  });

  // =================================================================================================
  describe('AC5 nothing persisted it on the way', () => {
    it('leaves no trace in localStorage, sessionStorage or the console, across create, copy, acknowledge and dismiss', async () => {
      const logged: unknown[] = [];
      for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        vi.spyOn(console, method).mockImplementation((...args: unknown[]) => { logged.push(...args); });
      }
      installClipboard();
      installTransport(created(KEY_ONE));
      const container = await arrive();
      await create(container);
      expect(text(container), 'the key was never shown').toContain(KEY_ONE);
      await click(buttonNamed(container, en.apiKeys.copyAction)!);
      await click(box(container)!);
      await click(buttonNamed(container, en.apiKeys.dismissAction)!);
      expect(nameField(container)).not.toBeNull();
      for (const needle of [KEY_ONE, SECRET_ONE]) {
        expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain(needle);
        expect(JSON.stringify(logged)).not.toContain(needle);
      }
    });

    it('cites the worker policy rather than searching a Cache Storage jsdom does not have', async () => {
      expect(typeof (globalThis as { caches?: unknown }).caches,
        'jsdom now has Cache Storage: search it here instead of only citing the worker suite').toBe('undefined');
      expect(NETWORK_ONLY_PATH_PREFIXES, 'the worker may cache /api-keys responses').toContain(KEYS_PATH);
      const worker = stripComments(await read('pwa/serviceWorkerNeverCachesApiResponses.test.ts'));
      expect(worker, 'the worker suite no longer runs a case per NetworkOnly prefix')
        .toMatch(/it\.each\(NETWORK_ONLY_PATH_PREFIXES\)\('never caches a request to %s/);
    });
  });
});
