/**
 * T100 - R31: **an underpaid invoice shows the shortfall.** (`tasks.md:195`)
 *
 * One invoice at `/app/invoices/:id` (the `invoice.created` email's target, `design.md:146`), read with
 * `GET /api/v1/invoices/{invoiceUuid}` and its payments with `GET …/payments`. An UNDERPAID invoice with exactly one
 * payment marked UNDERPAID shows "Paid" (the payment's amount) and "Short by" (invoice − payment), both computed
 * exactly from the base-unit strings and scaled by the invoice's decimals (L7). The invoice read decides the screen;
 * the payments read decides only its own part. Frozen D1-D9 (`04-human-approval.md`).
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
import { baseUnitDifference } from './amount';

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
 * VERBATIM from the local stack (2026-12-14, Phase 5): an invoice for 2.5 at 6 decimals, paid 1.000001 in one
 * transaction, finalized. The server marked both the invoice and the payment UNDERPAID and issued no receipt (R17).
 */
const ID = '9c5693af-6f2c-41b7-b61c-2ddcb6ff4513';
const LIVE_INVOICE = {
  invoiceUuid: ID,
  merchantAccountUuid: 'b69bc2ad-1742-48e2-ac97-af7e151ae69d',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '2500000',
  payToAddress: '0xE351eDE295F7238325EcB4Fed4d5d28dfF277aae',
  reference: 'live T100',
  state: 'UNDERPAID',
  expiresAt: '2026-12-14T16:34:11.216216Z',
  createdAt: '2026-12-14T15:34:11.865420Z',
  updatedAt: '2026-12-14T15:34:21.291632Z',
};
const LIVE_PAYMENT = {
  paymentUuid: 'fcca965c-e9f2-4611-ac7d-42f1d19746bb',
  invoiceUuid: ID,
  chain: 'ETHEREUM',
  txHash: '0xe5b8c0fcb2ad8f2499f4d9dd6d65379a8005163e57583f0b56b36f3750c28120',
  state: 'FINALIZED',
  confirmations: 0,
  amount: '1000001',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  amountDiscrepancy: 'UNDERPAID',
  addressPoisoningFlag: false,
  seenAt: '2026-12-14T15:34:17.285333Z',
  confirmedAt: null,
  finalizedAt: '2026-12-14T15:34:21.276945Z',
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
const UINT256_MAX = '115792089237316195423570985008687907853269984665640564039457584007913129639935';

describe('underpaymentDiscrepancyShown', () => {
  describe('AC1 the route, who sees it, and the two reads', () => {
    it('MERCHANT: one GET of the invoice and one of its payments, both with the bearer; the heading focused', async () => {
      const token = jwt({ roles: ['MERCHANT'] });
      serve(ID, async () => ok(LIVE_INVOICE), async () => ok([LIVE_PAYMENT]));
      retainAccessToken(token);
      const container = await arrive(ROUTE(ID));

      expect(requests().map((request) => `${request.method} ${pathnameOf(request)}`).sort())
        .toEqual([`GET ${INVOICE_PATH(ID)}`, `GET ${PAYMENTS_PATH(ID)}`].sort());
      for (const request of requests()) {
        expect(request.url).toMatch(new RegExp(`^${window.location.origin}/api/v1/invoices/${ID}(/payments)?$`));
        expect(request.headers.get('authorization')).toBe(`Bearer ${token}`);
      }
      const heading = container.querySelector('h1');
      expect(heading?.textContent).toBe(en.invoice.heading);
      expect(en.invoice.heading).toBe('Invoice');
      expect(document.activeElement).toBe(heading);
      expect(valueOf(container, SHORT)).toBe('1.499999');
    });

    it.each([
      ['USER', ['USER']],
      ['ADMIN', ['ADMIN']],
      ['COMPLIANCE', ['COMPLIANCE']],
      ['no roles', []],
    ])('%s is sent home, and nothing is read', async (_label, roles) => {
      const container = await open(undefined, undefined, { roles });
      expect(mounted!.router.state.location.pathname).toBe(`${APP_BASENAME}/${HOME_PATH}`);
      expect(requests()).toHaveLength(0);
      expect(container.textContent).not.toContain(en.invoice.heading);
    });

    it('an upper-case UUID is a valid one (the server answers it, measured): both reads carry it as given', async () => {
      const upper = ID.toUpperCase();
      const container = await open(undefined, undefined, { id: upper });
      expect(requests().map(pathnameOf).sort()).toEqual([INVOICE_PATH(upper), PAYMENTS_PATH(upper)].sort());
      expect(valueOf(container, SHORT)).toBe('1.499999');
    });

    it('the path is the one declared since task 40, and the one the invoice.created email links to', () => {
      expect(INVOICE_DETAIL_PATH).toBe('invoices/:id');
    });
  });

  describe('AC2 what the invoice shows', () => {
    it('the live underpaid invoice: every field, in order, Paid and Short by after the Amount', async () => {
      const container = await open();
      expect(labels(container)).toEqual([
        en.invoices.referenceLabel, en.invoices.stateLabel, en.invoices.amountLabel, PAID, SHORT,
        en.invoices.tokenLabel, en.invoices.chainLabel, en.invoice.payToLabel, en.invoices.createdLabel,
        en.invoice.expiresLabel,
      ]);
      expect(valueOf(container, en.invoices.referenceLabel)).toBe('live T100');
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateUnderpaid);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2.5');
      expect(valueOf(container, en.invoices.tokenLabel)).toBe(LIVE_INVOICE.tokenContractAddress);
      expect(valueOf(container, en.invoices.chainLabel)).toBe('ETHEREUM');
      expect(valueOf(container, en.invoice.payToLabel)).toBe(LIVE_INVOICE.payToAddress);
      for (const label of [en.invoices.createdLabel, en.invoice.expiresLabel]) {
        const value = valueOf(container, label);
        expect(value, label).toMatch(/2026/);
      }
      expect(valueOf(container, en.invoices.createdLabel)).not.toBe(valueOf(container, en.invoice.expiresLabel));
    });

    it.each([
      ['null', null],
      ['empty', ''],
      ['blank', '   '],
    ])('a reference that is %s reads "None"; one that is missing too', async (_label, reference) => {
      let container = await open(async () => ok(invoiceWith({ reference })));
      expect(valueOf(container, en.invoices.referenceLabel)).toBe(en.invoices.referenceNone);
      await unmount();
      mockFetch.mockReset();
      container = await open(async () => ok(without(LIVE_INVOICE, 'reference')));
      expect(valueOf(container, en.invoices.referenceLabel)).toBe(en.invoices.referenceNone);
    });

    it('markup in the reference, token, chain or pay-to address is text, never an element', async () => {
      const markup = '<img src=x onerror="alert(1)">';
      const container = await open(async () => ok(invoiceWith({
        reference: markup, tokenContractAddress: markup, chain: markup, payToAddress: markup,
      })));
      expect(container.querySelector('img')).toBeNull();
      for (const label of [en.invoices.referenceLabel, en.invoices.tokenLabel, en.invoices.chainLabel, en.invoice.payToLabel]) {
        expect(valueOf(container, label), label).toBe(markup);
      }
    });

    it.each([
      ['OPEN', en.invoices.stateOpen],
      ['PAID', en.invoices.statePaid],
      ['OVERPAID', en.invoices.stateOverpaid],
      ['EXPIRED', en.invoices.stateExpired],
      ['HELD', en.invoices.stateHeld],
    ])('%s reads by its name, and shows no shortfall even beside an underpaid payment', async (state, word) => {
      const container = await open(async () => ok(invoiceWith({ state })));
      expect(valueOf(container, en.invoices.stateLabel)).toBe(word);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2.5');
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(SHORT);
    });
  });

  describe('AC3 the shortfall: exact, scaled, and only when the payments say so', () => {
    it('the live case: paid 1.000001 of 2.5 is short by 1.499999', async () => {
      const container = await open();
      expect(valueOf(container, PAID)).toBe('1.000001');
      expect(valueOf(container, SHORT)).toBe('1.499999');
      expect(region(container).textContent).toBe('');
    });

    it.each([
      // [invoice amount, paid, decimals, paid shown, short shown]
      ['10', '3', 0, '3', '7'],
      ['1000000', '1', 6, '0.000001', '0.999999'],
      // 2^53 + 2 less 1: a float subtraction gives 9007199254740992 - 1 rounding, and 2^53 + 1 cannot be held at all.
      ['9007199254740994', '1', 0, '1', '9007199254740993'],
      ['9007199254740993', '9007199254740992', 6, '9007199254.740992', '0.000001'],
      // The largest balance a uint256 holds, less one base unit, at 18 decimals.
      [UINT256_MAX, '1', 18, '0.000000000000000001',
        '115792089237316195423570985008687907853269984665640564039457.584007913129639934'],
      ['100000000000000000000000000000', '99999999999999999999999999999', 18, '99999999999.999999999999999999', '0.000000000000000001'],
      // Leading zeros on the wire are read as the number they spell.
      ['0002500000', '0001000001', 6, '1.000001', '1.499999'],
    ])('invoice %s paid %s at %i decimals: Paid %s, Short by %s', async (amount, paid, tokenDecimals, paidShown, shortShown) => {
      const container = await open(
        async () => ok(invoiceWith({ amount, tokenDecimals })),
        async () => ok([paymentWith({ amount: paid, tokenDecimals })]),
      );
      expect(valueOf(container, PAID)).toBe(paidShown);
      expect(valueOf(container, SHORT)).toBe(shortShown);
    });

    it.each([
      ['no payments', []],
      ['two payments, both underpaid', [LIVE_PAYMENT, paymentWith({ paymentUuid: 'b', amount: '1' })]],
      ['two payments, one underpaid and one matched', [LIVE_PAYMENT, paymentWith({ amountDiscrepancy: null, amount: '2500000' })]],
      ['one payment with no discrepancy', [paymentWith({ amountDiscrepancy: null })]],
      ['one payment marked OVERPAID', [paymentWith({ amountDiscrepancy: 'OVERPAID' })]],
      ['one underpaid payment with no amount yet (null until finality)', [paymentWith({ amount: null })]],
      ['one underpaid payment in other decimals', [paymentWith({ tokenDecimals: 18 })]],
      ['one underpaid payment equal to the invoice', [paymentWith({ amount: '2500000' })]],
      ['one underpaid payment more than the invoice', [paymentWith({ amount: '2500001' })]],
    ])('%s: the invoice, its state and amount, and no Paid or Short by line - no guess', async (_label, payments) => {
      const container = await open(undefined, async () => ok(payments));
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateUnderpaid);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2.5');
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(SHORT);
      expect(region(container).textContent, 'a valid payments read is not a failure').toBe('');
    });

    it('while the payments read is out: the invoice, no shortfall; then the shortfall, in place', async () => {
      const payments = held();
      const container = await open(undefined, () => payments.promise);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2.5');
      expect(labels(container)).not.toContain(SHORT);
      await act(async () => {
        payments.release(ok([LIVE_PAYMENT]));
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(valueOf(container, SHORT)).toBe('1.499999');
    });

    it('baseUnitDifference: exact, unsigned, null when the second is larger (D4)', () => {
      expect(baseUnitDifference('5', '3')).toBe('2');
      expect(baseUnitDifference('3', '5')).toBeNull();
      expect(baseUnitDifference('7', '7')).toBe('0');
      expect(baseUnitDifference('0', '0')).toBe('0');
      expect(baseUnitDifference('007', '2')).toBe('5');
      expect(baseUnitDifference(UINT256_MAX, '0')).toBe(UINT256_MAX);
      expect(baseUnitDifference(UINT256_MAX, UINT256_MAX)).toBe('0');
      expect(baseUnitDifference('9007199254740993', '1')).toBe('9007199254740992');
      expect(baseUnitDifference('1', UINT256_MAX)).toBeNull();
    });
  });

  describe('AC4 not found, failures, loading, and the session', () => {
    it.each([
      ['not a UUID', 'not-a-uuid'],
      ['a number', '123'],
      ['a UUID missing a group', '9c5693af-6f2c-41b7-b61c'],
      ['a UUID with version nibble 0', '9c5693af-6f2c-01b7-b61c-2ddcb6ff4513'],
      ['a UUID with a trailing character', `${ID}0`],
      ['a UUID with a leading space', `%20${ID}`],
      ['a UUID with a trailing space', `${ID}%20`],
    ])('%s: "No invoice was found.", and nothing is sent', async (_label, id) => {
      expect(en.invoice.notFound).toBe('No invoice was found.');
      retainAccessToken(jwt({ roles: ['MERCHANT'] }));
      const container = await arrive(ROUTE(id));
      expect(container.querySelector('h1')?.textContent).toBe(en.invoice.heading);
      expect(region(container).textContent).toBe(en.invoice.notFound);
      expect(mockFetch).not.toHaveBeenCalled();
      expect(fields(container)).toBeNull();
    });

    it('a 404 (another merchant\'s invoice or an unknown one, which read the same): the same line, after one invoice read', async () => {
      const container = await open(async () => problem(404), async () => problem(404));
      expect(region(container).textContent).toBe(en.invoice.notFound);
      expect(requests().filter((request) => pathnameOf(request) === INVOICE_PATH(ID))).toHaveLength(1);
      expect(fields(container)).toBeNull();
      expect(container.textContent).not.toContain('SERVER');
      expect(container.textContent).not.toContain(en.invoice.paymentsFailed);
    });

    it('a 404 on the invoice beside good payments still shows nothing of them', async () => {
      const container = await open(async () => problem(404));
      expect(region(container).textContent).toBe(en.invoice.notFound);
      expect(fields(container)).toBeNull();
    });

    const body = (value: unknown) => async () => ok(value);
    it.each([
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 202 carrying a valid invoice', async () => new Response(JSON.stringify(LIVE_INVOICE), { status: 202, headers: JSON_HEADERS })],
      ['a list, not an invoice', body([LIVE_INVOICE])],
      ['null', body(null)],
      ['a string', body('x')],
      ['no chain', body(without(LIVE_INVOICE, 'chain'))],
      ['no tokenContractAddress', body(without(LIVE_INVOICE, 'tokenContractAddress'))],
      ['no payToAddress', body(without(LIVE_INVOICE, 'payToAddress'))],
      ['no createdAt', body(without(LIVE_INVOICE, 'createdAt'))],
      ['no expiresAt', body(without(LIVE_INVOICE, 'expiresAt'))],
      ['a state outside the six', body(invoiceWith({ state: 'PENDING' }))],
      ['no state', body(without(LIVE_INVOICE, 'state'))],
      ['an amount that is a number', body(invoiceWith({ amount: 2500000 }))],
      ['an amount with a point', body(invoiceWith({ amount: '2.5' }))],
      ['a negative amount', body(invoiceWith({ amount: '-1' }))],
      ['an empty amount', body(invoiceWith({ amount: '' }))],
      ['decimals 256', body(invoiceWith({ tokenDecimals: 256 }))],
      ['decimals -1', body(invoiceWith({ tokenDecimals: -1 }))],
      ['decimals 6.5', body(invoiceWith({ tokenDecimals: 6.5 }))],
      ['decimals as a string', body(invoiceWith({ tokenDecimals: '6' }))],
      ['a reference that is a number', body(invoiceWith({ reference: 7 }))],
    ] as ReadonlyArray<[string, Reply]>)('the invoice read gives %s: the could-not-load line, no fields, no server text', async (_label, reply) => {
      expect(en.invoice.failed).toBe('The invoice could not be loaded.');
      const container = await open(reply);
      expect(region(container).textContent).toBe(en.invoice.failed);
      expect(fields(container)).toBeNull();
      expect(container.textContent).not.toContain('SERVER');
    });

    it.each([
      ['403', async () => problem(403)],
      ['404', async () => problem(404)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 202 carrying a valid list', async () => new Response(JSON.stringify([LIVE_PAYMENT]), { status: 202, headers: JSON_HEADERS })],
      ['an object, not a list', body({ content: [LIVE_PAYMENT] })],
      ['null', body(null)],
      ['an item that is null', body([null])],
      ['an amount that is a number', body([paymentWith({ amount: 1000001 })])],
      ['an amount with a point', body([paymentWith({ amount: '1.000001' })])],
      ['a discrepancy outside the two', body([paymentWith({ amountDiscrepancy: 'SHORT' })])],
      ['a discrepancy in lower case', body([paymentWith({ amountDiscrepancy: 'underpaid' })])],
      ['decimals as a string', body([paymentWith({ tokenDecimals: '6' })])],
      ['no decimals', body([without(LIVE_PAYMENT, 'tokenDecimals')])],
      ['one bad payment among good ones', body([LIVE_PAYMENT, paymentWith({ amount: 'x' })])],
    ] as ReadonlyArray<[string, Reply]>)('the payments read gives %s: the invoice stands, no shortfall, and the payments line says so', async (_label, reply) => {
      expect(en.invoice.paymentsFailed).toBe('The payments could not be loaded.');
      const container = await open(undefined, reply);
      expect(valueOf(container, en.invoices.amountLabel)).toBe('2.5');
      expect(valueOf(container, en.invoices.stateLabel)).toBe(en.invoices.stateUnderpaid);
      expect(labels(container)).not.toContain(PAID);
      expect(labels(container)).not.toContain(SHORT);
      expect(region(container).textContent).toBe(en.invoice.paymentsFailed);
      expect(container.textContent).not.toContain('SERVER');
    });

    it('a failed payments read beside a failed invoice read says only the invoice line', async () => {
      const container = await open(async () => problem(500), async () => problem(500));
      expect(region(container).textContent).toBe(en.invoice.failed);
    });

    it('while the invoice read is out: the loading line in the live region, no fields; then the invoice', async () => {
      const invoice = held();
      const container = await open(() => invoice.promise);
      expect(region(container).textContent).toBe(en.invoice.loading);
      expect(fields(container)).toBeNull();
      await act(async () => {
        invoice.release(ok(LIVE_INVOICE));
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(region(container).textContent).toBe('');
      expect(valueOf(container, SHORT)).toBe('1.499999');
    });

    it('401 on the invoice: the session boundary takes the screen - sign-in, the session-ended line', async () => {
      const container = await open(async () => new Response(null, { status: 401 }), async () => new Response(null, { status: 401 }));
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(container.textContent).not.toContain(en.invoice.heading);
    });
  });

  describe('AC5 the client, the copy, and the record', () => {
    it('no key name leaks: loaded with a shortfall, loading, not found, failed, payments failed', async () => {
      const replies: Array<[Reply, Reply]> = [
        [async () => ok(LIVE_INVOICE), async () => ok([LIVE_PAYMENT])],
        [() => held().promise, () => held().promise],
        [async () => problem(404), async () => problem(404)],
        [async () => problem(500), async () => problem(500)],
        [async () => ok(LIVE_INVOICE), async () => problem(500)],
      ];
      for (const [invoice, payments] of replies) {
        const container = await open(invoice, payments);
        expect(container.textContent).not.toMatch(/invoices?\.|shell\./);
        await unmount();
        mockFetch.mockReset();
      }
    });

    it('the screen calls through createPaymentsApi and names both paths literally, with params.path (L6)', async () => {
      const screen = (await readFile(join(srcDir, 'features', 'invoices', 'InvoiceDetailScreen.tsx'), 'utf8'))
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      expect(screen.match(/createPaymentsApi\(tabSessionBoundary\(navigate\)\)/g)).toHaveLength(1);
      expect(screen.match(/\.GET\('\/api\/v1\/invoices\/\{invoiceUuid\}', params\)/g)).toHaveLength(1);
      expect(screen.match(/\.GET\('\/api\/v1\/invoices\/\{invoiceUuid\}\/payments', params\)/g)).toHaveLength(1);
      expect(screen).toMatch(/params: \{ path: \{ invoiceUuid: id \} \}/);
      expect(screen).not.toMatch(/\bfetch\(|createAuthApi|createOidcApi|`\/api/);
    });

    it('still records T100 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/100\. \*\*Underpayment discrepancy\.\*\* An underpaid invoice shows the shortfall\. Verifies `underpaymentDiscrepancyShown`/);
    });
  });
});
