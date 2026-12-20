/**
 * T114 - R34, L8: **at ATTESTED the receipt shows its verifiable fields.** (`tasks.md:215`)
 *
 * `/app/receipts/:id` (the `receipt.issued` email's target) reads the signed receipt once and shows all fifteen
 * signed fields in the signed order (OQ-T114-1 a); an attested payment's entry links to it (OQ-T114-2 a). An unknown
 * receipt and another merchant's are the same 404, and read the same. Frozen D1-D6.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, INVOICE_DETAIL_PATH, RECEIPT_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const USER_TOKEN = `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles: ['USER'] })}.signature`;
const MERCHANT_TOKEN = `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles: ['MERCHANT'] })}.signature`;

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

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });


/** VERBATIM from the local stack (2026-12-20, T114 Phase 0 §3): the T105 merchant's receipt, its payment and invoice. */
const RECEIPT = {"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"};
const PAYMENTS_BODY = [{"paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","state":"ATTESTED","confirmations":0,"amount":"1000000","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","amountDiscrepancy":null,"addressPoisoningFlag":false,"seenAt":"2026-12-19T18:36:20.880293Z","confirmedAt":null,"finalizedAt":"2026-12-19T18:38:01.471480Z","reorgedAt":null,"attestedAt":"2026-12-19T18:38:03.983269Z","receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f"}];
const INVOICE = {"invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","reference":"t105","state":"PAID","expiresAt":"2026-12-19T19:35:02.834370Z","createdAt":"2026-12-19T18:35:03.875919Z","updatedAt":"2026-12-19T18:38:01.487553Z"};
/** VERBATIM: the 404 for an unknown receipt. Another merchant's receipt (`be79f08d…`) gave this body, `instance` aside. */
const notFound = (uuid: string) => new Response(JSON.stringify({
  type: 'https://checky.pro/problems/not-found', title: 'Receipt not found', status: 404, instance: `/api/v1/receipts/${uuid}`,
}), { status: 404, headers: { 'content-type': 'application/problem+json' } });
const OTHER_MERCHANTS = 'be79f08d-a61a-4f7d-8a83-167a76d93c46';
const UNKNOWN = '00000000-0000-4000-8000-000000000000';

const R = en.receipt;
const pathnameOf = (request: Request) => new URL(request.url, 'http://localhost').pathname;
const requests = () => mockFetch.mock.calls.map(([input]) => `${(input as Request).method} ${pathnameOf(input as Request)}`);
type Answer = Response | (() => Response) | Error;

async function visit(path: string, answers: Record<string, Answer>, token = MERCHANT_TOKEN) {
  mockFetch.mockImplementation(async (input) => {
    const answer = answers[pathnameOf(input as Request)];
    if (answer === undefined) throw new Error(`unexpected request: ${(input as Request).url}`);
    if (answer instanceof Error) throw answer;
    return typeof answer === 'function' ? answer() : answer.clone();
  });
  retainAccessToken(token);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  for (let i = 0; i < 10; i += 1) await settle();
  return { container, router };
}
const receiptAt = (uuid: string) => RECEIPT_PATH.replace(':id', uuid);
const RECEIPT_API = `/api/v1/receipts/${RECEIPT.receiptUuid}`;
const rows = (container: HTMLElement) => [...container.querySelectorAll('main dt')]
  .map((dt) => [dt.textContent, dt.nextElementSibling?.textContent] as const);
const region = (container: HTMLElement) => container.querySelector('[role="status"]')?.textContent;
const heading = (container: HTMLElement) => container.querySelector('main h1')?.textContent;

describe('receiptShowsVerifiableFieldsAtAttested', () => {
  describe('AC1 every signed field, in the signed order (D1, D5)', () => {
    it('shows the fifteen fields of the live receipt, labelled, in the contract order, with the amount also scaled', async () => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT) });
      expect(heading(container)).toBe(R.heading);
      const shown = rows(container);
      expect(shown.map(([label]) => label)).toEqual([
        R.receiptUuidLabel, R.invoiceUuidLabel, R.paymentUuidLabel, R.merchantAccountUuidLabel, R.chainLabel, R.txHashLabel,
        R.tokenLabel, R.tokenDecimalsLabel, R.amountLabel, R.amountBaseUnitsLabel, R.payToLabel, R.fromLabel,
        R.finalizedAtLabel, R.signatureLabel, R.kmsKeyIdLabel, R.signedAtLabel,
      ]);
      // The signed order IS the body's key order (`payments.yaml:308`); the scaled amount is the one row added.
      const signedOrder = Object.keys(RECEIPT);
      expect(signedOrder).toHaveLength(15);
      const verbatim = shown.filter(([label]) => label !== R.amountLabel && label !== R.finalizedAtLabel && label !== R.signedAtLabel);
      expect(verbatim.map(([, value]) => value)).toEqual(
        signedOrder.filter((key) => key !== 'finalizedAt' && key !== 'signedAt').map((key) => String(RECEIPT[key as keyof typeof RECEIPT])),
      );
      expect(shown.find(([label]) => label === R.amountLabel)?.[1], '1000000 base units at 6 decimals').toBe('1');
    });

    it('keeps each signed timestamp exactly as signed', async () => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT) });
      const times = [...container.querySelectorAll('main dd time')].map((time) => time.getAttribute('datetime'));
      expect(times).toEqual([RECEIPT.finalizedAt, RECEIPT.signedAt]);
    });

    it('reads the receipt once, at its own path, and starts no timer', async () => {
      const interval = vi.spyOn(window, 'setInterval');
      const timeout = vi.spyOn(window, 'setTimeout');
      // T115 D4: the receipt, then - once - its own invoice's payments, for the status beside it.
      const STATUS_API = `/api/v1/invoices/${RECEIPT.invoiceUuid}/payments`;
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok(PAYMENTS_BODY) });
      expect(rows(container), 'REACHED: the receipt rendered').toHaveLength(16);
      expect(requests()).toEqual([`GET ${RECEIPT_API}`, `GET ${STATUS_API}`]);
      expect(interval).not.toHaveBeenCalled();
      expect(timeout.mock.calls.filter(([, ms]) => typeof ms === 'number' && ms >= 1000)).toEqual([]);
    });
  });

  describe('AC2 an attested payment links its receipt (D2)', () => {
    const DETAIL = INVOICE_DETAIL_PATH.replace(':id', INVOICE.invoiceUuid);
    const detailAnswers = {
      [`/api/v1/invoices/${INVOICE.invoiceUuid}`]: ok(INVOICE),
      [`/api/v1/invoices/${INVOICE.invoiceUuid}/payments`]: ok(PAYMENTS_BODY),
      [RECEIPT_API]: ok(RECEIPT),
    };

    it('the live ATTESTED entry has one "View receipt" link, to its receipt', async () => {
      const { container } = await visit(DETAIL, detailAnswers);
      const entry = container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`);
      expect(entry?.textContent, 'REACHED: the attested entry rendered').toContain(en.paymentState.attested);
      const links = [...container.querySelectorAll('a[href*="receipts/"]')];
      expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
        [en.invoice.viewReceipt, `${APP_BASENAME}/${receiptAt(RECEIPT.receiptUuid)}`],
      ]);
      expect(entry!.contains(links[0]!)).toBe(true);
      expect(requests(), 'the detail itself reads no receipt').not.toContain(`GET ${RECEIPT_API}`);
    });

    it('following it opens the receipt', async () => {
      const { container, router } = await visit(DETAIL, detailAnswers);
      const link = container.querySelector<HTMLAnchorElement>('a[href*="receipts/"]');
      await act(async () => {
        link!.focus();
        link!.click();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(router.state.location.pathname).toBe(`${APP_BASENAME}/${receiptAt(RECEIPT.receiptUuid)}`);
      expect(rows(container).find(([label]) => label === R.signatureLabel)?.[1]).toBe(RECEIPT.signature);
    });
  });

  describe('AC3 not found reads the same for an unknown receipt and another merchant\'s; anything else fails (D3)', () => {
    it('an unknown receipt\'s 404 reads "No receipt was found."', async () => {
      const { container } = await visit(receiptAt(UNKNOWN), { [`/api/v1/receipts/${UNKNOWN}`]: notFound(UNKNOWN) });
      expect(region(container)).toBe(R.notFound);
      expect(rows(container)).toEqual([]);
    });

    it('another merchant\'s receipt reads exactly the same as an unknown one', async () => {
      const unknown = await visit(receiptAt(UNKNOWN), { [`/api/v1/receipts/${UNKNOWN}`]: notFound(UNKNOWN) });
      const unknownText = unknown.container.textContent;
      await act(async () => mounted!.root.unmount());
      mounted!.container.remove();
      mounted = undefined;
      const other = await visit(receiptAt(OTHER_MERCHANTS), { [`/api/v1/receipts/${OTHER_MERCHANTS}`]: notFound(OTHER_MERCHANTS) });
      expect(region(other.container)).toBe(R.notFound);
      expect(other.container.textContent).toBe(unknownText);
    });

    it('a malformed id reads "No receipt was found." and sends nothing', async () => {
      const { container } = await visit(receiptAt('not-a-uuid'), {});
      expect(region(container)).toBe(R.notFound);
      expect(requests()).toEqual([]);
    });

    it.each<[string, Answer]>([
      ['a 500', new Response('{}', { status: 500, headers: { 'content-type': 'application/problem+json' } })],
      ['a 403', new Response('{}', { status: 403, headers: { 'content-type': 'application/problem+json' } })],
      ['a network failure', new TypeError('Failed to fetch')],
      ['a 200 that is not a receipt', ok([RECEIPT])],
    ])('%s reads "The receipt could not be loaded." and shows no field', async (_name, answer) => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: answer });
      expect(region(container)).toBe(R.failed);
      expect(rows(container)).toEqual([]);
    });
  });

  describe('AC4 the reader is strict: any missing or mistyped field fails the whole read (D4)', () => {
    it.each(Object.keys(RECEIPT))('without %s, nothing is shown', async (field) => {
      const { [field as keyof typeof RECEIPT]: _gone, ...rest } = RECEIPT;
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(rest) });
      expect(region(container)).toBe(R.failed);
      expect(rows(container)).toEqual([]);
    });

    it.each<[string, Record<string, unknown>]>([
      ['tokenDecimals as a string', { tokenDecimals: '6' }],
      ['tokenDecimals not whole', { tokenDecimals: 6.5 }],
      ['tokenDecimals above 255', { tokenDecimals: 256 }],
      ['amount with a decimal point', { amount: '1.000000' }],
      ['amount as a number', { amount: 1000000 }],
      ['signature as null', { signature: null }],
    ])('%s fails the read', async (_name, change) => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok({ ...RECEIPT, ...change }) });
      expect(region(container)).toBe(R.failed);
      expect(rows(container)).toEqual([]);
    });
  });

  describe('AC5 the receipt is MERCHANT\'s (D6)', () => {
    it('a session without MERCHANT is sent home, and nothing is read', async () => {
      const { container, router } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT) }, USER_TOKEN);
      expect(router.state.location.pathname).toBe(`${APP_BASENAME}/${HOME_PATH}`);
      expect(requests().filter((line) => line.includes('/receipts/'))).toEqual([]);
      expect(container.textContent).not.toContain(RECEIPT.signature);
    });
  });

  describe('AC6 record', () => {
    it('records T114 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/114\. \*\*Receipt at attestation\.\*\* At ATTESTED the receipt shows its verifiable fields\. Verifies `receiptShowsVerifiableFieldsAtAttested`/);
    });
  });
});
