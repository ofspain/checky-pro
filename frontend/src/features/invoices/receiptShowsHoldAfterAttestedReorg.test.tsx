/**
 * T115 - R34, L8: **a HELD state after attestation shows alongside the receipt.** (`tasks.md:216`)
 *
 * The receipt carries no state, so its view reads its payment's from the receipt's own invoice (OQ-T115-1 a) and says
 * it in the live region: "Payment status: On hold" beside the fifteen unchanged signed fields. A status the server
 * cannot give is said to be unknown - never shown as attested. A held entry with a receipt links it (OQ-T115-2 a).
 *
 * BUILT: payment-service never enters HELD after ATTESTED today (FU-T115-1: `applyReorged` treats ATTESTED as stale,
 * though its L11 says MUST), so the held body is the live T114 payment with `state: 'HELD'` and everything else kept -
 * the contract's shape for the state (`PaymentResponse.java:13`: attestedAt set, receiptUuid set). Frozen D1-D5.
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

const LIVE_PAYMENT = PAYMENTS_BODY[0]!;
/** BUILT (FU-T115-1): the live attested payment, held after attestation; the signed receipt is unchanged (L11). */
const HELD_AFTER_ATTESTED = { ...LIVE_PAYMENT, state: 'HELD' };
const STATUS_API = `/api/v1/invoices/${RECEIPT.invoiceUuid}/payments`;
const P = en.paymentState;
const statusLine = (status: string) => R.paymentStatus.replace('{{status}}', status);
const LABELS = [
  R.receiptUuidLabel, R.invoiceUuidLabel, R.paymentUuidLabel, R.merchantAccountUuidLabel, R.chainLabel, R.txHashLabel,
  R.tokenLabel, R.tokenDecimalsLabel, R.amountLabel, R.amountBaseUnitsLabel, R.payToLabel, R.fromLabel,
  R.finalizedAtLabel, R.signatureLabel, R.kmsKeyIdLabel, R.signedAtLabel,
];
/** The fifteen signed fields, exactly as T114 shows them: every label, and each verbatim value. */
function expectReceiptUnchanged(container: HTMLElement) {
  const shown = rows(container);
  expect(shown.map(([label]) => label)).toEqual(LABELS);
  const values = Object.fromEntries(shown);
  for (const [key, label] of [['receiptUuid', R.receiptUuidLabel], ['txHash', R.txHashLabel], ['signature', R.signatureLabel],
    ['kmsKeyId', R.kmsKeyIdLabel], ['amount', R.amountBaseUnitsLabel], ['fromAddress', R.fromLabel]] as const) {
    expect(values[label], key).toBe(String(RECEIPT[key]));
  }
}
const heldReceipt = () => visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok([HELD_AFTER_ATTESTED]) });

describe('receiptShowsHoldAfterAttestedReorg', () => {
  describe('AC1 the hold shows beside the unchanged receipt (D1, D2)', () => {
    it('a held payment\'s receipt says "Payment status: On hold", in the live region, its fifteen fields unchanged', async () => {
      const { container } = await heldReceipt();
      expect(region(container)).toBe(statusLine(P.held));
      expectReceiptUnchanged(container);
    });

    it('an attested payment\'s receipt says "Payment status: Attested"', async () => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok(PAYMENTS_BODY) });
      expect(region(container)).toBe(statusLine(P.attested));
      expectReceiptUnchanged(container);
    });

    it('the status comes from the receipt\'s own payment, not another on the invoice', async () => {
      const other = { ...LIVE_PAYMENT, paymentUuid: '11111111-2222-4333-8444-555555555555', state: 'ATTESTED' };
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), {
        [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok([other, HELD_AFTER_ATTESTED]),
      });
      expect(region(container)).toBe(statusLine(P.held));
    });

    it('reads the receipt, then its own invoice\'s payments, once each', async () => {
      const { container } = await heldReceipt();
      expect(rows(container), 'REACHED').toHaveLength(16);
      expect(requests()).toEqual([`GET ${RECEIPT_API}`, `GET ${STATUS_API}`]);
    });
  });

  describe('AC2 a status the server cannot give is unknown, never "Attested" (D2)', () => {
    it.each<[string, Answer]>([
      ['a 500', new Response('{}', { status: 500, headers: { 'content-type': 'application/problem+json' } })],
      ['a 404', new Response('{}', { status: 404, headers: { 'content-type': 'application/problem+json' } })],
      ['a network failure', new TypeError('Failed to fetch')],
      ['an unreadable list', ok([{ ...HELD_AFTER_ATTESTED, state: 'ON_HOLD' }])],
      ['a list without this payment', ok([{ ...LIVE_PAYMENT, paymentUuid: '11111111-2222-4333-8444-555555555555' }])],
    ])('%s reads "The payment status could not be loaded.", the receipt still shown', async (_name, answer) => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: answer });
      expect(region(container)).toBe(R.statusFailed);
      expect(container.textContent).not.toContain(P.attested);
      expectReceiptUnchanged(container);
    });

    it.each<[string, string, Record<string, Answer>]>([
      ['not found', receiptAt(UNKNOWN), { [`/api/v1/receipts/${UNKNOWN}`]: notFound(UNKNOWN) }],
      ['unreadable', receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok({ ...RECEIPT, signature: null }) }],
      ['malformed', receiptAt('not-a-uuid'), {}],
    ])('a receipt %s reads no payment status at all', async (_name, path, answers) => {
      const { container } = await visit(path, answers);
      expect(region(container), 'REACHED: the receipt\'s own outcome').toMatch(new RegExp(`^(${R.notFound}|${R.failed})$`));
      expect(requests().filter((line) => line.includes('/payments'))).toEqual([]);
    });
  });

  describe('AC3 a held entry with a receipt links it (D3)', () => {
    const DETAIL = INVOICE_DETAIL_PATH.replace(':id', INVOICE.invoiceUuid);
    const answers = {
      [`/api/v1/invoices/${INVOICE.invoiceUuid}`]: ok(INVOICE),
      [STATUS_API]: ok([HELD_AFTER_ATTESTED]),
      [RECEIPT_API]: ok(RECEIPT),
    };

    it('the held entry reads "On hold" and links its receipt, once', async () => {
      const { container } = await visit(DETAIL, answers);
      const entry = container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`);
      expect(entry?.textContent, 'REACHED').toContain(P.held);
      expect([...container.querySelectorAll('a[href*="receipts/"]')].map((a) => [a.textContent, a.getAttribute('href')]))
        .toEqual([[en.invoice.viewReceipt, `${APP_BASENAME}/${receiptAt(RECEIPT.receiptUuid)}`]]);
    });

    it('following it opens the receipt, with the hold beside it', async () => {
      const { container } = await visit(DETAIL, answers);
      const link = container.querySelector<HTMLAnchorElement>('a[href*="receipts/"]');
      await act(async () => {
        link!.focus();
        link!.click();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(region(container)).toBe(statusLine(P.held));
      expectReceiptUnchanged(container);
    });

    it('a hold before attestation has no receipt, and links none', async () => {
      const before = { ...HELD_AFTER_ATTESTED, attestedAt: null, receiptUuid: null };
      const { container } = await visit(DETAIL, { ...answers, [STATUS_API]: ok([before]) });
      expect(container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`)?.textContent, 'REACHED')
        .toContain(P.heldNoReceipt);
      expect(container.querySelector('a[href*="receipts/"]')).toBeNull();
    });
  });

  describe('AC4 nothing names a reason', () => {
    // T111's words (`heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx:160`) and the reorg's own.
    const REASON_WORDS = ['block', 'sanction', 'screen', 'compliance', 'risk', 'flag', 'reason', 'pending', 'reorg', 'revoked'];
    it('the held receipt\'s view says no reason, in text or attribute', async () => {
      const { container } = await heldReceipt();
      expect(region(container), 'REACHED').toBe(statusLine(P.held));
      const seen = [container.textContent ?? '', ...[...container.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value))]
        .join(' ').toLowerCase();
      expect(REASON_WORDS.filter((word) => seen.includes(word))).toEqual([]);
    });
  });

  describe('AC5 record', () => {
    it('records T115 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/115\. \*\*Hold after attested reorg\.\*\* A HELD state after attestation shows alongside the receipt\. Verifies `receiptShowsHoldAfterAttestedReorg`/);
    });
  });
});
