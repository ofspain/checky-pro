/**
 * T101 - R31: **an overpaid invoice shows the excess.** (`tasks.md:196`)
 *
 * T100's detail screen at `/app/invoices/:id`. An OVERPAID invoice with exactly one payment marked OVERPAID shows "Paid"
 * (the payment's amount) and "Over by" (payment − invoice), computed exactly from the base-unit strings and scaled by
 * the invoice's decimals (L7). The payment's mark must equal the invoice's state, so Short by and Over by never appear
 * together. Frozen D1-D6 (`04-human-approval.md`). T100's suite is unchanged and still owns the reads and failures.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, INVOICE_DETAIL_PATH } from '../../app/routes';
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
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', ...claims })}.signature`;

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

function held(): { promise: Promise<Response>; release: (response: Response) => void } {
  let release!: (response: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

const JSON_HEADERS = { 'content-type': 'application/json' };
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: JSON_HEADERS });
const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);

/**
 * VERBATIM from the local stack (2026-12-17, Phase 5): an invoice for 1.0 at 6 decimals, paid 1.5 in one transaction,
 * finalized. The server marked both the invoice and the payment OVERPAID and issued no receipt (R17).
 */
const ID = '273bc2a3-7c3e-47c0-ad0c-a86a0857412a';
const LIVE_INVOICE = {
  invoiceUuid: ID,
  merchantAccountUuid: '1b932e5f-0fe3-416e-bb03-15e0628c5c9f',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xb307E2cBFffa6003Fb4d23E3C98cB62FA219aA07',
  reference: 'live T101',
  state: 'OVERPAID',
  expiresAt: '2026-12-17T07:43:39.305015Z',
  createdAt: '2026-12-17T06:43:40.170830Z',
  updatedAt: '2026-12-17T06:43:47.728020Z',
};
const LIVE_PAYMENT = {
  paymentUuid: 'c24adfc0-d300-447e-9420-0d6b00235376',
  invoiceUuid: ID,
  chain: 'ETHEREUM',
  txHash: '0x9af58643a016f11aad196d4ea49e3cc74e26fed70c39bc588d9baf2388c99116',
  state: 'FINALIZED',
  confirmations: 0,
  amount: '1500000',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  amountDiscrepancy: 'OVERPAID',
  addressPoisoningFlag: false,
  seenAt: '2026-12-17T06:43:45.693553Z',
  confirmedAt: null,
  finalizedAt: '2026-12-17T06:43:47.711559Z',
  reorgedAt: null,
  attestedAt: null,
  receiptUuid: null,
};

type Body = Record<string, unknown>;
const invoiceWith = (overrides: Body = {}): Body => ({ ...LIVE_INVOICE, ...overrides });
const paymentWith = (overrides: Body = {}): Body => ({ ...LIVE_PAYMENT, ...overrides });
const without = (body: Body, key: string): Body => {
  const copy = { ...body };
  delete copy[key];
  return copy;
};

const INVOICE_PATH = (id: string) => `/api/v1/invoices/${id}`;
const PAYMENTS_PATH = (id: string) => `/api/v1/invoices/${id}/payments`;
const ROUTE = (id: string) => `${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', id)}`;

type Reply = () => Promise<Response>;
/** Answers the two reads for `id`; anything else is a test failure, not a silent 404. */
function serve(id: string, invoice: Reply, payments: Reply): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    if (request.method === 'GET' && pathnameOf(request) === INVOICE_PATH(id)) return invoice();
    if (request.method === 'GET' && pathnameOf(request) === PAYMENTS_PATH(id)) return payments();
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

async function open(
  invoice: Reply = async () => ok(LIVE_INVOICE),
  payments: Reply = async () => ok([LIVE_PAYMENT]),
  { id = ID, roles = ['MERCHANT'] as unknown }: { id?: string; roles?: unknown } = {},
): Promise<HTMLElement> {
  serve(id, invoice, payments);
  retainAccessToken(jwt({ roles }));
  return arrive(ROUTE(id));
}

const requests = () => mockFetch.mock.calls.map((call) => call[0] as Request);
// TASK 105: each payment entry carries a `dl` of its own, inside the payments list's `li`. The invoice's is the one
// directly in the screen.
const fieldLists = (container: HTMLElement) => container.querySelectorAll('main > dl');
/** The invoice's fields as label → value, in the order the labels appear; null when none are shown. */
const fields = (container: HTMLElement): Array<[string, string]> | null => {
  const lists = fieldLists(container);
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
  expect(all, 'the invoice screen has exactly one live region').toHaveLength(1);
  return all[0]!;
};

const PAID = en.invoice.paidLabel;
const SHORT = en.invoice.shortByLabel;
const OVER = en.invoice.overByLabel;
const UINT256_MAX = '115792089237316195423570985008687907853269984665640564039457584007913129639935';

describe('overpaymentDiscrepancyShown', () => {
  describe('AC1 the excess: exact, scaled, after the Amount', () => {
    it('the live case: paid 1.5 of 1.0 is over by 0.5, in place of Short by, and nothing in the live region', async () => {
      expect(en.invoice.overByLabel).toBe('Over by');
      const container = await open();
      expect(labels(container)).toEqual([
        en.invoices.referenceLabel, en.invoices.stateLabel, en.invoices.amountLabel, PAID, OVER,
        en.invoices.tokenLabel, en.invoices.chainLabel, en.invoice.payToLabel, en.invoices.createdLabel,
        en.invoice.expiresLabel,
      ]);
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateOverpaid);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('1');
      expect(valueOf(container, PAID)).toBe('1.5');
      expect(valueOf(container, OVER)).toBe('0.5');
      expect(region(container).textContent).toBe('');
    });

    it.each([
      // [invoice amount, paid, decimals, paid shown, over shown]
      ['3', '10', 0, '10', '7'],
      ['1', '1000000', 6, '1', '0.999999'],
      // 2^53 + 1 cannot be held by a float; the excess over 1 must keep its last digit.
      ['1', '9007199254740994', 0, '9007199254740994', '9007199254740993'],
      ['9007199254740992', '9007199254740993', 6, '9007199254.740993', '0.000001'],
      // The largest balance a uint256 holds, paid against an invoice of one base unit, at 18 decimals.
      ['1', UINT256_MAX, 18, '115792089237316195423570985008687907853269984665640564039457.584007913129639935',
        '115792089237316195423570985008687907853269984665640564039457.584007913129639934'],
      ['99999999999999999999999999999', '100000000000000000000000000000', 18, '100000000000', '0.000000000000000001'],
      // Leading zeros on the wire are read as the number they spell.
      ['0001000000', '0001500000', 6, '1.5', '0.5'],
    ])('invoice %s paid %s at %i decimals: Paid %s, Over by %s', async (amount, paid, tokenDecimals, paidShown, overShown) => {
      const container = await open(
        async () => ok(invoiceWith({ amount, tokenDecimals })),
        async () => ok([paymentWith({ amount: paid, tokenDecimals })]),
      );
      expect(valueOf(container, PAID)).toBe(paidShown);
      expect(valueOf(container, OVER)).toBe(overShown);
      expect(labels(container)).not.toContain(SHORT);
    });
  });

  describe('AC2 no excess unless the payments say so exactly', () => {
    it.each([
      ['no payments', []],
      ['two payments, both overpaid', [LIVE_PAYMENT, paymentWith({ paymentUuid: 'b', amount: '2000000' })]],
      ['two payments, one overpaid and one matched', [LIVE_PAYMENT, paymentWith({ amountDiscrepancy: null, amount: '1000000' })]],
      ['one payment with no discrepancy', [paymentWith({ amountDiscrepancy: null })]],
      ['one payment marked UNDERPAID', [paymentWith({ amountDiscrepancy: 'UNDERPAID' })]],
      ['one overpaid payment with no amount yet (null until finality)', [paymentWith({ amount: null })]],
      ['one overpaid payment in other decimals', [paymentWith({ tokenDecimals: 18 })]],
      ['one overpaid payment equal to the invoice', [paymentWith({ amount: '1000000' })]],
      ['one overpaid payment less than the invoice', [paymentWith({ amount: '999999' })]],
    ])('%s: the invoice, its state and amount, and no Paid, Over by or Short by line - no guess', async (_label, payments) => {
      const container = await open(undefined, async () => ok(payments));
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateOverpaid);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('1');
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(OVER);
      expect(labels(container)).not.toContain(SHORT);
      expect(region(container).textContent, 'a valid payments read is not a failure').toBe('');
    });

    it.each([
      ['OPEN', en.invoices.stateOpen],
      ['PAID', en.invoices.statePaid],
      ['UNDERPAID', en.invoices.stateUnderpaid],
      ['EXPIRED', en.invoices.stateExpired],
      ['HELD', en.invoices.stateHeld],
    ])('a %s invoice beside the live overpaid payment shows no excess, and no shortfall', async (state, word) => {
      const container = await open(async () => ok(invoiceWith({ state })));
      expect(valueOf(container, en.invoices.stateLabel)).toBe(word);
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(OVER);
      expect(labels(container)).not.toContain(SHORT);
    });

    it('a failed payments read: the invoice stands, no excess, and the shared payments line says so', async () => {
      const container = await open(undefined, async () => problem(500));
      expect(valueOf(container, en.invoices.amountLabel)).toBe('1');
      expect(labels(container)).not.toContain(OVER);
      expect(region(container).textContent).toBe(en.invoice.paymentsFailed);
    });
  });

  describe('AC4 never both', () => {
    it('an underpaid pair shows Short by and not Over by; an overpaid pair, Over by and not Short by', async () => {
      let container = await open(
        async () => ok(invoiceWith({ state: 'UNDERPAID', amount: '2000000' })),
        async () => ok([paymentWith({ amountDiscrepancy: 'UNDERPAID', amount: '1500000' })]),
      );
      expect(valueOf(container, SHORT)).toBe('0.5');
      expect(labels(container)).not.toContain(OVER);
      await unmount();
      mockFetch.mockReset();
      container = await open();
      expect(valueOf(container, OVER)).toBe('0.5');
      expect(labels(container)).not.toContain(SHORT);
    });

    it('an OVERPAID-marked payment above an UNDERPAID invoice shows neither: the mark must equal the state', async () => {
      const container = await open(async () => ok(invoiceWith({ state: 'UNDERPAID' })));
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateUnderpaid);
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(OVER);
      expect(labels(container)).not.toContain(SHORT);
    });
  });

  describe('AC5 copy and record', () => {
    it('no key name leaks when the excess is shown', async () => {
      const container = await open();
      expect(container.textContent).not.toMatch(/invoices?\.|shell\./);
    });

    it('still records T101 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/101\. \*\*Overpayment discrepancy\.\*\* An overpaid invoice shows the excess\. Verifies `overpaymentDiscrepancyShown`/);
    });
  });
});
