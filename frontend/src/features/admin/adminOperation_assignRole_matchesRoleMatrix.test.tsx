/**
 * T89 - R27: **ADMIN is offered `assignRole`; COMPLIANCE is not.** (`tasks.md:161`)
 *
 * Frozen brief: `.ai/prompts/frontend/T89/artifacts/04-frozen-task-brief.md`. Under the shown account, a role-name
 * field and Assign. The name is snapshotted at Assign, confirmed, and sent as typed (trimmed, never re-cased). The 204
 * is idempotent (measured), so success says what IS. Names the server cannot take in a path - `/ \ % ;`, `.`, `..`,
 * over 64 - are refused locally: some of them answer 401, which would sign the ADMIN out (measured).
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

const TEST_UUID = '550e8400-e29b-41d4-a716-446655440000';
const OTHER_UUID = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const ADMIN_ROUTE = `${APP_BASENAME}/${ADMIN_PATH}`;
const ACCOUNT_PATH = '/admin/accounts';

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

function input(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector('input[type="text"]');
}

function submitButton(container: HTMLElement): HTMLButtonElement | null {
  return container.querySelector('button[type="submit"]');
}

async function typeValue(container: HTMLElement, value: string): Promise<void> {
  const field = input(container);
  expect(field, 'text field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

async function submit(container: HTMLElement): Promise<void> {
  const button = submitButton(container);
  expect(button, 'submit button is missing').not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  // TASK 94: the role catalogue reads `GET /admin/roles` on arrival and after a create. That read is T94's to count,
  // in its own suite; here it is answered `[]` apart from `mockFetch`, so this suite's calls stay the ones it was
  // written about (call indexes, counts and once-only answers included).
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    // TASK 96: the template catalogue reads `GET /admin/role-templates` on arrival too; T96's suite counts it.
    input instanceof Request && input.method === 'GET'
      && (pathnameOf(input) === '/admin/roles' || pathnameOf(input) === '/admin/role-templates')
      ? Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }))
      // TASK 97: the audit log's arrival read, for ADMIN and COMPLIANCE alike; T97's suite counts it. An empty page.
      : input instanceof Request && input.method === 'GET' && pathnameOf(input) === '/admin/audit'
        ? Promise.resolve(new Response(JSON.stringify({
        content: [], first: true, last: true, number: 0, totalPages: 0, totalElements: 0, size: 50, numberOfElements: 0,
        empty: true,
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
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

function account(status: string, uuid: string = TEST_UUID): Response {
  return new Response(JSON.stringify({
    accountUuid: uuid, email: 'held-back@example.com', emailVerified: true, status, createdAt: '2026-01-01T00:00:00Z',
  }), { status: 200, headers: JSON_HEADERS });
}

const names = (list: unknown) => new Response(JSON.stringify(list), { status: 200, headers: JSON_HEADERS });

const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);

const lookupPath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}`;
const rolesPath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/roles`;

/** Answers `METHOD path` from `handlers`; anything else is a test failure, not a silent 404. */
function serve(handlers: Record<string, () => Promise<Response>>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const handler = handlers[`${request.method} ${pathnameOf(request)}`];
    if (!handler) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return handler();
  });
}

const requests = () => mockFetch.mock.calls.map((call) => `${(call[0] as Request).method} ${pathnameOf(call[0] as Request)}`);
const rolesRequests = () => requests().filter((request) => request.endsWith('/roles'));

/** The value beside the label `label` in the account's field list, or null when there is no such row. */
function field(container: HTMLElement, label: string): string | null {
  const term = [...container.querySelectorAll('dt')].find((dt) => dt.textContent === label);
  const cell = term?.nextElementSibling;
  return cell?.tagName === 'DD' ? cell.textContent : null;
}

const roles = (container: HTMLElement) => field(container, en.admin.rolesLabel);
const labels = (container: HTMLElement) => [...container.querySelectorAll('dt')].map((dt) => dt.textContent);

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
}

/** focus() then click(): jsdom's click moves no focus. */
async function press(button: HTMLButtonElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

async function admin(): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['ADMIN'] }));
  return arrive(ADMIN_ROUTE);
}

async function lookUp(container: HTMLElement, uuid: string = TEST_UUID): Promise<void> {
  await typeValue(container, uuid);
  await submit(container);
}

async function land(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await settle();
}

const rolePath = (name: string, uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/roles/${name}`;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const line = (template: string, roleName: string, uuid: string = TEST_UUID) =>
  template.replace('{{accountUuid}}', uuid).replace('{{roleName}}', roleName);
const assignButton = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleAction);
const assignConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleConfirmAction);
const assignCancel = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleCancelAction);
const posts = () => requests().filter((request) => request.startsWith('POST '));

/** The role-name input, found by its own label: the lookup's ID field comes first in the tree. */
function roleField(container: HTMLElement): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === en.admin.assignRoleLabel);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}

async function typeRole(container: HTMLElement, value: string): Promise<void> {
  const field = roleField(container);
  expect(field, 'the role-name field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

/** The line is in the live region AND holds focus (T83 D6). */
function expectAnnouncedAndFocused(container: HTMLElement, text: string): void {
  const live = region(container);
  expect(live, 'no live region').not.toBeNull();
  expect(live!.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live!.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

/** Answers each roles read for `uuid` from `reads` in turn; the last answer repeats. */
function rolesReads(...reads: Array<() => Promise<Response>>): () => Promise<Response> {
  let next = 0;
  return () => reads[Math.min(next++, reads.length - 1)]!();
}

/** ADMIN, with A (in `status`) looked up and its roles read as `initial`. */
async function shownWith(status: string, handlers: Record<string, () => Promise<Response>> = {},
  initial: () => Promise<Response> = async () => names(['MERCHANT'])): Promise<HTMLElement> {
  serve({ [`GET ${lookupPath()}`]: async () => account(status), [`GET ${rolesPath()}`]: initial, ...handlers });
  const container = await admin();
  await lookUp(container);
  expect(field(container, en.admin.accountUuidLabel), 'the lookup did not render').toBe(TEST_UUID);
  return container;
}

async function assignAndConfirm(container: HTMLElement, name: string): Promise<void> {
  await typeRole(container, name);
  await press(assignButton(container), 'Assign role');
  await press(assignConfirm(container), 'Assign');
}

describe('adminOperation_assignRole_matchesRoleMatrix', () => {
  describe('AC1 who is offered it, and on what', () => {
    it.each(['ACTIVE', 'LOCKED', 'SUSPENDED', 'PENDING_VERIFICATION'])('ADMIN, a %s account: a role-name field and Assign', async (status) => {
      const container = await shownWith(status);
      expect(roleField(container), 'no role-name field').not.toBeNull();
      expect(assignButton(container), 'no Assign').not.toBeNull();
    });

    it('ADMIN, a DELETED account: neither, though the server would accept it (OQ-T89-3)', async () => {
      const container = await shownWith('DELETED');
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusDeleted);
      expect(roleField(container)).toBeNull();
      expect(assignButton(container)).toBeNull();
    });

    it('COMPLIANCE: no lookup to reach it, neither, and nothing is sent', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      // The role field appears only beside a looked-up account, so its absence alone proves nothing here: the
      // lookup that would reach it must be absent too (the T89 per-case audit, row 41).
      expect(buttonNamed(container, en.admin.lookupAction), 'COMPLIANCE can look an account up').toBeNull();
      expect(roleField(container)).toBeNull();
      expect(assignButton(container)).toBeNull();
      expect(requests()).toEqual([]);
    });
  });

  describe('AC2 the step, and what Confirm sends', () => {
    it('Assign opens a step naming role and account, focused on Cancel; Confirm sends the name snapshotted at Assign', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('COMPLIANCE')}`]: async () => new Response(null, { status: 204 }) });
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      expect(container.textContent).toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
      expect(document.activeElement, 'focus is not on Cancel').toBe(assignCancel(container));
      await typeRole(container, 'ADMIN');
      expect(container.textContent, 'the open step followed the field').toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
      await press(assignConfirm(container), 'Assign');
      expect(posts()).toEqual([`POST ${rolePath('COMPLIANCE')}`]);
    });

    it('Cancel sends nothing, closes the step and returns focus to Assign', async () => {
      const container = await shownWith('ACTIVE');
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      await press(assignCancel(container), 'Cancel');
      expect(posts()).toEqual([]);
      expect(container.textContent).not.toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
      expect(document.activeElement, 'focus did not return to Assign').toBe(assignButton(container));
    });

    it('Enter in the field is Assign', async () => {
      const container = await shownWith('ACTIVE');
      await typeRole(container, 'COMPLIANCE');
      const form = roleField(container)!.closest('form');
      expect(form, 'the role-name field has no form').not.toBeNull();
      await act(async () => form!.requestSubmit());
      await land();
      expect(container.textContent).toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
    });

    it('the name is trimmed, and never re-cased', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('compliance')}`]: async () => problem(404) });
      await assignAndConfirm(container, '  compliance  ');
      expect(posts()).toEqual([`POST ${rolePath('compliance')}`]);
      expectAnnouncedAndFocused(container, line(en.admin.assignRoleNotFoundMessage, 'compliance'));
    });
  });

  describe('AC3 the 204', () => {
    it('the holds line, announced and focused; the account stays; the Roles row is re-read', async () => {
      const read = held();
      const container = await shownWith('SUSPENDED', { [`POST ${rolePath('COMPLIANCE')}`]: async () => new Response(null, { status: 204 }) },
        rolesReads(async () => names(['MERCHANT']), () => read.promise));
      expect(roles(container)).toBe('MERCHANT');
      await assignAndConfirm(container, 'COMPLIANCE');
      expectAnnouncedAndFocused(container, line(en.admin.assignRoleSucceededMessage, 'COMPLIANCE'));
      expect(field(container, en.admin.statusLabel), 'the account was cleared').toBe(en.admin.statusSuspended);
      expect(roles(container)).toBe(en.admin.rolesLoading);
      await act(async () => read.control.release(names(['MERCHANT', 'COMPLIANCE'])));
      await land();
      expect(roles(container)).toBe('COMPLIANCE, MERCHANT');
      expect(rolesRequests()).toEqual([`GET ${rolesPath()}`, `GET ${rolesPath()}`]);
    });

    it("the lookup's own roles read, landing after the re-read, never puts the old list back (Kimi 03 §2.1)", async () => {
      const first = held();
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('COMPLIANCE')}`]: async () => new Response(null, { status: 204 }) },
        rolesReads(() => first.promise, async () => names(['COMPLIANCE', 'MERCHANT'])));
      expect(roles(container)).toBe(en.admin.rolesLoading);
      await assignAndConfirm(container, 'COMPLIANCE');
      expect(roles(container)).toBe('COMPLIANCE, MERCHANT');
      await act(async () => first.control.release(names(['MERCHANT'])));
      await land();
      expect(roles(container), 'the stale list came back').toBe('COMPLIANCE, MERCHANT');
    });

    it('while the POST is out, the row keeps what it had and the busy line shows', async () => {
      const post = held();
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('COMPLIANCE')}`]: () => post.promise });
      await assignAndConfirm(container, 'COMPLIANCE');
      expect(region(container)!.textContent).toContain(en.admin.assignRoleSubmitting);
      expect(roles(container)).toBe('MERCHANT');
      await act(async () => post.control.release(new Response(null, { status: 204 })));
      await land();
      expect(region(container)!.textContent).not.toContain(en.admin.assignRoleSubmitting);
    });

    it('the success line says what is held, never that anything changed (the 204 is idempotent)', () => {
      // Every other case reads its expectation from the catalogue, so a reworded line would pass them all.
      expect(en.admin.assignRoleSucceededMessage).toBe('Account {{accountUuid}} holds the role {{roleName}}.');
      expect(en.admin.assignRoleSucceededMessage).not.toMatch(/\b(assigned|given|added|now)\b/i);
    });
  });

  describe('AC4 every other answer', () => {
    const ANSWERS: ReadonlyArray<[string, () => Promise<Response>, string, number]> = [
      ['404', async () => problem(404), en.admin.assignRoleNotFoundMessage, 1],
      ['409', async () => problem(409), en.admin.assignRoleConflictMessage, 1],
      ['403', async () => problem(403), en.admin.assignRoleForbiddenMessage, 1],
      ['500', async () => problem(500), en.admin.assignRoleFailedMessage, 2],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }, en.admin.assignRoleFailedMessage, 2],
    ];

    it.each(ANSWERS)('%s: its own line, the account kept, roles re-read only if the role may now be held', async (_label, reply, template, reads) => {
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('ADMIN')}`]: reply });
      await assignAndConfirm(container, 'ADMIN');
      expectAnnouncedAndFocused(container, line(template, 'ADMIN'));
      expect(container.textContent).not.toMatch(/SERVER/);
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusActive);
      expect(rolesRequests()).toHaveLength(reads);
    });
  });

  describe('AC5 names the server cannot take', () => {
    const REFUSED: ReadonlyArray<[string, string]> = [
      ['empty', ''], ['blank', '   '], ['a slash', 'a/b'], ['a backslash', 'a\\b'], ['a percent', '50%'],
      ['a semicolon', 'a;b'], ['a dot', '.'], ['two dots', '..'], ['65 characters', 'R'.repeat(65)],
    ];

    it.each(REFUSED)('%s: refused here, nothing sent, no step', async (_label, value) => {
      const container = await shownWith('ACTIVE');
      await typeRole(container, value);
      await press(assignButton(container), 'Assign role');
      expect(region(container)!.textContent).toContain(en.admin.assignRoleNameRefused);
      expect(roleField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(assignConfirm(container), 'a step opened').toBeNull();
      expect(posts()).toEqual([]);
    });

    it('64 characters, a dot inside, ? # + are all sendable', async () => {
      const container = await shownWith('ACTIVE');
      for (const value of ['R'.repeat(64), 'a.b', 'a?b', 'a#b', 'a+b']) {
        await typeRole(container, value);
        await press(assignButton(container), 'Assign role');
        expect(assignConfirm(container), `${value} was refused`).not.toBeNull();
        expect(region(container)!.textContent).not.toContain(en.admin.assignRoleNameRefused);
      }
    });

    it('a space and an é are sent, encoded', async () => {
      const container = await shownWith('ACTIVE', {
        [`POST ${rolePath('A%20B')}`]: async () => problem(404), [`POST ${rolePath('%C3%A9')}`]: async () => problem(404),
      });
      await assignAndConfirm(container, 'A B');
      await assignAndConfirm(container, 'é');
      expect(posts()).toEqual([`POST ${rolePath('A%20B')}`, `POST ${rolePath('%C3%A9')}`]);
    });

    it('a refused name closes a step that was open, and a sendable one clears the refusal', async () => {
      const container = await shownWith('ACTIVE');
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      await typeRole(container, 'a/b');
      await press(assignButton(container), 'Assign role');
      expect(assignConfirm(container), 'the step stayed open').toBeNull();
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      expect(region(container)!.textContent).not.toContain(en.admin.assignRoleNameRefused);
      expect(roleField(container)!.getAttribute('aria-invalid')).toBe('false');
    });
  });

  describe('AC6 one at a time, and whose it is', () => {
    it('while Assign is out, every action is busy and none opens; while Suspend is out, Assign opens nothing', async () => {
      const post = held();
      const suspend = held();
      const container = await shownWith('ACTIVE', {
        [`POST ${rolePath('COMPLIANCE')}`]: () => post.promise, [`POST ${lookupPath()}/suspend`]: () => suspend.promise,
      });
      await assignAndConfirm(container, 'COMPLIANCE');
      expect(assignButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(buttonNamed(container, en.admin.suspendAction)?.getAttribute('aria-busy')).toBe('true');
      await press(buttonNamed(container, en.admin.suspendAction), 'Suspend');
      await press(assignButton(container), 'Assign role');
      expect(buttonNamed(container, en.admin.suspendConfirmAction), 'Suspend opened while busy').toBeNull();
      expect(assignConfirm(container), 'Assign opened while busy').toBeNull();
      await act(async () => post.control.release(new Response(null, { status: 204 })));
      await land();
      await press(buttonNamed(container, en.admin.suspendAction), 'Suspend');
      await press(buttonNamed(container, en.admin.suspendConfirmAction), 'Confirm');
      await typeRole(container, 'ADMIN');
      await press(assignButton(container), 'Assign role');
      expect(assignConfirm(container), 'Assign opened while Suspend was out').toBeNull();
      expect(posts()).toEqual([`POST ${rolePath('COMPLIANCE')}`, `POST ${lookupPath()}/suspend`]);
    });

    it("a new lookup supersedes it: A's late line never shows beside B, and the field is cleared", async () => {
      const post = held();
      serve({
        [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: async () => names(['MERCHANT']),
        [`POST ${rolePath('COMPLIANCE')}`]: () => post.promise,
        [`GET ${lookupPath(OTHER_UUID)}`]: async () => account('LOCKED', OTHER_UUID),
        [`GET ${rolesPath(OTHER_UUID)}`]: async () => names(['ADMIN']),
      });
      const container = await admin();
      await lookUp(container);
      await assignAndConfirm(container, 'COMPLIANCE');
      await lookUp(container, OTHER_UUID);
      expect(roleField(container)!.value, 'the name typed for A waits beside B').toBe('');
      await act(async () => post.control.release(new Response(null, { status: 204 })));
      await land();
      expect(container.textContent).not.toContain(line(en.admin.assignRoleSucceededMessage, 'COMPLIANCE'));
      expect(roles(container)).toBe('ADMIN');
      expect(rolesRequests()).toEqual([`GET ${rolesPath()}`, `GET ${rolesPath(OTHER_UUID)}`]);
    });

    it('no key name leaks, in the step, the refusal or a line', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${rolePath('ADMIN')}`]: async () => problem(409) });
      await typeRole(container, 'a/b');
      await press(assignButton(container), 'Assign role');
      expect(container.textContent).not.toMatch(/admin\./);
      await typeRole(container, 'ADMIN');
      await press(assignButton(container), 'Assign role');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(assignConfirm(container), 'Assign');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T89 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/89\. \*\*assignRole\.\*\*/);
    });
  });
});
