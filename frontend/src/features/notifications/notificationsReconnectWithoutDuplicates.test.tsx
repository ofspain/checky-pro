/**
 * T125 - R35 (`tasks.md:232`): **resuming the stream shows no duplicate items.** Frozen D1-D4 (OQ-T125-1/2 a).
 *
 * The stream has no replay, so a resume re-reads the unread list. MEASURED (T125 Phase 0 §3, 2026-12-21): a
 * notification made while notification-service was down reached the reopened stream AND the unread list - one
 * `notificationUuid`, two `createdAt` strings (ns on the stream, µs in unread). Both copies are used VERBATIM below.
 * Fake timers as in T124: only `setTimeout`/`clearTimeout`; the suite settles on `setImmediate`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, NOTIFICATIONS_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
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

/** Shown [A, B], live; then the stream drops, and the reopen 1 s later answers with `reopened`. */
async function dropAndResume(resumeReads: Answer[], reopened = controllableStream()) {
  const first = controllableStream();
  const screen = await open([() => json(200, [A, B]), ...resumeReads], [() => first.response, () => reopened.response]);
  expect(titles(screen.container), 'REACHED: shown before the drop').toEqual([A.title, B.title]);
  await first.fail();
  expect(regionLines(screen.container), 'REACHED: dropped').toEqual([N.reconnecting]);
  await advance(1000);
  expect(opens(), 'REACHED: reopened').toHaveLength(2);
  return { ...screen, reopened };
}

describe('notificationsReconnectWithoutDuplicates', () => {
  describe('AC1 a resume re-reads the unread list, once (D1)', () => {
    it('the reopened 200 reads the unread list again, through the client, with the bearer', async () => {
      await dropAndResume([() => json(200, [A, B])]);
      expect(reads()).toHaveLength(2);
      const request = reads()[1]![0] as Request;
      expect(request.method).toBe('GET');
      expect(request.headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
    });

    it('the first open does not re-read', async () => {
      const { container } = await open([() => json(200, [A, B])], [() => controllableStream().response]);
      expect(titles(container), 'REACHED: open and listed').toEqual([A.title, B.title]);
      await advance(120_000);
      expect(reads()).toHaveLength(1);
    });

    it('a reopen that fails reads nothing; the one that answers 200 reads once', async () => {
      const reopened = controllableStream();
      const first = controllableStream();
      await open([() => json(200, [A, B])], [() => first.response, badGateway, () => reopened.response]);
      await first.fail();
      await advance(1000);
      expect(opens(), 'REACHED: the failed reopen').toHaveLength(2);
      expect(reads()).toHaveLength(1);
      await advance(2000);
      expect(opens(), 'REACHED: the reopen that answers').toHaveLength(3);
      expect(reads()).toHaveLength(2);
      await advance(120_000);
      expect(reads()).toHaveLength(2);
    });

    it('each resume reads once more', async () => {
      const second = controllableStream();
      const { reopened } = await dropAndResume([() => json(200, [A, B]), () => json(200, [A, B])], second);
      expect(reads(), 'REACHED: the first resume').toHaveLength(2);
      await reopened.fail();
      await advance(1000);
      expect(opens(), 'REACHED: reopened again').toHaveLength(3);
      expect(reads()).toHaveLength(3);
    });
  });

  describe('AC2 each item once, by notificationUuid alone (D2, D3)', () => {
    it('the measured pair: streamed first, then re-read with another createdAt - listed once, as streamed', async () => {
      const resume = held();
      const { container, reopened } = await dropAndResume([resume.answer]);
      await reopened.send(MISSED_STREAMED);
      expect(titles(container), 'REACHED: the streamed copy').toEqual([MISSED_UNREAD.title, A.title, B.title]);
      await resume.land(json(200, [MISSED_UNREAD, A, B]));
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
      expect(entries(container)[0]!.querySelector('time')?.getAttribute('datetime')).toBe(STREAMED_AT);
    });

    it('the measured pair the other way: re-read first, then streamed - listed once, as read', async () => {
      const { container, reopened } = await dropAndResume([() => json(200, [MISSED_UNREAD, A, B])]);
      expect(titles(container), 'REACHED: the re-read copy').toEqual([MISSED_UNREAD.title, A.title, B.title]);
      await reopened.send(MISSED_STREAMED);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
      expect(entries(container)[0]!.querySelector('time')?.getAttribute('datetime')).toBe(MISSED_UNREAD.createdAt);
    });

    it('what was shown before the drop and is still unread is not repeated', async () => {
      const { container } = await dropAndResume([() => json(200, [MISSED_UNREAD, A, B])]);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
    });
  });

  describe('AC3 what was missed goes on top, below what the reopened stream brought (D2; OQ-T125-1 a)', () => {
    it('missed items go above what was shown, in the server\'s order', async () => {
      const { container } = await dropAndResume([() => json(200, [MISSED_UNREAD, MISSED_2, A, B])]);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, MISSED_2.title, A.title, B.title]);
    });

    it('an arrival on the reopened stream before the re-read lands stays above the missed items', async () => {
      const resume = held();
      const { container, reopened } = await dropAndResume([resume.answer]);
      await reopened.send(eventFor(FRESH));
      expect(titles(container), 'REACHED: the arrival, before the re-read').toEqual([FRESH.title, A.title, B.title]);
      await resume.land(json(200, [FRESH, MISSED_UNREAD, MISSED_2, A, B]));
      expect(titles(container)).toEqual([FRESH.title, MISSED_UNREAD.title, MISSED_2.title, A.title, B.title]);
    });

    it('a repeat of a shown item on the reopened stream does not hold the missed items below it', async () => {
      const resume = held();
      const { container, reopened } = await dropAndResume([resume.answer]);
      await reopened.send(eventFor(A));
      expect(titles(container), 'REACHED: the repeat changed nothing').toEqual([A.title, B.title]);
      await resume.land(json(200, [MISSED_UNREAD, A, B]));
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
    });

    it('an arrival after the re-read landed goes on top, as any arrival does', async () => {
      const { container, reopened } = await dropAndResume([() => json(200, [MISSED_UNREAD, A, B])]);
      expect(titles(container), 'REACHED: merged').toEqual([MISSED_UNREAD.title, A.title, B.title]);
      await reopened.send(eventFor(FRESH));
      expect(titles(container)).toEqual([FRESH.title, MISSED_UNREAD.title, A.title, B.title]);
    });
  });

  describe('AC4 nothing shown is taken away (D2)', () => {
    it('an item no longer unread (read elsewhere) stays listed', async () => {
      const { container } = await dropAndResume([() => json(200, [MISSED_UNREAD, B])]);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
    });
  });

  describe('AC5 a failed re-read says so, and keeps the list (D1; OQ-T125-2 a)', () => {
    it.each<[string, Answer]>([
      ['a 500', () => json(500, { type: 'about:blank', title: 'x', status: 500 })],
      ['a body that is not a list', () => json(200, { items: [] })],
      ['a rejected request', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('on %s: the failed line, and the list as it was', async (_name, answer) => {
      const { container } = await dropAndResume([answer]);
      expect(reads(), 'REACHED: re-read').toHaveLength(2);
      expect(regionLines(container)).toEqual([N.failed]);
      expect(titles(container)).toEqual([A.title, B.title]);
    });

    it('a later resume that reads well clears the failed line and adds what was missed', async () => {
      const second = controllableStream();
      const { container, reopened } = await dropAndResume([() => json(500, { type: 'about:blank', title: 'x', status: 500 }), () => json(200, [MISSED_UNREAD, A, B])], second);
      expect(regionLines(container), 'REACHED: failed').toEqual([N.failed]);
      await reopened.fail();
      await advance(1000);
      expect(reads(), 'REACHED: read again').toHaveLength(3);
      expect(regionLines(container)).toEqual([]);
      expect(titles(container)).toEqual([MISSED_UNREAD.title, A.title, B.title]);
    });

    it('a list that failed at mount is filled by a resume', async () => {
      const first = controllableStream();
      const { container } = await open([() => json(500, { type: 'about:blank', title: 'x', status: 500 }), () => json(200, [A, B])], [() => first.response]);
      expect(regionLines(container), 'REACHED: failed at mount').toEqual([N.failed]);
      await first.fail();
      await advance(1000);
      expect(regionLines(container)).toEqual([]);
      expect(titles(container)).toEqual([A.title, B.title]);
    });
  });

  describe('AC7 record', () => {
    it('records T125 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/125\. \*\*No duplicates on resume\.\*\* Resuming the stream shows no duplicate items\. Verifies `notificationsReconnectWithoutDuplicates`/);
    });
  });
});
