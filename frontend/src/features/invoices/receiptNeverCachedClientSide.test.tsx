/**
 * T116 - R34, R57: **a receipt is never stored by the service worker or client storage.** (`tasks.md:217`)
 *
 * T11 classifies the receipt path NetworkOnly (`serviceWorkerNeverCachesApiResponses.test.ts:172`), the server answers
 * both reads `Cache-Control: no-store` (measured, T116 00 §1), and L16 keeps storage to the auth modules. Nothing had
 * watched a receipt actually being shown: here every storage surface is spied across the receipt views, and the
 * invoices folder is scanned. Frozen D1-D4.
 */
import { readdir, readFile } from 'node:fs/promises';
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
import { isCacheableRequest, isNetworkOnlyRequest } from '../../pwa/apiRequestPolicy';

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

const SECRETS = [RECEIPT.signature, RECEIPT.receiptUuid, RECEIPT.txHash];
let surfaces: { setItem: ReturnType<typeof vi.spyOn>; cachesOpen: ReturnType<typeof vi.fn>; idbOpen: ReturnType<typeof vi.fn> };
// D2: installed before any render - a spy put in afterwards sees nothing (measured in the token suite).
beforeEach(() => {
  const cachesOpen = vi.fn();
  const idbOpen = vi.fn();
  vi.stubGlobal('caches', { open: cachesOpen });
  vi.stubGlobal('indexedDB', { open: idbOpen });
  surfaces = { setItem: vi.spyOn(Storage.prototype, 'setItem'), cachesOpen, idbOpen };
});

function expectNothingStored(container: HTMLElement) {
  expect(container.textContent, 'REACHED: the signed receipt is on screen').toContain(RECEIPT.signature);
  expect((globalThis as { caches?: { open?: unknown } }).caches?.open, 'the caches stub is in place').toBe(surfaces.cachesOpen);
  expect((globalThis as { indexedDB?: { open?: unknown } }).indexedDB?.open, 'the indexedDB stub is in place').toBe(surfaces.idbOpen);
  expect(surfaces.setItem).not.toHaveBeenCalled();
  expect(surfaces.cachesOpen).not.toHaveBeenCalled();
  expect(surfaces.idbOpen).not.toHaveBeenCalled();
  for (const storage of [localStorage, sessionStorage]) {
    const held = Object.keys(storage).map((key) => `${key}=${storage.getItem(key)}`).join('\n');
    for (const secret of SECRETS) expect(held).not.toContain(secret);
  }
}

const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const STORAGE_API = /localStorage|sessionStorage|indexedDB|caches\.|cookieStore|document\.cookie/;

describe('receiptNeverCachedClientSide', () => {
  describe('AC1 the service worker never caches either read (D1)', () => {
    it.each([
      ['the receipt', RECEIPT_API],
      ['its payment\'s status', STATUS_API],
    ])('%s is NetworkOnly, never cacheable', (_name, path) => {
      const url = new URL(path, 'http://localhost');
      expect(isNetworkOnlyRequest(url)).toBe(true);
      expect(isCacheableRequest(url)).toBe(false);
    });

    it('T11 still names the receipt among the bodies it never caches', async () => {
      const t11 = await readFile(join(srcDir, 'pwa', 'serviceWorkerNeverCachesApiResponses.test.ts'), 'utf8');
      expect(t11).toContain("['receipt', '/api/v1/receipts/");
    });
  });

  describe('AC2 showing a receipt stores nothing (D2)', () => {
    it('the attested receipt', async () => {
      const { container } = await visit(receiptAt(RECEIPT.receiptUuid), { [RECEIPT_API]: ok(RECEIPT), [STATUS_API]: ok(PAYMENTS_BODY) });
      expectNothingStored(container);
    });

    it('the held receipt', async () => {
      const { container } = await heldReceipt();
      expect(region(container), 'REACHED: the hold').toBe(statusLine(P.held));
      expectNothingStored(container);
    });

    it('the invoice detail, its link, and the receipt it opens', async () => {
      const { container } = await visit(INVOICE_DETAIL_PATH.replace(':id', INVOICE.invoiceUuid), {
        [`/api/v1/invoices/${INVOICE.invoiceUuid}`]: ok(INVOICE), [STATUS_API]: ok(PAYMENTS_BODY), [RECEIPT_API]: ok(RECEIPT),
      });
      const link = container.querySelector<HTMLAnchorElement>('a[href*="receipts/"]');
      expect(link, 'REACHED: the link').not.toBeNull();
      await act(async () => {
        link!.focus();
        link!.click();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expectNothingStored(container);
    });
  });

  describe('AC3 no invoices module names a storage API (D3)', () => {
    it('finds none, having read ReceiptScreen\'s code, and the pattern catches a violation', async () => {
      const dir = join(srcDir, 'features', 'invoices');
      const files = (await readdir(dir)).filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)).sort();
      const code = new Map<string, string>();
      for (const name of files) code.set(name, strip(await readFile(join(dir, name), 'utf8')));
      expect(code.get('ReceiptScreen.tsx'), 'the scan read the receipt screen\'s real code').toContain('export function ReceiptScreen');
      expect(STORAGE_API.test(strip("localStorage.setItem('r', receipt);")), 'the pattern catches a violation').toBe(true);
      expect([...code].filter(([, text]) => STORAGE_API.test(text)).map(([name]) => name)).toEqual([]);
    });
  });

  describe('AC4 record', () => {
    it('records T116 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/116\. \*\*Receipt not cached\.\*\* A receipt is never stored by the service worker or client storage\. Verifies `receiptNeverCachedClientSide`/);
    });
  });
});
