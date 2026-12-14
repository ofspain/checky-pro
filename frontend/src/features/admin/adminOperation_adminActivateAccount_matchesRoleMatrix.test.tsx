/**
 * T84 - R27: **ADMIN is offered `adminActivateAccount`; COMPLIANCE is not.** (`tasks.md:156`)
 *
 * Frozen brief: `.ai/prompts/frontend/T84/artifacts/04-frozen-task-brief.md`. Activate is offered only on a shown
 * account still PENDING_VERIFICATION (every other state 409s, measured), before Delete, targets THAT account, asks
 * first, and reports every outcome as one announced, focused line. It shares T83's machinery (T84 D1-D5).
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

/** T85: COMPLIANCE's ID-only form, there to prove the screen rendered past the shell before an absence is read. */
function complianceForm(container: HTMLElement): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.suspendAction) ?? null;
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

function accountBody(status: string, uuid: string = TEST_UUID): string {
  return JSON.stringify({
    accountUuid: uuid,
    email: 'a@example.com',
    emailVerified: true,
    status,
    createdAt: '2026-01-01T00:00:00Z',
  });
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

function body(status: string, uuid: string = TEST_UUID, emailVerified = status !== 'PENDING_VERIFICATION'): string {
  return JSON.stringify({ accountUuid: uuid, email: 'a@example.com', emailVerified, status, createdAt: '2026-01-01T00:00:00Z' });
}

/** GETs answer from `accounts`; a POST to `…/activate` or a DELETE goes to `onAction`. */
function route(accounts: Record<string, string>, onAction: (request: Request) => Promise<Response>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = pathnameOf(request);
    const uuid = path.slice(ACCOUNT_PATH.length + 1).replace(/\/activate$/, '');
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

const activateButton = (container: HTMLElement) => buttonNamed(container, en.admin.activateAction)[0] ?? null;
const deleteButton = (container: HTMLElement) => buttonNamed(container, en.admin.deleteAction)[0] ?? null;
const cancelButton = (container: HTMLElement) => buttonNamed(container, en.admin.activateCancelAction)[0] ?? null;
const confirmButton = (container: HTMLElement) => buttonNamed(container, en.admin.activateConfirmAction)[0] ?? null;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const line = (template: string, uuid: string = TEST_UUID) => template.replace('{{accountUuid}}', uuid);
const activatePath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/activate`;

/** focus() then click(): jsdom's click moves no focus, and a focus claim must not pass by accident. */
async function press(button: HTMLButtonElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

async function shown(uuid: string = TEST_UUID): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['ADMIN'] }));
  const container = await arrive(ADMIN_ROUTE);
  await typeValue(container, uuid);
  await submit(container);
  expect(container.querySelector('dl'), `the lookup of ${uuid} did not render`).not.toBeNull();
  return container;
}

async function activate(container: HTMLElement): Promise<void> {
  await press(activateButton(container), 'Activate');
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

const never = () => new Promise<Response>(() => undefined);

describe('adminOperation_adminActivateAccount_matchesRoleMatrix', () => {
  describe('AC1 role matrix, and which states are offered Activate', () => {
    it('a PENDING_VERIFICATION account gets Activate, then Delete, in that order', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      const names = [...container.querySelectorAll('button')].map((button) => button.textContent)
        .filter((name) => name === en.admin.activateAction || name === en.admin.deleteAction);
      expect(names).toEqual([en.admin.activateAction, en.admin.deleteAction]);
    });

    it.each(['ACTIVE', 'LOCKED', 'SUSPENDED', 'SOMETHING_NEW'])('%s: Delete only, no Activate', async (status) => {
      route({ [TEST_UUID]: body(status) }, never);
      const container = await shown();
      expect(deleteButton(container), 'the probe: Delete is offered here').not.toBeNull();
      expect(activateButton(container)).toBeNull();
    });

    it('DELETED: neither', async () => {
      route({ [TEST_UUID]: body('DELETED') }, never);
      const container = await shown();
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusDeleted);
      expect(activateButton(container)).toBeNull();
      expect(deleteButton(container)).toBeNull();
    });

    it('COMPLIANCE: no lookup surface, so no Activate and no request', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, 'the admin screen did not render').toContain(en.admin.heading);
      // T85: COMPLIANCE has its own ID-only form now, so the lookup is identified by its own button.
      expect(complianceForm(container), 'probe: the COMPLIANCE form rendered').not.toBeNull();
      expect(lookupButton(container), 'COMPLIANCE was given the lookup, and with it a way to Activate').toBeNull();
      expect(activateButton(container)).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('AC2 the target is the shown account', () => {
    it('activates A after the field was changed to B, and deletes nothing', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      await typeValue(container, OTHER_UUID);
      await activate(container);
      expect(sent('POST')).toEqual([activatePath()]);
      expect(sent('DELETE')).toEqual([]);
    });
  });

  describe('AC3 the confirmation', () => {
    it('focuses Cancel, described by a message naming the account and the unconfirmed email; sends nothing', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      await press(activateButton(container), 'Activate');
      const cancel = cancelButton(container);
      expect(document.activeElement).toBe(cancel);
      const describedBy = cancel!.getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(describedBy)?.textContent).toBe(line(en.admin.activateConfirmMessage));
      expect(confirmButton(container)!.getAttribute('aria-describedby')).toBe(describedBy);
      expect(sent('POST')).toEqual([]);
    });

    it('Cancel closes it, sends nothing, and gives focus back to Activate', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      await press(activateButton(container), 'Activate');
      await press(cancelButton(container), 'Cancel');
      expect(confirmButton(container)).toBeNull();
      expect(document.activeElement).toBe(activateButton(container));
      expect(sent('POST')).toEqual([]);
    });

    it("opening Activate's step after Delete's replaces it: one step, Activate's", async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      expect(container.textContent, "the probe: Delete's step opened").toContain(line(en.admin.deleteConfirmMessage));
      await press(activateButton(container), 'Activate');
      expect(container.textContent).not.toContain(line(en.admin.deleteConfirmMessage));
      expect(container.textContent).toContain(line(en.admin.activateConfirmMessage));
      expect(buttonNamed(container, en.admin.deleteConfirmAction)).toHaveLength(0);
      expect(buttonNamed(container, en.admin.activateConfirmAction)).toHaveLength(1);
    });
  });

  describe('AC4 a 200', () => {
    it('shows Active and Verified, withdraws Activate, keeps Delete, and announces and focuses the line', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') },
        async () => new Response(body('ACTIVE', TEST_UUID, true), { status: 200, headers: JSON_HEADERS }));
      const container = await shown();
      expect(container.querySelector('dl')?.textContent, 'the probe: pending and unverified before')
        .toContain(en.admin.emailNotVerified);
      await activate(container);
      const list = container.querySelector('dl')?.textContent ?? '';
      expect(list).toContain(en.admin.statusActive);
      expect(list).toContain(en.admin.emailVerified);
      expect(list).not.toContain(en.admin.emailNotVerified);
      expect(activateButton(container)).toBeNull();
      expect(deleteButton(container)).not.toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.activatedMessage));
    });
  });

  describe('AC5 every other outcome names the account and nothing the server said', () => {
    const TITLE = 'Server Title Pk4';
    const DETAIL = 'Server detail Hw2';
    const problem = (status: number) => new Response(JSON.stringify({ type: 'about:blank', title: TITLE, detail: DETAIL, status }),
      { status, headers: { 'content-type': 'application/problem+json' } });

    it.each([
      [404, en.admin.activateNotFoundMessage],
      [403, en.admin.activateForbiddenMessage],
      [409, en.admin.activateNoLongerPendingMessage],
      [500, en.admin.activateFailedMessage],
    ])('%s: its own line, announced and focused; the result cleared', async (status, template) => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, async () => problem(status));
      const container = await shown();
      await activate(container);
      expectAnnouncedAndFocused(container, line(template));
      expect(container.querySelector('dl'), 'the shown status may no longer be true').toBeNull();
      expect(container.textContent).not.toContain(TITLE);
      expect(container.textContent).not.toContain(DETAIL);
    });

    it('a transport failure says the account MAY not have been activated', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, async () => { throw new TypeError('Failed to fetch'); });
      const container = await shown();
      await activate(container);
      expectAnnouncedAndFocused(container, line(en.admin.activateFailedMessage));
      expect(container.querySelector('dl')).toBeNull();
    });
  });

  describe('AC6 busy', () => {
    it('says Activating, marks BOTH buttons busy, and neither opens a step while it runs', async () => {
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, never);
      const container = await shown();
      await activate(container);
      expect(region(container)?.textContent).toContain(en.admin.activateSubmitting);
      expect(activateButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(deleteButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(document.activeElement, 'focus was not returned to Activate on confirm').toBe(activateButton(container));
      await press(deleteButton(container), 'Delete (busy)');
      expect(buttonNamed(container, en.admin.deleteConfirmAction), "Delete's step opened while busy").toHaveLength(0);
      await press(activateButton(container), 'Activate (busy)');
      expect(confirmButton(container), "Activate's step opened while busy").toBeNull();
      expect(sent('POST')).toEqual([activatePath()]);
      expect(sent('DELETE')).toEqual([]);
    });
  });

  describe('AC7 a lookup supersedes an activation, and cannot open a double send', () => {
    it('a 200 landing after a lookup of B renders nothing of A', async () => {
      const { promise, control } = held();
      route({ [TEST_UUID]: body('PENDING_VERIFICATION'), [OTHER_UUID]: body('PENDING_VERIFICATION', OTHER_UUID) }, () => promise);
      const container = await shown();
      await activate(container);
      await typeValue(container, OTHER_UUID);
      await submit(container);
      expect(container.querySelector('dl')?.textContent, 'B did not render').toContain(OTHER_UUID);
      await act(async () => { control.release(new Response(body('ACTIVE', TEST_UUID, true), { status: 200, headers: JSON_HEADERS })); });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent).not.toContain(line(en.admin.activatedMessage));
      expect(region(container)?.textContent).not.toContain(en.admin.activateSubmitting);
      expect(container.querySelector('dl')?.textContent).toContain(OTHER_UUID);
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusPendingVerification);
    });

    it('A in flight, look up B: B cannot be acted on until A settles, and then sends exactly once', async () => {
      const first = held();
      const second = held();
      let call = 0;
      route({ [TEST_UUID]: body('PENDING_VERIFICATION'), [OTHER_UUID]: body('PENDING_VERIFICATION', OTHER_UUID) },
        () => (call++ === 0 ? first.promise : second.promise));
      const container = await shown();
      await activate(container);
      await typeValue(container, OTHER_UUID);
      await submit(container);
      // The guard belongs to A's request until A settles (frozen §0): a lookup does not release it.
      await press(activateButton(container), 'Activate on B, A still in flight');
      expect(confirmButton(container), 'a step opened on B while A held the guard').toBeNull();
      await act(async () => { first.control.release(new Response(null, { status: 404 })); });
      for (let i = 0; i < 10; i += 1) await settle();
      await activate(container);
      await press(activateButton(container), 'Activate on B again, B in flight');
      expect(confirmButton(container), 'a second step opened while B was in flight').toBeNull();
      expect(sent('POST')).toEqual([activatePath(), activatePath(OTHER_UUID)]);
    });
  });

  describe('AC8 catalogue and record', () => {
    it('every activate key is a catalogue word, and no key name leaks', async () => {
      for (const key of ['activateAction', 'activateConfirmMessage', 'activateCancelAction', 'activateConfirmAction',
        'activateSubmitting', 'activatedMessage', 'activateNotFoundMessage', 'activateForbiddenMessage',
        'activateNoLongerPendingMessage', 'activateFailedMessage'] as const) {
        expect(typeof en.admin[key], key).toBe('string');
        expect(en.admin[key].length, key).toBeGreaterThan(0);
      }
      route({ [TEST_UUID]: body('PENDING_VERIFICATION') }, async () => new Response(null, { status: 409 }));
      const container = await shown();
      await press(activateButton(container), 'Activate');
      expect(container.textContent).not.toMatch(/admin\.activate/);
      await press(confirmButton(container), 'Confirm');
      expect(container.textContent).not.toMatch(/admin\.activate/);
    });

    it('still records T84 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/84\. \*\*adminActivateAccount\.\*\*/);
    });
  });
});
