/**
 * T85 - R27: **ADMIN and COMPLIANCE are both offered `adminSuspendAccount`.** (`tasks.md:157`)
 *
 * Frozen brief: `.ai/prompts/frontend/T85/artifacts/04-frozen-task-brief.md`. ADMIN suspends the account its lookup
 * shows (unless SUSPENDED or DELETED, the server's own rule); COMPLIANCE, which may not look accounts up (D-033;
 * the server 403s its GET), suspends BY ID from its own form and is told only a line naming that ID (the owner's
 * decision on OQ-T84-4, 2026-12-13). The 200 carries the email and the new status (measured): COMPLIANCE never
 * reads it.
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

/** The lookup's own button. Since T85, COMPLIANCE has an ID field too (its ID-only form), so a field proves nothing. */
function lookupButton(container: HTMLElement): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.lookupAction) ?? null;
}

/** COMPLIANCE's ID-only form: its explanation line, which only that form renders. */
function complianceForm(container: HTMLElement): boolean {
  return (container.textContent ?? '').includes(en.admin.complianceExplanation);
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
  // TASK 97: the audit log reads `GET /admin/audit` on arrival, for ADMIN and COMPLIANCE alike; T97's suite counts it.
  // Answered here with an empty page, apart from `mockFetch`, so this suite's calls stay the ones it was written about.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    input instanceof Request && input.method === 'GET' && pathnameOf(input) === '/admin/audit'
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
const EMAIL = 'held-back@example.com';

function body(status: string, uuid: string = TEST_UUID): string {
  return JSON.stringify({ accountUuid: uuid, email: EMAIL, emailVerified: true, status, createdAt: '2026-01-01T00:00:00Z' });
}

/** GETs answer from `accounts`; every POST or DELETE goes to `onAction`. */
function route(accounts: Record<string, string>, onAction: (request: Request) => Promise<Response>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const uuid = pathnameOf(request).slice(ACCOUNT_PATH.length + 1);
    if (request.method === 'GET' && uuid in accounts) {
      return new Response(accounts[uuid], { status: 200, headers: JSON_HEADERS });
    }
    if (request.method === 'POST' || request.method === 'DELETE') return onAction(request);
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

const sent = (method: string) => mockFetch.mock.calls.map((call) => call[0] as Request)
  .filter((request) => request.method === method).map((request) => pathnameOf(request));

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement[] {
  return [...container.querySelectorAll('button')].filter((button) => button.textContent === name);
}

const suspendButton = (container: HTMLElement) => buttonNamed(container, en.admin.suspendAction)[0] ?? null;
const deleteButton = (container: HTMLElement) => buttonNamed(container, en.admin.deleteAction)[0] ?? null;
const cancelButton = (container: HTMLElement) => buttonNamed(container, en.admin.suspendCancelAction)[0] ?? null;
const confirmButton = (container: HTMLElement) => buttonNamed(container, en.admin.suspendConfirmAction)[0] ?? null;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const line = (template: string, uuid: string = TEST_UUID) => template.replace('{{accountUuid}}', uuid);
const suspendPath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/suspend`;
const never = () => new Promise<Response>(() => undefined);

/** focus() then click(): jsdom's click moves no focus, and a focus claim must not pass by accident. */
async function press(button: HTMLButtonElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

/** ADMIN, with `uuid` looked up and shown. */
async function shown(uuid: string = TEST_UUID, roles: string[] = ['ADMIN']): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles }));
  const container = await arrive(ADMIN_ROUTE);
  await typeValue(container, uuid);
  await submit(container);
  expect(container.querySelector('dl'), `the lookup of ${uuid} did not render`).not.toBeNull();
  return container;
}

/** COMPLIANCE, on its form. */
async function compliance(): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
  const container = await arrive(ADMIN_ROUTE);
  expect(complianceForm(container), "COMPLIANCE's form did not render").toBe(true);
  return container;
}

/** COMPLIANCE: enter `uuid`, press its Suspend (an action button since T86 D2), then Confirm. */
async function suspendById(container: HTMLElement, uuid: string = TEST_UUID): Promise<void> {
  await typeValue(container, uuid);
  await press(suspendButton(container), 'Suspend');
  await press(confirmButton(container), 'Confirm');
}

/** The line is in the live region AND holds focus (T83 D6). */
function expectAnnouncedAndFocused(container: HTMLElement, text: string): void {
  const live = region(container);
  expect(live, 'no live region').not.toBeNull();
  expect(live!.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live!.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);

describe('adminOperation_adminSuspendAccount_matchesRoleMatrix', () => {
  describe('AC1 role matrix, and where Suspend is offered', () => {
    it('COMPLIANCE gets the ID form with Suspend, no lookup, and sends nothing on arrival', async () => {
      const container = await compliance();
      // T86 D3: the form has no submit button now; Suspend is one of its action buttons.
      expect(submitButton(container), 'the form has a submit button again').toBeNull();
      expect(suspendButton(container), "the form's Suspend is missing").not.toBeNull();
      expect(lookupButton(container), 'COMPLIANCE was given the lookup').toBeNull();
      // TASK 97: plus the audit log's account filter.
      expect(container.querySelectorAll('input[type="text"]')).toHaveLength(2);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it.each([[['ADMIN']], [['ADMIN', 'COMPLIANCE']]])('%j gets the lookup and not the ID form', async (roles) => {
      retainAccessToken(jwt({ roles }));
      const container = await arrive(ADMIN_ROUTE);
      expect(lookupButton(container), 'the probe: the lookup is here').not.toBeNull();
      expect(complianceForm(container), 'the ID form rendered beside the lookup').toBe(false);
      // TASK 93: plus the role catalogue's two (new role name, description); still no COMPLIANCE ID field.
      // TASK 95: plus the template catalogue's two (new template name, description).
      // TASK 97: plus the audit log's account filter.
      expect(container.querySelectorAll('input[type="text"]')).toHaveLength(6);
    });

    it.each(['ACTIVE', 'LOCKED', 'PENDING_VERIFICATION'])('ADMIN: a %s account is offered Suspend', async (status) => {
      route({ [TEST_UUID]: body(status) }, never);
      const container = await shown();
      expect(suspendButton(container)).not.toBeNull();
    });

    it.each(['SUSPENDED', 'DELETED'])('ADMIN: a %s account is not offered Suspend', async (status) => {
      route({ [TEST_UUID]: body(status) }, never);
      const container = await shown();
      const word = status === 'SUSPENDED' ? en.admin.statusSuspended : en.admin.statusDeleted;
      expect(container.querySelector('dl')?.textContent, 'the probe: the shown status').toContain(word);
      expect(suspendButton(container)).toBeNull();
    });

    it('ADMIN: the order is Activate, Suspend, Delete', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      const order: string[] = [en.admin.activateAction, en.admin.suspendAction, en.admin.deleteAction];
      const names = [...container.querySelectorAll('button')].map((button) => button.textContent)
        .filter((name) => order.includes(name ?? ''));
      expect(names).toEqual(order);
    });
  });

  describe('AC2 ADMIN suspends the shown account', () => {
    it('suspends A after the field changed to B; the 200 shows Suspended, withdraws Suspend, keeps Delete', async () => {
      route({ [TEST_UUID]: body('ACTIVE') }, async () => new Response(body('SUSPENDED'), { status: 200, headers: JSON_HEADERS }));
      const container = await shown();
      await typeValue(container, OTHER_UUID);
      await press(suspendButton(container), 'Suspend');
      expect(document.activeElement, 'the step did not focus Cancel').toBe(cancelButton(container));
      await press(confirmButton(container), 'Confirm');
      expect(sent('POST')).toEqual([suspendPath()]);
      expect(sent('DELETE')).toEqual([]);
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusSuspended);
      expect(suspendButton(container)).toBeNull();
      expect(deleteButton(container)).not.toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.suspendSucceededMessage));
    });

    it('ADMIN: a 409 is its own line, and the server text is not shown', async () => {
      route({ [TEST_UUID]: body('ACTIVE') }, async () => problem(409));
      const container = await shown();
      await press(suspendButton(container), 'Suspend');
      await press(confirmButton(container), 'Confirm');
      expectAnnouncedAndFocused(container, line(en.admin.suspendConflictMessage));
      expect(container.textContent).not.toMatch(/SERVER/);
    });
  });

  describe('AC3 COMPLIANCE suspends by ID, and sees nothing of the account', () => {
    it('the step names A and focuses Cancel; Confirm after the field changed to B still suspends A', async () => {
      route({}, async () => new Response(null, { status: 500 }));
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(suspendButton(container), 'Suspend');
      expect(container.textContent).toContain(line(en.admin.suspendConfirmMessage));
      expect(document.activeElement, 'the step did not focus Cancel').toBe(cancelButton(container));
      await typeValue(container, OTHER_UUID);
      // The step still names the ID it acts on, not the one the field now holds.
      expect(container.textContent).toContain(line(en.admin.suspendConfirmMessage));
      expect(container.textContent).not.toContain(line(en.admin.suspendConfirmMessage, OTHER_UUID));
      await press(confirmButton(container), 'Confirm');
      expect(sent('POST')).toEqual([suspendPath()]);
      expect(sent('GET')).toEqual([]);
    });

    it('a 200 carrying the email and SUSPENDED: one line naming A, and neither appears or is read', async () => {
      route({}, async () => new Response(body('SUSPENDED'), { status: 200, headers: JSON_HEADERS }));
      const container = await compliance();
      // TASK 97: the spies start AFTER arrival. The audit log reads (and parses) its own page on arrival; this case is
      // about the action's 200, which is still never read.
      const json = vi.spyOn(Response.prototype, 'json');
      const text = vi.spyOn(Response.prototype, 'text');
      await suspendById(container);
      expectAnnouncedAndFocused(container, line(en.admin.suspendSucceededMessage));
      expect(document.body.textContent).not.toContain(EMAIL);
      expect(document.body.textContent).not.toContain('SUSPENDED');
      expect(document.body.textContent).not.toContain(en.admin.statusSuspended);
      expect(json, 'the 200 body was parsed').not.toHaveBeenCalled();
      expect(text, 'the 200 body was read').not.toHaveBeenCalled();
    });

    it('Cancel sends nothing, closes the step and returns focus to Suspend', async () => {
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(suspendButton(container), 'Suspend');
      await press(cancelButton(container), 'Cancel');
      expect(confirmButton(container)).toBeNull();
      expect(document.activeElement).toBe(suspendButton(container));
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('an invalid ID is refused with the lookup\'s own line, no step, no request', async () => {
      const container = await compliance();
      await typeValue(container, 'not-a-uuid');
      await press(suspendButton(container), 'Suspend');
      expectAnnouncedAndFocused(container, en.admin.enterAccountId);
      expect(confirmButton(container)).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('AC4 COMPLIANCE outcomes name the ID and nothing the server said', () => {
    it.each([
      [404, en.admin.suspendNotFoundMessage],
      [403, en.admin.suspendForbiddenMessage],
      [409, en.admin.suspendConflictMessage],
      [500, en.admin.suspendFailedMessage],
    ])('%i', async (status, template) => {
      route({}, async () => problem(status));
      const container = await compliance();
      await suspendById(container);
      expectAnnouncedAndFocused(container, line(template));
      expect(container.textContent).not.toMatch(/SERVER/);
    });

    it('transport failure', async () => {
      route({}, async () => { throw new TypeError('Failed to fetch'); });
      const container = await compliance();
      await suspendById(container);
      expectAnnouncedAndFocused(container, line(en.admin.suspendFailedMessage));
    });
  });

  describe('AC5 COMPLIANCE while a request is in flight', () => {
    it('is busy, ignores a valid or invalid entry, and the late line names A', async () => {
      const { promise, control } = held();
      route({}, () => promise);
      const container = await compliance();
      await suspendById(container);
      expect(region(container)?.textContent).toContain(en.admin.suspendSubmitting);
      expect(suspendButton(container)?.getAttribute('aria-busy')).toBe('true');
      await typeValue(container, OTHER_UUID);
      await press(suspendButton(container), 'Suspend');
      expect(confirmButton(container), 'a step opened while busy').toBeNull();
      await typeValue(container, 'not-a-uuid');
      await press(suspendButton(container), 'Suspend');
      expect(container.textContent, 'a validation line appeared while busy').not.toContain(en.admin.enterAccountId);
      await act(async () => control.release(new Response(null, { status: 200 })));
      for (let i = 0; i < 10; i += 1) await settle();
      expectAnnouncedAndFocused(container, line(en.admin.suspendSucceededMessage));
      expect(suspendButton(container)?.getAttribute('aria-busy')).toBe('false');
      expect(sent('POST')).toEqual([suspendPath()]);
    });
  });

  describe('AC6 record', () => {
    it('every suspend key is a catalogue word, and no key name leaks', async () => {
      route({}, async () => problem(409));
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(suspendButton(container), 'Suspend');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(confirmButton(container), 'Confirm');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T85 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/85\. \*\*adminSuspendAccount\.\*\*/);
    });
  });
});
