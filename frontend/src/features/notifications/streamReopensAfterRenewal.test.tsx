/**
 * T127 - R59, L18 (`tasks.md:234`): **the stream reopens after a successful renewal** - including one another call
 * started - and an open stream is left alone by a renewal elsewhere. Test only (OQ-T127-1 a): T126 built the path.
 *
 * A successful renewal is injected at the `accessToken.renew` seam, as in T126; production's always rejects. L18's
 * cross-tab half is not wired (`crossTabRenewal.ts:121`; FU-T127-1, task 33's), so no case here can reach it.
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

/** A renewal the case lands by hand, as silent re-auth would: hold the token, then resolve with it. */
function heldRenewal() {
  let land!: () => void;
  const renew = vi.spyOn(accessToken, 'renew').mockImplementation(() => new Promise<string>((resolve) => {
    land = () => {
      retainAccessToken(RENEWED);
      resolve(RENEWED);
    };
  }));
  return { renew, land: async () => {
    await act(async () => land());
    await settle();
  } };
}
const list401 = () => new Response('', { status: 401, headers: { 'www-authenticate': 'Bearer error="invalid_token"' } });

describe('streamReopensAfterRenewal', () => {
  describe('AC1 a stream 401 joins a renewal another call started, and reopens once with its token', () => {
    it('the list renews first; the stream\'s later 401 joins; one renewal, one reopen, the new token', async () => {
      const renewal = heldRenewal();
      const unread = held();
      const first = controllableStream();
      const { container } = await open([unread.answer, () => json(200, [A, B])], [() => first.response, unauthorized]);
      expect(opens(), 'REACHED: the stream is open').toHaveLength(1);
      await unread.land(list401());
      expect(renewal.renew, 'REACHED: the list started the renewal').toHaveBeenCalledTimes(1);
      await first.fail();
      await advance(1000);
      expect(opens(), 'REACHED: the reopen that got the 401').toHaveLength(2);
      expect(bearerOf(opens()[1]!)).toBe(`Bearer ${TOKEN}`);
      expect(renewal.renew, 'the stream joined: no second renewal').toHaveBeenCalledTimes(1);
      await renewal.land();
      expect(opens(), 'one reopen on landing').toHaveLength(3);
      expect(bearerOf(opens()[2]!)).toBe(`Bearer ${RENEWED}`);
      expect(titles(container), 'the list was re-sent and landed').toEqual([A.title, B.title]);
      expect((reads()[1]![0] as Request).headers.get('Authorization')).toBe(`Bearer ${RENEWED}`);
      await advance(120_000);
      expect(opens()).toHaveLength(3);
      expect(renewal.renew).toHaveBeenCalledTimes(1);
    });
  });

  describe('AC2 an open stream is left alone by a renewal elsewhere, and its next open uses the new token', () => {
    it('the list renews while the stream is open: no reopen; the stream\'s later reopen carries the new token', async () => {
      const renewal = heldRenewal();
      const first = controllableStream();
      const { container } = await open([list401, () => json(200, [A, B])], [() => first.response]);
      expect(renewal.renew, 'REACHED: the list started a renewal').toHaveBeenCalledTimes(1);
      await renewal.land();
      expect(titles(container), 'REACHED: the list landed with the new token').toEqual([A.title, B.title]);
      expect(accessToken.current(), 'REACHED: renewed').toBe(RENEWED);
      await advance(120_000);
      expect(opens(), 'the open stream was not reopened').toHaveLength(1);
      await first.fail();
      await advance(1000);
      expect(opens(), 'REACHED: its own reopen').toHaveLength(2);
      expect(bearerOf(opens()[1]!)).toBe(`Bearer ${RENEWED}`);
    });
  });

  describe('AC3 a renewal that lands after leaving reopens nothing', () => {
    it('the stream joined another call\'s renewal, the screen is left, then it lands', async () => {
      const renewal = heldRenewal();
      const unread = held();
      const first = controllableStream();
      const { router } = await open([unread.answer], [() => first.response, unauthorized]);
      await unread.land(list401());
      await first.fail();
      await advance(1000);
      expect(opens(), 'REACHED: the stream\'s 401').toHaveLength(2);
      expect(renewal.renew, 'REACHED: one renewal, joined').toHaveBeenCalledTimes(1);
      await act(async () => {
        await router.navigate(`/${HOME_PATH}`);
      });
      await settle();
      await renewal.land();
      await advance(120_000);
      expect(opens()).toHaveLength(2);
    });
  });

  describe('AC4 record', () => {
    it('records T127 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/127\. \*\*Stream reopens after renewal\.\*\* The stream reopens after a successful renewal\. Verifies `streamReopensAfterRenewal`/);
    });
  });
});
