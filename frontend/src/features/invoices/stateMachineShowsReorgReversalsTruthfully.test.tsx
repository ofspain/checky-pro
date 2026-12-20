/**
 * T106 - R32, L8: **a reorg CONFIRMING to SEEN: the backward move is shown as it happened.** (`tasks.md:203`)
 *
 * A payment whose `reorgedAt` is set shows "Moved back by a chain reorganisation" with when, in whatever state it is
 * now, and names NO earlier state: the payment carries none (OQ-T106-1 a). The path still marks only the current
 * step. An absent `reorgedAt` means not reorged (the contract does not require it); a non-string fails the read.
 *
 * CONFIRMING -> SEEN cannot be produced on the local stack: the confirmation event races ahead of the payment and is
 * dropped (FU-T105-1), so no payment reaches CONFIRMING. Its body here is BUILT from the code
 * (`PaymentRepository.markSeenIfConfirming`: state SEEN, `reorgedAt` set, `seenAt`/`confirmedAt` kept) and labelled.
 * SEEN -> WATCHING is live. Frozen D1-D5 (`04-human-approval.md`).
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
 * VERBATIM from the local stack (2026-12-19, T106 Phase 0): an invoice paid, SEEN at 19:15:44, then anvil
 * `evm_revert` to a snapshot before the transfer and 8 new blocks: the server recorded SEEN -> WATCHING, and the
 * payment came back WATCHING with `reorgedAt` set and `seenAt` kept.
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
/** BUILT, not captured (see the header): what `markSeenIfConfirming` leaves - SEEN, `confirmedAt` and `reorgedAt` set. */
const REORGED_TO_SEEN = {
  ...REORGED_TO_WATCHING,
  state: 'SEEN',
  confirmations: 3,
  confirmedAt: '2026-12-19T19:15:52.000000Z',
};
/** BUILT: the same payment after it moved forward again to ATTESTED; `reorgedAt` is historical and stays. */
const REORGED_THEN_ATTESTED = {
  ...REORGED_TO_SEEN,
  state: 'ATTESTED',
  confirmations: 0,
  amount: '1000000',
  fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  finalizedAt: '2026-12-19T19:17:10.000000Z',
  attestedAt: '2026-12-19T19:17:10.300000Z',
  receiptUuid: '101fd719-7004-47df-8346-becb74f5fad1',
};
/** The same payment never reorged: the shape T105 renders. */
const NEVER_REORGED = { ...REORGED_TO_SEEN, confirmedAt: null, reorgedAt: null };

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

describe('stateMachineShowsReorgReversalsTruthfully', () => {
  describe('AC1 the backward move is shown, when it happened, in the state it left the payment in', () => {
    it.each([
      ['CONFIRMING -> SEEN (built from the code: unreachable live, FU-T105-1)', REORGED_TO_SEEN, P.seen, 2],
      ['SEEN -> WATCHING (live)', REORGED_TO_WATCHING, P.watching, 1],
    ] as ReadonlyArray<[string, typeof REORGED_TO_SEEN, string, number]>)('%s', async (_name, payment, status, step) => {
      const container = await detail([payment]);
      const [entry] = entries(container);
      // T119 D2: SEEN and WATCHING still count, so the payment's own count sits between the status and the move back.
      expect(labelsOf(entry!)).toEqual([en.invoice.paymentStateLabel, en.invoice.confirmationsLabel, en.invoice.movedBackLabel]);
      expect(fieldsOf(entry!)[1]![1]?.textContent).toBe(String(payment.confirmations));
      expect(fieldsOf(entry!)[0]![1]?.textContent).toBe(status);
      const time = movedBack(entry!)!.querySelector('time');
      expect(time?.getAttribute('dateTime'), 'the reorg time, as sent').toBe(payment.reorgedAt);
      expect(marked(stepsOf(entry!)!), 'the path marks where it stands now, nothing else')
        .toEqual([[step, 'step', 'font-semibold']]);
    });

    it('a reorged payment that has since moved forward still shows the move back, and its current step', async () => {
      const container = await detail([REORGED_THEN_ATTESTED]);
      const [entry] = entries(container);
      expect(fieldsOf(entry!)[0]![1]?.textContent).toBe(P.attested);
      expect(movedBack(entry!)?.querySelector('time')?.getAttribute('dateTime')).toBe(REORGED_THEN_ATTESTED.reorgedAt);
      expect(marked(stepsOf(entry!)!)).toEqual([[5, 'step', 'font-semibold']]);
    });

    it('a held payment that was reorged shows the move back too: the line is about history, not the path', async () => {
      const container = await detail([{ ...REORGED_TO_SEEN, state: 'HELD' }]);
      const [entry] = entries(container);
      expect(labelsOf(entry!)).toEqual([en.invoice.paymentStateLabel, en.invoice.movedBackLabel]);
      expect(entry!.querySelector('ol')).toBeNull();
    });
  });

  describe('AC2 truthful: no reversal claimed that the payment does not record, and no earlier state named', () => {
    it.each([
      ['reorgedAt null', NEVER_REORGED],
      ['reorgedAt absent (the contract does not require it)', (() => {
        const { reorgedAt: _omitted, ...rest } = NEVER_REORGED;
        return rest;
      })()],
    ])('%s: no moved-back line, the T105 entry exactly', async (_name, payment) => {
      const container = await detail([payment]);
      const [entry] = entries(container);
      // T119 D2: a SEEN payment shows its count; nothing else follows the status.
      expect(labelsOf(entry!)).toEqual([en.invoice.paymentStateLabel, en.invoice.confirmationsLabel]);
      expect(entry!.querySelector('time')).toBeNull();
    });

    it('the line names no state it moved back from: no step name but the current one appears outside the path', async () => {
      for (const payment of [REORGED_TO_SEEN, REORGED_TO_WATCHING]) {
        const container = await detail([payment]);
        const [entry] = entries(container);
        const outsidePath = [...entry!.querySelectorAll('dl')].map((dl) => dl.textContent ?? '').join(' ');
        // REACHED: the moved-back line is there, so the absence below is about its words.
        expect(outsidePath).toContain(en.invoice.movedBackLabel);
        const others = STEP_NAMES.filter((name) => name !== (payment.state === 'SEEN' ? P.seen : P.watching));
        for (const name of others) expect(outsidePath, `${payment.state}: ${name}`).not.toContain(name);
        expect(outsidePath).not.toMatch(/\bfrom\b/i);
        if (mounted) {
          const { root, container: c } = mounted;
          await act(async () => {
            root.unmount();
          });
          c.remove();
          mounted = undefined;
        }
        resetTabSessionBoundary();
      }
    });
  });

  describe('AC3 the reader', () => {
    it.each([
      ['a number', 1766171760],
      ['an object', { at: REORGED_TO_SEEN.reorgedAt }],
      ['a boolean', true],
    ])('a reorgedAt that is %s fails the whole read', async (_name, reorgedAt) => {
      const container = await detail([NEVER_REORGED, { ...REORGED_TO_SEEN, paymentUuid: 'x', reorgedAt }]);
      expect(paymentsList(container)).toBeNull();
      expect(regionLines(container)).toEqual([en.invoice.paymentsFailed]);
    });

    it('a reorged and a never-reorged payment side by side: the line on the first only', async () => {
      const container = await detail([REORGED_TO_SEEN, { ...NEVER_REORGED, paymentUuid: 'other' }]);
      expect(entries(container).map((entry) => movedBack(entry) !== null)).toEqual([true, false]);
    });
  });

  describe('AC4 copy and record', () => {
    it('the frozen copy, word for word (D3)', () => {
      expect(en.invoice.movedBackLabel).toBe('Moved back by a chain reorganisation');
    });

    it('records T106 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/106\. \*\*Reorg CONFIRMING to SEEN\.\*\* The backward move is shown as it happened\. Verifies `stateMachineShowsReorgReversalsTruthfully`/);
    });
  });
});
