/**
 * T130 - R36, L7: **every amount in the history is a decimal string.** (`tasks.md:240`)
 *
 * T98 and T99 prove one amount, across its values. This suite proves "every": a whole list of mixed tokens and states,
 * a bad amount in any place among good ones, and the amounts inside an exported file. Single values are cited, not
 * repeated. Tests only (OQ-T130-1 a). Frozen D1-D3 (`04-frozen-task-brief.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICES_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const INVOICES_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ roles: ['MERCHANT'], ...claims })}.signature`;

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

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [path] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  for (let i = 0; i < 10; i += 1) await settle();
  return container;
}

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = undefined;
}

function pathnameOf(request: Request): string {
  return new URL(request.url, 'http://localhost').pathname;
}

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(async () => {
  await unmount();
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const INVOICES = '/api/v1/invoices';
const EXPORT = '/api/v1/exports/transactions';
const MERCHANT = '5a9d1eca-1709-431e-b862-c216d2c01304';
const UINT256_MAX = '115792089237316195423570985008687907853269984665640564039457584007913129639935';

type Row = Record<string, unknown>;
const invoice = (n: number, overrides: Row = {}): Row => ({
  invoiceUuid: `00000000-0000-4000-8000-00000000000${n}`, merchantAccountUuid: MERCHANT, chain: 'ETHEREUM',
  tokenContractAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', tokenDecimals: 6, amount: '1500000',
  payToAddress: '0xfedcbafedcbafedcbafedcbafedcbafedcbafedc', reference: `row-${n}`, state: 'OPEN',
  expiresAt: '2026-12-14T15:00:00Z', createdAt: '2026-12-14T13:00:01Z', updatedAt: '2026-12-14T13:30:00Z', ...overrides,
});

/** One digit string under five tokens, then two amounts no `Number` holds; every state. The shown forms are written out. */
const SAME = '7041963852';
const HISTORY: ReadonlyArray<{ amount: string; tokenDecimals: number; state: string; shown: string }> = [
  { amount: SAME, tokenDecimals: 18, state: 'OPEN', shown: '0.000000007041963852' },
  { amount: SAME, tokenDecimals: 0, state: 'PAID', shown: '7041963852' },
  { amount: SAME, tokenDecimals: 8, state: 'HELD', shown: '70.41963852' },
  { amount: SAME, tokenDecimals: 255, state: 'UNDERPAID', shown: `0.${'0'.repeat(245)}7041963852` },
  { amount: SAME, tokenDecimals: 6, state: 'EXPIRED', shown: '7041.963852' },
  { amount: '9007199254740993', tokenDecimals: 6, state: 'OVERPAID', shown: '9007199254.740993' },
  {
    amount: UINT256_MAX, tokenDecimals: 18, state: 'PAID',
    shown: '115792089237316195423570985008687907853269984665640564039457.584007913129639935',
  },
];
const historyBody = JSON.stringify(HISTORY.map(({ amount, tokenDecimals, state }, k) => invoice(k + 1, { amount, tokenDecimals, state })));

function serve(list: string, file?: Response): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const key = `${request.method} ${pathnameOf(request)}`;
    if (key === `GET ${INVOICES}`) return new Response(list, { status: 200, headers: { 'content-type': 'application/json' } });
    if (key === `GET ${EXPORT}` && file) return file;
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

async function history(list: string, file?: Response): Promise<HTMLElement> {
  serve(list, file);
  retainAccessToken(jwt({ sub: MERCHANT }));
  return arrive(INVOICES_ROUTE);
}

const amounts = (container: HTMLElement) => {
  const list = container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
  if (!list) return null;
  return [...list.querySelectorAll('li')].map((li) => {
    const k = [...li.querySelectorAll('dt')].findIndex((dt) => dt.textContent === en.invoices.amountLabel);
    return li.querySelectorAll('dd')[k]?.textContent ?? null;
  });
};

/** T99's watch, over several amounts: every `Number`, `parseInt` or `parseFloat` call holding three digits in a row of any. */
function watchConversions(amounts: readonly string[]) {
  const calls: string[] = [];
  const runs = new Set<string>();
  for (const digits of amounts) for (let i = 0; i + 3 <= digits.length; i += 1) runs.add(digits.slice(i, i + 3));
  const note = (name: string, args: unknown[]) => {
    for (const arg of args) {
      const text = String(arg);
      for (let i = 0; i + 3 <= text.length; i += 1) {
        if (runs.has(text.slice(i, i + 3))) {
          calls.push(`${name}(${text})`);
          return;
        }
      }
    }
  };
  const original = { Number: globalThis.Number, parseInt: globalThis.parseInt, parseFloat: globalThis.parseFloat };
  const wrappedParseInt = (...args: Parameters<typeof parseInt>) => {
    note('parseInt', args);
    return original.parseInt(...args);
  };
  const wrappedParseFloat = (...args: Parameters<typeof parseFloat>) => {
    note('parseFloat', args);
    return original.parseFloat(...args);
  };
  const wrappedNumber = new Proxy(original.Number, {
    apply(target, self, args: unknown[]) {
      note('Number', args);
      return Reflect.apply(target, self, args);
    },
    get(target, key, receiver) {
      if (key === 'parseInt') return wrappedParseInt;
      if (key === 'parseFloat') return wrappedParseFloat;
      return Reflect.get(target, key, receiver);
    },
  });
  globalThis.Number = wrappedNumber;
  globalThis.parseInt = wrappedParseInt;
  globalThis.parseFloat = wrappedParseFloat;
  return {
    calls,
    restore: () => {
      globalThis.Number = original.Number;
      globalThis.parseInt = original.parseInt;
      globalThis.parseFloat = original.parseFloat;
    },
  };
}

describe('historyAmountsAreDecimalStrings', () => {
  it("AC1 every row, in every state, is scaled by its own token's decimals", async () => {
    expect(new Set(HISTORY.map((row) => row.state)).size, 'every state is in the list').toBe(6);
    const container = await history(historyBody);
    expect(amounts(container)).toEqual(HISTORY.map((row) => row.shown));
  });

  describe('AC2 no row is converted to a number on the way', () => {
    it('SENTINEL: the watch sees a slice of any amount, not only the first', () => {
      const watch = watchConversions([SAME, UINT256_MAX]);
      try {
        Number(SAME.slice(2, 6));
        Number.parseFloat(UINT256_MAX);
        Number('255');
      } finally {
        watch.restore();
      }
      expect(watch.calls).toEqual(['Number(4196)', `parseFloat(${UINT256_MAX})`]);
    });

    it('arrival, read and render of the whole list convert none of it', async () => {
      const watch = watchConversions(HISTORY.map((row) => row.amount));
      let container: HTMLElement;
      try {
        container = await history(historyBody);
      } finally {
        watch.restore();
      }
      expect(amounts(container), 'REACHED: every amount was rendered under the watch').toHaveLength(HISTORY.length);
      expect(watch.calls).toEqual([]);
    });
  });

  describe('AC3 one bad amount fails the list, wherever it is', () => {
    // As it appears on the wire. `undefined` leaves the field out.
    it.each<[string, string | undefined]>([
      ['a number', '1500000'], ['a number with an exponent', '1e21'], ['a decimal', '"1.5"'], ['a sign', '"-1"'],
      ['an exponent, quoted', '"1e21"'], ['a leading space', '" 1500000"'], ['a trailing space', '"1500000 "'],
      ['nothing in it', '""'], ['null', 'null'], ['the right digits in an array', '["1500000"]'], ['no amount', undefined],
    ])('%s: first, in the middle or last', async (_name, wire) => {
      const good = [invoice(1, { amount: SAME }), invoice(2, { amount: SAME })];
      const bad = JSON.stringify(invoice(3, { amount: '@@' }))
        .replace(wire === undefined ? '"amount":"@@",' : '"@@"', wire ?? '');
      expect(bad, 'the bad row is as meant').not.toContain('@@');
      for (const place of [0, 1, 2]) {
        mockFetch.mockClear();
        const rows = good.map((row) => JSON.stringify(row));
        rows.splice(place, 0, bad);
        const container = await history(`[${rows.join(',')}]`);
        expect(container.querySelector('h1')?.textContent, 'REACHED: the invoices screen').toBe(en.invoices.heading);
        expect(mockFetch, 'REACHED: the list was read').toHaveBeenCalledTimes(1);
        expect(container.querySelector('[role="status"]')?.textContent, `place ${place}`).toBe(en.invoices.failed);
        expect(amounts(container)).toBeNull();
        expect(container.textContent).not.toMatch(/7041|row-/);
        await unmount();
      }
    });

    it('CONTROL: the same three rows, all good, are listed', async () => {
      const container = await history(JSON.stringify([1, 2, 3].map((n) => invoice(n, { amount: SAME }))));
      expect(amounts(container)).toEqual(['7041.963852', '7041.963852', '7041.963852']);
    });
  });

  it("AC4 an export's amounts reach the file with the digits the server sent", async () => {
    const line = (amount: string, decimals: number) => `u,p,r,ETHEREUM,0xaa,0xbb,${decimals},${amount},0xcc,f,a,s3://x\n`;
    const text = 'invoiceUuid,paymentUuid,receiptUuid,chain,txHash,tokenContractAddress,tokenDecimals,amount,payToAddress,'
      + `finalizedAt,attestedAt,receiptUri\n${line(UINT256_MAX, 18)}${line('9007199254740993', 6)}${line('1500000', 6)}`;
    let file: Blob | undefined;
    Object.assign(URL, { createObjectURL: (blob: Blob) => {
      file = blob;
      return 'blob:made-here';
    }, revokeObjectURL: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      const container = await history('[]', new Response(text, { status: 200, headers: { 'content-type': 'text/csv' } }));
      const form = [...container.querySelectorAll('form')].find((each) => each.textContent?.includes(en.export.submit))!;
      const [from, to] = form.querySelectorAll('input');
      for (const [input, day] of [[from!, '2026-12-01'], [to!, '2026-12-21']] as const) {
        await act(async () => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, day);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }
      await act(async () => {
        form.querySelector('button')!.click();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(click, 'REACHED: a file was saved').toHaveBeenCalledTimes(1);
      expect(await file!.text()).toBe(text);
    } finally {
      delete (URL as { createObjectURL?: unknown }).createObjectURL;
      delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
    }
  });

  it('AC5 records T130 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/130\. \*\*History amounts are strings\.\*\*[^\n]*Verifies `historyAmountsAreDecimalStrings`/);
  });
});
