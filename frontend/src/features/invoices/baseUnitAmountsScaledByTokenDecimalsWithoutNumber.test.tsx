/**
 * T131 - R37, L7: **a base unit is scaled by its own token's decimals wherever it is displayed.** (`tasks.md:241`)
 *
 * Measured in Phase 0: the receipt's Amount and the detail's could be scaled by a fixed 6 and no test failed. Here every
 * display is driven at six decimals, the scaler is called at its edges, and a scan finds any amount rendered another way.
 * Values past 2^53 and the conversion scan are T99's; T132 owns "no `Number`". Tests only. Frozen D1, D2
 * (`04-frozen-task-brief.md`).
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH, INVOICES_PATH, RECEIPT_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { scaleBaseUnits, toBaseUnits } from './amount';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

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

/** VERBATIM from the local stack (2026-12-20, T114): a receipt, its payment and its invoice. */
const RECEIPT = {"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"};
const PAYMENTS_BODY = [{"paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","state":"ATTESTED","confirmations":0,"amount":"1000000","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","amountDiscrepancy":null,"addressPoisoningFlag":false,"seenAt":"2026-12-19T18:36:20.880293Z","confirmedAt":null,"finalizedAt":"2026-12-19T18:38:01.471480Z","reorgedAt":null,"attestedAt":"2026-12-19T18:38:03.983269Z","receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f"}];
const INVOICE = {"invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","reference":"t105","state":"PAID","expiresAt":"2026-12-19T19:35:02.834370Z","createdAt":"2026-12-19T18:35:03.875919Z","updatedAt":"2026-12-19T18:38:01.487553Z"};
const ID = INVOICE.invoiceUuid;
const MERCHANT = INVOICE.merchantAccountUuid;

/** Twenty digits: no `Number` holds it. `PART` and `REST` add up to it. */
const WHOLE = '70419638529007199254';
const PART = '70419638520000000000';
const REST = '9007199254';
const zeros = (n: number) => '0'.repeat(n);
/** What each reads at each number of decimals, written out: the scaler is not asked what it should say. */
const AT: ReadonlyArray<{ decimals: number; whole: string; part: string; rest: string }> = [
  { decimals: 0, whole: '70419638529007199254', part: '70419638520000000000', rest: '9007199254' },
  { decimals: 2, whole: '704196385290071992.54', part: '704196385200000000', rest: '90071992.54' },
  { decimals: 6, whole: '70419638529007.199254', part: '70419638520000', rest: '9007.199254' },
  { decimals: 8, whole: '704196385290.07199254', part: '704196385200', rest: '90.07199254' },
  { decimals: 18, whole: '70.419638529007199254', part: '70.41963852', rest: '0.000000009007199254' },
  {
    decimals: 255, whole: `0.${zeros(235)}70419638529007199254`, part: `0.${zeros(235)}7041963852`,
    rest: `0.${zeros(245)}9007199254`,
  },
];

/** Answers each path given; anything else is a test failure. */
async function visit(path: string, answers: Record<string, unknown>): Promise<HTMLElement> {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const body = answers[pathnameOf(request)];
    if (request.method !== 'GET' || body === undefined) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  retainAccessToken(jwt({ sub: MERCHANT }));
  return arrive(`${APP_BASENAME}/${path}`);
}

/** The screen's own fields, label to value. A payment's list sits deeper, inside its entry. */
const fields = (container: HTMLElement) => {
  const lists = container.querySelectorAll('main > dl');
  expect(lists, 'REACHED: the screen shows one field list').toHaveLength(1);
  return Object.fromEntries([...lists[0]!.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]));
};

const detail = (state: string, amount: string, paid: string, tokenDecimals: number) => visit(INVOICE_DETAIL_PATH.replace(':id', ID), {
  [`/api/v1/invoices/${ID}`]: { ...INVOICE, state, amount, tokenDecimals },
  [`/api/v1/invoices/${ID}/payments`]: [
    { ...PAYMENTS_BODY[0], state: 'FINALIZED', receiptUuid: null, attestedAt: null, amount: paid, tokenDecimals, amountDiscrepancy: state },
  ],
});

/** Production source with comments gone, by path under `src`. */
async function production(): Promise<Array<[string, string]>> {
  const files = (await readdir(srcDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  return Promise.all(files.sort().map(async (file) => [relative(srcDir, file),
    (await readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')] as [string, string]));
}
/** Every `{…}` rendered between two tags that names an amount, a paid amount or a difference. */
const rendered = (code: string) => [...code.matchAll(/>\s*\{([^{}]*\.(?:amount|paid|difference)\b[^{}]*)\}\s*</g)].map((m) => m[1]!.trim());

describe('baseUnitAmountsScaledByTokenDecimalsWithoutNumber', () => {
  describe("AC1 every display scales by its own token's decimals", () => {
    it('the list, a row for each', async () => {
      const container = await visit(INVOICES_PATH, {
        '/api/v1/invoices': AT.map(({ decimals }, k) => ({
          ...INVOICE, invoiceUuid: `00000000-0000-4000-8000-00000000000${k}`, amount: WHOLE, tokenDecimals: decimals,
        })),
      });
      const shown = [...container.querySelectorAll(`ul[aria-label="${en.invoices.listLabel}"] dt`)]
        .filter((dt) => dt.textContent === en.invoices.amountLabel).map((dt) => dt.nextElementSibling?.textContent);
      expect(shown).toEqual(AT.map((row) => row.whole));
    });

    it.each(AT)('the detail at $decimals decimals, underpaid: Amount, Paid and Short by', async ({ decimals, whole, part, rest }) => {
      const shown = fields(await detail('UNDERPAID', WHOLE, PART, decimals));
      expect([shown[en.invoices.amountLabel], shown[en.invoice.paidLabel], shown[en.invoice.shortByLabel]]).toEqual([whole, part, rest]);
    });

    it.each(AT)('the detail at $decimals decimals, overpaid: Amount, Paid and Over by', async ({ decimals, whole, part, rest }) => {
      const shown = fields(await detail('OVERPAID', PART, WHOLE, decimals));
      expect([shown[en.invoices.amountLabel], shown[en.invoice.paidLabel], shown[en.invoice.overByLabel]]).toEqual([part, whole, rest]);
    });

    it.each(AT)('AC2 the receipt at $decimals decimals: Amount scaled, the signed base units as signed', async ({ decimals, whole }) => {
      const shown = fields(await visit(RECEIPT_PATH.replace(':id', RECEIPT.receiptUuid), {
        [`/api/v1/receipts/${RECEIPT.receiptUuid}`]: { ...RECEIPT, amount: WHOLE, tokenDecimals: decimals },
        [`/api/v1/invoices/${ID}/payments`]: PAYMENTS_BODY,
      }));
      expect(shown[en.receipt.tokenDecimalsLabel]).toBe(String(decimals));
      expect(shown[en.receipt.amountLabel]).toBe(whole);
      expect(shown[en.receipt.amountBaseUnitsLabel]).toBe(WHOLE);
    });
  });

  describe('AC3 the scaler, at its edges', () => {
    const EDGES: ReadonlyArray<[string, string, number, string]> = [
      ['far fewer digits than decimals', '1', 6, '0.000001'],
      ['one fewer', '12345', 6, '0.012345'],
      ['as many', '123456', 6, '0.123456'],
      ['one more', '1234567', 6, '1.234567'],
      ['as many, ending in zeros', '100000', 6, '0.1'],
      ['zeros in the middle and at the end', '10020300', 6, '10.0203'],
      ['past the largest real token', '1', 27, `0.${zeros(26)}1`],
      ['no decimals', '1200', 0, '1200'],
      [
        'the largest uint256', '115792089237316195423570985008687907853269984665640564039457584007913129639935', 18,
        '115792089237316195423570985008687907853269984665640564039457.584007913129639935',
      ],
    ];
    it.each(EDGES)('%s: %s at %i reads %s, and typed back is the same base units', (_name, amount, decimals, shown) => {
      expect(scaleBaseUnits(amount, decimals)).toBe(shown);
      expect(toBaseUnits(shown, decimals)).toBe(amount);
    });

    it.each([['0', 6, '0'], ['0', 0, '0'], ['000', 2, '0'], ['0070', 1, '7'], ['000001', 6, '0.000001']] as const)(
      'zeros that say nothing are not shown: %s at %i reads %s', (amount, decimals, shown) => {
        expect(scaleBaseUnits(amount, decimals)).toBe(shown);
      },
    );
  });

  describe('AC4 no amount is rendered another way', () => {
    it('SENTINEL: the scan finds an amount rendered raw, in code of its own or across lines, and no attribute or comment', () => {
      expect(rendered('<dd>{row.amount}</dd><dd>\n  {format(gap.difference, 6)}\n</dd><dd label={row.amount}>{row.name}</dd>'))
        .toEqual(['row.amount', 'format(gap.difference, 6)']);
    });

    it("every rendered amount goes through the one scaler with its own decimals, but for the receipt's signed base units", async () => {
      const found = (await production()).flatMap(([file, code]) => rendered(code).map((expression) => `${file}: ${expression}`));
      expect(found, 'an amount is displayed somewhere new, or another way').toEqual([
        'features/invoices/InvoiceDetailScreen.tsx: scaleBaseUnits(invoice.amount, invoice.tokenDecimals)',
        'features/invoices/InvoiceDetailScreen.tsx: scaleBaseUnits(discrepancy.paid, invoice.tokenDecimals)',
        'features/invoices/InvoiceDetailScreen.tsx: scaleBaseUnits(discrepancy.difference, invoice.tokenDecimals)',
        'features/invoices/InvoicesScreen.tsx: scaleBaseUnits(invoice.amount, invoice.tokenDecimals)',
        'features/invoices/ReceiptScreen.tsx: scaleBaseUnits(receipt.amount, receipt.tokenDecimals)',
        'features/invoices/ReceiptScreen.tsx: receipt.amount',
      ]);
    });
  });

  it('AC5 records T131 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/131\. \*\*Base-unit scaling\.\*\*[^\n]*Verifies `baseUnitAmountsScaledByTokenDecimalsWithoutNumber`/);
  });
});
