/**
 * T105 - R32, L8: **the payment view shows CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED in that order.**
 * (`tasks.md:202`)
 *
 * Each payment on the invoice detail shows its status and, off HELD, the six verification steps of the forward path as
 * an ordered list, with ONLY the payment's current step marked (`aria-current="step"`). No step is marked as passed:
 * measured on the local stack, a real payment goes SEEN -> FINALIZED -> ATTESTED and never enters WATCHING or
 * CONFIRMING (00 §5), so marking what came before would claim states the server did not record (L8; OQ-T105-1 a).
 * FINALIZED's status reads "Finalized, receipt pending" (`agents.md:75`); HELD is "On hold" and has no path.
 * Frozen D1-D7 (`04-human-approval.md`).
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
 * VERBATIM from the local stack (2026-12-19, Phase 6): one invoice paid with 1.0 of the local token, its payments read
 * polled every 250 ms through SEEN, FINALIZED and ATTESTED; the invoice read after. `amount` is "0" at SEEN, against the
 * contract's "null until finality" (FU-T105-1), and `confirmations` is 0 from FINALIZED on.
 */
const ID = '0c105011-f30c-44dd-ba4a-d167aaf4565f';
const INVOICE = {
  invoiceUuid: ID,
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
  invoiceUuid: ID,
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
/** The entry's status. Its fields are pinned EXACTLY: Status alone, or - T119 D2 - Status then the payment's own
 * confirmation count, for a state still counting (WATCHING, SEEN, CONFIRMING). */
const statusOf = (entry: Element, payment: unknown) => {
  const { state, confirmations } = payment as { state: string; confirmations: number };
  const counting = ['WATCHING', 'SEEN', 'CONFIRMING'].includes(state);
  const dts = [...entry.querySelectorAll('dt')];
  expect(dts.map((dt) => dt.textContent))
    .toEqual(counting ? [en.invoice.paymentStateLabel, en.invoice.confirmationsLabel] : [en.invoice.paymentStateLabel]);
  if (counting) expect(dts[1]!.nextElementSibling?.textContent).toBe(String(confirmations));
  return dts[0]!.nextElementSibling?.textContent;
};
const stepsOf = (entry: Element) => entry.querySelector(`ol[aria-label="${en.invoice.paymentStepsLabel}"]`);
const stepTexts = (steps: Element) => [...steps.querySelectorAll(':scope > li')].map((li) => li.textContent);
const marked = (steps: Element) => [...steps.querySelectorAll(':scope > li')]
  .map((li, k) => [k, li.getAttribute('aria-current'), li.className] as const)
  .filter(([, current, className]) => current !== null || className.includes('font-semibold'));
const regionLines = (container: HTMLElement) =>
  [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);

describe('paymentForwardPathRendersInOrder', () => {
  describe('AC1 the six forward states, in order, with only the current one marked', () => {
    it.each([
      ['CREATED (synthetic: never entered, measured)', { ...SEEN, state: 'CREATED' }, 0, P.created],
      ['WATCHING (synthetic: never entered, measured)', { ...SEEN, state: 'WATCHING' }, 1, P.watching],
      ['SEEN (live)', SEEN, 2, P.seen],
      ['CONFIRMING (synthetic: never entered, measured)', { ...SEEN, state: 'CONFIRMING' }, 3, P.confirming],
      ['FINALIZED (live)', FINALIZED, 4, P.finalizedStatus],
      ['ATTESTED (live)', ATTESTED, 5, P.attested],
    ] as ReadonlyArray<[string, unknown, number, string]>)('%s', async (_name, payment, step, status) => {
      const container = await detail([payment]);
      const [entry, ...rest] = entries(container);
      expect(rest, 'one payment, one entry').toEqual([]);
      expect(statusOf(entry!, payment)).toBe(status);
      const steps = stepsOf(entry!);
      expect(steps, 'the verification steps are an ordered list').not.toBeNull();
      expect(stepTexts(steps!)).toEqual(STEP_NAMES);
      expect(marked(steps!), 'exactly this step is current, and nothing else is marked')
        .toEqual([[step, 'step', 'font-semibold']]);
    });

    it('the step names are the forward path, in agents.md\'s order, word for word', () => {
      expect(STEP_NAMES).toEqual(['Created', 'Watching', 'Seen', 'Confirming', 'Finalized', 'Attested']);
    });
  });

  describe('AC2 truthful: nothing claimed that the payment does not say', () => {
    it('an ATTESTED payment marks no earlier step as passed, though WATCHING and CONFIRMING never happened', async () => {
      const container = await detail([ATTESTED]);
      const steps = stepsOf(entries(container)[0]!)!;
      expect(steps.querySelectorAll('[aria-current]')).toHaveLength(1);
      // REACHED: the one marked item exists, so the absence of any other mark is about the others.
      expect(steps.querySelector('[aria-current="step"]')?.textContent).toBe(P.attested);
      const others = [...steps.querySelectorAll(':scope > li')].filter((li) => !li.hasAttribute('aria-current'));
      expect(others).toHaveLength(5);
      for (const li of others) expect(li.attributes, li.textContent ?? '').toHaveLength(0);
    });

    it('FINALIZED says the receipt is still to come; "pending" appears nowhere else', async () => {
      for (const [payment, pending] of [[FINALIZED, true], [SEEN, false], [ATTESTED, false]] as const) {
        const container = await detail([payment]);
        expect(/pending/i.test(container.textContent ?? ''), payment.state).toBe(pending);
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

    it('HELD shows "On hold" and no path: it is not a step, and where it was entered from is not shown', async () => {
      const held = { ...FINALIZED, state: 'HELD' };
      const container = await detail([held]);
      const [entry] = entries(container);
      // T111 D1: this held payment has no receipt, so it reads R56's neutral words.
      expect(statusOf(entry!, held)).toBe(P.heldNoReceipt);
      expect(entry!.querySelector('ol'), 'no verification steps for a held payment').toBeNull();
      expect(container.textContent).not.toMatch(/pending/i);
    });
  });

  describe('AC3 the reader: every payment shown or the read fails, never one quietly left out', () => {
    it('two payments are shown in the server\'s order, each with its own path and its own current step', async () => {
      const second = { ...ATTESTED, paymentUuid: '6d85fef6-3dec-45c8-955a-1eca079b8373' };
      const container = await detail([SEEN, second]);
      const both = entries(container);
      expect(both.map((entry, k) => statusOf(entry, [SEEN, second][k]))).toEqual([P.seen, P.attested]);
      expect(both.map((entry) => marked(stepsOf(entry)!).map(([k]) => k))).toEqual([[2], [5]]);
    });

    it.each([
      ['an unknown state', { ...SEEN, state: 'PENDING' }],
      ['a lower-case state', { ...SEEN, state: 'seen' }],
      ['an invoice state', { ...SEEN, state: 'PAID' }],
      ['no state', { ...SEEN, state: undefined }],
      ['no paymentUuid', { ...SEEN, paymentUuid: undefined }],
      ['a numeric paymentUuid', { ...SEEN, paymentUuid: 7 }],
    ])('%s fails the whole read: the payments-failed line, no payments list, the invoice still shown', async (_name, bad) => {
      const container = await detail([ATTESTED, bad]);
      expect(paymentsList(container)).toBeNull();
      expect(regionLines(container)).toEqual([en.invoice.paymentsFailed]);
      expect(container.querySelector('main > dl')?.textContent).toContain(INVOICE.reference);
    });

    it('no payments: no payments list and no line about them', async () => {
      const container = await detail([]);
      expect(paymentsList(container)).toBeNull();
      expect(container.querySelector('ol')).toBeNull();
      expect(regionLines(container)).toEqual([]);
    });

    it('the payments are read once: no second request for the path', async () => {
      await detail([SEEN]);
      expect(mockFetch.mock.calls.map((call) => pathnameOf(call[0] as Request)).filter((path) => path === PAYMENTS))
        .toHaveLength(1);
    });
  });

  describe('AC4 copy and record', () => {
    it('the frozen copy, word for word (D5)', () => {
      expect({ ...en.paymentState, ...{
        paymentsLabel: en.invoice.paymentsLabel, paymentStateLabel: en.invoice.paymentStateLabel,
        paymentStepsLabel: en.invoice.paymentStepsLabel,
      } }).toEqual({
        created: 'Created', watching: 'Watching', seen: 'Seen', confirming: 'Confirming', finalized: 'Finalized',
        attested: 'Attested', finalizedStatus: 'Finalized, receipt pending', held: 'On hold',
        heldNoReceipt: 'On hold, no receipt issued',
        paymentsLabel: 'Payments', paymentStateLabel: 'Status', paymentStepsLabel: 'Verification steps',
      });
    });

    it('no key name leaks', async () => {
      const container = await detail([SEEN, { ...FINALIZED, paymentUuid: 'x' }, { ...ATTESTED, paymentUuid: 'y', state: 'HELD' }]);
      expect(entries(container)).toHaveLength(3);
      expect(container.textContent).not.toMatch(/paymentState\.|invoices?\./);
    });

    it('records T105 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/105\. \*\*Forward path order\.\*\* The payment view shows CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED in that order\. Verifies `paymentForwardPathRendersInOrder`/);
    });
  });
});
