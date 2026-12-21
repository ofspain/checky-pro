/**
 * T124 - R35 (`tasks.md:231`): **a dropped stream shows a reconnecting state.** Frozen D1-D5 (OQ-T124-1/2 a).
 *
 * The drops are the MEASURED ones (T124 Phase 0 §3, local stack, 2026-12-21): after an event, `read()` rejects; before
 * one, and while the service is down, the edge answers 502; an expired token gets 401. The live event is VERBATIM.
 * Only `setTimeout`/`clearTimeout` are faked, so the schedule is driven exactly; the suite settles on `setImmediate`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, NOTIFICATIONS_PATH, SIGN_IN_PATH } from '../../app/routes';
import { accessToken, clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { type InAppNotification, openNotificationStream, reconnectDelay } from './notificationStream';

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

/** VERBATIM: the T105 merchant's newest unread notification. */
const UNREAD: InAppNotification[] = [{"notificationUuid":"4bac3de7-7c26-4ece-a72f-18eedaec0529","category":"PAYMENT","title":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","body":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","link":null,"createdAt":"2026-12-19T18:41:15.427056Z"}];
/** VERBATIM: the stream body the server sent on an invoice creation. */
const LIVE_EVENT = 'event:notification\ndata:{"notificationUuid":"9461bbeb-9ef7-4c7c-a2f7-e5bdf4126a58","category":"PAYMENT","title":"New invoice for 1 on ETHEREUM created.","body":"New invoice for 1 on ETHEREUM created.","link":null,"createdAt":"2026-12-21T06:18:01.544572667Z"}\n\n';
const ARRIVED_TITLE = 'New invoice for 1 on ETHEREUM created.';

const N = en.notifications;
const encoder = new TextEncoder();

/** A stream fed by hand: `send` text, `end` it cleanly, or `fail` it as the measured drop does (`read()` rejects). */
function controllableStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
  return {
    response: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    send: async (chunk: string) => {
      controller.enqueue(encoder.encode(chunk));
      await settle();
    },
    end: async () => {
      controller.close();
      await settle();
    },
    fail: async () => {
      controller.error(new TypeError('terminated'));
      await settle();
    },
  };
}
/** MEASURED: what the edge answers to an open before any event, or while the service is down. */
const badGateway = () => new Response('', { status: 502 });

const urlOf = (input: RequestInfo | URL) => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
const pathOf = (input: RequestInfo | URL) => new URL(urlOf(input), 'http://localhost').pathname;
const opens = () => mockFetch.mock.calls.filter(([input]) => pathOf(input) === '/notifications/stream');

/** Each stream open takes the next answer, then a stream that stays open; the unread read always answers `unread`.
 * (Phase 7: a queue that threw when empty turned an at-once reopen into an endless loop that hung the run, so the
 * mutant was never measured. Every case counts its opens instead.) */
async function open(streams: Array<() => Response | Promise<Response>>, unread: Response = json(200, UNREAD)) {
  const queue = [...streams];
  mockFetch.mockImplementation(async (input) => {
    const path = pathOf(input);
    if (path === '/notifications/unread') return unread.clone();
    if (path === '/notifications/stream') {
      const next = queue.shift();
      return next ? next() : controllableStream().response;
    }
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
const titles = (container: HTMLElement) =>
  [...container.querySelectorAll(`ul[aria-label="${N.listLabel}"] > li`)].map((li) => li.querySelector('p')?.textContent);

describe('streamDropShowsReconnectingState', () => {
  describe('AC1 the reader says how the stream ended (D1)', () => {
    async function run(answer: () => Response | Promise<Response>, during?: (log: string[]) => Promise<void>) {
      retainAccessToken(TOKEN);
      mockFetch.mockImplementation(async () => answer());
      const log: string[] = [];
      const ended = openNotificationStream((item) => log.push(`arrived ${item.title}`), new AbortController().signal, () => log.push('open'));
      await settle();
      if (during) await during(log);
      return { end: await ended, log };
    }

    it('the measured drop after an event: open, the event, then dropped', async () => {
      const stream = controllableStream();
      const { end, log } = await run(() => stream.response, async (seen) => {
        await stream.send(LIVE_EVENT);
        expect(seen, 'REACHED: open and delivering').toEqual(['open', `arrived ${ARRIVED_TITLE}`]);
        await stream.fail();
      });
      expect(end).toBe('dropped');
      expect(log).toEqual(['open', `arrived ${ARRIVED_TITLE}`]);
    });

    it('a stream the server ends cleanly is dropped', async () => {
      const stream = controllableStream();
      const { end, log } = await run(() => stream.response, async () => stream.end());
      expect(end).toBe('dropped');
      expect(log, 'REACHED: it was open').toEqual(['open']);
    });

    it.each<[string, () => Response | Promise<Response>]>([
      ['the measured 502', badGateway],
      ['a 503', () => new Response('', { status: 503 })],
      ['a 200 with no body', () => new Response(null, { status: 200 })],
      ['a rejected fetch', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('%s is dropped, and never open', async (_name, answer) => {
      const { end, log } = await run(answer);
      expect(mockFetch, 'REACHED: it was opened').toHaveBeenCalledTimes(1);
      expect(end).toBe('dropped');
      expect(log).toEqual([]);
    });

    it('a 401 is unauthorized, and never open', async () => {
      const { end, log } = await run(() => new Response(LIVE_EVENT, { status: 401 }));
      expect(mockFetch, 'REACHED: it was opened').toHaveBeenCalledTimes(1);
      expect(end).toBe('unauthorized');
      expect(log).toEqual([]);
    });

    it('aborted while reading is aborted, not dropped', async () => {
      retainAccessToken(TOKEN);
      const stream = controllableStream();
      mockFetch.mockImplementation(async () => stream.response);
      const controller = new AbortController();
      const ended = openNotificationStream(() => undefined, controller.signal);
      await settle();
      controller.abort();
      await stream.send(LIVE_EVENT).catch(() => undefined);
      expect(await ended).toBe('aborted');
    });

    it('aborted before the response is aborted, not dropped', async () => {
      retainAccessToken(TOKEN);
      mockFetch.mockImplementation((_input, init) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }));
      const controller = new AbortController();
      const ended = openNotificationStream(() => undefined, controller.signal);
      await settle();
      expect(mockFetch, 'REACHED: it was opened').toHaveBeenCalledTimes(1);
      controller.abort();
      expect(await ended).toBe('aborted');
    });

    it('the schedule is 1, 2, 4, 8 and 16 s, then every 30 s (OQ-T124-1 a)', () => {
      expect([0, 1, 2, 3, 4, 5, 6, 12].map(reconnectDelay)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
    });
  });

  describe('AC2 a drop shows "Reconnecting…", announced, and the list stays (D3, D4)', () => {
    it('the measured drop: the line appears in the status region, and the list is still there', async () => {
      const stream = controllableStream();
      const { container } = await open([() => stream.response, badGateway]);
      await stream.send(LIVE_EVENT);
      expect(titles(container), 'REACHED: live').toEqual([ARRIVED_TITLE, UNREAD[0]!.title]);
      expect(regionLines(container), 'REACHED: nothing to say while live').toEqual([]);
      await stream.fail();
      expect(regionLines(container)).toEqual([N.reconnecting]);
      expect(titles(container)).toEqual([ARRIVED_TITLE, UNREAD[0]!.title]);
    });

    it('the stream is apart from the unread read: a failed read and a drop say both', async () => {
      const { container } = await open([badGateway], json(500, { type: 'about:blank', title: 'x', status: 500 }));
      expect(regionLines(container)).toEqual([N.failed, N.reconnecting]);
    });

    it('a reopen that is dropped again keeps saying so', async () => {
      const { container } = await open([badGateway, badGateway, badGateway]);
      expect(regionLines(container), 'REACHED').toEqual([N.reconnecting]);
      await advance(1000);
      expect(opens(), 'REACHED: reopened').toHaveLength(2);
      expect(regionLines(container)).toEqual([N.reconnecting]);
    });
  });

  describe('AC3 a drop is followed by one reopen at a time, on the schedule (D2, D3)', () => {
    it('reopens at 1, 2, 4, 8 and 16 s, then every 30 s, and not a moment before', async () => {
      const delays = [1000, 2000, 4000, 8000, 16000, 30000, 30000];
      const { container } = await open(Array.from({ length: delays.length + 1 }, () => badGateway));
      expect(opens(), 'REACHED: the first open').toHaveLength(1);
      for (const [k, delay] of delays.entries()) {
        await advance(delay - 1);
        expect(opens(), `not before ${delay} ms`).toHaveLength(k + 1);
        await advance(1);
        expect(opens(), `at ${delay} ms`).toHaveLength(k + 2);
      }
      expect(regionLines(container)).toEqual([N.reconnecting]);
    });

    it('each reopen reads the token anew and sends it in the header', async () => {
      await open([badGateway, () => controllableStream().response]);
      retainAccessToken(RENEWED);
      await advance(1000);
      const [first, second] = opens();
      expect(second, 'REACHED: reopened').toBeDefined();
      expect(new Headers(first![1]?.headers).get('Authorization')).toBe(`Bearer ${TOKEN}`);
      expect(second![0]).toBe('/notifications/stream');
      expect(new Headers(second![1]?.headers).get('Authorization')).toBe(`Bearer ${RENEWED}`);
    });

    it('a reopened stream that stays open is not opened again', async () => {
      await open([badGateway, () => controllableStream().response]);
      await advance(1000);
      expect(opens(), 'REACHED: reopened').toHaveLength(2);
      await advance(120_000);
      expect(opens()).toHaveLength(2);
    });

    it('nothing is reopened while a stream is still open', async () => {
      const stream = controllableStream();
      await open([() => stream.response, badGateway]);
      await advance(120_000);
      expect(opens(), 'one open stream, held').toHaveLength(1);
      await stream.fail();
      await advance(1000);
      expect(opens(), 'REACHED: the drop reopens').toHaveLength(2);
    });
  });

  describe('AC4 the line clears when a reopened stream answers 200 (D3, OQ-T124-2 a)', () => {
    it('clears on the reopened 200, and the next arrival lands', async () => {
      const reopened = controllableStream();
      const { container } = await open([badGateway, () => reopened.response]);
      expect(regionLines(container), 'REACHED').toEqual([N.reconnecting]);
      await advance(1000);
      expect(regionLines(container)).toEqual([]);
      await reopened.send(LIVE_EVENT);
      expect(titles(container)).toEqual([ARRIVED_TITLE, UNREAD[0]!.title]);
    });

    it('does not clear when the reopen is merely sent', async () => {
      let land!: (response: Response) => void;
      const pending = () => new Promise<Response>((resolve) => { land = resolve; });
      const { container } = await open([badGateway, pending]);
      await advance(1000);
      expect(opens(), 'REACHED: the reopen is in flight').toHaveLength(2);
      expect(regionLines(container)).toEqual([N.reconnecting]);
      land(controllableStream().response);
      await settle();
      expect(regionLines(container), 'REACHED: then it clears').toEqual([]);
    });

    it('a 200 starts the schedule over: the next drop waits 1 s again', async () => {
      const reopened = controllableStream();
      const { container } = await open([badGateway, badGateway, () => reopened.response, badGateway]);
      await advance(1000);
      await advance(2000);
      expect(opens(), 'REACHED: open on the third try').toHaveLength(3);
      expect(regionLines(container), 'REACHED').toEqual([]);
      await reopened.fail();
      expect(regionLines(container)).toEqual([N.reconnecting]);
      await advance(999);
      expect(opens()).toHaveLength(3);
      await advance(1);
      expect(opens()).toHaveLength(4);
    });
  });

  // T126 re-pinned these two deliberately (OQ-T126-1 a): a 401 no longer stops with "Live updates have stopped.".
  // It asks the tab's boundary to renew, and production's renewal always rejects (`accessToken.ts`), so the boundary
  // signs the tab out cleanly, as for every other 401. The 401 is the MEASURED one (T126 Phase 0 §5).
  describe('AC5 a 401 renews, and today that signs the tab out cleanly (T126 D1)', () => {
    const unauthorized = () => new Response('{"type":"about:blank","title":"Unauthorized","status":401,"detail":"A valid access token is required."}', {
      status: 401, headers: { 'content-type': 'application/problem+json;charset=ISO-8859-1', 'www-authenticate': 'Bearer' },
    });

    it.each<[string, Array<() => Response | Promise<Response>>, number]>([
      ['the first open', [unauthorized], 1],
      ['a reopen', [badGateway, unauthorized], 2],
    ])('a 401 on %s renews once, signs out cleanly, and opens nothing more', async (_name, streams, opened) => {
      const renew = vi.spyOn(accessToken, 'renew');
      const { router } = await open(streams);
      await advance(1000);
      await advance(1000);
      expect(opens(), 'REACHED: the 401 came').toHaveLength(opened);
      expect(renew).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
      expect(accessToken.current()).toBeNull();
      await advance(120_000);
      expect(opens()).toHaveLength(opened);
    });
  });

  describe('AC6 leaving the screen cancels everything (D5)', () => {
    it('leaving during a backoff: no reopen, ever', async () => {
      const { container, router } = await open([badGateway, badGateway]);
      expect(regionLines(container), 'REACHED: backing off').toEqual([N.reconnecting]);
      await act(async () => {
        await router.navigate(`/${HOME_PATH}`);
      });
      await settle();
      await advance(120_000);
      expect(opens()).toHaveLength(1);
    });

    it('leaving an open stream aborts it, and its end schedules nothing', async () => {
      const stream = controllableStream();
      const { router } = await open([() => stream.response, badGateway]);
      const signal = opens()[0]![1]?.signal;
      expect(signal?.aborted, 'REACHED: open').toBe(false);
      await act(async () => {
        await router.navigate(`/${HOME_PATH}`);
      });
      await settle();
      expect(signal?.aborted).toBe(true);
      await advance(120_000);
      expect(opens()).toHaveLength(1);
    });
  });

  describe('AC7 record', () => {
    it('records T124 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/124\. \*\*Reconnecting state\.\*\* A dropped stream shows a reconnecting state\. Verifies `streamDropShowsReconnectingState`/);
    });
  });
});
