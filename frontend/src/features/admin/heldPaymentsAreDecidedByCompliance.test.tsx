/**
 * 2026-12-26 (owner): "build the held payment release". COMPLIANCE sees every open hold and decides it: a screening
 * hold is screened again or closed for good with a reason, a reorg hold is checked on the chain again or closed. ADMIN
 * sees the same queue with no controls. Every release is the server's answer; the screen only reports it.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PATH, APP_BASENAME, appRoutes, HELD_PAYMENTS_PATH } from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const jwt = (roles: string[]) => `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles })}.signature`;


let mounted: { root: Root; container: HTMLElement } | undefined;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { method: string; path: string; search: string; body: string | null };
type Answer = { status: number; body?: unknown };
/** Answers by "METHOD path"; anything unlisted is a 500, so a screen's other reads fail quietly. */
function installTransport(answers: Record<string, Answer | Answer[]>): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    sent.push({ method: request.method, path: url.pathname, search: url.search, body: await request.clone().text() || null });
    const listed = answers[`${request.method} ${url.pathname}`];
    const answer = Array.isArray(listed) ? (listed.length > 1 ? listed.shift()! : listed[0]) : listed;
    if (!answer) return new Response(null, { status: 500 });
    return answer.body === undefined
      ? new Response(null, { status: answer.status })
      : new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json' } });
  }));
  return sent;
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});
const settleLong = async () => {
  for (let i = 0; i < 12; i += 1) await settle();
};

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  await settleLong();
  return container;
}

const main = (container: HTMLElement) => container.querySelector('main')!;
const buttonNamed = (container: HTMLElement, name: string) =>
  [...main(container).querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
const regions = (container: HTMLElement) => [...main(container).querySelectorAll('[role="status"]')].map((r) => r.textContent);
async function press(button: HTMLButtonElement | null): Promise<void> {
  expect(button, 'the button is missing').not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  await settleLong();
}

beforeEach(() => {
  installBrowserRequest();
});
afterEach(() => {
  if (mounted) act(() => mounted!.root.unmount());
  mounted?.container.remove();
  mounted = undefined;
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
});

const SCREENED = {
  paymentUuid: '11111111-1111-4111-8111-111111111111', invoiceUuid: '22222222-2222-4222-8222-222222222222',
  merchantAccountUuid: '33333333-3333-4333-8333-333333333333', chain: 'ETHEREUM', txHash: '0xscreened-sentinel',
  fromAddress: '0xfrom', tokenContractAddress: '0xtoken', amount: '1000', cause: 'SCREENING',
  reason: 'OFAC sentinel match', heldAt: '2026-12-26T09:00:00Z',
};
const REORGED = {
  ...SCREENED, paymentUuid: '44444444-4444-4444-8444-444444444444', txHash: '0xreorged-sentinel', cause: 'REORG',
  reason: null, heldAt: '2026-12-26T10:00:00Z',
};
const decision = (hold: { paymentUuid: string }, decisionName: string, result: string, stillHeldBecause: string | null = null) => ({
  paymentUuid: hold.paymentUuid, decision: decisionName, result, stillHeldBecause, reason: null, decidedAt: '2026-12-26T11:00:00Z',
});
const holdPath = (hold: { paymentUuid: string }, action: string) => `POST /api/v1/holds/${hold.paymentUuid}/${action}`;
const text = (container: HTMLElement) => main(container).textContent ?? '';
const field = (container: HTMLElement) => main(container).querySelector('input');
async function typeInto(input: HTMLInputElement | null, value: string): Promise<void> {
  expect(input, 'the field is missing').not.toBeNull();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input!, value);
    input!.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const h = en.heldPayments;
const fill = (template: string, values: Record<string, string | null>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');

describe('COMPLIANCE decides the hold queue', () => {
  it('lists each hold with its cause and reason, oldest first, with the controls its cause allows', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    installTransport({ 'GET /api/v1/holds': { status: 200, body: [SCREENED, REORGED] } });
    const container = await arrive(HELD_PAYMENTS_PATH);
    const content = text(container);
    expect(main(container).querySelector('h1')?.textContent).toBe(h.heading);
    expect(content).toContain(h.intro);
    expect(content).toContain(fill(h.reason, { reason: SCREENED.reason }));
    expect(content.indexOf(SCREENED.txHash)).toBeLessThan(content.indexOf(REORGED.txHash));
    expect(content).toContain(fill(h.screeningEntry, SCREENED));
    expect(content).toContain(fill(h.reorgEntry, REORGED));
    expect(buttonNamed(container, fill(h.rescreenAction, SCREENED))).not.toBeNull();
    expect(buttonNamed(container, fill(h.reverifyAction, SCREENED)), 'no chain check on a screening hold').toBeNull();
    expect(buttonNamed(container, fill(h.reverifyAction, REORGED))).not.toBeNull();
    expect(buttonNamed(container, fill(h.rescreenAction, REORGED)), 'no re-screen on a reorg hold').toBeNull();
    expect(buttonNamed(container, fill(h.closeAction, SCREENED))).not.toBeNull();
    expect(buttonNamed(container, fill(h.closeAction, REORGED))).not.toBeNull();
  });

  it('a re-screen that is blocked again keeps the hold and says why, inside the live region', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({
      'GET /api/v1/holds': { status: 200, body: [SCREENED] },
      [holdPath(SCREENED, 'rescreen')]: { status: 200, body: decision(SCREENED, 'RESCREENED', 'STILL_HELD', 'BLOCKED') },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.rescreenAction, SCREENED)));
    expect(sent.filter((s) => s.method === 'POST').map((s) => s.path)).toEqual([`/api/v1/holds/${SCREENED.paymentUuid}/rescreen`]);
    expect(regions(container)).toContain(`${fill(h.stillHeld, SCREENED)} ${h.becauseScreening}`);
    expect(sent.filter((s) => s.method === 'GET').length, 'nothing changed, so the list is not reread').toBe(1);
  });

  it('a re-screen that is signed announces the release and rereads the queue, which no longer has it', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({
      'GET /api/v1/holds': [{ status: 200, body: [SCREENED] }, { status: 200, body: [] }],
      [holdPath(SCREENED, 'rescreen')]: { status: 200, body: decision(SCREENED, 'RESCREENED', 'RELEASED') },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.rescreenAction, SCREENED)));
    expect(regions(container)).toContain(fill(h.released, SCREENED));
    expect(sent.filter((s) => s.method === 'GET').length).toBe(2);
    expect(text(container)).toContain(h.empty);
    expect(text(container)).not.toContain(fill(h.screeningEntry, SCREENED));
  });

  it.each([
    ['NOT_FOUND', 'becauseNotFound'], ['FACTS_HELD', 'becauseFactsHeld'], ['NOT_FINAL', 'becauseNotFinal'],
    ['FACTS_DIFFER', 'becauseFactsDiffer'], ['UNKNOWN_TOKEN', 'becauseUnknownToken'],
  ] as const)('a chain check that leaves it held for %s names that reason', async (because, key) => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({
      'GET /api/v1/holds': { status: 200, body: [REORGED] },
      [holdPath(REORGED, 'reverify')]: { status: 200, body: decision(REORGED, 'REVERIFIED', 'STILL_HELD', because) },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.reverifyAction, REORGED)));
    expect(sent.filter((s) => s.method === 'POST').map((s) => s.path)).toEqual([`/api/v1/holds/${REORGED.paymentUuid}/reverify`]);
    expect(regions(container)).toContain(`${fill(h.stillHeld, REORGED)} ${h[key]}`);
  });

  it('a chain check that finds it final and matching announces the release', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    installTransport({
      'GET /api/v1/holds': [{ status: 200, body: [REORGED] }, { status: 200, body: [] }],
      [holdPath(REORGED, 'reverify')]: { status: 200, body: decision(REORGED, 'REVERIFIED', 'RELEASED') },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.reverifyAction, REORGED)));
    expect(regions(container)).toContain(fill(h.released, REORGED));
  });

  it.each([
    [503, 'unavailable'], [404, 'gone'], [409, 'wrongAction'], [500, 'failed'],
  ] as const)('a %i answer is named, and is no release', async (status, key) => {
    retainAccessToken(jwt(['COMPLIANCE']));
    installTransport({
      'GET /api/v1/holds': { status: 200, body: [REORGED] },
      [holdPath(REORGED, 'reverify')]: { status, body: { type: 'https://checky.pro/problems/x', title: 't', status } },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.reverifyAction, REORGED)));
    expect(regions(container)).toContain(fill(h[key], REORGED));
    expect(regions(container).join(' ')).not.toContain(fill(h.released, REORGED));
  });

  it('closing for good needs a reason; with one it sends it, trimmed, and announces the closed hold', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({
      'GET /api/v1/holds': [{ status: 200, body: [SCREENED] }, { status: 200, body: [] }],
      [holdPath(SCREENED, 'confirm')]: { status: 200, body: decision(SCREENED, 'CONFIRMED', 'CLOSED') },
    });
    const container = await arrive(HELD_PAYMENTS_PATH);
    expect(field(container), 'no reason field until closing is chosen').toBeNull();
    await press(buttonNamed(container, fill(h.closeAction, SCREENED)));
    expect(main(container).textContent).toContain(fill(h.reasonLabel, SCREENED));
    await typeInto(field(container), '   ');
    await press(buttonNamed(container, h.closeSubmit));
    expect(sent.filter((s) => s.method === 'POST'), 'a blank reason is not sent').toEqual([]);
    expect(regions(container)).toContain(fill(h.needsReason, SCREENED));
    expect(field(container)?.getAttribute('aria-invalid')).toBe('true');
    await typeInto(field(container), '  Sender is on the SDN list.  ');
    await press(buttonNamed(container, h.closeSubmit));
    expect(sent.filter((s) => s.method === 'POST').map((s) => JSON.parse(s.body!))).toEqual([{ reason: 'Sender is on the SDN list.' }]);
    expect(regions(container)).toContain(fill(h.closed, SCREENED));
    expect(field(container), 'the form closes with the hold').toBeNull();
  });

  it('keeping it open sends nothing and puts the form away', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({ 'GET /api/v1/holds': { status: 200, body: [SCREENED] } });
    const container = await arrive(HELD_PAYMENTS_PATH);
    await press(buttonNamed(container, fill(h.closeAction, SCREENED)));
    await press(buttonNamed(container, h.closeCancel));
    expect(field(container)).toBeNull();
    expect(sent.filter((s) => s.method === 'POST')).toEqual([]);
  });

  it('an empty queue and a failed read are each said', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    installTransport({ 'GET /api/v1/holds': { status: 200, body: [] } });
    expect(text(await arrive(HELD_PAYMENTS_PATH))).toContain(h.empty);
    act(() => mounted!.root.unmount());
    mounted!.container.remove();
    installTransport({});
    expect(text(await arrive(HELD_PAYMENTS_PATH))).toContain(h.loadFailed);
  });
});

describe('ADMIN reads the queue; no one else reaches it', () => {
  it('ADMIN sees the holds and their reasons with no control at all', async () => {
    retainAccessToken(jwt(['ADMIN']));
    const sent = installTransport({ 'GET /api/v1/holds': { status: 200, body: [SCREENED, REORGED] } });
    const container = await arrive(HELD_PAYMENTS_PATH);
    expect(text(container)).toContain(h.introReadOnly);
    expect(text(container)).toContain(fill(h.screeningEntry, SCREENED));
    expect(text(container)).toContain(fill(h.reason, { reason: SCREENED.reason }));
    expect(main(container).querySelectorAll('button').length, 'no decision control').toBe(0);
    expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual(['GET /api/v1/holds']);
  });

  it.each([[['MERCHANT']], [[]]])('roles %j are sent home without reading the queue', async (roles) => {
    retainAccessToken(jwt(roles));
    const sent = installTransport({ 'GET /api/v1/holds': { status: 200, body: [SCREENED] } });
    const container = await arrive(HELD_PAYMENTS_PATH);
    expect(text(container)).not.toContain(h.heading);
    expect(sent.filter((s) => s.path === '/api/v1/holds')).toEqual([]);
  });

  it.each([[['COMPLIANCE']], [['ADMIN']]])('the admin screen links %j to the queue', async (roles) => {
    retainAccessToken(jwt(roles));
    installTransport({});
    const container = await arrive(ADMIN_PATH);
    const link = [...main(container).querySelectorAll('a')].find((a) => a.textContent === h.link);
    expect(link?.getAttribute('href')).toBe(`${APP_BASENAME}/${HELD_PAYMENTS_PATH}`);
  });
});
