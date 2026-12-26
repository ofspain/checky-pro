/// <reference types="node" />
/**
 * T135 - L11 (`tasks.md:248`): **every Phase 1 screen passes the accessibility checks.**
 *
 * "The accessibility checks" are axe-core's WCAG 2.0/2.1/2.2 A and AA rules and its best practices, run over the whole
 * document with the real route table, in every route's first state and in each state that changes the page (frozen D2).
 * A state is checked only once it is REACHED, which each row asserts first. Nothing is mocked but `fetch`.
 *
 * WHAT JSDOM CANNOT DECIDE, measured (00 §3, 06 §2) rather than assumed:
 *   - `color-contrast` errors on jsdom's missing canvas and has no layout to measure. It is the one rule allowed to come
 *     back undecided here. Contrast is checked in the browser (`e2e/phase1ScreensPassAccessibilityChecks.e2e.ts`) and,
 *     from the design tokens, by `screensRenderThroughDesignSystemPrimitivesOnly`'s T173 AC9 cases.
 *   - `landmark-one-main` and `page-has-heading-one` errored on jsdom's missing `document.elementFromPoint`, which axe calls
 *     only to ask whether a modal covers the page. It is given one that finds nothing (the SPA has no modal), and both
 *     rules then decide: a CONTROL below fails each when its element is removed.
 *
 * WHAT IS CITED, NOT RE-TESTED (OQ-T135-2 a): focus on arrival (`homeRouteRendersLandingScreenAndManagesFocus`, and the
 * focus cases across the screens' own suites); visible focus rings and catalogue-only copy in primitives
 * (`screensRenderThroughDesignSystemPrimitivesOnly`); announced async results (each screen's live-region cases). Tab
 * order is not measurable in jsdom and stays OQ-T174-5's gap.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PROBLEM_CURRENT_PASSWORD_MISMATCH, PROBLEM_VALIDATION_ERROR } from '@themistra/api-client';
import axe from 'axe-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessToken, retainAccessToken } from '../auth/accessToken';
import { resetTabSessionBoundary } from '../auth/tabSession';
import { createI18n } from '../i18n/i18n';
import { APP_BASENAME, appRoutes, AUTHENTICATED_ROUTE_PATHS, PUBLIC_ROUTE_PATHS } from './routes';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const repo = join(__dirname, '..', '..', '..');

/** The rule set, and the one rule jsdom may leave undecided. */
const RULES = { runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } };
const UNDECIDABLE_IN_JSDOM = ['color-contrast'];

type Verdict = { violations: string[]; undecided: string[]; passed: string[] };
async function check(): Promise<Verdict> {
  const result = await axe.run(document, RULES);
  const describe = (list: axe.Result[]) => list.map((rule) => `${rule.id} at ${rule.nodes.map((node) => node.target.join(' ')).join(', ')}`);
  return {
    violations: describe(result.violations),
    undecided: result.incomplete.map((rule) => rule.id).filter((id) => !UNDECIDABLE_IN_JSDOM.includes(id)),
    passed: result.passes.map((rule) => rule.id),
  };
}

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const jwt = (claims: Record<string, unknown>) => `${segment({ alg: 'RS256', kid: 'k' })}.${segment(claims)}.signature`;

const RECEIPT = {"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"};
const PAYMENTS_BODY = [{"paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","state":"ATTESTED","confirmations":0,"amount":"1000000","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","amountDiscrepancy":null,"addressPoisoningFlag":false,"seenAt":"2026-12-19T18:36:20.880293Z","confirmedAt":null,"finalizedAt":"2026-12-19T18:38:01.471480Z","reorgedAt":null,"attestedAt":"2026-12-19T18:38:03.983269Z","receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f"}];
const INVOICE = {"invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","reference":"t105","state":"PAID","expiresAt":"2026-12-19T19:35:02.834370Z","createdAt":"2026-12-19T18:35:03.875919Z","updatedAt":"2026-12-19T18:38:01.487553Z"};
const ID = INVOICE.invoiceUuid;
const MERCHANT = INVOICE.merchantAccountUuid;
const KEY = {
  keyUuid: '3355b704-7725-4674-a5e0-4e0e1f9f25b0', name: 'first', prefix: 'ck_live_eAiigiQSTm4Tfxa7850OqLTI',
  scopes: ['merchant.api'], createdAt: '2026-12-12T10:56:31.556380Z', lastUsedAt: '2026-12-12T10:56:31.692724Z',
  expiresAt: null, revokedAt: null,
};
const NOTIFICATION = {
  notificationUuid: '4bac3de7-7c26-4ece-a72f-18eedaec0529', category: 'PAYMENT', title: `Payment of 1 for invoice ${ID} finalized.`,
  body: `Payment of 1 for invoice ${ID} finalized.`, link: null, createdAt: '2026-12-19T18:41:15.427056Z',
};
const AUDIT_EVENT = {
  id: 1, occurredAt: '2026-12-14T10:00:01Z', eventType: 'role.assigned', outcome: 'SUCCESS', accountUuid: MERCHANT,
  actorUuid: '6ba7b810-9dad-11d1-80b4-00c04fd430c8', ip: null, userAgentHash: null, traceId: null, details: {},
};
const page = (content: unknown[]) => ({ content, number: 0, totalPages: 1, first: true, last: true, size: 50, numberOfElements: content.length, totalElements: content.length, empty: content.length === 0 });
const PROVISIONING = 'otpauth://totp/Themistra:merchant%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Themistra';
const RECOVERY = ['k7m2-p9q4', 'x3v8-r6t1', 'h5n9-w2c7', 'b4f6-j8l3', 'd1s5-g7z9', 'q2w4-e6r8', 'y9u1-i3o5', 'a7s9-d2f4'];

type Answer = { status: number; body?: unknown } | 'stream' | 'pending';
type Table = Record<string, Answer>;
const ok = (body?: unknown): Answer => ({ status: body === undefined ? 204 : 200, body });
const created = (body: unknown): Answer => ({ status: 201, body });
const problem = (status: number, type = 'about:blank', detail?: string): Answer => ({ status, body: { type, title: 'x', status, detail } });
const BREACH = 'Password has appeared in a known data breach';

let unexpected: string[] = [];
function serve(table: Table): void {
  vi.stubGlobal('fetch', vi.fn(async (input: Request | string | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = typeof input === 'object' && 'method' in input ? input.method : (init?.method ?? 'GET');
    const key = `${method} ${new URL(url, 'http://localhost').pathname}`;
    const answer = table[key];
    if (answer === undefined) {
      unexpected.push(key);
      throw new Error(`unexpected request: ${key}`);
    }
    if (answer === 'pending') return new Promise<Response>(() => {});
    if (answer === 'stream') return new Response(new ReadableStream({ start() {} }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
    const json = answer.status >= 400 ? 'application/problem+json' : 'application/json';
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), { status: answer.status, headers: { 'content-type': json } });
  }));
}

let mounted: { root: Root; container: HTMLElement } | undefined;
const settle = async () => {
  for (let i = 0; i < 10; i += 1) await act(async () => { await Promise.resolve(); await Promise.resolve(); });
};

async function arrive(path: string, roles: string[] | null): Promise<HTMLElement> {
  if (roles !== null) retainAccessToken(jwt({ sub: MERCHANT, roles }));
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted = { root, container };
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}${path}`] });
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  await settle();
  return container;
}

/** Types a plausible value into every field of the screen's form, then (unless `press` is false) focuses and activates its
 * submit button. */
async function submit(container: HTMLElement, values: Record<string, string> = {}, press = true): Promise<void> {
  const form = container.querySelector('main form');
  expect(form, 'REACHED: the screen has a form to submit').not.toBeNull();
  for (const input of form!.querySelectorAll<HTMLInputElement>('input:not([type=hidden]):not([type=radio]):not([type=checkbox])')) {
    const value = values[input.name] ?? values[input.type] ?? (input.type === 'email' ? 'person@example.com' : input.type === 'password' ? 'correct horse battery staple' : '123456');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  if (!press) return;
  const button = form!.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  await act(async () => { button.focus(); });
  await act(async () => { button.click(); });
  await settle();
}

beforeEach(() => {
  unexpected = [];
  document.documentElement.lang = 'en';
  document.title = 'Themistra';
  (document as { elementFromPoint?: unknown }).elementFromPoint = () => null;
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
  serve({});
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => { root.unmount(); });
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

const h1 = (c: HTMLElement) => c.querySelector('h1')?.textContent;
const has = (c: HTMLElement, selector: string) => c.querySelector(selector) !== null;
const says = (c: HTMLElement, text: string) => c.querySelector('main')?.textContent?.includes(text) === true;
const MERCHANT_ROLES = ['MERCHANT'];
const ADMIN_ROLES = ['ADMIN'];
const USER_ROLES = ['USER'];

type State = { name: string; path: string; roles: string[] | null; table?: Table; then?: (c: HTMLElement) => Promise<void>; reached: (c: HTMLElement) => boolean };

/**
 * FU-T135-1, OQ-T135-3 (a): two paths `design.md:140` lists and `AUTHENTICATED_ROUTE_PATHS` declares have never been given a
 * screen, so they render the signed-in layout around an empty outlet: no `main`, no `h1`. They are not screens, so this gate
 * does not count them, and five suites rely on them staying empty. Pinned here, exactly, so the day either gets a screen this
 * case fails and the path moves into STATES.
 */
const NOT_YET_SCREENS = [
  { path: '/payments', roles: MERCHANT_ROLES },
];

const STATES: State[] = [
  // Public screens, first states.
  { name: 'sign-in', path: '/sign-in', roles: null, reached: (c) => has(c, 'main button') },
  { name: 'callback, refused: a state this tab never stored', path: '/callback?code=c&state=s', roles: null, reached: (c) => says(c, 'Your sign-in did not complete.') },
  { name: 'signed-out', path: '/signed-out', roles: null, reached: (c) => has(c, 'main a') },
  { name: 'register', path: '/register', roles: null, reached: (c) => has(c, 'main form input[type=email]') },
  { name: 'register/sent', path: '/register/sent', roles: null, reached: (c) => has(c, 'main h1') },
  { name: 'verify, no token', path: '/verify', roles: null, reached: (c) => has(c, 'main h1') },
  { name: 'resend-verification', path: '/resend-verification', roles: null, reached: (c) => has(c, 'main form') },
  { name: 'reset/request', path: '/reset/request', roles: null, reached: (c) => has(c, 'main form') },
  { name: 'reset', path: '/reset?token=t', roles: null, reached: (c) => has(c, 'main form') },
  // Public screens, states that change the page.
  { name: 'register, refused by the password policy, in the server\'s words', path: '/register', roles: null, table: { 'POST /accounts': problem(400, PROBLEM_VALIDATION_ERROR, BREACH) }, then: (c) => submit(c), reached: (c) => says(c, BREACH) && has(c, 'main form') },
  { name: 'register, a password too short, marked while it is sent', path: '/register', roles: null, table: { 'POST /accounts': 'pending' }, then: (c) => submit(c, { password: 'short' }), reached: (c) => has(c, 'main input[type=password][aria-invalid="true"]') && says(c, 'Use a password of 12 to 128 characters.') },
  { name: 'register, submitted', path: '/register', roles: null, table: { 'POST /accounts': { status: 202 } }, then: (c) => submit(c), reached: (c) => h1(c) === 'Check your email' },
  { name: 'verify, succeeded', path: '/verify?token=t', roles: null, table: { 'POST /accounts/verify-email': ok() }, reached: (c) => says(c, 'Your email has been verified.') },
  { name: 'verify, failed', path: '/verify?token=t', roles: null, table: { 'POST /accounts/verify-email': problem(400) }, reached: (c) => has(c, 'main a') },
  { name: 'resend-verification, acknowledged', path: '/resend-verification', roles: null, table: { 'POST /accounts/resend-verification': { status: 202 } }, then: (c) => submit(c), reached: (c) => !has(c, 'main form') },
  { name: 'reset/request, acknowledged', path: '/reset/request', roles: null, table: { 'POST /accounts/password-reset-request': { status: 202 } }, then: (c) => submit(c), reached: (c) => !has(c, 'main form') },
  { name: 'reset, failed', path: '/reset?token=t', roles: null, table: { 'POST /accounts/password-reset': problem(400) }, then: (c) => submit(c), reached: (c) => says(c, 'This reset link is not valid.') },
  // Signed-in screens, first states.
  { name: 'home', path: '/home', roles: MERCHANT_ROLES, reached: (c) => h1(c) !== undefined },
  { name: 'account', path: '/account', roles: USER_ROLES, reached: (c) => has(c, 'main form input[type=password]') },
  // 2026-12-24 (owner): no longer a pinned gap - "Sign out everywhere".
  { name: 'account/sessions', path: '/account/sessions', roles: USER_ROLES, reached: (c) => has(c, 'main h1') && has(c, 'main button') },
  { name: 'account/mfa, the QR and the key', path: '/account/mfa', roles: USER_ROLES, table: { 'POST /accounts/me/mfa/totp': created({ provisioningUri: PROVISIONING }) }, reached: (c) => has(c, 'main svg, main img, main canvas') },
  { name: 'api-keys, a key listed', path: '/api-keys', roles: MERCHANT_ROLES, table: { 'GET /api-keys': ok([KEY]) }, reached: (c) => c.textContent!.includes(KEY.prefix) },
  { name: 'admin, roles, templates and the log', path: '/admin', roles: ADMIN_ROLES, table: { 'GET /admin/roles': ok([{ name: 'USER', description: null }, { name: 'MERCHANT', description: 'Merchants' }]), 'GET /admin/role-templates': ok([{ name: 'SUPPORT', description: null, roleNames: ['USER'] }]), 'GET /admin/audit': ok(page([AUDIT_EVENT])) }, reached: (c) => c.textContent!.includes('SUPPORT') && c.textContent!.includes('role.assigned') },
  { name: 'invoices, listed', path: '/invoices', roles: MERCHANT_ROLES, table: { 'GET /api/v1/invoices': ok([INVOICE]) }, reached: (c) => has(c, 'main ul li') },
  { name: 'invoice detail, with a payment', path: `/invoices/${ID}`, roles: MERCHANT_ROLES, table: { [`GET /api/v1/invoices/${ID}`]: ok(INVOICE), [`GET /api/v1/invoices/${ID}/payments`]: ok(PAYMENTS_BODY) }, reached: (c) => says(c, 'View receipt') && says(c, 'Attested') },
  { name: 'receipt', path: `/receipts/${RECEIPT.receiptUuid}`, roles: MERCHANT_ROLES, table: { [`GET /api/v1/receipts/${RECEIPT.receiptUuid}`]: ok(RECEIPT), [`GET /api/v1/invoices/${ID}/payments`]: ok(PAYMENTS_BODY) }, reached: (c) => c.textContent!.includes(RECEIPT.receiptUuid) },
  { name: 'notifications, one unread', path: '/notifications', roles: MERCHANT_ROLES, table: { 'GET /notifications/unread': ok([NOTIFICATION]), 'GET /notifications/stream': 'stream' }, reached: (c) => c.textContent!.includes(NOTIFICATION.title) },
  // 2026-12-24 (owner): merchant access on request, and the admin's list of requests.
  { name: 'start-selling, never asked', path: '/start-selling', roles: USER_ROLES, table: { 'GET /accounts/me/merchant-request': problem(404) }, reached: (c) => has(c, 'main h1') && has(c, 'main button') },
  { name: 'access-requests, one pending', path: '/access-requests', roles: ADMIN_ROLES, table: { 'GET /admin/merchant-requests': ok([{ accountUuid: ID, email: 'asker@example.com', requestedAt: '2026-12-24T09:00:00Z' }]) }, reached: (c) => has(c, 'main ul li button') },
  // 2026-12-26 (owner): the hold queue, as COMPLIANCE sees it - with its controls.
  { name: 'held-payments, one screening hold', path: '/held-payments', roles: ['COMPLIANCE'], table: { 'GET /api/v1/holds': ok([{ paymentUuid: ID, invoiceUuid: ID, merchantAccountUuid: ID, chain: 'ETHEREUM', txHash: '0xheld', fromAddress: '0xfrom', tokenContractAddress: '0xtoken', amount: '1000', cause: 'SCREENING', reason: 'a match', heldAt: '2026-12-26T09:00:00Z' }]) }, reached: (c) => has(c, 'main ul li button') },
  // Signed-in screens, states that change the page.
  { name: 'account, refused: the current password is wrong', path: '/account', roles: USER_ROLES, table: { 'POST /accounts/me/password': problem(400, PROBLEM_CURRENT_PASSWORD_MISMATCH) }, then: (c) => submit(c), reached: (c) => says(c, 'Your current password is incorrect.') },
  { name: 'account/mfa, the recovery codes', path: '/account/mfa', roles: USER_ROLES, table: { 'POST /accounts/me/mfa/totp': created({ provisioningUri: PROVISIONING }), 'POST /accounts/me/mfa/totp/confirm': ok({ recoveryCodes: RECOVERY }) }, then: (c) => submit(c), reached: (c) => c.textContent!.includes(RECOVERY[0]!) },
  { name: 'api-keys, a new key shown once', path: '/api-keys', roles: MERCHANT_ROLES, table: { 'GET /api-keys': ok([]), 'POST /api-keys': created({ keyUuid: KEY.keyUuid, name: KEY.name, createdAt: KEY.createdAt, plaintextKey: 'ck_live_ZQXJ0000000000000000lI10.ZQXJlI10Oabcdefghijklmnopqrstuvw' }) }, then: (c) => submit(c), reached: (c) => c.textContent!.includes('ck_live_ZQXJ0000000000000000lI10.ZQXJlI10O') },
  { name: 'invoices, the list failed', path: '/invoices', roles: MERCHANT_ROLES, table: { 'GET /api/v1/invoices': problem(500) }, reached: (c) => has(c, 'main [role=alert], main [role=status]:not(:empty)') },
  { name: 'invoices, the create form refused', path: '/invoices', roles: MERCHANT_ROLES, table: { 'GET /api/v1/invoices': ok([]) }, then: async (c) => { const b = c.querySelector<HTMLButtonElement>('main form button[type="submit"]')!; await act(async () => { b.focus(); }); await act(async () => { b.click(); }); await settle(); }, reached: (c) => has(c, 'main form [aria-invalid="true"]') },
  { name: 'invoice detail, not found', path: `/invoices/${ID}`, roles: MERCHANT_ROLES, table: { [`GET /api/v1/invoices/${ID}`]: problem(404), [`GET /api/v1/invoices/${ID}/payments`]: problem(404) }, reached: (c) => !c.textContent!.includes(INVOICE.payToAddress) && has(c, 'main h1') },
  { name: 'receipt, not found', path: `/receipts/${RECEIPT.receiptUuid}`, roles: MERCHANT_ROLES, table: { [`GET /api/v1/receipts/${RECEIPT.receiptUuid}`]: problem(404) }, reached: (c) => !c.textContent!.includes(RECEIPT.receiptUuid) && has(c, 'main h1') },
];

describe('phase1ScreensPassAccessibilityChecks', () => {
  describe('AC1, AC2 every screen, in its first state and each state that changes it, has no violation', () => {
    it.each(STATES.map((state) => [state.name, state] as const))('%s', async (_, state) => {
      serve(state.table ?? {});
      const container = await arrive(state.path, state.roles);
      if (state.then) await state.then(container);
      expect(unexpected, 'every request the screen made was answered').toEqual([]);
      expect(state.reached(container), 'REACHED: the state this row names').toBe(true);
      const verdict = await check();
      expect(verdict.violations).toEqual([]);
      expect(verdict.undecided, 'AC4: only the excused rule may be undecided').toEqual([]);
    });

    it.each(NOT_YET_SCREENS.map((entry) => [entry.path, entry] as const))('PINNED GAP: %s has no screen, so exactly the two page rules fail', async (_, entry) => {
      const container = await arrive(entry.path, entry.roles);
      expect(has(container, 'header'), 'REACHED: the signed-in layout').toBe(true);
      expect(has(container, 'main') || has(container, 'h1'), 'and nothing inside it').toBe(false);
      expect((await check()).violations.map((v) => v.split(' ')[0])).toEqual(['landmark-one-main', 'page-has-heading-one']);
    });

    it('covers every routed screen: each route has a first-state row, or is a pinned gap', () => {
      const routed = [...PUBLIC_ROUTE_PATHS, ...AUTHENTICATED_ROUTE_PATHS];
      const pattern = (route: string) => new RegExp(`^/${route.replace(/:[a-z]+/g, '[^/?]+')}(\\?|$)`);
      const uncovered = routed.filter((route) => ![...STATES, ...NOT_YET_SCREENS].some((state) => pattern(route).test(state.path)));
      expect(routed.length, 'the route lists are read, not empty').toBe(23);
      expect(uncovered).toEqual([]);
    });
  });

  describe('AC4, AC5 the checks can fail, and what jsdom cannot decide is the one rule excused', () => {
    async function signInScreen(): Promise<HTMLElement> {
      return arrive('/sign-in', null);
    }

    it('CONTROL: a planted image without alt text and a button without a name are violations', async () => {
      const main = (await signInScreen()).querySelector('main')!;
      main.insertAdjacentHTML('beforeend', '<img src="x.png"><button></button>');
      expect((await check()).violations.map((v) => v.split(' ')[0])).toEqual(['button-name', 'image-alt']);
    });

    it('CONTROL: page-has-heading-one decides - a screen without its h1 is a violation', async () => {
      const container = await signInScreen();
      expect((await check()).passed).toContain('page-has-heading-one');
      const heading = container.querySelector('h1')!;
      const demoted = document.createElement('h2');
      demoted.append(...heading.childNodes);
      heading.replaceWith(demoted);
      const violations = (await check()).violations.map((v) => v.split(' ')[0]);
      demoted.replaceWith(heading);
      heading.append(...demoted.childNodes);
      expect(violations).toContain('page-has-heading-one');
    });

    it('CONTROL: landmark-one-main decides - a screen without its main is a violation', async () => {
      const container = await signInScreen();
      expect((await check()).passed).toContain('landmark-one-main');
      const main = container.querySelector('main')!;
      const plain = document.createElement('div');
      plain.append(...main.childNodes);
      main.replaceWith(plain);
      const violations = (await check()).violations.map((v) => v.split(' ')[0]);
      plain.replaceWith(main);
      main.append(...plain.childNodes);
      expect(violations).toContain('landmark-one-main');
    });

    it('MEASURED: without the elementFromPoint stand-in both page rules error, so they would be undecided, not passed', async () => {
      await signInScreen();
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
      const result = await axe.run(document, RULES);
      const errored = (id: string) => result.incomplete.find((rule) => rule.id === id)?.nodes[0]?.none[0]?.data as { message?: string } | undefined;
      expect(errored('landmark-one-main')?.message).toMatch(/elementFromPoint is not a function/);
      expect(errored('page-has-heading-one')?.message).toMatch(/elementFromPoint is not a function/);
    });

    it('MEASURED: the excused rule is undecided for jsdom\'s reason - no canvas - and is checked in the browser instead', async () => {
      await signInScreen();
      const result = await axe.run(document, RULES);
      const contrast = result.incomplete.find((rule) => rule.id === 'color-contrast');
      expect((contrast?.nodes[0]?.none[0]?.data as { message?: string } | undefined)?.message).toMatch(/reading 'canvas'/);
      expect(await readFile(join(repo, 'frontend/e2e/phase1ScreensPassAccessibilityChecks.e2e.ts'), 'utf8')).toMatch(/color-contrast/);
    });
  });

  describe('AC3 contrast in pnpm test too: every text colour a primitive uses clears 4.5:1 on the surface', () => {
    // FOUND BY A HAND CHECK (07 §3): T173 AC9 computes three frozen pairs, and `muted` on `surface` is not one, so a faint
    // muted token failed only the browser half. The pairs here are DERIVED from the utilities the primitives use, not
    // recited; `text-inverse` sits on `accent`, which T173 AC9 already computes.
    const luminance = (hex: string) => {
      const linear = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
    };
    const ratio = (a: string, b: string) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
      return (high + 0.05) / (low + 0.05);
    };
    async function tokens(): Promise<Record<string, string>> {
      const css = await readFile(join(repo, 'frontend/src/app/styles.css'), 'utf8');
      return Object.fromEntries([...css.slice(css.indexOf('@theme')).matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1]!, m[2]!]));
    }
    async function textColoursUsed(names: string[]): Promise<string[]> {
      const used = new Set<string>();
      for (const file of await readdir(join(repo, 'frontend/src/app/ui'))) {
        if (!file.endsWith('.tsx')) continue;
        const code = await readFile(join(repo, 'frontend/src/app/ui', file), 'utf8');
        for (const name of names) if (new RegExp(`\\btext-${name}(?![-\\w])`).test(code)) used.add(name);
      }
      return [...used].sort();
    }

    it('finds the text colours in use, and each clears 4.5:1 on the surface', async () => {
      const theme = await tokens();
      const used = (await textColoursUsed(Object.keys(theme))).filter((name) => name !== 'text-inverse');
      expect(used, 'REACHED: the colours the primitives use as text').toEqual(['accent', 'muted', 'text']);
      for (const name of used) expect(ratio(theme[name]!, theme.surface!), `--color-${name} on --color-surface`).toBeGreaterThanOrEqual(4.5);
    });

    it('CONTROL: the faint muted the hand check planted is under 4.5:1', async () => {
      expect(ratio('#b0b3b8', (await tokens()).surface!)).toBeLessThan(4.5);
    });
  });

  it('AC7 records T135 in tasks.md', async () => {
    const tasks = await readFile(join(repo, 'spec/frontend/tasks.md'), 'utf8');
    expect(tasks).toMatch(/135\. \*\*Accessibility gate\.\*\*[^\n]*Verifies `phase1ScreensPassAccessibilityChecks`/);
  });
});
