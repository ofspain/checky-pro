/**
 * T129 - R36: **an export request carries only the merchant's scope.** (`tasks.md:239`)
 *
 * The request names nobody: a range, a format and the tab's bearer, by which the server scopes it. The rows carry no
 * merchant id, so there is nothing to check in the answer (T128's check has no counterpart here). The file is the
 * server's CSV, saved unchanged. Frozen D1-D8 (`04-frozen-task-brief.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICES_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const INVOICES_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ roles: ['MERCHANT'], ...claims })}.signature`;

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
  await Promise.resolve();
  await Promise.resolve();
});

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [path] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  for (let i = 0; i < 10; i += 1) await settle();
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

function pathnameOf(request: Request): string {
  return new URL(request.url, 'http://localhost').pathname;
}

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(async () => {
  await unmount();
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const EXPORT = '/api/v1/exports/transactions';
const A = '5a9d1eca-1709-431e-b862-c216d2c01304';
const B = '192325f3-07c7-4b6f-8dc3-37ebce15648e';
const E = en.export;
const HEADER = 'invoiceUuid,paymentUuid,receiptUuid,chain,txHash,tokenContractAddress,tokenDecimals,amount,payToAddress,'
  + 'finalizedAt,attestedAt,receiptUri\n';

const csv = (body: BodyInit = HEADER, type: string | null = 'text/csv') => {
  const response = new Response(body, { status: 200 });
  if (type === null) response.headers.delete('content-type');
  else response.headers.set('content-type', type);
  return response;
};

/** What happened to the file, in order. jsdom has no object URLs, so both ends are supplied here. */
type Saved = { file: Blob; href: string; name: string };
let steps: string[];
let saves: Saved[];
let clickThrows: boolean;

beforeEach(() => {
  steps = [];
  saves = [];
  clickThrows = false;
  let file: Blob | undefined;
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      file = blob;
      steps.push('create');
      return 'blob:made-here';
    },
    revokeObjectURL: (url: string) => {
      steps.push(`revoke ${url}`);
    },
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
    steps.push(this.isConnected ? 'click' : 'click, detached');
    if (clickThrows) throw new Error('blocked');
    saves.push({ file: file!, href: this.href, name: this.download });
  });
});

afterEach(() => {
  delete (URL as { createObjectURL?: unknown }).createObjectURL;
  delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
});

/** The list is empty and answered apart; every export answer comes from `replies`, in order. */
function answers(...replies: Array<Response | Promise<Response>>): void {
  const queue = [...replies];
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const key = `${request.method} ${pathnameOf(request)}`;
    if (key === 'GET /api/v1/invoices') return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
    const next = key === `GET ${EXPORT}` ? queue.shift() : undefined;
    if (!next) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return next;
  });
}

function held() {
  let release!: (response: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

const exportsAsked = () => mockFetch.mock.calls.map((call) => call[0] as Request).filter((r) => pathnameOf(r) === EXPORT);

async function arriveAs(sub: string, ...replies: Array<Response | Promise<Response>>): Promise<HTMLElement> {
  answers(...replies);
  retainAccessToken(jwt({ sub, email: 'merchant@example.test' }));
  return arrive(INVOICES_ROUTE);
}

const form = (container: HTMLElement) => {
  const found = [...container.querySelectorAll('form')].filter((each) => each.textContent?.includes(E.submit));
  expect(found, 'one export form').toHaveLength(1);
  return found[0]!;
};
const field = (container: HTMLElement, label: string) => {
  const found = [...form(container).querySelectorAll('label')].find((each) => each.textContent === label);
  expect(found, `the field "${label}"`).toBeDefined();
  return container.querySelector<HTMLInputElement>(`[id="${found!.htmlFor}"]`)!;
};
const from = (container: HTMLElement) => field(container, E.fromLabel);
const to = (container: HTMLElement) => field(container, E.toLabel);
const button = (container: HTMLElement) => form(container).querySelector('button')!;
const line = (container: HTMLElement) => {
  const regions = container.querySelectorAll('[role="status"]');
  expect(regions, 'the screen has exactly one live region').toHaveLength(1);
  return regions[0]!.textContent;
};
/** The empty list's own line shares the region. */
const said = (container: HTMLElement) => line(container)!.replace(en.invoices.empty, '');

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const settled = async () => {
  for (let i = 0; i < 10; i += 1) await settle();
};
/** Focus, then activate: jsdom's `.click()` moves no focus, so a focus claim after it would pass vacuously. */
async function submit(container: HTMLElement, first = '2026-12-01', last = '2026-12-21'): Promise<void> {
  await type(from(container), first);
  await type(to(container), last);
  await act(async () => {
    button(container).focus();
    button(container).click();
  });
  await settled();
}

const describedBy = (container: HTMLElement, input: HTMLInputElement) => {
  const id = input.getAttribute('aria-describedby');
  return id && container.querySelector(`[id="${id}"]`)?.textContent;
};

describe('exportRequestScopedToMerchant', () => {
  describe('AC1 the request names nobody', () => {
    it("is one GET with the range, the format and the tab's bearer, and nothing else", async () => {
      const container = await arriveAs(A, csv());
      await submit(container);
      expect(exportsAsked()).toHaveLength(1);
      const [request] = exportsAsked();
      const url = new URL(request!.url);
      expect(url.origin).toBe(window.location.origin);
      expect([...url.searchParams]).toEqual([
        ['from', '2026-12-01T00:00:00Z'], ['to', '2026-12-21T23:59:59.999999Z'], ['format', 'csv'],
      ]);
      expect(request!.headers.get('authorization')).toBe(`Bearer ${jwt({ sub: A, email: 'merchant@example.test' })}`);
      expect(await request!.text()).toBe('');
    });

    it('is the same address whoever asks: only the bearer differs', async () => {
      const urls: string[] = [];
      for (const sub of [A, B]) {
        const container = await arriveAs(sub, csv());
        await submit(container);
        const [request] = exportsAsked();
        urls.push(request!.url);
        expect(request!.headers.get('authorization')).toBe(`Bearer ${jwt({ sub, email: 'merchant@example.test' })}`);
        await unmount();
        mockFetch.mockClear();
      }
      expect(urls[0]).toBe(urls[1]);
    });

    it('is sent once however often it is pressed while it is out, and again when asked again', async () => {
      const first = held();
      const container = await arriveAs(A, first.promise, csv());
      await submit(container);
      await submit(container);
      expect(exportsAsked()).toHaveLength(1);
      first.release(csv());
      await settled();
      await submit(container);
      expect(exportsAsked()).toHaveLength(2);
      expect(saves).toHaveLength(2);
    });
  });

  describe('AC2 the range is checked on the form', () => {
    it.each(['', '2026-02-30', '2025-02-29', '2026-13-01', '2026-00-10', '2026-2-1', '21/12/2026', '2026-12-21T00:00'])(
      '%j is no day, in either field: marked, focused, nothing asked', async (bad) => {
        const container = await arriveAs(A);
        for (const [first, last, input, other] of [
          [bad, '2026-12-21', from, to], ['2026-12-01', bad, to, from],
        ] as const) {
          await submit(container, first, last);
          expect(input(container).getAttribute('aria-invalid')).toBe('true');
          expect(describedBy(container, input(container))).toBe(E.dayInvalid);
          expect(document.activeElement).toBe(input(container));
          expect(other(container).hasAttribute('aria-invalid')).toBe(false);
        }
        expect(exportsAsked()).toEqual([]);
      },
    );

    it('both wrong: both marked, the first focused', async () => {
      const container = await arriveAs(A);
      await submit(container, 'x', 'y');
      expect([from(container), to(container)].map((input) => describedBy(container, input))).toEqual([E.dayInvalid, E.dayInvalid]);
      expect(document.activeElement).toBe(from(container));
      expect(exportsAsked()).toEqual([]);
    });

    it('from after to: the second is marked with its own words', async () => {
      const container = await arriveAs(A);
      await submit(container, '2026-12-02', '2026-12-01');
      expect(describedBy(container, to(container))).toBe(E.orderInvalid);
      expect(from(container).hasAttribute('aria-invalid')).toBe(false);
      expect(document.activeElement).toBe(to(container));
      expect(exportsAsked()).toEqual([]);
    });

    it('one day, a leap day and padding are accepted, and a refusal is cleared', async () => {
      const container = await arriveAs(A, csv());
      await submit(container, 'x', '2024-02-29');
      expect(from(container).getAttribute('aria-invalid'), 'REACHED: refused first').toBe('true');
      await submit(container, ' 2024-02-29 ', ' 2024-02-29');
      expect(from(container).hasAttribute('aria-invalid')).toBe(false);
      const url = new URL(exportsAsked()[0]!.url);
      expect([url.searchParams.get('from'), url.searchParams.get('to')])
        .toEqual(['2024-02-29T00:00:00Z', '2024-02-29T23:59:59.999999Z']);
      expect(saves[0]!.name).toBe('transactions_2024-02-29_2024-02-29.csv');
    });
  });

  describe("AC3 the file is the server's", () => {
    it('byte for byte, named by its range; the object URL is revoked after the save, and no link is left', async () => {
      // A BOM, a CRLF and a byte that is not UTF-8: any decoding on the way would change them.
      const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x2c, 0x62, 0x0d, 0x0a, 0xff, 0x0a]);
      const container = await arriveAs(A, csv(bytes, 'text/csv;charset=UTF-8'));
      await submit(container);
      expect(steps).toEqual(['create', 'click', 'revoke blob:made-here']);
      expect(saves).toHaveLength(1);
      expect([saves[0]!.href, saves[0]!.name]).toEqual(['blob:made-here', 'transactions_2026-12-01_2026-12-21.csv']);
      expect([...new Uint8Array(await saves[0]!.file.arrayBuffer())]).toEqual([...bytes]);
      expect(document.querySelector('a[download]')).toBeNull();
    });

    it('a save the browser refuses: failed, and the object URL is still revoked', async () => {
      const container = await arriveAs(A, csv());
      clickThrows = true;
      await submit(container);
      expect(steps).toEqual(['create', 'click', 'revoke blob:made-here']);
      expect(said(container)).toBe(E.failed);
    });

    it('the form says the amounts are base units, and which column scales them', async () => {
      const container = await arriveAs(A);
      expect(form(container).textContent).toContain(E.note);
      expect(E.note).toMatch(/whole token base units; the tokenDecimals column/);
    });
  });

  describe('AC4 the outcome', () => {
    it('preparing, with the button busy; then saved', async () => {
      const read = held();
      const container = await arriveAs(A, read.promise);
      expect(said(container)).toBe('');
      await submit(container);
      expect(said(container)).toBe(E.preparing);
      expect(button(container).getAttribute('aria-busy')).toBe('true');
      read.release(csv());
      await settled();
      expect(said(container)).toBe(E.saved);
      expect(button(container).hasAttribute('aria-busy')).toBe(false);
    });

    it.each<[string, () => Response | Promise<Response>]>([
      ['400', () => csvWithStatus(400)], ['403', () => csvWithStatus(403)], ['500', () => csvWithStatus(500)],
      ['201', () => csvWithStatus(201)],
      ['a 200 of JSON', () => csv('[]', 'application/json')], ['a 200 of HTML', () => csv('<p>', 'text/html')],
      ['a 200 with no type', () => csv('a', null)], ['a 200 of another type', () => csv('a', 'text/csv-schema')],
      ['no answer', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('%s: failed, nothing saved, and it can be asked again', async (_name, reply) => {
      const container = await arriveAs(A);
      const failing = reply();
      // Made before anything awaits it, so it must not count as unhandled meanwhile.
      if (failing instanceof Promise) failing.catch(() => {});
      answers(failing, csv());
      await submit(container);
      expect(exportsAsked(), 'REACHED: it was asked for').toHaveLength(1);
      expect(said(container)).toBe(E.failed);
      expect(steps).toEqual([]);
      await submit(container);
      expect(said(container)).toBe(E.saved);
    });

    it('a refused range takes the last outcome away', async () => {
      const container = await arriveAs(A, csv());
      await submit(container);
      expect(said(container), 'REACHED: saved').toBe(E.saved);
      await submit(container, 'x');
      expect(said(container)).toBe('');
    });

    it('401: the session boundary takes the screen, and nothing is saved', async () => {
      const container = await arriveAs(A, new Response(null, { status: 401 }));
      await submit(container);
      expect(exportsAsked()).toHaveLength(1);
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(steps).toEqual([]);
    });

    it("another merchant's token in the tab when the file arrives: nothing saved", async () => {
      const read = held();
      const container = await arriveAs(A, read.promise);
      await submit(container);
      expect(said(container), 'REACHED: the export is out').toBe(E.preparing);
      retainAccessToken(jwt({ sub: B }));
      read.release(csv());
      await settled();
      expect(steps).toEqual([]);
      expect(said(container)).toBe(E.failed);
    });

    it('the screen left before the file arrives: nothing saved', async () => {
      const read = held();
      const container = await arriveAs(A, read.promise);
      await submit(container);
      expect(said(container), 'REACHED: the export is out').toBe(E.preparing);
      await unmount();
      read.release(csv());
      await settled();
      expect(steps).toEqual([]);
    });

    it('the export out leaves the create form free', async () => {
      const container = await arriveAs(A, held().promise);
      await submit(container);
      expect(button(container).getAttribute('aria-busy'), 'REACHED: the export is busy').toBe('true');
      const create = [...container.querySelectorAll('button')].find((each) => each.textContent === en.invoiceCreate.submit)!;
      expect(create.hasAttribute('aria-busy')).toBe(false);
      expect(create.disabled).toBe(false);
    });
  });

  it('AC5 records T129 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/129\. \*\*Export is merchant-scoped\.\*\*[^\n]*Verifies `exportRequestScopedToMerchant`/);
  });
});

function csvWithStatus(status: number): Response {
  return new Response(HEADER, { status, headers: { 'content-type': 'text/csv' } });
}
