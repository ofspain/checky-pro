/**
 * T97 - R27: **ADMIN and COMPLIANCE are offered `listAuditEvents`.** (`tasks.md:169`)
 *
 * The audit log (`AuditLog.tsx`) is the one read both roles hold. The owner decided COMPLIANCE gets the account filter
 * too (2026-12-14, OQ-T97-1, "Full, as contract"). Page size and order are the server's: `size` and `sort` are never
 * sent (an unknown `sort` is a 500, measured). Frozen D1-D9 (`04-human-approval.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PATH, APP_BASENAME, appRoutes } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const ADMIN_ROUTE = `${APP_BASENAME}/${ADMIN_PATH}`;

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', ...claims })}.signature`;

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
  // This suite COUNTS the audit log's reads, so they reach `mockFetch`. ADMIN's two catalogue reads are answered `[]`
  // apart: T94 and T96 count those.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    input instanceof Request && input.method === 'GET'
      && (pathnameOf(input) === '/admin/roles' || pathnameOf(input) === '/admin/role-templates')
      ? Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }))
      : mockFetch(input, init)));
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

type Held = { release: (response: Response) => void; fail: () => void };

function held(): { promise: Promise<Response>; control: Held } {
  let control!: Held;
  const promise = new Promise<Response>((resolve, reject) => {
    control = { release: resolve, fail: () => reject(new TypeError('Failed to fetch')) };
  });
  return { promise, control };
}

const JSON_HEADERS = { 'content-type': 'application/json' };


const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);


/** Answers `METHOD path` from `handlers`; anything else is a test failure, not a silent 404. */
function serve(handlers: Record<string, () => Promise<Response>>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const handler = handlers[`${request.method} ${pathnameOf(request)}`];
    if (!handler) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return handler();
  });
}


async function admin(): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['ADMIN'] }));
  return arrive(ADMIN_ROUTE);
}


const AUDIT = '/admin/audit';
const ACCOUNT = '550e8400-e29b-41d4-a716-446655440000';
const ACTOR = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

type Event = Record<string, unknown>;
const event = (id: number, overrides: Event = {}): Event => ({
  id, occurredAt: `2026-12-14T10:00:${String(id % 60).padStart(2, '0')}Z`, eventType: 'role.assigned', outcome: 'SUCCESS',
  accountUuid: ACCOUNT, actorUuid: ACTOR, ip: null, userAgentHash: null, traceId: null, details: {}, ...overrides,
});
type PageFlags = { number?: number; totalPages?: number; first?: boolean; last?: boolean };
function auditPage(content: unknown[], flags: PageFlags = {}): Response {
  const number = flags.number ?? 0;
  const totalPages = flags.totalPages ?? 1;
  const first = flags.first ?? number === 0;
  const last = flags.last ?? number >= totalPages - 1;
  return new Response(JSON.stringify({
    content, number, totalPages, first, last, size: 50, numberOfElements: content.length,
    totalElements: totalPages * 50, empty: content.length === 0,
  }), { status: 200, headers: JSON_HEADERS });
}
const auditRequests = () => mockFetch.mock.calls.map((call) => call[0] as Request)
  .filter((request) => request.method === 'GET' && pathnameOf(request) === AUDIT);
const auditQueries = () => auditRequests().map((request) => new URL(request.url, 'http://localhost').search);

/** `GET /admin/audit` answers from `reads` in turn, the last repeated. */
function serveAudit(reads: Array<() => Promise<Response>>): void {
  let next = 0;
  serve({ [`GET ${AUDIT}`]: () => reads[Math.min(next++, reads.length - 1)]!() });
}

async function as(roles: string[], reads: Array<() => Promise<Response>> = [async () => auditPage([event(1)])]): Promise<HTMLElement> {
  serveAudit(reads);
  retainAccessToken(jwt({ roles }));
  return arrive(ADMIN_ROUTE);
}

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
}

/** focus() then click(): jsdom's click moves no focus. */
async function press(button: HTMLElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

function labelled(container: HTMLElement, text: string): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === text);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}

async function typeInto(field: HTMLInputElement | null, value: string): Promise<void> {
  expect(field, 'the field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

const filterField = (container: HTMLElement) => labelled(container, en.admin.auditFilterLabel);
const showButton = (container: HTMLElement) => buttonNamed(container, en.admin.auditFilterAction);
const newerButton = (container: HTMLElement) => buttonNamed(container, en.admin.auditNewerAction);
const olderButton = (container: HTMLElement) => buttonNamed(container, en.admin.auditOlderAction);
const listElement = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.admin.auditListLabel}"]`);
/** Each entry as label → value pairs. */
const entries = (container: HTMLElement) => {
  const list = listElement(container);
  return list ? [...list.querySelectorAll('li')].map((li) => {
    const dts = [...li.querySelectorAll('dt')].map((dt) => dt.textContent ?? '');
    const dds = [...li.querySelectorAll('dd')].map((dd) => dd.textContent ?? '');
    return Object.fromEntries(dts.map((label, k) => [label, dds[k]]));
  }) : null;
};
const pageLine = (page: number, pages: number) => en.admin.auditPage.replace('{{page}}', String(page)).replace('{{pages}}', String(pages));

/** The audit log's own live region: the last on the screen (ADMIN's fourth, COMPLIANCE's second). */
function auditRegion(container: HTMLElement, expected: number): Element {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'the screen does not have the expected live regions').toHaveLength(expected);
  return all[expected - 1]!;
}

function expectResultLine(container: HTMLElement, regions: number, text: string, focused: boolean): void {
  const live = auditRegion(container, regions);
  expect(live.textContent).toContain(text);
  const active = document.activeElement;
  const inside = active && live.contains(active) ? active.textContent : '(focus is outside the region)';
  if (focused) expect(inside).toBe(text);
  else expect(inside).toBe('(focus is outside the region)');
}

describe('adminOperation_listAuditEvents_matchesRoleMatrix', () => {
  describe('AC1 who is offered it', () => {
    it.each([[['ADMIN'], 4], [['COMPLIANCE'], 2], [['ADMIN', 'COMPLIANCE'], 4]] as ReadonlyArray<[string[], number]>)(
      '%j: one GET /admin/audit on arrival, with no query; the list and its page line, announced but not focused',
      async (roles, regions) => {
        const container = await as(roles);
        expect(auditQueries()).toEqual(['']);
        expect(container.textContent).toContain(en.admin.auditIntro);
        expect(entries(container)).toHaveLength(1);
        expectResultLine(container, regions, pageLine(1, 1), false);
      },
    );

    it('COMPLIANCE keeps its own form and gets no lookup: the audit read is the only one on arrival', async () => {
      const container = await as(['COMPLIANCE']);
      expect(container.textContent).toContain(en.admin.complianceExplanation);
      expect(buttonNamed(container, en.admin.lookupAction)).toBeNull();
      expect(mockFetch.mock.calls.map((call) => `${(call[0] as Request).method} ${pathnameOf(call[0] as Request)}`))
        .toEqual([`GET ${AUDIT}`]);
    });

    it('MERCHANT never reaches the admin area, so never reads the audit trail', async () => {
      const container = await as(['MERCHANT']);
      expect(container.textContent).not.toContain(en.admin.auditIntro);
      expect(auditRequests()).toEqual([]);
    });
  });

  describe('AC2 what each event shows', () => {
    it("every field, in the server's order: when, the event as sent, the outcome in words, account, actor", async () => {
      expect([en.admin.auditOutcomeSucceeded, en.admin.auditOutcomeFailed]).toEqual(['Succeeded', 'Failed']);
      const container = await as(['ADMIN'], [async () => auditPage([
        event(9, { eventType: 'login.failed', outcome: 'FAILURE', ip: '10.0.0.1', userAgentHash: 'HASH', traceId: 'TRACE' }),
        event(3, { eventType: 'account.activated' }),
      ])]);
      const shown = entries(container)!;
      expect(shown.map((entry) => entry[en.admin.auditEventLabel])).toEqual(['login.failed', 'account.activated']);
      expect(shown.map((entry) => entry[en.admin.auditOutcomeLabel])).toEqual(['Failed', 'Succeeded']);
      expect(shown[0]![en.admin.auditAccountLabel]).toBe(ACCOUNT);
      expect(shown[0]![en.admin.auditActorLabel]).toBe(ACTOR);
      expect(listElement(container)!.querySelector('time')?.getAttribute('dateTime')).toBe('2026-12-14T10:00:09Z');
      expect(Object.keys(shown[0]!)).toEqual([en.admin.auditWhenLabel, en.admin.auditEventLabel, en.admin.auditOutcomeLabel,
        en.admin.auditAccountLabel, en.admin.auditActorLabel]);
      // D-OQ-T97-3: ip, user-agent hash and trace id are not shown.
      for (const hidden of ['10.0.0.1', 'HASH', 'TRACE']) expect(container.textContent).not.toContain(hidden);
    });

    it('an unknown event type is shown as sent; a missing account or actor reads "None"', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1, { eventType: 'something.new', accountUuid: null, actorUuid: undefined })])]);
      const [entry] = entries(container)!;
      expect(entry![en.admin.auditEventLabel]).toBe('something.new');
      expect(entry![en.admin.auditAccountLabel]).toBe(en.admin.rolesNone);
      expect(entry![en.admin.auditActorLabel]).toBe(en.admin.rolesNone);
    });

    it('a Name row only for a non-empty string details.name', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([
        event(5, { details: { name: 'COMPLIANCE' } }), event(4, { details: { name: '' } }), event(3, { details: { name: 7 } }),
        event(2, { details: null }), event(1, { details: undefined }),
      ])]);
      expect(entries(container)!.map((entry) => entry[en.admin.auditNameLabel] ?? null)).toEqual(['COMPLIANCE', null, null, null, null]);
    });

    it('markup in an event type, an id field or a name is text', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1, { eventType: '<b>e</b>', accountUuid: '<i>a</i>', details: { name: '<u>n</u>' } })])]);
      const [entry] = entries(container)!;
      expect([entry![en.admin.auditEventLabel], entry![en.admin.auditAccountLabel], entry![en.admin.auditNameLabel]])
        .toEqual(['<b>e</b>', '<i>a</i>', '<u>n</u>']);
      expect(listElement(container)!.querySelector('b, i, u')).toBeNull();
    });
  });

  describe('AC3 paging by the server\'s own flags', () => {
    it('the first of three pages: "Page 1 of 3", Older only; Older asks for page 1 and focuses the new page line', async () => {
      const container = await as(['ADMIN'], [
        async () => auditPage([event(3)], { number: 0, totalPages: 3 }),
        async () => auditPage([event(2)], { number: 1, totalPages: 3 }),
      ]);
      expectResultLine(container, 4, pageLine(1, 3), false);
      expect(newerButton(container)).toBeNull();
      await press(olderButton(container), 'Older events');
      expect(auditQueries()).toEqual(['', '?page=1']);
      expectResultLine(container, 4, pageLine(2, 3), true);
      expect(newerButton(container)).not.toBeNull();
      expect(olderButton(container)).not.toBeNull();
    });

    it('the last page: Newer only; Newer asks for the page before it', async () => {
      const container = await as(['COMPLIANCE'], [
        async () => auditPage([event(1)], { number: 0, totalPages: 2 }),
        async () => auditPage([event(0)], { number: 1, totalPages: 2 }),
        async () => auditPage([event(1)], { number: 0, totalPages: 2 }),
      ]);
      await press(olderButton(container), 'Older events');
      expect(olderButton(container)).toBeNull();
      await press(newerButton(container), 'Newer events');
      expect(auditQueries()).toEqual(['', '?page=1', '']);
      expectResultLine(container, 2, pageLine(1, 2), true);
    });

    it('buttons follow the flags, not the counts', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1)], { number: 0, totalPages: 1, first: false, last: false })]);
      expect(newerButton(container)).not.toBeNull();
      expect(olderButton(container)).not.toBeNull();
    });

    it('no events at all: "No events.", no list, no page line, no buttons', async () => {
      expect(en.admin.auditEmpty).toBe('No events.');
      const container = await as(['ADMIN'], [async () => auditPage([], { number: 0, totalPages: 0, first: true, last: true })]);
      expectResultLine(container, 4, en.admin.auditEmpty, false);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toMatch(/Page \d/);
      expect(newerButton(container)).toBeNull();
      expect(olderButton(container)).toBeNull();
    });

    it('an empty page past the end reads "No events." too, with Newer offered by its flag', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([], { number: 5, totalPages: 5, first: false, last: true })]);
      expectResultLine(container, 4, en.admin.auditEmpty, false);
      expect(newerButton(container)).not.toBeNull();
    });
  });

  describe('AC4 the account filter', () => {
    it('a valid ID, padded: trimmed, sent as accountUuid from page 0, stated, and the page line focused', async () => {
      const container = await as(['COMPLIANCE'], [async () => auditPage([event(1)], { totalPages: 3 }), async () => auditPage([event(2)], { number: 1, totalPages: 3 }), async () => auditPage([event(1)])]);
      await press(olderButton(container), 'Older events');
      await typeInto(filterField(container), `  ${ACCOUNT}  `);
      await press(showButton(container), 'Show events');
      expect(auditQueries()).toEqual(['', '?page=1', `?accountUuid=${ACCOUNT}`]);
      expect(container.textContent).toContain(en.admin.auditFilterApplied.replace('{{accountUuid}}', ACCOUNT));
      expectResultLine(container, 2, pageLine(1, 1), true);
    });

    it('paging keeps the filter', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1)]), async () => auditPage([event(1)], { totalPages: 2 }), async () => auditPage([event(0)], { number: 1, totalPages: 2 })]);
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      await press(olderButton(container), 'Older events');
      expect(auditQueries()).toEqual(['', `?accountUuid=${ACCOUNT}`, `?page=1&accountUuid=${ACCOUNT}`]);
    });

    it.each(['not-a-uuid', '550e8400-e29b-41d4-a716-44665544000', `${ACCOUNT}x`, '/admin'])('%j is refused: the refusal line, the field marked, nothing sent', async (value) => {
      expect(en.admin.auditFilterRefused).toBe('Enter a full account ID, or leave the field blank to see every account.');
      const container = await as(['ADMIN']);
      await typeInto(filterField(container), value);
      await press(showButton(container), 'Show events');
      expect(auditRegion(container, 4).textContent).toContain(en.admin.auditFilterRefused);
      expect(filterField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(auditRequests()).toHaveLength(1);
    });

    it('blank clears an applied filter and the refusal; the next read has no accountUuid', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1)])]);
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      await typeInto(filterField(container), 'bad');
      await press(showButton(container), 'Show events');
      await typeInto(filterField(container), '   ');
      await press(showButton(container), 'Show events');
      expect(auditQueries()).toEqual(['', `?accountUuid=${ACCOUNT}`, '']);
      expect(auditRegion(container, 4).textContent).not.toContain(en.admin.auditFilterRefused);
      expect(filterField(container)!.getAttribute('aria-invalid')).not.toBe('true');
      expect(container.textContent).not.toContain(en.admin.auditFilterApplied.replace('{{accountUuid}}', ACCOUNT));
    });

    it('the Enter key in the field applies it too', async () => {
      const container = await as(['ADMIN']);
      await typeInto(filterField(container), ACCOUNT);
      await act(async () => {
        filterField(container)!.form!.requestSubmit();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(auditQueries()).toEqual(['', `?accountUuid=${ACCOUNT}`]);
    });

    it('no read ever sends size or sort: arrival, paging, filter', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1)], { totalPages: 2 })]);
      await press(olderButton(container), 'Older events');
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      expect(auditQueries()).toHaveLength(3);
      for (const query of auditQueries()) expect(query).not.toMatch(/size|sort/);
    });
  });

  describe('AC5 loading, and what cannot be shown', () => {
    it('while the first read is out: the loading line, no list; then the list', async () => {
      expect(en.admin.auditLoading).toBe('Loading events…');
      const read = held();
      const container = await as(['ADMIN'], [() => read.promise]);
      expect(container.textContent).toContain(en.admin.auditLoading);
      expect(listElement(container)).toBeNull();
      await act(async () => read.control.release(auditPage([event(1)])));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent).not.toContain(en.admin.auditLoading);
      expect(entries(container)).toHaveLength(1);
    });

    const valid = { content: [event(1)], first: true, last: true, number: 0, totalPages: 1 };
    const body = (value: unknown) => async () => new Response(JSON.stringify(value), { status: 200, headers: JSON_HEADERS });
    it.each([
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 202 carrying a valid page', async () => new Response(JSON.stringify(valid), { status: 202, headers: JSON_HEADERS })],
      ['an array, not a page', body([event(1)])],
      ['no content', body({ ...valid, content: undefined })],
      ['first not a boolean', body({ ...valid, first: 'true' })],
      ['last missing', body({ ...valid, last: undefined })],
      ['number negative', body({ ...valid, number: -1 })],
      ['totalPages not a whole number', body({ ...valid, totalPages: 1.5 })],
      ['an event that is null', body({ ...valid, content: [null] })],
      ['an id that is a string', body({ ...valid, content: [event(1, { id: '1' })] })],
      ['no occurredAt', body({ ...valid, content: [event(1, { occurredAt: undefined })] })],
      ['an eventType that is a number', body({ ...valid, content: [event(1, { eventType: 5 })] })],
      ['an outcome outside the two', body({ ...valid, content: [event(1, { outcome: 'PARTIAL' })] })],
    ] as ReadonlyArray<[string, () => Promise<Response>]>)('%s: the could-not-load line, no list, no loading line, no server text', async (_label, reply) => {
      expect(en.admin.auditFailed).toBe('The events could not be loaded.');
      const container = await as(['ADMIN'], [reply]);
      expectResultLine(container, 4, en.admin.auditFailed, false);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toContain(en.admin.auditLoading);
      expect(container.textContent).not.toContain('SERVER');
    });

    it('a failed page after a good one: the line replaces the page, focused, the old list gone', async () => {
      const container = await as(['ADMIN'], [async () => auditPage([event(1)], { totalPages: 2 }), async () => problem(500)]);
      await press(olderButton(container), 'Older events');
      expectResultLine(container, 4, en.admin.auditFailed, true);
      expect(listElement(container)).toBeNull();
    });

    it('401: the session boundary takes the screen - sign-in, the session-ended line, no audit log left', async () => {
      const container = await as(['COMPLIANCE'], [async () => new Response(null, { status: 401 })]);
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(container.textContent).not.toContain(en.admin.auditIntro);
    });

    it('an older read that lands after a newer one is ignored', async () => {
      const first = held();
      const container = await as(['ADMIN'], [() => first.promise, async () => auditPage([event(7, { eventType: 'NEWER' })])]);
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      expect(entries(container)!.map((entry) => entry[en.admin.auditEventLabel])).toEqual(['NEWER']);
      await act(async () => first.control.release(auditPage([event(1, { eventType: 'OLDER' })])));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(entries(container)!.map((entry) => entry[en.admin.auditEventLabel])).toEqual(['NEWER']);
    });

    it('an older read that FAILS after a newer one landed is ignored too (Phase 7, row 42)', async () => {
      const first = held();
      const container = await as(['ADMIN'], [() => first.promise, async () => auditPage([event(7, { eventType: 'NEWER' })])]);
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      await act(async () => first.control.fail());
      for (let i = 0; i < 10; i += 1) await settle();
      expect(entries(container)!.map((entry) => entry[en.admin.auditEventLabel])).toEqual(['NEWER']);
      expect(container.textContent).not.toContain(en.admin.auditFailed);
    });

    it('while another page is read, the current one stays, with no loading line', async () => {
      const second = held();
      const container = await as(['ADMIN'], [async () => auditPage([event(1, { eventType: 'FIRST' })], { totalPages: 2 }), () => second.promise]);
      await press(olderButton(container), 'Older events');
      expect(auditRequests()).toHaveLength(2);
      expect(entries(container)!.map((entry) => entry[en.admin.auditEventLabel])).toEqual(['FIRST']);
      expect(container.textContent).not.toContain(en.admin.auditLoading);
    });
  });

  describe('AC6 whose it is', () => {
    it('no catalogue string names an account state (L4): the audit words say nothing of "deleted"', () => {
      const words = Object.entries(en.admin).filter(([key]) => key.startsWith('audit')).map(([, value]) => value);
      expect(words).toHaveLength(20);
      for (const word of words) expect(word.toLowerCase()).not.toMatch(/deleted|suspended|locked/);
    });

    it('no key name leaks: loaded, loading, empty, failed, refused, filtered', async () => {
      for (const reply of [async () => auditPage([event(1, { details: { name: 'N' } })], { totalPages: 2, first: false }),
        () => held().promise, async () => auditPage([], { totalPages: 0 }), async () => problem(500)]) {
        const container = await as(['ADMIN'], [reply]);
        expect(container.textContent).not.toMatch(/admin\./);
        await unmount();
        mockFetch.mockReset();
      }
      const container = await as(['COMPLIANCE']);
      await typeInto(filterField(container), 'bad');
      await press(showButton(container), 'Show events');
      expect(container.textContent).not.toMatch(/admin\./);
      await typeInto(filterField(container), ACCOUNT);
      await press(showButton(container), 'Show events');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T97 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/97\. \*\*listAuditEvents\.\*\*/);
    });
  });
});
