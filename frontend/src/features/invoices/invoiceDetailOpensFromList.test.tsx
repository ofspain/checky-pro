/**
 * T103 - R31: **selecting a list row opens its detail view.** (`tasks.md:198`)
 *
 * Each row of T98's list holds a "View invoice" link (`TextLink`, a native `<a href>`) to `/app/invoices/<its id>`,
 * built from `INVOICE_DETAIL_PATH`. Only an id the detail screen would accept becomes a path: `isInvoiceId`, shared by
 * both screens. A row with any other id keeps its fields and gets no link, because `../admin` built into a path
 * resolves to `/admin` (measured, Phase 0). Frozen D1-D7 (`04-human-approval.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH, INVOICES_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { isInvoiceId } from './invoiceId';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: '192325f3-07c7-4b6f-8dc3-37ebce15648e', ...claims })}.signature`;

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

let mounted: { root: Root; container: HTMLElement; router: ReturnType<typeof createMemoryRouter> } | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [path] });
  const root = createRoot(container);
  mounted = { root, container, router };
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

const pathnameOf = (request: Request) => new URL(request.url, 'http://localhost').pathname;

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

const JSON_HEADERS = { 'content-type': 'application/json' };
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: JSON_HEADERS });

/**
 * VERBATIM from the local stack (2026-12-19, Phase 0 §4): two invoices, newest first, one without a reference. Each
 * detail read returned its list item, byte for byte; each payments read returned `[]`.
 */
const NEWER = {
  invoiceUuid: '56a4e01a-b7b4-453b-a557-fd2c998439e8',
  merchantAccountUuid: '192325f3-07c7-4b6f-8dc3-37ebce15648e',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '2000000',
  payToAddress: '0xC764dF74617b68B55655d2B87C7330D83d178614',
  reference: null,
  state: 'OPEN',
  expiresAt: '2026-12-19T12:21:03.700422Z',
  createdAt: '2026-12-19T11:21:03.746292Z',
  updatedAt: '2026-12-19T11:21:03.746292Z',
};
const OLDER = {
  invoiceUuid: 'b7963fcb-5ab5-45a9-8281-21fd446acab5',
  merchantAccountUuid: '192325f3-07c7-4b6f-8dc3-37ebce15648e',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xC5dD26f0a2184DaDc98a86B14555eBd6Ec0BC8f8',
  reference: 't103-first',
  state: 'OPEN',
  expiresAt: '2026-12-19T12:21:02.550314Z',
  createdAt: '2026-12-19T11:21:03.506183Z',
  updatedAt: '2026-12-19T11:21:03.506183Z',
};
const LIVE_LIST = [NEWER, OLDER];

type Body = Record<string, unknown>;
const INVOICES = '/api/v1/invoices';
const LIST_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;
const DETAIL_HREF = (id: string) => `${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', id)}`;
const VIEW = en.invoices.viewLabel;

/** The list, and each live invoice's two detail reads; anything else is a test failure, not a silent 404. */
function serve(items: unknown[]): void {
  const details = new Map(LIVE_LIST.map((invoice) => [invoice.invoiceUuid, invoice]));
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = pathnameOf(request);
    if (request.method === 'GET' && path === INVOICES) return ok(items);
    for (const [id, invoice] of details) {
      if (request.method === 'GET' && path === `${INVOICES}/${id}`) return ok(invoice);
      if (request.method === 'GET' && path === `${INVOICES}/${id}/payments`) return ok([]);
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

async function list(items: unknown[] = LIVE_LIST): Promise<HTMLElement> {
  serve(items);
  retainAccessToken(jwt({ roles: ['MERCHANT'] }));
  return arrive(LIST_ROUTE);
}

const listElement = (container: HTMLElement) => {
  const element = container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
  expect(element, 'the invoice list rendered').not.toBeNull();
  return element!;
};
const rows = (container: HTMLElement) => [...listElement(container).querySelectorAll(':scope > li')];
/** One row's fields as label → value. */
const fieldsOf = (row: Element) => {
  const dts = [...row.querySelectorAll('dt')].map((dt) => dt.textContent ?? '');
  const dds = [...row.querySelectorAll('dd')].map((dd) => dd.textContent ?? '');
  return Object.fromEntries(dts.map((label, k) => [label, dds[k]]));
};
const linksIn = (element: Element) => [...element.querySelectorAll('a')];
const region = (container: HTMLElement) => {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'the screen has exactly one live region').toHaveLength(1);
  return all[0]!;
};
const requestedPaths = () => mockFetch.mock.calls.map((call) => pathnameOf(call[0] as Request));

/** Focus, then activate: jsdom moves no focus on click, and turns no Enter into one (04 §1, 2.7). */
async function select(link: HTMLAnchorElement): Promise<void> {
  await act(async () => {
    link.focus();
  });
  expect(document.activeElement, 'the link takes focus, so Enter reaches it in a browser').toBe(link);
  await act(async () => {
    link.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

const ROW_LABELS = [
  en.invoices.referenceLabel, en.invoices.stateLabel, en.invoices.amountLabel, en.invoices.tokenLabel,
  en.invoices.chainLabel, en.invoices.createdLabel,
];

describe('invoiceDetailOpensFromList', () => {
  describe('AC1 each row links to its own detail', () => {
    it('each live row holds one View invoice link to /app/invoices/<its id>, in the server order', async () => {
      expect(VIEW).toBe('View invoice');
      const container = await list();
      const all = rows(container);
      expect(all).toHaveLength(2);
      expect(all.map((row) => linksIn(row).map((a) => [a.textContent, a.getAttribute('href')]))).toEqual([
        [[VIEW, `/app/invoices/${NEWER.invoiceUuid}`]],
        [[VIEW, `/app/invoices/${OLDER.invoiceUuid}`]],
      ]);
      expect(DETAIL_HREF(NEWER.invoiceUuid)).toBe(`/app/invoices/${NEWER.invoiceUuid}`);
    });

    it("the link sits in the same list item as its row's reference, state and amount (WCAG 2.4.4 context)", async () => {
      const container = await list();
      for (const [row, invoice, reference, amount] of [
        [rows(container)[0]!, NEWER, en.invoices.referenceNone, '2'],
        [rows(container)[1]!, OLDER, 't103-first', '1'],
      ] as const) {
        const [link] = linksIn(row);
        expect(link!.closest('li')).toBe(row);
        expect(link!.getAttribute('href')).toBe(DETAIL_HREF(invoice.invoiceUuid));
        expect(fieldsOf(row)[en.invoices.referenceLabel]).toBe(reference);
        expect(fieldsOf(row)[en.invoices.stateLabel]).toBe(en.invoices.stateOpen);
        expect(fieldsOf(row)[en.invoices.amountLabel]).toBe(amount);
        expect(link!.closest('dl'), 'the link is beside the fields, not one of them').toBeNull();
      }
    });

    it('each link is a native, focusable <a href>: no role, no tabindex, no handler standing in for it', async () => {
      const container = await list();
      const links = linksIn(listElement(container));
      expect(links).toHaveLength(2);
      for (const link of links) {
        expect(link.tagName).toBe('A');
        expect(link.hasAttribute('href')).toBe(true);
        expect(link.hasAttribute('role')).toBe(false);
        expect(link.hasAttribute('tabindex')).toBe(false);
        expect(link.tabIndex).toBe(0);
      }
    });
  });

  describe('AC2 selecting a link opens that invoice', () => {
    it.each([
      ['the newer, unreferenced', NEWER, en.invoices.referenceNone, '2'],
      ['the older, referenced', OLDER, 't103-first', '1'],
    ] as const)('%s row opens its own detail, focused, reading that id only', async (_name, invoice, reference, amount) => {
      const container = await list();
      const index = invoice === NEWER ? 0 : 1;
      const link = linksIn(rows(container)[index]!)[0] as HTMLAnchorElement;
      await select(link);
      expect(mounted!.router.state.location.pathname).toBe(DETAIL_HREF(invoice.invoiceUuid));
      const heading = container.querySelector('h1');
      expect(heading?.textContent).toBe(en.invoice.heading);
      expect(document.activeElement, 'the detail heading takes focus').toBe(heading);
      const dl = container.querySelector('dl')!;
      expect(fieldsOf(dl)[en.invoices.referenceLabel]).toBe(reference);
      expect(fieldsOf(dl)[en.invoices.amountLabel]).toBe(amount);
      expect(fieldsOf(dl)[en.invoice.payToLabel]).toBe(invoice.payToAddress);
      expect(requestedPaths()).toEqual([
        INVOICES, `${INVOICES}/${invoice.invoiceUuid}`, `${INVOICES}/${invoice.invoiceUuid}/payments`,
      ]);
      expect(container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`), 'the list is gone').toBeNull();
    });

    it('an upper-case UUID is linked as sent (the server answers it, T100 Phase 0)', async () => {
      const upper = NEWER.invoiceUuid.toUpperCase();
      const container = await list([{ ...NEWER, invoiceUuid: upper }]);
      expect(linksIn(rows(container)[0]!).map((a) => a.getAttribute('href'))).toEqual([DETAIL_HREF(upper)]);
    });
  });

  describe('AC3 no link leaves the invoices area', () => {
    it.each([
      ['padded before', ` ${OLDER.invoiceUuid}`],
      ['padded after', `${OLDER.invoiceUuid} `],
      ['a group missing', 'b7963fcb-5ab5-45a9-8281'],
      ['one character extra', `${OLDER.invoiceUuid}0`],
      ['a path out of the area', '../admin'],
      ['empty', ''],
    ])('an id %s: the row shows, with no link; the valid row beside it keeps its link', async (_name, id) => {
      const container = await list([NEWER, { ...OLDER, invoiceUuid: id }]);
      expect(region(container).textContent, 'the read did not fail').toBe('');
      const [good, bad] = rows(container);
      expect(fieldsOf(bad!)[en.invoices.referenceLabel], 'the bad row still shows').toBe('t103-first');
      expect(linksIn(bad!)).toEqual([]);
      expect(linksIn(good!).map((a) => a.getAttribute('href'))).toEqual([DETAIL_HREF(NEWER.invoiceUuid)]);
      for (const a of linksIn(listElement(container))) {
        expect(a.getAttribute('href')).toMatch(/^\/app\/invoices\/[0-9a-f-]{36}$/i);
      }
    });

    it('the shared check takes exactly what the detail screen takes', () => {
      expect(isInvoiceId(OLDER.invoiceUuid)).toBe(true);
      expect(isInvoiceId(OLDER.invoiceUuid.toUpperCase())).toBe(true);
      for (const bad of [` ${OLDER.invoiceUuid}`, `${OLDER.invoiceUuid} `, `${OLDER.invoiceUuid}\n`, 'b7963fcb-5ab5-45a9-8281',
        `${OLDER.invoiceUuid}0`, '../admin', '', 'b7963fcb5ab545a9828121fd446acab5']) {
        expect(isInvoiceId(bad), JSON.stringify(bad)).toBe(false);
      }
    });

    it('both screens import the one check, and neither keeps a copy', async () => {
      for (const name of ['InvoicesScreen.tsx', 'InvoiceDetailScreen.tsx']) {
        const source = await readFile(join(srcDir, 'features', 'invoices', name), 'utf8');
        expect(source, name).toContain("import { isInvoiceId } from './invoiceId';");
        expect(source, name).not.toContain('isValidUuid');
      }
    });
  });

  describe('AC4 the rest of each row is unchanged', () => {
    it("each row's fields keep T98's labels and order, and the link comes after them", async () => {
      const container = await list();
      for (const row of rows(container)) {
        expect(Object.keys(fieldsOf(row))).toEqual(ROW_LABELS);
        const children = [...row.children];
        expect(children.map((child) => child.tagName)).toEqual(['DL', 'A']);
      }
    });
  });

  describe('AC5 copy and record', () => {
    it('no key name leaks on the list', async () => {
      const container = await list();
      expect(container.textContent).not.toMatch(/invoices?\.|shell\./);
    });

    it('records T103 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/103\. \*\*Invoice detail from list\.\*\* Selecting a list row opens its detail view\. Verifies `invoiceDetailOpensFromList`/);
    });
  });
});
