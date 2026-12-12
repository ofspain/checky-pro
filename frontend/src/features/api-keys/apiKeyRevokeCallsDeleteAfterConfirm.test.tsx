/**
 * T80 - R26: **"Confirmed revoke calls `DELETE /api-keys/{keyUuid}`."** (`tasks.md:149`)
 *
 * T79 owns the gate (nothing sends without Confirm; nothing else sends a DELETE). T80 owns what the DELETE COMES
 * TO: an announced, named line; a refreshed list after EVERY outcome but 401 (a failure may have revoked the key
 * server-side, so the list is the truth - T80 frozen §1 item 9); a busy Revoke while in flight; focus kept.
 *
 * Statuses are the measured ones (T79 Phase 0 §2): 204 for the owner and for a repeat, 404 `api-key-not-found`
 * for a key that is not the caller's. A 404 IS NOT "ALREADY REVOKED" (a repeat is 204), and the copy must not say so.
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
const TOKEN = 'a-token-this-tab-holds';

const FIRST = {
  keyUuid: '3355b704-7725-4674-a5e0-4e0e1f9f25b0', name: 'first', prefix: 'ck_live_eAiigiQSTm4Tfxa7850OqLTI',
  scopes: ['merchant.api'], createdAt: '2026-12-12T10:56:31.556380Z', lastUsedAt: null, expiresAt: null, revokedAt: null,
};
/** Same NAME as FIRST, different prefix. */
const TWIN = { ...FIRST, keyUuid: 'e3386027-a7d7-48a3-81fa-b79a323a6f3a', prefix: 'ck_live_pM3PrRYq0OxtonFQGKuVyMGd' };
const REVOKED = {
  ...FIRST, keyUuid: 'cae503fb-97b3-420c-81bf-c6dbd9b42368', name: 'gone', prefix: 'ck_live_oI90bpxsnC8N2GvjtCrsyybk',
  revokedAt: '2026-12-12T10:56:31.634558Z',
};
const KEYS = [FIRST, TWIN, REVOKED];

/** The catalogue's words with the values put in by hand, so the test does not reuse the screen's i18n call. */
const fill = (template: string, key: { name: string; prefix: string }) =>
  template.replace('{{name}}', key.name).replace('{{prefix}}', key.prefix);

const REVOKED_TWIN = { ...TWIN, revokedAt: '2026-12-12T12:21:31.646701Z' };

type Answer = { status: number; body?: string; headers?: Record<string, string> } | 'rejects';
type Sent = { method: string; path: string; authorization: string | null };

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/**
 * `GET /api-keys` answers from `lists` in order (the last repeats). `DELETE` answers `revoke`, after `hold`.
 * EVERY request is recorded in order, so "one GET after the DELETE" is read from the sequence.
 */
function installTransport({ lists = [KEYS], revoke = { status: 204 } as Answer, hold }: {
  lists?: object[][]; revoke?: Answer; hold?: Promise<void>;
} = {}): { sent: Sent[]; after: (method: string) => Sent[] } {
  const sent: Sent[] = [];
  let gets = 0;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    sent.push({ method: request.method, path, authorization: request.headers.get('Authorization') });
    if (request.method === 'GET' && path === '/api-keys') {
      const list = lists[Math.min(gets, lists.length - 1)]!;
      gets += 1;
      return new Response(JSON.stringify(list), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (request.method === 'DELETE') {
      if (hold) await hold;
      if (revoke === 'rejects') throw new TypeError('Failed to fetch');
      return new Response(revoke.body ?? null, { status: revoke.status, headers: revoke.headers ?? {} });
    }
    return new Response(null, { status: 400 });
  }));
  const after = (method: string) => {
    const at = sent.findIndex((s) => s.method === 'DELETE');
    return at === -1 ? [] : sent.slice(at + 1).filter((s) => s.method === method);
  };
  return { sent, after };
}

let mounted: { root: Root; container: HTMLElement } | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function arrive(): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${API_KEYS_PATH}`],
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
  for (let i = 0; i < 50 && entries(container).length === 0; i += 1) await settle();
  expect(entries(container).length, 'the list never rendered, so nothing below is about it').toBe(KEYS.length);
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

/** focus() THEN click(): jsdom's click moves no focus, and focus claims would pass vacuously otherwise. */
async function press(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.focus();
    button.click();
  });
  await settle();
}

const entries = (container: HTMLElement) =>
  [...container.querySelectorAll(`ul[aria-label="${en.apiKeys.listLabel}"] > li`)];
const buttonsIn = (scope: Element) => [...scope.querySelectorAll<HTMLButtonElement>('button')];
const buttonIn = (scope: Element, text: string) => buttonsIn(scope).find((b) => b.textContent === text);
const revokeOf = (container: HTMLElement, index: number) =>
  buttonIn(entries(container)[index]!, fill(en.apiKeys.revokeAction, KEYS[index]!))!;
const text = (scope: Element) => scope.textContent ?? '';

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

const liveRegion = (container: HTMLElement) => container.querySelector('[role="status"]');
const LINES = [en.apiKeys.revokedMessage, en.apiKeys.revokeNotFoundMessage, en.apiKeys.revokeFailedMessage];
const lineFor = (template: string) => fill(template, TWIN);
async function settleAll(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await settle();
}

/** Revoke the twin (index 1) through T79's gate, and let the outcome settle. */
async function revokeTwin(container: HTMLElement): Promise<void> {
  await press(revokeOf(container, 1));
  await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!);
  await settleAll();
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

describe('apiKeyRevokeCallsDeleteAfterConfirm', () => {
  // =================================================================================================
  describe('AC1 the call', () => {
    it('sends one DELETE /api-keys/{keyUuid} for the confirmed key, with the bearer', async () => {
      const { sent } = installTransport();
      const container = await arrive();
      await revokeTwin(container);
      expect(sent.filter((s) => s.method === 'DELETE'))
        .toEqual([{ method: 'DELETE', path: `/api-keys/${TWIN.keyUuid}`, authorization: `Bearer ${TOKEN}` }]);
    });
  });

  // =================================================================================================
  describe('AC2 204: announced, named, and the list says revoked', () => {
    it('announces the revocation by name and prefix, refreshes once, and the key loses its Revoke', async () => {
      const { after } = installTransport({ lists: [KEYS, [FIRST, REVOKED_TWIN, REVOKED]] });
      const container = await arrive();
      expect(revokeOf(container, 1), 'the driver: the twin is active before').toBeDefined();
      await revokeTwin(container);
      expect(liveRegion(container)?.textContent, 'not announced').toContain(lineFor(en.apiKeys.revokedMessage));
      expect(after('GET'), 'not exactly one refresh after the DELETE').toHaveLength(1);
      const twin = entries(container)[1]!;
      expect(twin.querySelector('time[datetime="2026-12-12T12:21:31.646701Z"]'), 'the refreshed list was not shown')
        .not.toBeNull();
      expect(buttonsIn(twin), 'a revoked key still offers Revoke').toHaveLength(0);
    });
  });

  // =================================================================================================
  describe('AC3 404: not found, never "already revoked"', () => {
    it('says the key could not be found, shows no server text, and refreshes once', async () => {
      const { after } = installTransport({ revoke: {
        status: 404, headers: { 'Content-Type': 'application/problem+json' },
        body: JSON.stringify({ type: 'https://checky.pro/problems/api-key-not-found', title: 'QXJZ API key not found' }),
      } });
      const container = await arrive();
      await revokeTwin(container);
      expect(liveRegion(container)?.textContent).toContain(lineFor(en.apiKeys.revokeNotFoundMessage));
      expect(container.textContent, 'server text reached the screen').not.toContain('QXJZ');
      expect(after('GET')).toHaveLength(1);
      expect(en.apiKeys.revokeNotFoundMessage.toLowerCase(), 'a 404 is not "already revoked": a repeat is 204')
        .not.toContain('already');
    });
  });

  // =================================================================================================
  describe('AC4 anything else: may not have been revoked, and the list is the truth', () => {
    it('says so for 500, 403, an unexpected 200 and a transport failure, refreshing once each', async () => {
      for (const revoke of [
        { status: 500, body: '{"title":"QXJZ boom"}', headers: { 'Content-Type': 'application/problem+json' } },
        { status: 403 }, { status: 200, body: '{}', headers: { 'Content-Type': 'application/json' } }, 'rejects',
      ] as Answer[]) {
        const label = revoke === 'rejects' ? 'transport' : String(revoke.status);
        const { after } = installTransport({ revoke });
        const container = await arrive();
        await revokeTwin(container);
        expect(liveRegion(container)?.textContent, `${label}: no failure line`)
          .toContain(lineFor(en.apiKeys.revokeFailedMessage));
        expect(container.textContent, `${label}: server text`).not.toContain('QXJZ');
        expect(after('GET'), `${label}: not exactly one refresh`).toHaveLength(1);
        expect(revokeOf(container, 1), `${label}: a key the list shows active lost its Revoke`).toBeDefined();
        await unmount();
        resetTabSessionBoundary();
        vi.unstubAllGlobals();
        installBrowserRequest();
        retainAccessToken(TOKEN);
      }
    });
  });

  // =================================================================================================
  describe('AC5 401: the session boundary\'s, not a revoke outcome', () => {
    it('ends the session (measured: renewal fails in this environment) and shows no revoke line', async () => {
      const { after } = installTransport({
        revoke: { status: 401, headers: { 'WWW-Authenticate': 'Bearer error="invalid_token"' } },
      });
      const container = await arrive();
      await revokeTwin(container);
      await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
      await settleAll();
      expect(container.textContent, 'the boundary did not end the session, so this case says nothing')
        .toContain(en.signIn.sessionEnded);
      for (const line of LINES) expect(container.textContent).not.toContain(lineFor(line));
      // Phase 7 pass 1: TR-T80-4 (a 401 reported as a failure) SURVIVED - the sign-out unmounts the screen before
      // any line can show. What it leaves behind is the refresh a failure triggers; a 401 must trigger none.
      expect(after('GET'), 'a 401 was treated as an outcome and refreshed the list').toEqual([]);
    });
  });

  // =================================================================================================
  describe('AC6 in flight', () => {
    it('marks that Revoke busy and opens nothing from it, while another key\'s step opens', async () => {
      installTransport({ hold: new Promise<void>(() => undefined) });
      const container = await arrive();
      expect(revokeOf(container, 1).getAttribute('aria-busy'), 'busy before anything happened').not.toBe('true');
      await press(revokeOf(container, 1));
      await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!);
      expect(revokeOf(container, 1).getAttribute('aria-busy')).toBe('true');
      await press(revokeOf(container, 1));
      expect(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction), 'a busy Revoke opened a step')
        .toBeUndefined();
      expect(revokeOf(container, 0).getAttribute('aria-busy')).not.toBe('true');
      await press(revokeOf(container, 0));
      expect(buttonIn(entries(container)[0]!, en.apiKeys.revokeConfirmAction), 'another key was blocked').toBeDefined();
    });

    it('is no longer busy once the request settles', async () => {
      installTransport({ revoke: { status: 500 } });
      const container = await arrive();
      await revokeTwin(container);
      expect(liveRegion(container)?.textContent, 'the driver: the request settled').toContain(lineFor(en.apiKeys.revokeFailedMessage));
      expect(revokeOf(container, 1).getAttribute('aria-busy')).not.toBe('true');
    });
  });

  // =================================================================================================
  describe('AC7 focus follows the outcome', () => {
    it('puts focus on the holder of the line, never <body>, after the Revoke that held it is gone', async () => {
      installTransport({ lists: [KEYS, [FIRST, REVOKED_TWIN, REVOKED]] });
      const container = await arrive();
      await revokeTwin(container);
      const focused = document.activeElement as HTMLElement;
      expect(focused).not.toBe(document.body);
      expect(focused.getAttribute('tabindex')).toBe('-1');
      expect(focused.textContent).toBe(lineFor(en.apiKeys.revokedMessage));
    });

    it('replaces the line with the next outcome, and clears it when a new step opens', async () => {
      installTransport({ revoke: { status: 500 } });
      const container = await arrive();
      await revokeTwin(container);
      expect(liveRegion(container)?.textContent).toContain(lineFor(en.apiKeys.revokeFailedMessage));
      await press(revokeOf(container, 0));
      expect(liveRegion(container)?.textContent, 'the old line outlived a new step')
        .not.toContain(lineFor(en.apiKeys.revokeFailedMessage));
      await press(buttonIn(entries(container)[0]!, en.apiKeys.revokeConfirmAction)!);
      await settleAll();
      const lines = LINES.flatMap((l) => [fill(l, FIRST), fill(l, TWIN)]).filter((l) => liveRegion(container)?.textContent?.includes(l));
      expect(lines, 'not exactly the newest line').toEqual([fill(en.apiKeys.revokeFailedMessage, FIRST)]);
      expect(document.activeElement?.textContent).toBe(fill(en.apiKeys.revokeFailedMessage, FIRST));
    });
  });

  // =================================================================================================
  describe('AC8 the words, the census, and the sibling', () => {
    it('renders the three outcome keys through t(), each by its literal name', async () => {
      const code = stripComments(await read(SCREEN));
      for (const key of ['revokedMessage', 'revokeNotFoundMessage', 'revokeFailedMessage'] as const) {
        expect(en.apiKeys[key], `apiKeys.${key} is missing`).toContain('{{name}}');
        expect(code, `apiKeys.${key} is never rendered`).toMatch(new RegExp(`t\\('apiKeys\\.${key}'[,)]`));
      }
    });

    it('cites T79, which owns the gate, and both are still in tasks.md', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks).toMatch(/^79\. \*\*Revoke needs confirmation\.\*\*.*`apiKeyRevokeRequiresConfirmation`/m);
      expect(tasks).toMatch(/^80\. \*\*Revoke calls DELETE\.\*\*.*`apiKeyRevokeCallsDeleteAfterConfirm`/m);
    });
  });
});
