/**
 * T122 - R55, the receipt half (`tasks.md:226`, `:183`): **a flagged payment's receipt shows the same warning.**
 *
 * The receipt carries no flag; the view takes it from its own payment, which it already reads (T115 D1). The warning
 * is the T121 value, verbatim, announced after the status line (D2, OQ-T122-1 a). An unreadable payment adds nothing
 * (D3, OQ-T122-2 a), and the signed fields are untouched. EVERY FLAGGED BODY IS BUILT (FU-T121-1).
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
const WARNING = en.invoice.addressPoisoningWarning;
const flagged = <T extends object>(body: T) => ({ ...body, addressPoisoningFlag: true });
const regionLines = (container: HTMLElement) => [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);
const words = (root: Element) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) out.push(node.textContent ?? '');
  return out.join(' ');
};
const receiptWith = (payments: unknown) =>
  visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok(payments) });
/** BUILT: another payment on the same invoice. */
const OTHER = { ...LIVE_PAYMENT, paymentUuid: '0f0f0f0f-1111-4222-8333-444444444444', state: 'SEEN', receiptUuid: null };

describe('addressPoisoningWarningOnReceipt', () => {
  describe('AC1 a flagged payment\'s receipt shows the warning, after its status (D1, D2; built, FU-T121-1)', () => {
    it.each<[string, Record<string, unknown>, string]>([
      ['ATTESTED', flagged(LIVE_PAYMENT), P.attested],
      ['HELD after ATTESTED', flagged(HELD_AFTER_ATTESTED), P.held],
    ])('%s', async (_name, payment, status) => {
      const { container } = await receiptWith([payment]);
      expect(regionLines(container)).toEqual([statusLine(status), WARNING]);
    });
  });

  describe('AC2 an unflagged payment\'s receipt shows none', () => {
    it('the live receipt: its status alone', async () => {
      expect(LIVE_PAYMENT.addressPoisoningFlag, 'the live payment is unflagged').toBe(false);
      const { container } = await receiptWith([LIVE_PAYMENT]);
      expect(regionLines(container)).toEqual([statusLine(P.attested)]);
      expect(container.textContent).not.toContain(WARNING);
    });
  });

  describe('AC3 the warning is announced: inside the live region (OQ-T122-1 a)', () => {
    it('it is a line of the status region, not of the page outside it', async () => {
      const { container } = await receiptWith([flagged(LIVE_PAYMENT)]);
      const outside = [...container.querySelectorAll('main p')].filter((p) => !p.closest('[role="status"]'));
      expect(regionLines(container), 'REACHED').toContain(WARNING);
      expect(outside.map((p) => p.textContent)).not.toContain(WARNING);
    });
  });

  describe('AC4 an unreadable payment claims nothing either way (D3, OQ-T122-2 a)', () => {
    it.each<[string, unknown]>([
      ['the payments read is a 500', 'error500'],
      ['the receipt\'s payment is missing from the list', [OTHER]],
      ['the payment carries no boolean flag', [{ ...LIVE_PAYMENT, addressPoisoningFlag: 'true' }]],
    ])('%s: the failure line alone', async (_name, answer) => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), {
        [RECEIPT_API]: ok(RECEIPT),
        [STATUS_API]: answer === 'error500'
          ? new Response(JSON.stringify({ type: 'about:blank', title: 'x', status: 500 }), { status: 500, headers: { 'content-type': 'application/problem+json' } })
          : ok(answer),
      });
      expect(regionLines(container)).toEqual([R.statusFailed]);
    });
  });

  describe('AC5 the signed receipt is unchanged', () => {
    it('a flagged payment\'s receipt lists exactly the T114 rows, verbatim, and the warning is none of them', async () => {
      const { container } = await receiptWith([flagged(LIVE_PAYMENT)]);
      expect(regionLines(container), 'REACHED').toContain(WARNING);
      expectReceiptUnchanged(container);
      expect(rows(container).map(([, value]) => value)).not.toContain(WARNING);
    });

    it('the two reads stay two: no request is added', async () => {
      const { container } = await receiptWith([flagged(LIVE_PAYMENT)]);
      expect(regionLines(container), 'REACHED').toContain(WARNING);
      expect(requests()).toEqual([`GET ${RECEIPT_API}`, `GET ${STATUS_API}`]);
    });
  });

  describe('AC6 only the receipt\'s own payment\'s flag counts', () => {
    it('its own payment unflagged, another flagged: no warning', async () => {
      const { container } = await receiptWith([flagged(OTHER), LIVE_PAYMENT]);
      expect(regionLines(container)).toEqual([statusLine(P.attested)]);
    });

    it('its own payment flagged, another unflagged: the warning', async () => {
      const { container } = await receiptWith([OTHER, flagged(LIVE_PAYMENT)]);
      expect(regionLines(container)).toEqual([statusLine(P.attested), WARNING]);
    });
  });

  describe('AC7 the same warning, naming nothing', () => {
    it('it is the T121 catalogue value, and the region names no address', async () => {
      const { container } = await receiptWith([flagged(LIVE_PAYMENT)]);
      const region = container.querySelector('[role="status"]')!;
      expect(regionLines(container), 'REACHED').toContain(WARNING);
      expect(WARNING, 'the T121 copy').toMatch(/^Warning: the sender's address closely resembles a different address that has paid this pay-to address before/);
      expect(LIVE_PAYMENT.fromAddress, 'the sentinel is a real address').toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(words(region).toLowerCase()).not.toContain(String(LIVE_PAYMENT.fromAddress).toLowerCase());
    });
  });

  describe('AC8 record', () => {
    it('records T122 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/122\. \*\*Address-poisoning warning on receipt\.\*\* A flagged receipt shows the same warning\. Verifies `addressPoisoningWarningOnReceipt`/);
    });
  });
});
