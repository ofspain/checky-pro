/**
 * T112 - R33, L8: **no receipt before attestation: no receipt renders at CREATED through FINALIZED.** (`tasks.md:212`)
 *
 * No screen renders a receipt yet; this is the guard T114's receipt view must pass. The rule is the payment's STATE,
 * not the field: even a contract-violating body that carries a `receiptUuid` before ATTESTED ("null until attested",
 * `payments.yaml:420`) gets no receipt request, no receipt link, and its uuid shown nowhere - at arrival and across a
 * T110 refresh. A pre-attestation hold is HELD with no receipt (T111); HELD with one is T115's. Frozen D1-D3.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { REFRESH_INTERVAL_MS } from './paymentState';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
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

/** VERBATIM from the local stack, T105 Phase 6 (2026-12-19): SEEN, FINALIZED, ATTESTED; the invoice read after (PAID). */
const ID_A = '0c105011-f30c-44dd-ba4a-d167aaf4565f';
const INVOICE = {
  invoiceUuid: ID_A,
  merchantAccountUuid: '55acfd03-eef5-4433-985f-35957cc77d64',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0x0351D859962956c0539C86BEB6cB94720a187b89',
  reference: 't105',
  state: 'PAID',
  expiresAt: '2026-12-19T19:51:41.944635Z',
  createdAt: '2026-12-19T18:51:42.648527Z',
  updatedAt: '2026-12-19T18:51:56.868266Z',
};
const SEEN = {
  paymentUuid: 'f86aec0f-c092-43d4-9ad7-1eb41d00a3c7',
  invoiceUuid: ID_A,
  chain: 'ETHEREUM',
  txHash: '0x61700a087c3664a44e9206f7a8e31b18b388162d50f6f1f8304391ca589a5b32',
  state: 'SEEN',
  confirmations: 2,
  amount: '0',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: null,
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T18:51:48.828850Z',
  confirmedAt: null,
  finalizedAt: null,
  reorgedAt: null,
  attestedAt: null,
  receiptUuid: null,
};
const FINALIZED = {
  ...SEEN,
  state: 'FINALIZED',
  confirmations: 0,
  amount: '1000000',
  fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  finalizedAt: '2026-12-19T18:51:56.856690Z',
};
const ATTESTED = {
  ...FINALIZED,
  state: 'ATTESTED',
  attestedAt: '2026-12-19T18:51:57.095461Z',
  receiptUuid: '101fd719-7004-47df-8346-becb74f5fad1',
};

const ID_B = '8340d632-5a0b-49ed-8f56-1e3cfb6ad363';
const INVOICE_B = {
  invoiceUuid: ID_B,
  merchantAccountUuid: 'd830be92-9979-496d-8863-d4ae1a419b44',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xD66F32A7C2F14b7624de9Eef594081628d3c67F7',
  reference: 't105',
  state: 'OPEN',
  expiresAt: '2026-12-19T20:15:32.037763Z',
  createdAt: '2026-12-19T19:15:32.845947Z',
  updatedAt: '2026-12-19T19:16:00.910303Z',
};
const REORGED_TO_WATCHING = {
  paymentUuid: '48d5d68e-cd58-4934-84f9-0a8f1b3ade63',
  invoiceUuid: ID_B,
  chain: 'ETHEREUM',
  txHash: '0x18d90cbdb7f468cd1dd99050a7d3d3233fcb0071a1a6124aadbe7c6859039e71',
  state: 'WATCHING',
  confirmations: 1,
  amount: '0',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: null,
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T19:15:44.662809Z',
  confirmedAt: null,
  finalizedAt: null,
  reorgedAt: '2026-12-19T19:16:00.794276Z',
  attestedAt: null,
  receiptUuid: null,
};
const ID_C = '08df896c-58c2-4b6c-adde-93ff4fe871ce';
const INVOICE_C = {
  invoiceUuid: ID_C,
  merchantAccountUuid: '6f514eab-7a14-422e-a4cb-f5e62eecfa7a',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xaee5D57d44Cca4226ABA60Bcae0554D163e1274d',
  reference: 't105',
  state: 'HELD',
  expiresAt: '2026-12-19T21:05:02.004662Z',
  createdAt: '2026-12-19T20:05:03.273577Z',
  updatedAt: '2026-12-19T20:05:23.330688Z',
};
const HELD_AFTER_FINALIZED = {
  paymentUuid: '60af2938-4832-41d4-b0b1-7e9806a5dcaf',
  invoiceUuid: ID_C,
  chain: 'ETHEREUM',
  txHash: '0xd11e0aa63ad16dbb424f78d5c0d83ab65ce834cce083415c0324e60d6ae2af53',
  state: 'HELD',
  confirmations: 0,
  amount: '1000000',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc',
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T20:05:13.208328Z',
  confirmedAt: null,
  finalizedAt: '2026-12-19T20:05:23.168938Z',
  reorgedAt: null,
  attestedAt: null,
  receiptUuid: null,
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
type Answer = () => Promise<Response>;
const ok = (body: unknown): Answer => async () => json(200, body);
const status = (code: number): Answer => async () => json(code, { type: 'about:blank', title: 'x', status: code });
const reject: Answer = async () => {
  throw new TypeError('Failed to fetch');
};
/** One read cycle's two answers. A script's last step repeats. */
type Step = { invoice: Answer; payments: Answer };
const step = (invoice: unknown, payments: unknown): Step => ({ invoice: ok(invoice), payments: ok(payments) });

let visibility: DocumentVisibilityState = 'visible';
const setVisibility = async (value: DocumentVisibilityState) => {
  visibility = value;
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (let i = 0; i < 10; i += 1) await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});
afterEach(() => {
  vi.useRealTimers();
});

const invoiceGets = (id: string) => mockFetch.mock.calls
  .filter(([input]) => new URL((input as Request).url).pathname === `/api/v1/invoices/${id}`).length;

async function open(id: string, script: Step[]): Promise<HTMLElement> {
  let cycle = -1;
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === `/api/v1/invoices/${id}`) {
      cycle += 1;
      return script[Math.min(cycle, script.length - 1)]!.invoice();
    }
    if (request.method === 'GET' && path === `/api/v1/invoices/${id}/payments`) {
      return script[Math.min(cycle, script.length - 1)]!.payments();
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
  retainAccessToken(MERCHANT_TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', id)}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  for (let i = 0; i < 10; i += 1) await settle();
  expect(container.querySelector('main > dl'), 'REACHED: the invoice rendered').not.toBeNull();
  return container;
}

const tick = async () => {
  await act(async () => {
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
  });
  for (let i = 0; i < 10; i += 1) await settle();
};

/** BUILT: the T105 invoice as it read before payment, OPEN. */
const INVOICE_A_OPEN = { ...INVOICE, state: 'OPEN', updatedAt: INVOICE.createdAt };
/** BUILT: CREATED is never entered live (FU-T105-1). */
const BUILT_CREATED = { ...SEEN, state: 'CREATED', confirmations: 0, seenAt: null };
/** BUILT: CONFIRMING is never entered live (FU-T105-1). */
const BUILT_CONFIRMING = { ...SEEN, state: 'CONFIRMING', confirmations: 3, confirmedAt: '2026-12-19T18:51:52.000000Z' };
const VIOLATING_RECEIPT = '0f0f0f0f-1111-4222-8333-444444444444';
/** CONTRACT-VIOLATING: a receiptUuid before ATTESTED. The SPA must not trust it. */
const withReceipt = <T extends object>(body: T) => ({ ...body, receiptUuid: VIOLATING_RECEIPT });

const exposed = (root: Element) =>
  [root.textContent ?? '', ...[root, ...root.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value))]
    .join(' ');
const receiptRequests = () => mockFetch.mock.calls
  .filter(([input]) => new URL((input as Request).url).pathname.startsWith('/api/v1/receipts/')).length;
const statusText = (container: HTMLElement) =>
  [...container.querySelectorAll('dt')].find((dt) => dt.textContent === en.invoice.paymentStateLabel)?.nextElementSibling?.textContent;

const P = en.paymentState;
// The words are T105's (FINALIZED) and T111's (HELD) - cited, not restated.
const CASES: ReadonlyArray<[string, Record<string, unknown>, string]> = [
  ['CREATED (built)', BUILT_CREATED, P.created],
  ['WATCHING (live, after a reorg)', REORGED_TO_WATCHING, P.watching],
  ['SEEN (live)', SEEN, P.seen],
  ['CONFIRMING (built)', BUILT_CONFIRMING, P.confirming],
  ['FINALIZED (live)', FINALIZED, P.finalizedStatus],
  ['CREATED, carrying a receiptUuid (contract-violating)', withReceipt(BUILT_CREATED), P.created],
  ['WATCHING, carrying a receiptUuid (contract-violating)', withReceipt(REORGED_TO_WATCHING), P.watching],
  ['SEEN, carrying a receiptUuid (contract-violating)', withReceipt(SEEN), P.seen],
  ['CONFIRMING, carrying a receiptUuid (contract-violating)', withReceipt(BUILT_CONFIRMING), P.confirming],
  ['FINALIZED, carrying a receiptUuid (contract-violating)', withReceipt(FINALIZED), P.finalizedStatus],
  ['HELD before attestation (live, no receipt)', HELD_AFTER_FINALIZED, P.heldNoReceipt],
];

describe('receiptNotShownBeforeAttested', () => {
  describe('AC1-AC3 no receipt request, link or uuid, at arrival and across a refresh', () => {
    it.each(CASES)('%s', async (_name, payment, words) => {
      const container = await open(ID_A, [step(INVOICE_A_OPEN, [payment])]);
      for (const moment of ['arrival', 'after a refresh']) {
        if (moment !== 'arrival') await tick();
        expect(statusText(container), `${moment}: REACHED, the payment rendered`).toBe(words);
        expect(receiptRequests(), `${moment}: no receipt request`).toBe(0);
        expect(container.querySelector('a[href*="receipts/"]'), `${moment}: no receipt link`).toBeNull();
        if (typeof payment.receiptUuid === 'string') {
          expect(exposed(document.body), `${moment}: the uuid shown nowhere`).not.toContain(payment.receiptUuid);
        }
      }
      expect(invoiceGets(ID_A), 'REACHED: the refresh happened').toBe(2);
    });
  });

  describe('AC4 record', () => {
    it('records T112 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/112\. \*\*No receipt before attestation\.\*\* No receipt renders at CREATED through FINALIZED\. Verifies `receiptNotShownBeforeAttested`/);
    });
  });
});
