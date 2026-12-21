/**
 * T126 - R59 (`tasks.md:233`): **the stream authenticates with an `Authorization` header, never a URL token, and
 * reopens after a successful renewal.** Frozen D1-D3 (OQ-T126-1/2 a).
 *
 * A stream 401 asks the tab's session boundary to renew (one per tab, shared). Production's renewal is a seam that
 * always rejects (`auth/accessToken.ts`); a SUCCESSFUL renewal is injected here, and only here, by stubbing that seam
 * - the boundary itself was tested the same way. The 401 is the MEASURED one (T126 Phase 0 §5).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, NOTIFICATIONS_PATH } from '../../app/routes';
import { accessToken, clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import type { InAppNotification } from './notificationStream';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const tokenFor = (sub: string) => `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub, roles: ['MERCHANT'] })}.signature`;
const TOKEN = tokenFor('the-subject');
const RENEWED = tokenFor('the-subject-renewed');

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let mockFetch: ReturnType<typeof vi.fn<FetchHandler>>;
let mounted: { root: Root; container: HTMLElement } | undefined;
const settle = () => act(async () => {
  for (let i = 0; i < 8; i += 1) await new Promise((resolve) => setImmediate(resolve));
});
const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  vi.stubGlobal('fetch', mockFetch);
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
  clearAccessToken();
  resetTabSessionBoundary();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** VERBATIM: two of the T105 merchant's unread notifications, newest first - what was shown before the drop. */
const A: InAppNotification = {"notificationUuid":"4bac3de7-7c26-4ece-a72f-18eedaec0529","category":"PAYMENT","title":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","body":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","link":null,"createdAt":"2026-12-19T18:41:15.427056Z"};
const B: InAppNotification = {"notificationUuid":"ad5a8171-b86c-4983-8bb7-7f9d89c8219d","category":"PAYMENT","title":"Payment for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d seen on-chain, awaiting confirmation.","body":"Payment for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d seen on-chain, awaiting confirmation.","link":null,"createdAt":"2026-12-19T18:40:19.022717Z"};
/** VERBATIM: the notification made during the outage, as the reopened stream sent it (nanoseconds)... */
const MISSED_STREAMED = 'event:notification\ndata:{"notificationUuid":"f7116b0a-8481-4f0a-9eb7-97e0677589ee","category":"PAYMENT","title":"New invoice for 2 on ETHEREUM created.","body":"New invoice for 2 on ETHEREUM created.","link":null,"createdAt":"2026-12-21T11:04:33.540363583Z"}\n\n';
/** ...and as `GET /notifications/unread` returned it a moment later (microseconds, rounded). Same id. */
const MISSED_UNREAD: InAppNotification = {"notificationUuid":"f7116b0a-8481-4f0a-9eb7-97e0677589ee","category":"PAYMENT","title":"New invoice for 2 on ETHEREUM created.","body":"New invoice for 2 on ETHEREUM created.","link":null,"createdAt":"2026-12-21T11:04:33.540364Z"};
const STREAMED_AT = '2026-12-21T11:04:33.540363583Z';
/** BUILT: a second missed item, older than MISSED (the server lists newest first), and a fresh arrival. */
const MISSED_2: InAppNotification = { ...A, notificationUuid: '2b2b2b2b-1111-4222-8333-555555555555', title: 'Missed, older.', body: 'Missed, older.' };
const FRESH: InAppNotification = { ...A, notificationUuid: '3c3c3c3c-1111-4222-8333-666666666666', title: 'Arrived on the reopened stream.', body: 'Arrived on the reopened stream.' };
const eventFor = (item: InAppNotification) => `event:notification\ndata:${JSON.stringify(item)}\n\n`;

const N = en.notifications;
const encoder = new TextEncoder();

function controllableStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
  return {
    response: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    send: async (chunk: string) => {
      controller.enqueue(encoder.encode(chunk));
      await settle();
    },
    fail: async () => {
      controller.error(new TypeError('terminated'));
      await settle();
    },
  };
}
const badGateway = () => new Response('', { status: 502 });

/** An answer held until the case lands it. */
function held() {
  let land!: (response: Response) => void;
  const promise = new Promise<Response>((resolve) => { land = resolve; });
  return { answer: () => promise, land: async (response: Response) => { land(response); await settle(); } };
}

type Answer = () => Response | Promise<Response>;
const urlOf = (input: RequestInfo | URL) => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
const pathOf = (input: RequestInfo | URL) => new URL(urlOf(input), 'http://localhost').pathname;
const reads = () => mockFetch.mock.calls.filter(([input]) => pathOf(input) === '/notifications/unread');
const opens = () => mockFetch.mock.calls.filter(([input]) => pathOf(input) === '/notifications/stream');

/** Each read and each open takes its next answer; past the queue, an empty list and a stream that stays open. */
async function open(unread: Answer[], streams: Answer[]) {
  const readQueue = [...unread];
  const streamQueue = [...streams];
  mockFetch.mockImplementation(async (input) => {
    const path = pathOf(input);
    if (path === '/notifications/unread') return (readQueue.shift() ?? (() => json(200, [])))();
    if (path === '/notifications/stream') return (streamQueue.shift() ?? (() => controllableStream().response))();
    throw new Error(`unexpected request: ${urlOf(input)}`);
  });
  retainAccessToken(TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${NOTIFICATIONS_PATH}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  await settle();
  return { container, router };
}

const regionLines = (container: HTMLElement) => [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);
const entries = (container: HTMLElement) => [...container.querySelectorAll(`ul[aria-label="${N.listLabel}"] > li`)];
const titles = (container: HTMLElement) => entries(container).map((li) => li.querySelector('p')?.textContent);

/** MEASURED: the stream's answer to a bearer the resource server refuses. */
const unauthorized = () => new Response('{"type":"about:blank","title":"Unauthorized","status":401,"detail":"A valid access token is required."}', {
  status: 401, headers: { 'content-type': 'application/problem+json;charset=ISO-8859-1', 'www-authenticate': 'Bearer' },
});
/** The injected success: what silent re-auth will do once it is built - hold the new token, and resolve with it. */
const renewsTo = (token: string) => vi.spyOn(accessToken, 'renew').mockImplementation(async () => {
  retainAccessToken(token);
  return token;
});
const bearerOf = (call: Parameters<FetchHandler>) => new Headers(call[1]?.headers).get('Authorization');

describe('streamNeverPlacesTokenInUrlAndReopensAfterRenewal', () => {
  describe('AC1 a stream 401 renews through the tab\'s one boundary (D1)', () => {
    it('a stream 401 and a list 401 together make one renewal', async () => {
      let land!: (token: string) => void;
      const renew = vi.spyOn(accessToken, 'renew').mockImplementation(() => new Promise<string>((resolve) => {
        land = (token) => {
          retainAccessToken(token);
          resolve(token);
        };
      }));
      const list401 = () => new Response('', { status: 401, headers: { 'www-authenticate': 'Bearer error="invalid_token"' } });
      const { container } = await open([list401, () => json(200, [A, B])], [unauthorized]);
      expect(opens(), 'REACHED: the stream 401').toHaveLength(1);
      expect(reads(), 'REACHED: the list 401').toHaveLength(1);
      expect(renew).toHaveBeenCalledTimes(1);
      await act(async () => land(RENEWED));
      await settle();
      expect(renew).toHaveBeenCalledTimes(1);
      expect(titles(container), 'the list was re-sent with the new token').toEqual([A.title, B.title]);
      expect(opens(), 'the stream reopened').toHaveLength(2);
      expect(bearerOf(opens()[1]!)).toBe(`Bearer ${RENEWED}`);
    });
  });

  describe('AC2 a successful renewal reopens at once, with the new token (D1, D2)', () => {
    it('reopens with no wait, in the header, and the reopened 200 clears the line', async () => {
      const renew = renewsTo(RENEWED);
      let land!: (response: Response) => void;
      const reopen = () => new Promise<Response>((resolve) => { land = resolve; });
      const { container } = await open([() => json(200, [A, B])], [unauthorized, reopen]);
      expect(renew, 'REACHED: renewed').toHaveBeenCalledTimes(1);
      expect(opens(), 'reopened at once, no timer advanced').toHaveLength(2);
      expect(bearerOf(opens()[0]!)).toBe(`Bearer ${TOKEN}`);
      expect(bearerOf(opens()[1]!)).toBe(`Bearer ${RENEWED}`);
      expect(regionLines(container), 'down while it reopens').toEqual([N.reconnecting]);
      await act(async () => land(controllableStream().response));
      await settle();
      expect(regionLines(container)).toEqual([]);
    });

    it('what was missed while it was down is caught up, once (T125)', async () => {
      renewsTo(RENEWED);
      const { container } = await open([() => json(200, [A, B]), () => json(200, [MISSED_UNREAD, A, B])], [unauthorized]);
      expect(opens(), 'REACHED: reopened').toHaveLength(2);
      expect(reads()).toHaveLength(2);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
    });

    // Phase 7: with nothing advancing the schedule first, this case could not fail - a backoff now comes first.
    it('after backoffs, a renewal and a good reopen start the schedule over at 1 s', async () => {
      renewsTo(RENEWED);
      const reopened = controllableStream();
      await open([() => json(200, [A, B])], [badGateway, badGateway, unauthorized, () => reopened.response, badGateway]);
      await advance(1000);
      await advance(2000);
      expect(opens(), 'REACHED: two backoffs, the 401, the renewed reopen').toHaveLength(4);
      await reopened.fail();
      await advance(999);
      expect(opens()).toHaveLength(4);
      await advance(1);
      expect(opens()).toHaveLength(5);
    });

    it('a 401 long after a good reopen renews again', async () => {
      const renew = renewsTo(RENEWED);
      const reopened = controllableStream();
      await open([() => json(200, [A, B])], [unauthorized, () => reopened.response, unauthorized]);
      expect(renew, 'REACHED: the first renewal').toHaveBeenCalledTimes(1);
      await reopened.fail();
      await advance(1000);
      expect(opens()[2]![0], 'REACHED: the later open, which got the 401').toBe('/notifications/stream');
      expect(renew).toHaveBeenCalledTimes(2);
      expect(opens(), 'renewed and reopened at once').toHaveLength(4);
      expect(bearerOf(opens()[3]!)).toBe(`Bearer ${RENEWED}`);
    });
  });

  describe('AC3 a failed renewal is the boundary\'s clean re-auth (D1)', () => {
    it('the screen opens nothing more, the tab is signed out, and the rejection is handled', async () => {
      // Phase 7: an unhandled rejection only made vitest exit 1 with no case failing, so it is listened for here.
      const unhandled: unknown[] = [];
      const listen = (reason: unknown) => unhandled.push(reason);
      process.on('unhandledRejection', listen);
      const renew = vi.spyOn(accessToken, 'renew');
      const { router } = await open([() => json(200, [A, B])], [unauthorized]);
      await settle();
      process.off('unhandledRejection', listen);
      expect(unhandled).toEqual([]);
      expect(renew, 'REACHED: asked').toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe(`${APP_BASENAME}/sign-in`);
      await advance(120_000);
      expect(opens()).toHaveLength(1);
    });
  });

  describe('AC4 a renewed token the stream still refuses backs off (OQ-T126-2 a)', () => {
    it('a 401 straight after a renewal waits its turn, then renews again: one renewal per step', async () => {
      const renew = renewsTo(RENEWED);
      await open([() => json(200, [A, B])], [unauthorized, unauthorized, unauthorized, unauthorized, unauthorized, unauthorized]);
      expect(opens(), 'REACHED: renewed and reopened').toHaveLength(2);
      expect(renew).toHaveBeenCalledTimes(1);
      await advance(999);
      expect(opens(), 'no tight loop').toHaveLength(2);
      await advance(1);
      expect(opens(), 'the backoff step').toHaveLength(4);
      expect(renew).toHaveBeenCalledTimes(2);
      await advance(1999);
      expect(opens()).toHaveLength(4);
      await advance(1);
      expect(opens()).toHaveLength(6);
      expect(renew).toHaveBeenCalledTimes(3);
    });
  });

  describe('AC5 never a token in a URL, on any open (R59, L6)', () => {
    it('every open - first, after a renewal, after a backoff - is the bare relative path, the token in the header', async () => {
      renewsTo(RENEWED);
      await open([() => json(200, [A, B])], [unauthorized, badGateway, badGateway]);
      await advance(1000);
      await advance(2000);
      expect(opens(), 'REACHED: four opens').toHaveLength(4);
      for (const call of opens()) {
        expect(call[0]).toBe('/notifications/stream');
        expect(urlOf(call[0])).not.toContain(TOKEN);
        expect(urlOf(call[0])).not.toContain(RENEWED);
        expect(bearerOf(call)).toMatch(/^Bearer /);
      }
    });

    it('leaving while a renewal is in flight reopens nothing', async () => {
      let land!: (token: string) => void;
      vi.spyOn(accessToken, 'renew').mockImplementation(() => new Promise<string>((resolve) => {
        land = (token) => {
          retainAccessToken(token);
          resolve(token);
        };
      }));
      const { router } = await open([() => json(200, [A, B])], [unauthorized]);
      expect(opens(), 'REACHED: renewing').toHaveLength(1);
      await act(async () => {
        await router.navigate(`/${HOME_PATH}`);
      });
      await settle();
      await act(async () => land(RENEWED));
      await settle();
      await advance(120_000);
      expect(opens()).toHaveLength(1);
    });
  });

  describe('AC6 record', () => {
    it('records T126 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/126\. \*\*Stream auth without token in URL\.\*\* The stream authenticates per the chosen option and never places a token in a URL\. Verifies `streamNeverPlacesTokenInUrlAndReopensAfterRenewal`/);
    });
  });
});
