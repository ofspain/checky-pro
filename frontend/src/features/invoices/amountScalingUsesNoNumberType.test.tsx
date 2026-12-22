/**
 * T132 - R37, L7: **the scaling path uses string or bigint arithmetic only.** (`tasks.md:242`)
 *
 * Measured in Phase 0: five numeric conversions on the path passed every invoice case, because the checks went by a
 * variable's name or watched only the list. Here the path's files are parsed, and every numeric operation in them must be
 * one written below; and the detail, the receipt and the create form are watched as they run. Tests only. Frozen D1, D2
 * (`04-frozen-task-brief.md`).
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH, INVOICES_PATH, RECEIPT_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const { parseSync } = await import('vite');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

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

/** VERBATIM from the local stack (2026-12-20, T114): a receipt, its payment and its invoice. */
const RECEIPT = {"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"};
const PAYMENTS_BODY = [{"paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","state":"ATTESTED","confirmations":0,"amount":"1000000","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","amountDiscrepancy":null,"addressPoisoningFlag":false,"seenAt":"2026-12-19T18:36:20.880293Z","confirmedAt":null,"finalizedAt":"2026-12-19T18:38:01.471480Z","reorgedAt":null,"attestedAt":"2026-12-19T18:38:03.983269Z","receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f"}];
const INVOICE = {"invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","reference":"t105","state":"PAID","expiresAt":"2026-12-19T19:35:02.834370Z","createdAt":"2026-12-19T18:35:03.875919Z","updatedAt":"2026-12-19T18:38:01.487553Z"};
const ID = INVOICE.invoiceUuid;
const MERCHANT = INVOICE.merchantAccountUuid;

/** Six digits in a row: long enough that an id, a date or a count does not hold them by chance. */
const RUN = 6;
/** T99's watch (D2 there), over runs of RUN digits of several amounts. Records each call holding one. */
function watchConversions(...amounts: string[]) {
  const calls: string[] = [];
  const runs = new Set<string>();
  for (const amount of amounts) for (let i = 0; i + RUN <= amount.length; i += 1) runs.add(amount.slice(i, i + RUN));
  const note = (name: string, args: unknown[]) => {
    for (const arg of args) {
      const text = String(arg);
      for (let i = 0; i + RUN <= text.length; i += 1) {
        if (runs.has(text.slice(i, i + RUN))) {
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

/** Twelve digits, under the 16 at which a guarded conversion stops; and twenty, which no `Number` holds. */
const AMOUNTS = [['704196385290', '704196385200', '90'], ['70419638529007199254', '70419638520000000000', '9007199254']] as const;

/** Answers each path given; a POST gets `created`. Anything else is a test failure. */
function serve(answers: Record<string, unknown>, created?: unknown): Array<{ method: string; body: unknown }> {
  const sent: Array<{ method: string; body: unknown }> = [];
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const text = request.method === 'POST' ? await request.clone().text() : '';
    sent.push({ method: request.method, body: text === '' ? undefined : JSON.parse(text) });
    const reply = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (request.method === 'POST' && created !== undefined) return reply(201, created);
    const body = answers[pathnameOf(request)];
    if (request.method !== 'GET' || body === undefined) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return reply(200, body);
  });
  retainAccessToken(jwt({ sub: MERCHANT, roles: ['MERCHANT'] }));
  return sent;
}

const fields = (container: HTMLElement) => {
  const lists = container.querySelectorAll('main > dl');
  expect(lists, 'REACHED: the screen shows one field list').toHaveLength(1);
  return Object.fromEntries([...lists[0]!.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]));
};

/** T104's drivers: the input a label names; a typed value; focus, then activate. */
function field(container: HTMLElement, label: string): HTMLInputElement {
  const matches = [...container.querySelectorAll('label')].filter((element) => element.textContent === label);
  expect(matches, `exactly one label reads "${label}"`).toHaveLength(1);
  return container.querySelector<HTMLInputElement>(`#${CSS.escape(matches[0]!.htmlFor)}`)!;
}
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const SCALING_PATH = 'features/invoices/amount.ts';
/** Production source by path under `src`. */
async function production(): Promise<Array<[string, string]>> {
  const files = (await readdir(srcDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts'))
    .map((entry) => join(entry.parentPath, entry.name));
  return Promise.all(files.sort().map(async (file) => [relative(srcDir, file), await readFile(file, 'utf8')] as [string, string]));
}

const OPERATORS = new Set(['-', '*', '/', '%', '**', '|', '&', '^', '<<', '>>', '>>>', '<', '>', '<=', '>=', '==', '!=']);
const NUMERIC = new Set(['Number', 'parseInt', 'parseFloat', 'Math', 'Intl']);
/** Every numeric operation in `code`, as its source text, found by parsing: names play no part. Comments and strings are
 * not code, so nothing in them is found. A binary `+` is not listed: here it joins strings (Phase 4, 2.2). */
function numericOperations(file: string, code: string): string[] {
  const { program, errors } = parseSync(file, code);
  expect(errors, `${file} parses`).toEqual([]);
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node !== 'object' || node === null) return;
    const n = node as { type?: string; operator?: string; name?: string; start: number; end: number };
    const text = () => code.slice(n.start, n.end);
    if (n.type === 'BinaryExpression' && OPERATORS.has(n.operator!)) found.push(text());
    if (n.type === 'UnaryExpression' && ['+', '-', '~'].includes(n.operator!)) found.push(text());
    if (n.type === 'UpdateExpression') found.push(text());
    if (n.type === 'AssignmentExpression' && !['=', '||=', '&&=', '??='].includes(n.operator!)) found.push(text());
    if (n.type === 'Identifier' && NUMERIC.has(n.name!)) found.push(n.name!);
    Object.values(node).forEach(visit);
  };
  visit(program);
  return found;
}

/** Each operation the path's files hold, by file, with what it works on. None is on an amount. */
const ALLOWED: Readonly<Record<string, ReadonlyArray<[string, string]>>> = {
  'features/invoices/amount.ts': [
    ['padded.length - decimals', 'where the fraction starts: a length and a count'],
    ['padded.length - decimals', 'the same, for the fraction'],
    ['BigInt(larger) - BigInt(smaller)', 'the difference, in BigInt (agents.md:70-72 allows it)'],
    ['difference < 0n', 'its sign, in BigInt'],
    ['fraction.length > decimals', 'more places typed than the token has'],
  ],
  'features/invoices/InvoicesScreen.tsx': [
    ['Number', '`Number.isInteger(tokenDecimals)`'],
    ['tokenDecimals < 0', 'decimals in range'],
    ['tokenDecimals > 255', 'decimals in range'],
    ['list.invoices.length > 0', 'a count of rows'],
  ],
  'features/invoices/InvoiceDetailScreen.tsx': [
    ['Number', '`Number.isInteger(value)`, decimals'],
    ['value >= 0', 'decimals in range'],
    ['value <= 255', 'decimals in range'],
    ['Number', '`Number.isInteger(confirmations)`'],
    ['confirmations < 0', 'a count of confirmations'],
    ['cycle += 1', 'a count of polls'],
    ['mine > 1', 'a count of payments'],
    ['lines.length > 0', 'a count of lines'],
    ['paymentsRead.payments.length > 0', 'a count of payments'],
  ],
  'features/invoices/ReceiptScreen.tsx': [
    ['Number', '`Number.isInteger(tokenDecimals)`'],
    ['tokenDecimals < 0', 'decimals in range'],
    ['tokenDecimals > 255', 'decimals in range'],
  ],
  'features/invoices/InvoiceCreateForm.tsx': [
    ['Number', '`Number(text)` on the typed decimals, three digits at most'],
    ['decimals <= 255', 'decimals in range'],
    ['trimmedReference.length > 140', 'a length'],
    ['local.length > 0', 'a count of refused fields'],
  ],
};

describe('amountScalingUsesNoNumberType', () => {
  describe('AC1 every numeric operation on the path is one written here', () => {
    it('SENTINEL: the scan finds each shape whatever it is called, and nothing in a comment or a string', () => {
      const shapes = [
        'const a = +(n as string);', 'const b = (d as unknown as number) * 1;', 'const c = ~~x;', 'const e = y | 0;',
        'const f = -z;', 'g++;', 'h -= 1;', 'const i = j < k;', 'const l = m == 5;', 'const o = Number(p);',
        'const q = Math.trunc(r);', 'const s = parseInt(t, 10);', 'new Intl.NumberFormat();',
      ];
      expect(numericOperations('x.ts', shapes.join('\n'))).toEqual([
        '+(n as string)', '(d as unknown as number) * 1', '~~x', '~x', 'y | 0', '-z', 'g++', 'h -= 1', 'j < k', 'm == 5',
        'Number', 'Math', 'parseInt', 'Intl',
      ]);
      expect(numericOperations('y.ts', "// +a * Number(b)\n/* c - d */\nconst e = 'f * g < Number(h)';\nconst i = `${j} + ${k}`;")).toEqual([]);
    });

    it('the scanned files are the scaler and every production file that imports it', async () => {
      const importers = (await production())
        .filter(([file, code]) => file === SCALING_PATH || /from '\.\/amount'/.test(code)).map(([file]) => file);
      expect(importers, 'a file now uses the scaler: add its operations to ALLOWED').toEqual(Object.keys(ALLOWED).sort());
    });

    it.each(Object.keys(ALLOWED))('%s holds only its written operations', async (file) => {
      const code = await readFile(join(srcDir, file), 'utf8');
      expect(numericOperations(file, code), 'a numeric operation is new: is it on an amount?')
        .toEqual(ALLOWED[file]!.map(([operation]) => operation));
    });
  });

  describe('AC2 nothing converts an amount while the screens run', () => {
    it('SENTINEL: the watch records a call holding six digits of an amount, and only while installed', () => {
      const watch = watchConversions('704196385290');
      Number('x196385y');
      Number.parseInt('41963', 10);
      parseFloat('0.704196');
      watch.restore();
      Number('704196385290');
      expect(watch.calls).toEqual(['Number(x196385y)', 'parseFloat(0.704196)']);
      expect(globalThis.Number).toBe(Number);
    });

    it.each(AMOUNTS.flatMap(([whole, part, rest]) => (['UNDERPAID', 'OVERPAID'] as const).map((state) => [state, whole, part, rest] as const)))(
      'the detail, %s, at %s', async (state, whole, part, rest) => {
        const [amount, paid] = state === 'UNDERPAID' ? [whole, part] : [part, whole];
        serve({
          [`/api/v1/invoices/${ID}`]: { ...INVOICE, state, amount, tokenDecimals: 0 },
          [`/api/v1/invoices/${ID}/payments`]: [{
            ...PAYMENTS_BODY[0], state: 'FINALIZED', receiptUuid: null, attestedAt: null, amount: paid, tokenDecimals: 0, amountDiscrepancy: state,
          }],
        });
        const watch = watchConversions(whole, part, rest);
        let container: HTMLElement;
        try {
          container = await arrive(`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', ID)}`);
        } finally {
          watch.restore();
        }
        const shown = fields(container);
        expect([shown[en.invoices.amountLabel], shown[en.invoice.paidLabel]], 'REACHED: both amounts shown').toEqual([amount, paid]);
        expect(watch.calls).toEqual([]);
      },
    );

    it.each(AMOUNTS.map(([whole]) => whole))('the receipt, at %s', async (whole) => {
      serve({
        [`/api/v1/receipts/${RECEIPT.receiptUuid}`]: { ...RECEIPT, amount: whole, tokenDecimals: 0 },
        [`/api/v1/invoices/${ID}/payments`]: PAYMENTS_BODY,
      });
      const watch = watchConversions(whole);
      let container: HTMLElement;
      try {
        container = await arrive(`${APP_BASENAME}/${RECEIPT_PATH.replace(':id', RECEIPT.receiptUuid)}`);
      } finally {
        watch.restore();
      }
      expect(fields(container)[en.receipt.amountLabel], 'REACHED: the amount shown').toBe(whole);
      expect(watch.calls).toEqual([]);
    });

    it.each(AMOUNTS.map(([whole]) => whole))('the create form, typing %s at 6 decimals and creating it', async (whole) => {
      const sent = serve({ '/api/v1/invoices': [] }, { ...INVOICE, state: 'OPEN', amount: `${whole}000000`, tokenDecimals: 6 });
      const C = en.invoiceCreate;
      const container = await arrive(`${APP_BASENAME}/${INVOICES_PATH}`);
      expect(container.querySelector('form'), 'REACHED: the create form').not.toBeNull();
      const watch = watchConversions(whole);
      try {
        const chain = [...container.querySelectorAll('fieldset label')].find((label) => label.textContent === C.chainEthereum);
        await act(async () => {
          chain!.querySelector('input')!.click();
        });
        await type(field(container, C.tokenLabel), INVOICE.tokenContractAddress);
        await type(field(container, C.decimalsLabel), '6');
        await type(field(container, C.amountLabel), whole);
        await type(field(container, C.payToLabel), INVOICE.payToAddress);
        const button = container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
        await act(async () => {
          button.focus();
        });
        await act(async () => {
          button.click();
        });
        for (let i = 0; i < 10; i += 1) await settle();
      } finally {
        watch.restore();
      }
      const posted = sent.filter((request) => request.method === 'POST').map((request) => (request.body as { amount: string }).amount);
      expect(posted, 'REACHED: the invoice was created, in base units').toEqual([`${whole}000000`]);
      expect(watch.calls).toEqual([]);
    });
  });

  it('AC3 records T132 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/132\. \*\*Scaling uses no Number\.\*\*[^\n]*Verifies `amountScalingUsesNoNumberType`/);
  });
});
