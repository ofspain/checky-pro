/**
 * T109 - R32, L8: **HELD never called pending.** (`tasks.md:207`, `agents.md:76`)
 *
 * Five cases already pin this surface by surface (T109 00 §1: the list's state word and its catalogue, a minimal held
 * payment, held predecessors, FINALIZED alone saying "pending"); they are not restated. This adds the whole detail
 * screen for the pair the server produces - a HELD invoice with a HELD payment - text and every attribute; and an
 * allowlist over the invoice and payment words, so a new "pending" anywhere in them fails here. Frozen D1-D3.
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

const PENDING = /pending/i;

describe('heldNeverLabelledPending', () => {
  describe('AC1 the whole detail screen for a held invoice with a held payment', () => {
    it('"On hold" twice - the invoice and the payment - and "pending" nowhere in the text', async () => {
      expect([INVOICE.state, HELD_AFTER_FINALIZED.state]).toEqual(['HELD', 'HELD']);
      await detail([HELD_AFTER_FINALIZED]);
      const text = document.body.textContent ?? '';
      expect(text.split(P.held).length - 1, 'REACHED: both held words rendered').toBe(2);
      expect(text).not.toMatch(PENDING);
    });

    it('no attribute of any element says "pending"', async () => {
      await detail([HELD_AFTER_FINALIZED]);
      const all = [...document.body.querySelectorAll('*')];
      // REACHED: the screen rendered, attributes and all.
      expect(all.some((el) => el.getAttribute('aria-label') === en.invoice.paymentsLabel)).toBe(true);
      const hits = all.flatMap((el) => [...el.attributes].filter((a) => PENDING.test(a.value)).map((a) => `${el.tagName} ${a.name}`));
      expect(hits).toEqual([]);
    });
  });

  describe('AC2 the words', () => {
    it('among invoice, invoices and paymentState words, only finalizedStatus says "pending"', () => {
      const groups = { invoice: en.invoice, invoices: en.invoices, paymentState: en.paymentState } as Record<string, Record<string, unknown>>;
      const hits = Object.entries(groups).flatMap(([group, words]) =>
        Object.entries(words).filter(([, value]) => typeof value === 'string' && PENDING.test(value)).map(([key]) => `${group}.${key}`));
      expect(hits).toEqual(['paymentState.finalizedStatus']);
    });
  });

  describe('AC3 record', () => {
    it('records T109 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/109\. \*\*HELD never called pending\.\*\* HELD is never labelled pending\. Verifies `heldNeverLabelledPending`/);
    });
  });
});
