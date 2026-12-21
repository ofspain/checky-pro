/**
 * T123 - R35 (`tasks.md:230`): **an arriving notification appears in the list.** R59 / O7 (a): the stream is read with
 * `fetch`, the in-memory token in an `Authorization` header, never in a URL - L6's one named exception (frozen D1-D6).
 *
 * The unread list and the stream event below are VERBATIM from the local stack (2026-12-21, T123 Phase 0 §3): the T105
 * merchant's `GET /notifications/unread`, and the `event:notification` the server sent when an invoice was created.
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, NOTIFICATIONS_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { createEventStreamParser, type InAppNotification, openNotificationStream } from './notificationStream';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const TOKEN = `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles: ['MERCHANT'] })}.signature`;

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
  for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
});

beforeEach(() => {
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** VERBATIM: the first three of the T105 merchant's ten unread notifications, newest first. The second is the
 * "receipt issued" kind, whose title is its body cut short with "…" - two of the ten live items are. */
const UNREAD: InAppNotification[] = [{"notificationUuid":"4bac3de7-7c26-4ece-a72f-18eedaec0529","category":"PAYMENT","title":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","body":"Payment of 1 for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d finalized.","link":null,"createdAt":"2026-12-19T18:41:15.427056Z"},{"notificationUuid":"af731148-9bdb-45cf-bd87-887f4ded8aab","category":"PAYMENT","title":"Receipt 32dc4cc1-e663-4f73-a88b-3c8e3d5e6784 issued for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d…","body":"Receipt 32dc4cc1-e663-4f73-a88b-3c8e3d5e6784 issued for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d.","link":null,"createdAt":"2026-12-19T18:41:15.426710Z"},{"notificationUuid":"ad5a8171-b86c-4983-8bb7-7f9d89c8219d","category":"PAYMENT","title":"Payment for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d seen on-chain, awaiting confirmation.","body":"Payment for invoice 20afd72b-84e3-4922-a8c9-87ee44aaa44d seen on-chain, awaiting confirmation.","link":null,"createdAt":"2026-12-19T18:40:19.022717Z"}];
/** VERBATIM: the whole stream body the server sent on an invoice creation - no `id:`, no space after the colons. */
const LIVE_EVENT = 'event:notification\ndata:{"notificationUuid":"9461bbeb-9ef7-4c7c-a2f7-e5bdf4126a58","category":"PAYMENT","title":"New invoice for 1 on ETHEREUM created.","body":"New invoice for 1 on ETHEREUM created.","link":null,"createdAt":"2026-12-21T06:18:01.544572667Z"}\n\n';
const ARRIVED_TITLE = 'New invoice for 1 on ETHEREUM created.';
/** BUILT from the live event's shape: a second arrival. */
const eventFor = (item: InAppNotification, field = 'data:') => `event:notification\n${field}${JSON.stringify(item)}\n\n`;
const SECOND: InAppNotification = { ...UNREAD[0]!, notificationUuid: '0e0e0e0e-1111-4222-8333-444444444444', title: 'Second arrival.', body: 'Second arrival.' };

const N = en.notifications;
const encoder = new TextEncoder();

/** A stream response the case feeds by hand: `send` enqueues text (or raw bytes), `end` closes it. */
function controllableStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
  return {
    response: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    send: async (chunk: string | Uint8Array) => {
      controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      await settle();
    },
  };
}

type Answer = Response | (() => Promise<Response>);
const urlOf = (input: RequestInfo | URL) => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
const pathOf = (input: RequestInfo | URL) => new URL(urlOf(input), 'http://localhost').pathname;
const calls = (path: string) => mockFetch.mock.calls.filter(([input]) => pathOf(input) === path);

/** T124: a stream that ends is now reopened, so a case with no stream to feed is given one that stays open. */
const quietStream = async (): Promise<Response> => controllableStream().response;

async function open(unread: Answer, stream: Answer = quietStream) {
  mockFetch.mockImplementation(async (input) => {
    const path = pathOf(input);
    const answer = path === '/notifications/unread' ? unread : path === '/notifications/stream' ? stream : undefined;
    if (answer === undefined) throw new Error(`unexpected request: ${urlOf(input)}`);
    return typeof answer === 'function' ? answer() : answer;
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
const entries = (container: HTMLElement) =>
  [...container.querySelectorAll(`ul[aria-label="${N.listLabel}"] > li`)];
const titles = (container: HTMLElement) => entries(container).map((li) => li.querySelector('p')?.textContent);
const linesOf = (li: Element) => [...li.querySelectorAll('p')].map((p) => p.textContent);

describe('notificationArrivesInList', () => {
  describe('AC1 the list on arrival (D5)', () => {
    it('lists the unread notifications in the server\'s order: each title, its body only when it says more, and when', async () => {
      const { container } = await open(json(200, UNREAD));
      expect(titles(container)).toEqual(UNREAD.map((item) => item.title));
      const [first, receipt, third] = entries(container);
      expect(linesOf(first!), 'title equals body: printed once').toEqual([UNREAD[0]!.title]);
      expect(linesOf(receipt!), 'the cut-short title, then the full body').toEqual([UNREAD[1]!.title, UNREAD[1]!.body]);
      expect(linesOf(third!)).toEqual([UNREAD[2]!.title]);
      expect(first!.querySelector('time')?.getAttribute('datetime')).toBe(UNREAD[0]!.createdAt);
      expect(regionLines(container), 'nothing to announce once loaded').toEqual([]);
    });

    it('says so when there are none', async () => {
      const { container } = await open(json(200, []));
      expect(regionLines(container)).toEqual([N.empty]);
      expect(entries(container)).toEqual([]);
    });

    it.each<[string, Answer]>([
      ['a 500', json(500, { type: 'about:blank', title: 'x', status: 500 })],
      ['a body that is not an array', json(200, { items: UNREAD })],
      ['an item missing its title', json(200, [UNREAD[0], (({ title: _gone, ...rest }) => rest)(UNREAD[1]!)])],
      ['a link that is a number', json(200, [{ ...UNREAD[0], link: 7 }])],
    ])('says the read failed on %s, and lists nothing', async (_name, unread) => {
      const { container } = await open(unread);
      expect(regionLines(container)).toEqual([N.failed]);
      expect(entries(container)).toEqual([]);
    });

    it('reads the list once, through the generated client, with the session\'s bearer', async () => {
      const { container } = await open(json(200, UNREAD));
      expect(titles(container), 'REACHED').toHaveLength(3);
      const reads = calls('/notifications/unread');
      expect(reads).toHaveLength(1);
      const request = reads[0]![0] as Request;
      expect(request.method).toBe('GET');
      expect(request.headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
    });
  });

  describe('AC2 an arriving notification appears in the list, on top (D5)', () => {
    it('the live event arrives above the unread list, without a reload', async () => {
      const stream = controllableStream();
      const { container } = await open(json(200, UNREAD), stream.response);
      expect(titles(container), 'REACHED: the unread list').toEqual(UNREAD.map((item) => item.title));
      await stream.send(LIVE_EVENT);
      expect(titles(container)).toEqual([ARRIVED_TITLE, ...UNREAD.map((item) => item.title)]);
      expect(calls('/notifications/unread'), 'no reload').toHaveLength(1);
    });

    it('a second arrival goes above the first', async () => {
      const stream = controllableStream();
      const { container } = await open(json(200, []), stream.response);
      await stream.send(LIVE_EVENT);
      await stream.send(eventFor(SECOND));
      expect(titles(container)).toEqual([SECOND.title, ARRIVED_TITLE]);
      expect(regionLines(container), 'the empty line goes once there is something').toEqual([]);
    });

    it('an arrival already listed is not listed twice', async () => {
      const stream = controllableStream();
      const { container } = await open(json(200, UNREAD), stream.response);
      await stream.send(eventFor(UNREAD[0]!));
      expect(titles(container)).toEqual(UNREAD.map((item) => item.title));
    });

    it('an arrival before the unread list lands stays on top, and the list follows without repeating it', async () => {
      const stream = controllableStream();
      let land!: (response: Response) => void;
      const unread = new Promise<Response>((resolve) => { land = resolve; });
      const { container } = await open(() => unread, stream.response);
      await stream.send(eventFor(UNREAD[1]!));
      expect(titles(container), 'REACHED: the arrival, before the list').toEqual([UNREAD[1]!.title]);
      land(json(200, UNREAD));
      await settle();
      expect(titles(container)).toEqual([UNREAD[1]!.title, UNREAD[0]!.title, UNREAD[2]!.title]);
    });
  });

  describe('AC3 the reader parses the event stream as the spec does (D2)', () => {
    const parse = (...pieces: string[]) => {
      const events: Array<[string, string]> = [];
      const parser = createEventStreamParser((name, data) => events.push([name, data]));
      for (const piece of pieces) parser.push(piece);
      return events;
    };

    it.each<[string, string[], Array<[string, string]>]>([
      ['the live form: no space after the colon', ['event:notification\ndata:x\n\n'], [['notification', 'x']]],
      ['one space after the colon is not part of the value', ['event: notification\ndata: x\n\n'], [['notification', 'x']]],
      ['only one space is taken', ['data:  x\n\n'], [['message', ' x']]],
      ['CRLF line ends', ['event:notification\r\ndata:x\r\n\r\n'], [['notification', 'x']]],
      ['bare CR line ends', ['event:notification\rdata:x\r\r'], [['notification', 'x']]],
      ['a CR ending one piece and its LF starting the next are ONE line end', ['data:a\r', '\ndata:b\r\n\r\n'], [['message', 'a\nb']]],
      ['a comment line is ignored', [': keep-alive\ndata:x\n\n'], [['message', 'x']]],
      ['an event with no data is not dispatched', ['event:notification\n\n'], []],
      ['an event split across pieces', ['event:noti', 'fication\nda', 'ta:x\n', '\n'], [['notification', 'x']]],
      ['two events in one piece', ['data:a\n\ndata:b\n\n'], [['message', 'a'], ['message', 'b']]],
      ['nothing is dispatched before the blank line', ['event:notification\ndata:x\n'], []],
    ])('%s', (_name, pieces, expected) => {
      expect(parse(...pieces)).toEqual(expected);
    });

    it('an event split mid-data across chunks reaches the list whole', async () => {
      const stream = controllableStream();
      const { container } = await open(json(200, []), stream.response);
      const cut = LIVE_EVENT.indexOf('ETHEREUM');
      await stream.send(LIVE_EVENT.slice(0, cut));
      expect(entries(container), 'nothing until the event ends').toEqual([]);
      await stream.send(LIVE_EVENT.slice(cut));
      expect(titles(container)).toEqual([ARRIVED_TITLE]);
    });

    it('a character whose bytes are split across chunks survives', async () => {
      const stream = controllableStream();
      const { container } = await open(json(200, []), stream.response);
      const bytes = encoder.encode(eventFor(UNREAD[1]!));
      const ellipsis = encoder.encode('…');
      let at = -1;
      for (let k = 0; k + ellipsis.length <= bytes.length; k += 1) {
        if (ellipsis.every((byte, j) => bytes[k + j] === byte)) { at = k; break; }
      }
      expect(at, 'REACHED: the title holds the three-byte "…"').toBeGreaterThan(-1);
      await stream.send(bytes.slice(0, at + 1));
      await stream.send(bytes.slice(at + 1));
      expect(titles(container)).toEqual([UNREAD[1]!.title]);
    });

    it.each<[string, string]>([
      ['another event name', `event:ping\ndata:${JSON.stringify(SECOND)}\n\n`],
      ['an unnamed event', `data:${JSON.stringify(SECOND)}\n\n`],
      ['data that is not JSON', 'event:notification\ndata:{not json\n\n'],
      ['data that is not a notification', `event:notification\ndata:${JSON.stringify({ ...SECOND, createdAt: 5 })}\n\n`],
    ])('drops %s, and keeps reading', async (_name, dropped) => {
      const stream = controllableStream();
      const { container } = await open(json(200, []), stream.response);
      await stream.send(dropped);
      expect(entries(container)).toEqual([]);
      await stream.send(LIVE_EVENT);
      expect(titles(container), 'REACHED: the stream is still read').toEqual([ARRIVED_TITLE]);
    });
  });

  describe('AC4 the stream carries the token in a header, never the URL (D2; R59)', () => {
    it('opens the relative stream path with Authorization: Bearer and Accept: text/event-stream', async () => {
      const stream = controllableStream();
      await open(json(200, []), stream.response);
      const opens = calls('/notifications/stream');
      expect(opens).toHaveLength(1);
      const [input, init] = opens[0]!;
      expect(input).toBe('/notifications/stream');
      const headers = new Headers(init?.headers);
      expect(headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
      expect(headers.get('Accept')).toBe('text/event-stream');
      expect(urlOf(input)).not.toContain(TOKEN);
      expect(urlOf(input)).not.toMatch(/[?#]/);
    });

    it('with no token held, opens nothing', async () => {
      clearAccessToken();
      expect(await openNotificationStream(() => undefined, new AbortController().signal), 'T124 D1').toBe('unauthorized');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    // Each body is a VALID event (built), so "delivers nothing" means the response was never read, not that it was
    // read and held nothing (Phase 7: an empty body could not tell the two apart).
    it.each<[string, Response, string]>([
      ['a 401', new Response(LIVE_EVENT, { status: 401, headers: { 'content-type': 'text/event-stream' } }), 'unauthorized'],
      ['a 503', new Response(LIVE_EVENT, { status: 503, headers: { 'content-type': 'text/event-stream' } }), 'dropped'],
    ])('on %s, reads nothing from the body and ends', async (_name, response, end) => {
      retainAccessToken(TOKEN);
      mockFetch.mockImplementation(async () => response);
      const delivered: InAppNotification[] = [];
      expect(await openNotificationStream((item) => delivered.push(item), new AbortController().signal), 'T124 D1').toBe(end);
      expect(mockFetch, 'REACHED: it was opened').toHaveBeenCalledTimes(1);
      expect(delivered).toEqual([]);
    });
  });

  describe('AC5 leaving the screen closes the stream (D4)', () => {
    it('navigating away aborts the request, and a late event renders nothing', async () => {
      const stream = controllableStream();
      const { container, router } = await open(json(200, []), stream.response);
      const signal = calls('/notifications/stream')[0]![1]?.signal;
      expect(signal?.aborted, 'REACHED: open while the screen is').toBe(false);
      await act(async () => {
        await router.navigate(`/${HOME_PATH}`);
      });
      await settle();
      expect(signal?.aborted).toBe(true);
      await stream.send(LIVE_EVENT).catch(() => undefined);
      expect(container.textContent).not.toContain(ARRIVED_TITLE);
    });
  });

  describe('AC6 the transport exception is exactly one file (D3)', () => {
    const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
    async function productionFiles(dir: string): Promise<string[]> {
      const out: string[] = [];
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...(await productionFiles(full)));
        else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
      }
      return out;
    }

    it('only notificationStream.ts calls fetch, and no production file names EventSource or WebSocket', async () => {
      const files = await productionFiles(srcDir);
      expect(files.length, 'REACHED: the tree was read').toBeGreaterThan(50);
      const fetching: string[] = [];
      const transports: string[] = [];
      for (const file of files) {
        const source = strip(await readFile(file, 'utf8'));
        if (/(?<![\w.])fetch\s*\(/.test(source)) fetching.push(file.slice(srcDir.length + 1));
        if (/\b(EventSource|WebSocket)\b/.test(source)) transports.push(file.slice(srcDir.length + 1));
      }
      expect(fetching).toEqual(['features/notifications/notificationStream.ts']);
      expect(transports).toEqual([]);
    });
  });

  describe('AC7 record', () => {
    it('records T123 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/123\. \*\*Notification arrives in list\.\*\* An arriving notification appears in the list\. Verifies `notificationArrivesInList`/);
    });
  });
});
