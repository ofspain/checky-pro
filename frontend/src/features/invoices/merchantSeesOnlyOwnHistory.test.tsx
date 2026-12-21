/**
 * T128 - R36: **the invoice list shows only the signed-in merchant's invoices.** (`tasks.md:238`)
 *
 * The server scopes the list by the token's `sub`. The screen checks it: every row's `merchantAccountUuid` must be that
 * `sub`, or the whole read fails with the line it already had. That the request names no merchant is T98's AC1.
 * Frozen D1-D7 (`04-frozen-task-brief.md`).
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
const A = '5a9d1eca-1709-431e-b862-c216d2c01304';
const B = '192325f3-07c7-4b6f-8dc3-37ebce15648e';

type Row = Record<string, unknown>;
const invoice = (reference: string, merchantAccountUuid: unknown = A): Row => ({
  invoiceUuid: `00000000-0000-4000-8000-0000000000${reference.slice(-2)}`, merchantAccountUuid,
  chain: 'ETHEREUM', tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3', tokenDecimals: 6,
  amount: '1500000', payToAddress: '0x8ba1f109551bD432803012645Ac136ddd64DBA72', reference, state: 'OPEN',
  expiresAt: '2026-12-14T15:00:00Z', createdAt: '2026-12-14T13:00:01Z', updatedAt: '2026-12-14T13:30:00Z',
});
const without = (row: Row, field: string): Row => Object.fromEntries(Object.entries(row).filter(([key]) => key !== field));
const listOf = (rows: Row[]) => new Response(JSON.stringify(rows), {
  status: 200, headers: { 'content-type': 'application/json' },
});

/** One answer per read, in order. A read past the last is a failure, not a repeat. */
function answers(...replies: Array<Response | Promise<Response>>): void {
  const queue = [...replies];
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const next = `${request.method} ${pathnameOf(request)}` === `GET ${INVOICES}` ? queue.shift() : undefined;
    if (!next) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return next;
  });
}

function held() {
  let release!: (response: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

const list = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
/** The references listed, in order; null when there is no list. */
const listed = (container: HTMLElement) => {
  const ul = list(container);
  return ul && [...ul.querySelectorAll('li')].map((li) => li.textContent!.match(/ref-[ab]\d\d/)?.[0]);
};

/** The failed line in the live region, on the invoices screen, after one read - and nothing of any row. */
function expectRefused(container: HTMLElement): void {
  expect(container.querySelector('h1')?.textContent, 'REACHED: the invoices screen').toBe(en.invoices.heading);
  expect(mockFetch, 'REACHED: the list was asked for once').toHaveBeenCalledTimes(1);
  expect(container.querySelector('[role="status"]')?.textContent).toBe(en.invoices.failed);
  expect(list(container)).toBeNull();
  expect(container.textContent).not.toMatch(/ref-[ab]\d\d/);
}

async function arriveAs(sub: unknown, ...replies: Array<Response | Promise<Response>>): Promise<HTMLElement> {
  answers(...replies);
  retainAccessToken(jwt({ sub }));
  return arrive(INVOICES_ROUTE);
}

describe('merchantSeesOnlyOwnHistory', () => {
  it("AC1 the merchant's own rows show, in the server's order", async () => {
    const container = await arriveAs(A, listOf([invoice('ref-a02'), invoice('ref-a01'), invoice('ref-a03')]));
    expect(listed(container)).toEqual(['ref-a02', 'ref-a01', 'ref-a03']);
  });

  describe('AC2 one row that is not theirs fails the whole read', () => {
    it.each<[string, Row]>([
      ["another merchant's", invoice('ref-b01', B)],
      ['no owner', without(invoice('ref-b01'), 'merchantAccountUuid')],
      ['a null owner', invoice('ref-b01', null)],
      ['an empty owner', invoice('ref-b01', '')],
      ['a numeric owner', invoice('ref-b01', 7)],
      ['the right owner, in an array', invoice('ref-b01', [A])],
      ['the right owner, padded', invoice('ref-b01', ` ${A}`)],
    ])('%s: alone, first or last', async (_name, foreign) => {
      const own = [invoice('ref-a01'), invoice('ref-a02')];
      for (const rows of [[foreign], [foreign, ...own], [...own, foreign]]) {
        mockFetch.mockClear();
        expectRefused(await arriveAs(A, listOf(rows)));
        await unmount();
      }
    });

    it("neither merchant's id is on the screen, refused or shown", async () => {
      const refused = await arriveAs(A, listOf([invoice('ref-b01', B)]));
      expectRefused(refused);
      expect(refused.innerHTML).not.toMatch(new RegExp(`${A}|${B}`));
      await unmount();
      const shown = await arriveAs(A, listOf([invoice('ref-a01')]));
      expect(listed(shown)).toEqual(['ref-a01']);
      expect(shown.innerHTML).not.toMatch(new RegExp(`${A}|${B}`));
    });
  });

  // A malformed token never gets here: it carries no roles, so the route sends it home (T98 AC1).
  describe('AC3 a MERCHANT token whose `sub` cannot be used lists nothing, whatever the rows say', () => {
    it.each<[string, unknown]>([
      ['missing', undefined], ['null', null], ['empty', ''], ['blank', '  '], ['a number', 7],
    ])('%s: with a row whose owner matches it, and with an empty list', async (_name, sub) => {
      for (const rows of [[invoice('ref-a01', sub)], []]) {
        mockFetch.mockClear();
        expectRefused(await arriveAs(sub, listOf(rows)));
        await unmount();
      }
    });
  });

  describe('AC4 a second merchant in the same tab', () => {
    it("sees only their own list, with nothing of the first's left", async () => {
      const first = await arriveAs(A, listOf([invoice('ref-a01')]));
      expect(listed(first), 'REACHED: the first merchant had a list').toEqual(['ref-a01']);
      await unmount();
      const second = await arriveAs(B, listOf([invoice('ref-b01', B)]));
      expect(listed(second)).toEqual(['ref-b01']);
      expect(second.textContent).not.toContain('ref-a01');
    });

    it("the first's list, landing once the tab holds the second's token, is refused", async () => {
      const read = held();
      const container = await arriveAs(A, read.promise);
      expect(container.querySelector('[role="status"]')?.textContent, 'REACHED: the read is out').toBe(en.invoices.loading);
      retainAccessToken(jwt({ sub: B }));
      read.release(listOf([invoice('ref-a01')]));
      for (let i = 0; i < 10; i += 1) await settle();
      expectRefused(container);
    });

    it("a new token for the same merchant while the read is out changes nothing", async () => {
      const read = held();
      const container = await arriveAs(A, read.promise);
      retainAccessToken(jwt({ sub: A, jti: 'renewed' }));
      read.release(listOf([invoice('ref-a01')]));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(listed(container)).toEqual(['ref-a01']);
    });
  });

  it('AC5 records T128 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/128\. \*\*History is merchant-scoped\.\*\*[^\n]*Verifies `merchantSeesOnlyOwnHistory`/);
  });
});
