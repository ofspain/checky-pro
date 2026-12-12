/**
 * T79 - R26: **"Revoke requires an explicit confirmation step."** (`tasks.md:148`)
 *
 * T79 owns the GATE: nothing is sent until the visitor confirms, cancelling sends nothing, the step names the key,
 * and focus is never left on Confirm or dropped to `<body>`. WHAT the confirmed `DELETE` returns, and the refresh
 * after it, are T80's (`apiKeyRevokeCallsDeleteAfterConfirm`).
 *
 * Fixtures are the measured list shape (T77 Phase 0). TWO ACTIVE KEYS SHARE A NAME on purpose: the server allows
 * it, and the prefix is then the only text that tells their Revoke buttons apart (T79 frozen D2).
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

type Sent = { method: string; path: string; authorization: string | null };

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** `GET /api-keys` → `KEYS`; `DELETE` → 204, held while `hold` is pending. EVERY request is recorded. */
function installTransport(hold?: Promise<void>): { sent: Sent[]; deletes: () => Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    sent.push({ method: request.method, path, authorization: request.headers.get('Authorization') });
    if (request.method === 'GET' && path === '/api-keys') {
      return new Response(JSON.stringify(KEYS), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (request.method === 'DELETE') {
      if (hold) await hold;
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  }));
  return { sent, deletes: () => sent.filter((s) => s.method === 'DELETE') };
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
const messageOf = (key: { name: string; prefix: string }) => fill(en.apiKeys.revokeConfirmMessage, key);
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

describe('apiKeyRevokeRequiresConfirmation', () => {
  // =================================================================================================
  describe('AC1 one Revoke per active key, each naming its key', () => {
    it('offers Revoke on each active key, named by name and prefix, and none on a revoked key', async () => {
      installTransport();
      const container = await arrive();
      const [first, twin, revoked] = entries(container);
      expect(revokeOf(container, 0), 'the first key has no Revoke naming it').toBeDefined();
      expect(revokeOf(container, 1), 'the twin has no Revoke naming it').toBeDefined();
      expect(buttonsIn(first!)).toHaveLength(1);
      expect(buttonsIn(twin!)).toHaveLength(1);
      expect(buttonsIn(revoked!), 'a revoked key offers Revoke').toHaveLength(0);
    });

    it('gives two keys with one name two different Revoke texts', async () => {
      installTransport();
      const container = await arrive();
      expect(FIRST.name).toBe(TWIN.name);
      expect(revokeOf(container, 0).textContent).not.toBe(revokeOf(container, 1).textContent);
    });
  });

  // =================================================================================================
  describe('AC2 Revoke sends nothing, and asks inside that key\'s entry', () => {
    it('sends no request of any kind', async () => {
      const { sent } = installTransport();
      const container = await arrive();
      const before = sent.length;
      expect(before, 'the driver: the mount load was sent').toBeGreaterThan(0);
      await press(revokeOf(container, 1));
      expect(text(container), 'the driver: no confirmation opened').toContain(messageOf(TWIN));
      expect(sent.slice(before), 'Revoke sent a request').toEqual([]);
    });

    it('names the key by name and prefix inside its own entry, and nowhere else', async () => {
      installTransport();
      const container = await arrive();
      await press(revokeOf(container, 1));
      const [first, twin] = entries(container);
      expect(text(twin!)).toContain(messageOf(TWIN));
      expect(text(first!), 'the confirmation opened in the wrong entry').not.toContain(messageOf(FIRST));
      expect(text(container).split(messageOf(TWIN)).length - 1, 'the message is not shown exactly once').toBe(1);
    });

    it('puts focus on Cancel, described by the message, and never on Confirm', async () => {
      installTransport();
      const container = await arrive();
      await press(revokeOf(container, 1));
      const twin = entries(container)[1]!;
      const cancel = buttonIn(twin, en.apiKeys.revokeCancelAction)!;
      const confirm = buttonIn(twin, en.apiKeys.revokeConfirmAction)!;
      expect(cancel, 'no Cancel').toBeDefined();
      expect(confirm, 'no Confirm').toBeDefined();
      expect(document.activeElement, 'focus is not on Cancel').toBe(cancel);
      expect(document.activeElement).not.toBe(confirm);
      const described = document.getElementById(cancel.getAttribute('aria-describedby') ?? '');
      expect(described?.textContent, 'Cancel is not described by the message').toBe(messageOf(TWIN));
    });
  });

  // =================================================================================================
  describe('AC3 Cancel', () => {
    it('sends nothing, closes the confirmation, and gives focus back to that key\'s Revoke', async () => {
      const { sent } = installTransport();
      const container = await arrive();
      await press(revokeOf(container, 1));
      const before = sent.length;
      await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeCancelAction)!);
      expect(sent.slice(before), 'Cancel sent a request').toEqual([]);
      expect(text(container), 'the confirmation is still open').not.toContain(messageOf(TWIN));
      expect(document.activeElement, 'focus did not return to the Revoke that opened it').toBe(revokeOf(container, 1));
    });
  });

  // =================================================================================================
  describe('AC4 only Confirm sends, once, for the key it named', () => {
    it('sends exactly one DELETE for that key, with the bearer', async () => {
      const { deletes } = installTransport();
      const container = await arrive();
      await press(revokeOf(container, 1));
      expect(deletes(), 'something before Confirm sent a DELETE').toEqual([]);
      await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!);
      await settle();
      expect(deletes()).toEqual([{ method: 'DELETE', path: `/api-keys/${TWIN.keyUuid}`, authorization: `Bearer ${TOKEN}` }]);
    });

    it('sends nothing for a second Confirm on a key still in flight, and allows it once settled', async () => {
      // TASK 80 made a busy Revoke open nothing (T80 D4), so the UI can no longer reach a second Confirm the slow
      // way. The guard still matters for a DOUBLE press of Confirm inside one React batch, before the step
      // closes - which is what this driver now does. The criterion is unchanged.
      let release!: () => void;
      const { deletes } = installTransport(new Promise<void>((r) => { release = r; }));
      const container = await arrive();
      await press(revokeOf(container, 1));
      const confirm = buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!;
      await act(async () => {
        confirm.focus();
        confirm.click();
        confirm.click();
      });
      await settle();
      expect(deletes(), 'a second DELETE for a key already in flight').toHaveLength(1);
      // Another key is not blocked by this one's flight.
      await press(revokeOf(container, 0));
      await press(buttonIn(entries(container)[0]!, en.apiKeys.revokeConfirmAction)!);
      expect(deletes().map((d) => d.path)).toEqual([`/api-keys/${TWIN.keyUuid}`, `/api-keys/${FIRST.keyUuid}`]);
      release();
      for (let i = 0; i < 10; i += 1) await settle();
      await press(revokeOf(container, 1));
      await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!);
      expect(deletes(), 'the key stayed blocked after its request settled').toHaveLength(3);
    });

    it('has exactly one DELETE call site in the screen, inside confirmRevoke', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code.match(/\.DELETE\(/g), 'not exactly one DELETE call').toHaveLength(1);
      const body = code.slice(code.indexOf('function confirmRevoke'), code.indexOf('function submit'));
      expect(body, 'the DELETE is not inside confirmRevoke').toMatch(/\.DELETE\('\/api-keys\/\{keyUuid\}'/);
      expect(code.match(/confirmRevoke\(/g), 'confirmRevoke is called from more than the Confirm button')
        .toHaveLength(2);
    });
  });

  // =================================================================================================
  describe('AC5 one confirmation at a time', () => {
    it('moves the confirmation to the second key, with focus on its Cancel', async () => {
      installTransport();
      const container = await arrive();
      await press(revokeOf(container, 0));
      await press(revokeOf(container, 1));
      expect(text(entries(container)[0]!), 'the first confirmation stayed open').not.toContain(messageOf(FIRST));
      expect(text(entries(container)[1]!)).toContain(messageOf(TWIN));
      expect(container.querySelectorAll('#api-keys-revoke-message')).toHaveLength(1);
      expect(document.activeElement).toBe(buttonIn(entries(container)[1]!, en.apiKeys.revokeCancelAction));
    });
  });

  // =================================================================================================
  describe('AC6 after Confirm', () => {
    it('closes the step and gives focus back to that key\'s Revoke, not <body>', async () => {
      // HELD: T80 moves focus to the outcome line once the DELETE settles (T80 D3). This is the in-flight focus.
      installTransport(new Promise<void>(() => undefined));
      const container = await arrive();
      await press(revokeOf(container, 1));
      expect(text(container), 'the driver: no confirmation opened').toContain(messageOf(TWIN));
      await press(buttonIn(entries(container)[1]!, en.apiKeys.revokeConfirmAction)!);
      // Phase 7 pass 1: TR-T79-19 (Confirm leaves the step open) survived every case.
      expect(text(container), 'Confirm left the confirmation open').not.toContain(messageOf(TWIN));
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(revokeOf(container, 1));
    });
  });

  // =================================================================================================
  describe('AC7 the words, and the sibling', () => {
    it('renders the four revoke keys through t(), each by its literal name', async () => {
      const code = stripComments(await read(SCREEN));
      for (const key of ['revokeAction', 'revokeConfirmMessage', 'revokeCancelAction', 'revokeConfirmAction'] as const) {
        expect(en.apiKeys[key], `apiKeys.${key} is missing`).toBeTruthy();
        expect(code, `apiKeys.${key} is never rendered`).toMatch(new RegExp(`t\\('apiKeys\\.${key}'[,)]`));
      }
      expect(en.apiKeys.revokeAction).toContain('{{name}}');
      expect(en.apiKeys.revokeAction).toContain('{{prefix}}');
    });

    it('cites T80, which owns what Confirm sends and what follows, and it is still in tasks.md', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks).toMatch(/^79\. \*\*Revoke needs confirmation\.\*\*.*`apiKeyRevokeRequiresConfirmation`/m);
      expect(tasks).toMatch(/^80\. \*\*Revoke calls DELETE\.\*\*.*`apiKeyRevokeCallsDeleteAfterConfirm`/m);
    });
  });
});
