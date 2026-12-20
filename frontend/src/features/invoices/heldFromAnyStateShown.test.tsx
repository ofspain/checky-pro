/**
 * T108 - R32, L8: **HELD from any state: HELD appears as the current state whatever state preceded it.**
 * (`tasks.md:206`)
 *
 * A HELD body keeps the evidence of how far the payment had got - `seenAt`, `confirmedAt`, `finalizedAt`, `attestedAt`
 * and `receiptUuid`, `reorgedAt` - and none of it may make the entry read as anything but "On hold": no step list, no
 * step name, no "receipt pending", no receipt. T105 covers the minimal HELD body; this covers the predecessors'
 * evidence. Frozen D1-D3 (`04-human-approval.md`).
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

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

/**
 * VERBATIM from the local stack (2026-12-19, T108 Phase 0): `bin/chain pay-blocked` from the sender local screening
 * blocks, then finality; the server recorded SEEN -> FINALIZED -> HELD, and the invoice went HELD.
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
/** Synthetic HELD-after-SEEN body: the live stack cannot produce this transition (00 §3); built from the measured
 * shape by clearing what SEEN had not reached. */
const HELD_AFTER_SEEN = { ...HELD_AFTER_FINALIZED, confirmations: 1, amount: '0', fromAddress: null, finalizedAt: null };
/** Synthetic HELD-after-CONFIRMING body (00 §3; CONFIRMING is never entered live, FU-T105-1). */
const HELD_AFTER_CONFIRMING = { ...HELD_AFTER_SEEN, confirmations: 3, confirmedAt: '2026-12-19T20:05:18.000000Z' };
/** Synthetic HELD-after-ATTESTED body: ATTESTED -> HELD (a reorg after attestation, L11) was not produced live (00 §2). */
const HELD_AFTER_ATTESTED = {
  ...HELD_AFTER_FINALIZED,
  attestedAt: '2026-12-19T20:05:23.300000Z',
  receiptUuid: '101fd719-7004-47df-8346-becb74f5fad1',
};
/** Synthetic reorged HELD body: a payment moved back, then held. */
const HELD_AFTER_REORG = { ...HELD_AFTER_SEEN, reorgedAt: '2026-12-19T20:05:16.000000Z' };

const PAYMENTS = `/api/v1/invoices/${ID}/payments`;
const pathnameOf = (request: Request) => new URL(request.url, 'http://localhost').pathname;

async function detail(payments: unknown): Promise<HTMLElement> {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = pathnameOf(request);
    if (request.method === 'GET' && path === `/api/v1/invoices/${ID}`) return ok(INVOICE);
    if (request.method === 'GET' && path === PAYMENTS) return ok(payments);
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
  // REACHED: the invoice itself rendered, so every absence below is about the payments, not a blank screen.
  expect(container.querySelector('main > dl'), 'the invoice rendered').not.toBeNull();
  return container;
}

const P = en.paymentState;
const STEP_NAMES = [P.created, P.watching, P.seen, P.confirming, P.finalized, P.attested];
const paymentsList = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"]`);
const entries = (container: HTMLElement) => {
  const list = paymentsList(container);
  expect(list, 'the payments list rendered').not.toBeNull();
  return [...list!.querySelectorAll(':scope > li')];
};
/** An entry's fields as label → the `dd`. */
const fieldsOf = (entry: Element) => [...entry.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling] as const);
const labelsOf = (entry: Element) => fieldsOf(entry).map(([label]) => label);
const movedBack = (entry: Element) => fieldsOf(entry).find(([label]) => label === en.invoice.movedBackLabel)?.[1] ?? null;
const stepsOf = (entry: Element) => entry.querySelector(`ol[aria-label="${en.invoice.paymentStepsLabel}"]`);
const stepTexts = (steps: Element) => [...steps.querySelectorAll(':scope > li')].map((li) => li.textContent);
const marked = (steps: Element) => [...steps.querySelectorAll(':scope > li')]
  .map((li, k) => [k, li.getAttribute('aria-current'), li.className] as const)
  .filter(([, current, className]) => current !== null || className.includes('font-semibold'));
const regionLines = (container: HTMLElement) =>
  [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);

const FINALIZED_LINE = en.paymentState.finalizedStatus;

describe('heldFromAnyStateShown', () => {
  describe('AC1-AC2 On hold, whatever came before', () => {
    // T111 D1: a held payment with no receipt reads R56's neutral words; the ATTESTED one, with a receipt, "On hold".
    it.each([
      ['FINALIZED (live)', HELD_AFTER_FINALIZED, [en.invoice.paymentStateLabel], P.heldNoReceipt],
      ['SEEN (built)', HELD_AFTER_SEEN, [en.invoice.paymentStateLabel], P.heldNoReceipt],
      ['CONFIRMING (built)', HELD_AFTER_CONFIRMING, [en.invoice.paymentStateLabel], P.heldNoReceipt],
      ['ATTESTED, with a receiptUuid (built)', HELD_AFTER_ATTESTED, [en.invoice.paymentStateLabel], P.held],
      ['a reorg (built)', HELD_AFTER_REORG, [en.invoice.paymentStateLabel, en.invoice.movedBackLabel], P.heldNoReceipt],
    ] as ReadonlyArray<[string, typeof HELD_AFTER_FINALIZED, string[], string]>)('held after %s', async (_name, payment, labels, words) => {
      const container = await detail([payment]);
      const [entry] = entries(container);
      expect(fieldsOf(entry!)[0]![1]?.textContent).toBe(words);
      expect(labelsOf(entry!)).toEqual(labels);
      expect(entry!.querySelector('ol'), 'no step list').toBeNull();
    });
  });

  describe('AC3 the earlier evidence claims nothing', () => {
    it.each([
      ['FINALIZED (live)', HELD_AFTER_FINALIZED],
      ['SEEN (built)', HELD_AFTER_SEEN],
      ['CONFIRMING (built)', HELD_AFTER_CONFIRMING],
      ['ATTESTED, with a receiptUuid (built)', HELD_AFTER_ATTESTED],
      ['a reorg (built)', HELD_AFTER_REORG],
    ] as ReadonlyArray<[string, typeof HELD_AFTER_FINALIZED]>)('held after %s: no step name, no "receipt pending", no link but to its own receipt', async (_name, payment) => {
      const container = await detail([payment]);
      const [entry] = entries(container);
      const text = entry!.textContent ?? '';
      // REACHED: the entry rendered its status, so the absences are about this entry.
      expect(text).toContain(P.held);
      for (const name of [...STEP_NAMES, FINALIZED_LINE]) expect(text, name).not.toContain(name);
      // T115 D3: a hold after attestation keeps its signed receipt, so that entry - and only that one - links it;
      // every other hold has no receipt and links nothing.
      const receipt = (payment as { receiptUuid?: string | null }).receiptUuid ?? null;
      expect([...entry!.querySelectorAll('a')].map((a) => a.getAttribute('href')), 'the receipt link, and no other')
        .toEqual(receipt === null ? [] : [`/app/receipts/${receipt}`]);
    });
  });

  describe('AC4 record', () => {
    it('records T108 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/108\. \*\*HELD from any state\.\*\* HELD appears as the current state whatever state preceded it\. Verifies `heldFromAnyStateShown`/);
    });
  });
});
