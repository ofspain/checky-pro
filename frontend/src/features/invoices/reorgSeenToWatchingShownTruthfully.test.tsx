/**
 * T107 - R32, L8: **a reorg SEEN to WATCHING: the second backward move is shown as it happened.** (`tasks.md:205`)
 *
 * T106 renders every reversal and its `SEEN -> WATCHING (live)` case asserts the line and the mark; that is not
 * restated. What is specific to this move: the payment KEEPS `seenAt` while standing before SEEN again, so the truthful
 * view must neither show that time nor mark SEEN as reached; and it carries no `confirmedAt`, so the line must rest on
 * `reorgedAt` alone. Frozen D1-D3 (`04-human-approval.md`).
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
 * VERBATIM from the local stack, captured in T106 Phase 0 (2026-12-19): an invoice paid, SEEN at 19:15:44, then anvil
 * `evm_revert` to a snapshot before the transfer and 8 new blocks; the server recorded SEEN -> WATCHING. Duplicated
 * here (D1): this suite imports nothing from another.
 */
const ID = '8340d632-5a0b-49ed-8f56-1e3cfb6ad363';
const INVOICE = {
  invoiceUuid: ID,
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
  invoiceUuid: ID,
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

describe('reorgSeenToWatchingShownTruthfully', () => {
  describe('AC1 the payment stands at Watching again', () => {
    it('status Watching, only WATCHING marked, and the move back shown while confirmedAt is null as sent', async () => {
      expect(REORGED_TO_WATCHING.confirmedAt).toBeNull();
      const container = await detail([REORGED_TO_WATCHING]);
      const [entry] = entries(container);
      expect(fieldsOf(entry!)[0]![1]?.textContent).toBe(P.watching);
      expect(marked(stepsOf(entry!)!)).toEqual([[1, 'step', 'font-semibold']]);
      expect(movedBack(entry!), 'the line, with no confirmedAt to lean on').not.toBeNull();
    });
  });

  describe('AC2 the kept seenAt claims nothing', () => {
    it('the only time shown is reorgedAt: seenAt is never rendered', async () => {
      expect(REORGED_TO_WATCHING.seenAt, 'the body does carry it').toBeTruthy();
      const container = await detail([REORGED_TO_WATCHING]);
      const [entry] = entries(container);
      expect([...entry!.querySelectorAll('time')].map((time) => time.getAttribute('dateTime')))
        .toEqual([REORGED_TO_WATCHING.reorgedAt]);
    });

    it('SEEN and every step after it carry no mark at all, though the payment was once seen', async () => {
      const container = await detail([REORGED_TO_WATCHING]);
      const items = [...stepsOf(entries(container)[0]!)!.querySelectorAll('li')];
      // REACHED: all six steps rendered, so the absences below are about these items.
      expect(items.map((li) => li.textContent)).toEqual(STEP_NAMES);
      for (const li of items.slice(2)) expect(li.getAttributeNames(), li.textContent ?? '').toEqual([]);
    });
  });

  describe('AC3 the line rests on reorgedAt alone', () => {
    it('with seenAt and confirmedAt both null the line still shows, with reorgedAt', async () => {
      const container = await detail([{ ...REORGED_TO_WATCHING, seenAt: null, confirmedAt: null }]);
      const time = movedBack(entries(container)[0]!)?.querySelector('time');
      expect(time?.getAttribute('dateTime')).toBe(REORGED_TO_WATCHING.reorgedAt);
    });
  });

  describe('AC4 record', () => {
    it('records T107 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/107\. \*\*Reorg SEEN to WATCHING\.\*\* The second backward move is shown as it happened\. Verifies `reorgSeenToWatchingShownTruthfully`/);
    });
  });
});
