/**
 * T111 - R56, L8: **HELD before attestation is neutral.** (`tasks.md:209`)
 *
 * A payment held before attestation - no receipt; the contract's `receiptUuid` is "null until attested" - reads R56's
 * "On hold, no receipt issued" (OQ-T111-1 a) and reveals no reason: no word that implies one, and not the blocked
 * sender's address the body carries. A held payment WITH a receipt keeps "On hold" (T115). Frozen D1-D5.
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

/**
 * VERBATIM from the local stack, captured in T108 Phase 0 (2026-12-19): `bin/chain pay-blocked` then finality; the
 * server recorded SEEN -> FINALIZED -> HELD and the invoice went HELD. Duplicated here (D1).
 */
const ID = '08df896c-58c2-4b6c-adde-93ff4fe871ce';
const INVOICE = {
  invoiceUuid: ID,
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
  invoiceUuid: ID,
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
type Step = { invoice: unknown; payments: unknown };

async function open(script: Step[]): Promise<HTMLElement> {
  let cycle = -1;
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === `/api/v1/invoices/${ID}`) {
      cycle += 1;
      return json(200, script[Math.min(cycle, script.length - 1)]!.invoice);
    }
    if (request.method === 'GET' && path === `/api/v1/invoices/${ID}/payments`) {
      return json(200, script[Math.min(cycle, script.length - 1)]!.payments);
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
  retainAccessToken(MERCHANT_TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', ID)}`],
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
const detail = (payments: unknown) => open([{ invoice: INVOICE, payments }]);

const P = en.paymentState;
const paymentsList = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"]`);
const entries = (container: HTMLElement) => [...(paymentsList(container)?.querySelectorAll(':scope > li') ?? [])];
const statusOf = (entry: Element) =>
  [...entry.querySelectorAll('dt')].find((dt) => dt.textContent === en.invoice.paymentStateLabel)?.nextElementSibling?.textContent;
const regionLines = (container: HTMLElement) =>
  [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);
/** Everything a reader or assistive technology can get from an element: its text and every attribute value. */
const exposed = (root: Element) =>
  [root.textContent ?? '', ...[root, ...root.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value))]
    .join(' ').toLowerCase();
const REASON_WORDS = ['block', 'sanction', 'screen', 'compliance', 'risk', 'flag', 'reason', 'pending'];

describe('heldWithoutReceiptShowsNeutralCopyRevealingNoReason', () => {
  describe('AC1 held before attestation reads the neutral state', () => {
    it('the live held payment, no receipt, reads "On hold, no receipt issued"', async () => {
      expect([HELD_AFTER_FINALIZED.attestedAt, HELD_AFTER_FINALIZED.receiptUuid], 'held before attestation').toEqual([null, null]);
      const [entry] = entries(await detail([HELD_AFTER_FINALIZED]));
      expect(statusOf(entry!)).toBe(P.heldNoReceipt);
    });

    it('a receiptUuid absent from the body reads as none issued', async () => {
      const { receiptUuid: _omitted, ...absent } = HELD_AFTER_FINALIZED;
      const [entry] = entries(await detail([absent]));
      expect(statusOf(entry!)).toBe(P.heldNoReceipt);
    });
  });

  describe('AC2 it reveals no reason', () => {
    it('no word in the entry, text or attribute, implies a reason', async () => {
      const [entry] = entries(await detail([HELD_AFTER_FINALIZED]));
      const seen = exposed(entry!);
      expect(seen, 'REACHED: the neutral words are there').toContain(P.heldNoReceipt.toLowerCase());
      expect(REASON_WORDS.filter((word) => seen.includes(word))).toEqual([]);
    });

    it("the blocked sender's address appears nowhere on the screen", async () => {
      expect(HELD_AFTER_FINALIZED.fromAddress, 'the body carries it').toMatch(/^0x[0-9a-f]{40}$/);
      await detail([HELD_AFTER_FINALIZED]);
      const seen = exposed(document.body);
      expect(seen).toContain(P.heldNoReceipt.toLowerCase());
      expect(seen).not.toContain(HELD_AFTER_FINALIZED.fromAddress.toLowerCase());
    });
  });

  describe('AC3 the receipt decides, and only for HELD', () => {
    it('a held payment with a receipt keeps "On hold" (T115)', async () => {
      const withReceipt = { ...HELD_AFTER_FINALIZED, attestedAt: '2026-12-19T20:05:23.300000Z', receiptUuid: '101fd719-7004-47df-8346-becb74f5fad1' };
      const [entry] = entries(await detail([withReceipt]));
      expect(statusOf(entry!)).toBe(P.held);
    });

    it('every other state keeps its words, receipt or not', async () => {
      const cases = [['FINALIZED', null, P.finalizedStatus], ['ATTESTED', '101fd719-7004-47df-8346-becb74f5fad1', P.attested], ['SEEN', null, P.seen]] as const;
      const container = await detail(cases.map(([state, receiptUuid], k) => ({
        ...HELD_AFTER_FINALIZED, paymentUuid: `aaaaaaaa-0000-4000-8000-00000000000${k}`, state, receiptUuid,
      })));
      expect(entries(container).map(statusOf)).toEqual(cases.map(([, , words]) => words));
    });
  });

  describe('AC4 the reader', () => {
    it.each([['a number', 7], ['an object', { uuid: 'x' }], ['a boolean', false]])('a receiptUuid that is %s fails the whole read', async (_name, receiptUuid) => {
      const container = await detail([{ ...HELD_AFTER_FINALIZED, receiptUuid }]);
      expect(paymentsList(container)).toBeNull();
      expect(regionLines(container)).toEqual([en.invoice.paymentsFailed]);
    });
  });

  describe('AC5 the live announcement uses the same words', () => {
    it('polled from SEEN to a held payment with no receipt, it announces "Payment status: On hold, no receipt issued" once', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      try {
        const seen = { ...HELD_AFTER_FINALIZED, state: 'SEEN', finalizedAt: null };
        const container = await open([{ invoice: { ...INVOICE, state: 'OPEN' }, payments: [seen] }, { invoice: INVOICE, payments: [HELD_AFTER_FINALIZED] }]);
        expect(regionLines(container)).toEqual([]);
        await act(async () => {
          vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
        });
        for (let i = 0; i < 10; i += 1) await settle();
        expect(regionLines(container)).toEqual([en.invoice.paymentStatusChanged.replace('{{status}}', P.heldNoReceipt)]);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('AC6 copy and record', () => {
    it('the frozen words (D1)', () => {
      expect([P.heldNoReceipt, P.held]).toEqual(['On hold, no receipt issued', 'On hold']);
    });

    it('records T111 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/111\. \*\*HELD before attestation is neutral\.\*\* A compliance hold before attestation shows neutral copy that reveals no reason\. Verifies `heldWithoutReceiptShowsNeutralCopyRevealingNoReason`/);
    });
  });
});
