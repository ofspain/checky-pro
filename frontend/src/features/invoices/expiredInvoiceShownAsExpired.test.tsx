/**
 * T102 - R31: **an EXPIRED invoice shows as expired, not as open.** (`tasks.md:197`)
 *
 * The list and the detail screen read the state from the server's body only, never from the client's clock: an OPEN
 * invoice past its `expiresAt` is still Open (payment-service R5 keeps it OPEN while a payment may be in flight), and
 * an EXPIRED one reads Expired whatever the clock says. An EXPIRED invoice's address is no longer watched
 * (payment-service design.md:27; measured: 2.0 paid to it and finalized, nothing recorded), so its detail screen
 * shows no "Pay to". Every other state keeps the address. Frozen D1-D6 (`04-human-approval.md`).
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: '34a28e24-0d1b-4732-b2ff-e84655ec181b', ...claims })}.signature`;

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
const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);

/**
 * VERBATIM from the local stack (2026-12-17, Phase 0): an invoice for 2.0 at 6 decimals. Its `expires_at` was moved a
 * minute into the past in the local database, and the 11:05:00 sweep moved it to EXPIRED. That is why `expiresAt`
 * precedes `createdAt`; nothing compares them. Its payments read is `[]`, and stayed `[]` after 2.0 was paid to the
 * address and finalized.
 */
const ID = 'b354515b-41ea-4293-bb20-7e5fa8403c76';
const PAY_TO_ADDRESS = '0xd988B5639C93A406f14dDB6cb58376CB9419bCad';
const LIVE_EXPIRED = {
  invoiceUuid: ID,
  merchantAccountUuid: '34a28e24-0d1b-4732-b2ff-e84655ec181b',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '2000000',
  payToAddress: PAY_TO_ADDRESS,
  reference: 't102-expiry',
  state: 'EXPIRED',
  expiresAt: '2026-12-17T11:00:18.361886Z',
  createdAt: '2026-12-17T11:01:07.107966Z',
  updatedAt: '2026-12-17T11:05:00.179126Z',
};
const LIVE_PAYMENTS: unknown[] = [];

type Body = Record<string, unknown>;
const invoiceWith = (overrides: Body = {}): Body => ({ ...LIVE_EXPIRED, ...overrides });

const INVOICES = '/api/v1/invoices';
const INVOICE_PATH = (id: string) => `${INVOICES}/${id}`;
const PAYMENTS_PATH = (id: string) => `${INVOICES}/${id}/payments`;
const DETAIL_ROUTE = (id: string) => `${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', id)}`;
const LIST_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;

type Reply = () => Promise<Response>;
/** Answers `METHOD path` from `handlers`; anything else is a test failure, not a silent 404. */
function serve(handlers: Record<string, Reply>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const handler = handlers[`${request.method} ${pathnameOf(request)}`];
    if (!handler) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return handler();
  });
}

async function open(
  invoice: Body = LIVE_EXPIRED,
  payments: Reply = async () => ok(LIVE_PAYMENTS),
): Promise<HTMLElement> {
  serve({ [`GET ${INVOICE_PATH(ID)}`]: async () => ok(invoice), [`GET ${PAYMENTS_PATH(ID)}`]: payments });
  retainAccessToken(jwt({ roles: ['MERCHANT'] }));
  return arrive(DETAIL_ROUTE(ID));
}

async function list(items: Body[]): Promise<HTMLElement> {
  serve({ [`GET ${INVOICES}`]: async () => ok(items) });
  retainAccessToken(jwt({ roles: ['MERCHANT'] }));
  return arrive(LIST_ROUTE);
}

/** The detail screen's fields as label → value, in order; null when none are shown. */
const fields = (container: HTMLElement): Array<[string, string]> | null => {
  const lists = container.querySelectorAll('dl');
  if (lists.length === 0) return null;
  expect(lists, 'the invoice screen shows one field list').toHaveLength(1);
  const dts = [...lists[0]!.querySelectorAll('dt')].map((dt) => dt.textContent ?? '');
  const dds = [...lists[0]!.querySelectorAll('dd')].map((dd) => dd.textContent ?? '');
  expect(dds, 'every label has its value').toHaveLength(dts.length);
  return dts.map((label, k) => [label, dds[k]!]);
};
const valueOf = (container: HTMLElement, label: string) =>
  (fields(container) ?? []).find(([name]) => name === label)?.[1];
const labels = (container: HTMLElement) => (fields(container) ?? []).map(([label]) => label);
const region = (container: HTMLElement) => {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'the screen has exactly one live region').toHaveLength(1);
  return all[0]!;
};

/** The list's entries as label → value, as T98's suite reads them. */
const entries = (container: HTMLElement) => {
  const listElement = container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
  expect(listElement, 'the invoice list rendered').not.toBeNull();
  return [...listElement!.querySelectorAll('li')].map((li) => {
    const dts = [...li.querySelectorAll('dt')].map((dt) => dt.textContent ?? '');
    const dds = [...li.querySelectorAll('dd')].map((dd) => dd.textContent ?? '');
    return Object.fromEntries(dts.map((label, k) => [label, dds[k]]));
  });
};

const STATE = en.invoices.stateLabel;
const PAY_TO = en.invoice.payToLabel;
const EXPIRED_WORD = en.invoices.stateExpired;
const OPEN_WORD = en.invoices.stateOpen;
/** The live body's own expiry, and a clock a year either side of it. */
const EXPIRES_MS = Date.parse(LIVE_EXPIRED.expiresAt);
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const BEFORE = new Date(EXPIRES_MS - YEAR_MS);
const AFTER = new Date(EXPIRES_MS + YEAR_MS);

async function at(clock: Date, render: () => Promise<HTMLElement>): Promise<HTMLElement> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(clock);
  expect(Date.now(), 'the clock is the one set').toBe(clock.getTime());
  return render();
}

/** Comments out, so a scan matches what the code does, not what a comment says. */
const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const CLOCK_READ = /\bDate\.now\b|\bnew Date\b|\bperformance\.now\b/;

describe('expiredInvoiceShownAsExpired', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('AC1 an EXPIRED invoice reads Expired, never Open', () => {
    it('the live EXPIRED invoice on its detail screen reads Expired, and Open appears nowhere', async () => {
      expect(EXPIRED_WORD).toBe('Expired');
      const container = await open();
      expect(valueOf(container, STATE)).toBe('Expired');
      expect(valueOf(container, en.invoices.referenceLabel), 'the live body rendered').toBe('t102-expiry');
      expect(container.textContent).not.toContain(OPEN_WORD);
      expect(container.textContent).not.toContain('EXPIRED');
      expect(region(container).textContent, 'an empty payments read is not a failure').toBe('');
    });

    it('the live EXPIRED invoice in the list reads Expired, and Open appears nowhere', async () => {
      const container = await list([LIVE_EXPIRED]);
      const rows = entries(container);
      expect(rows).toHaveLength(1);
      expect(rows[0]![STATE]).toBe('Expired');
      expect(rows[0]![en.invoices.referenceLabel], 'the live body rendered').toBe('t102-expiry');
      expect(container.textContent).not.toContain(OPEN_WORD);
    });

    it('in the list beside an OPEN invoice, each reads its own state', async () => {
      const container = await list([LIVE_EXPIRED, { ...LIVE_EXPIRED, invoiceUuid: '00000000-0000-4000-8000-000000000001', state: 'OPEN', reference: 'still open' }]);
      expect(entries(container).map((row) => [row[en.invoices.referenceLabel], row[STATE]])).toEqual([
        ['t102-expiry', 'Expired'], ['still open', 'Open'],
      ]);
    });
  });

  describe("AC2 the state is the server's, never the clock's", () => {
    it('an OPEN invoice a year past its expiresAt still reads Open, and keeps Pay to (R5: a payment may be in flight)', async () => {
      const container = await at(AFTER, () => open(invoiceWith({ state: 'OPEN' })));
      expect(valueOf(container, STATE)).toBe('Open');
      expect(valueOf(container, PAY_TO)).toBe(PAY_TO_ADDRESS);
      expect(container.textContent).not.toContain(EXPIRED_WORD);
    });

    it('an OPEN invoice a year past its expiresAt reads Open in the list too', async () => {
      const container = await at(AFTER, () => list([invoiceWith({ state: 'OPEN' })]));
      expect(entries(container)[0]![STATE]).toBe('Open');
      expect(container.textContent).not.toContain(EXPIRED_WORD);
    });

    it('an EXPIRED invoice a year before its expiresAt still reads Expired, with no Pay to', async () => {
      const container = await at(BEFORE, () => open());
      expect(valueOf(container, STATE)).toBe('Expired');
      expect(labels(container)).not.toContain(PAY_TO);
      expect(container.textContent).not.toContain(OPEN_WORD);
    });

    it('an EXPIRED invoice a year before its expiresAt reads Expired in the list too', async () => {
      const container = await at(BEFORE, () => list([LIVE_EXPIRED]));
      expect(entries(container)[0]![STATE]).toBe('Expired');
    });

    it('the live EXPIRED detail screen is the same under a clock a year before and a year after', async () => {
      const before = fields(await at(BEFORE, () => open()));
      await unmount();
      const after = fields(await at(AFTER, () => open()));
      expect(before, 'the screen rendered').not.toBeNull();
      expect(after).toEqual(before);
    });

    it('neither screen reads the clock: no Date.now, new Date or performance.now outside comments', async () => {
      expect(CLOCK_READ.test(stripComments('const t = Date.now();')), 'sentinel: a clock read is found').toBe(true);
      expect(CLOCK_READ.test(stripComments('const t = new Date();')), 'sentinel: a clock read is found').toBe(true);
      expect(CLOCK_READ.test(stripComments('// Date.now() in a comment')), 'sentinel: a comment is not code').toBe(false);
      for (const name of ['InvoicesScreen.tsx', 'InvoiceDetailScreen.tsx']) {
        const source = await readFile(join(srcDir, 'features', 'invoices', name), 'utf8');
        expect(source.length, `${name} was read`).toBeGreaterThan(1000);
        expect(stripComments(source), name).not.toMatch(CLOCK_READ);
      }
    });
  });

  describe('AC3 an EXPIRED invoice is not shown as payable', () => {
    it('the live EXPIRED invoice shows no Pay to, and its address appears nowhere on the screen', async () => {
      const container = await open();
      expect(labels(container)).not.toContain(PAY_TO);
      expect(container.textContent).not.toContain(PAY_TO_ADDRESS);
    });

    it.each([
      ['OPEN', en.invoices.stateOpen],
      ['PAID', en.invoices.statePaid],
      ['UNDERPAID', en.invoices.stateUnderpaid],
      ['OVERPAID', en.invoices.stateOverpaid],
      ['HELD', en.invoices.stateHeld],
    ])('a %s invoice keeps Pay to with its address', async (state, word) => {
      const container = await open(invoiceWith({ state }));
      expect(valueOf(container, STATE)).toBe(word);
      expect(valueOf(container, PAY_TO)).toBe(PAY_TO_ADDRESS);
    });

    it('a failed payments read does not bring Pay to back on an EXPIRED invoice', async () => {
      const container = await open(LIVE_EXPIRED, async () => problem(500));
      expect(region(container).textContent).toBe(en.invoice.paymentsFailed);
      expect(valueOf(container, STATE)).toBe('Expired');
      expect(labels(container)).not.toContain(PAY_TO);
      expect(container.textContent).not.toContain(PAY_TO_ADDRESS);
    });
  });

  describe('AC4 everything else stays', () => {
    it('the EXPIRED screen is the OPEN screen without Pay to, every other value the same', async () => {
      const open_ = fields(await open(invoiceWith({ state: 'OPEN' })));
      await unmount();
      const expired = fields(await open());
      expect(open_!.map(([label]) => label)).toContain(PAY_TO);
      expect(expired).toEqual(open_!
        .filter(([label]) => label !== PAY_TO)
        .map(([label, value]) => (label === STATE ? [label, EXPIRED_WORD] : [label, value])));
    });

    it('the live EXPIRED invoice shows every other field, in order', async () => {
      const container = await open();
      expect(labels(container)).toEqual([
        en.invoices.referenceLabel, STATE, en.invoices.amountLabel, en.invoices.tokenLabel, en.invoices.chainLabel,
        en.invoices.createdLabel, en.invoice.expiresLabel,
      ]);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2');
      expect(valueOf(container, en.invoices.tokenLabel)).toBe(LIVE_EXPIRED.tokenContractAddress);
      expect(valueOf(container, en.invoices.chainLabel)).toBe('ETHEREUM');
    });
  });

  describe('AC5 copy and record', () => {
    it('no key name leaks on the EXPIRED screen', async () => {
      const container = await open();
      expect(container.textContent).not.toMatch(/invoices?\.|shell\./);
    });

    it('records T102 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/102\. \*\*Expired invoice\.\*\* An EXPIRED invoice shows as expired, not as open\. Verifies `expiredInvoiceShownAsExpired`/);
    });
  });
});
