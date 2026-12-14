/**
 * T83 - R27: **ADMIN is offered `adminDeleteAccount`; COMPLIANCE is not.** (`tasks.md:155`)
 *
 * Frozen brief: `.ai/prompts/frontend/T83/artifacts/04-frozen-task-brief.md`. Delete lives on the account T82's lookup
 * shows, targets THAT account (never the field), asks first with focus on Cancel (T79), and reports every outcome
 * - the success included - as one line in the live region, focused (T80). Measured live (00 §2): 200 with the new
 * state, 404 unknown, 403 COMPLIANCE/MERCHANT, 409 already deleted.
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

/** Routes the client's requests: GETs answer from `accounts` by UUID, DELETEs from `onDelete`. */
function route(accounts: Record<string, string>, onDelete: (uuid: string) => Promise<Response>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const uuid = pathnameOf(request).slice(ACCOUNT_PATH.length + 1);
    if (request.method === 'GET' && uuid in accounts) {
      return new Response(accounts[uuid], { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (request.method === 'DELETE') return onDelete(uuid);
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

function held(): { promise: Promise<Response>; control: Held } {
  let control!: Held;
  const promise = new Promise<Response>((resolve, reject) => {
    control = { release: resolve, fail: () => reject(new TypeError('Failed to fetch')) };
  });
  return { promise, control };
}

const deletes = () => mockFetch.mock.calls.map((call) => call[0] as Request).filter((r) => r.method === 'DELETE');

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement[] {
  return [...container.querySelectorAll('button')].filter((button) => button.textContent === name);
}

const deleteButton = (container: HTMLElement) => buttonNamed(container, en.admin.deleteAction)[0] ?? null;
const cancelButton = (container: HTMLElement) => buttonNamed(container, en.admin.deleteCancelAction)[0] ?? null;
const confirmButton = (container: HTMLElement) => buttonNamed(container, en.admin.deleteConfirmAction)[0] ?? null;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const line = (template: string, uuid: string = TEST_UUID) => template.replace('{{accountUuid}}', uuid);

/** focus() then click(): jsdom's click moves no focus, and a focus claim must not pass by accident. */
async function press(button: HTMLButtonElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

async function shown(uuid: string = TEST_UUID, roles: string[] = ['ADMIN']): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles }));
  const container = await arrive(ADMIN_ROUTE);
  await typeValue(container, uuid);
  await submit(container);
  return container;
}

/** The line is in the live region AND holds focus (frozen D6). */
function expectAnnouncedAndFocused(container: HTMLElement, text: string): void {
  const live = region(container);
  expect(live, 'no live region').not.toBeNull();
  expect(live!.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live!.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

describe('adminOperation_adminDeleteAccount_matchesRoleMatrix', () => {
  describe('AC1 role matrix, and where Delete is offered', () => {
    it('ADMIN with a shown account gets exactly one Delete', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      expect(container.querySelector('dl'), 'the lookup did not render').not.toBeNull();
      expect(buttonNamed(container, en.admin.deleteAction)).toHaveLength(1);
    });

    it('COMPLIANCE gets no Delete and sends nothing', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, 'the admin screen did not render').toContain(en.admin.heading);
      // Delete exists only on a looked-up account, so its absence alone proves nothing until the lookup is shown
      // absent too: no field, no button to submit one (Phase 7, TR-T83-27 passed this case without these lines).
      // T85: COMPLIANCE has its own ID-only form now, so the lookup is identified by its own button.
      expect(complianceForm(container), 'probe: the COMPLIANCE form rendered').not.toBeNull();
      expect(lookupButton(container), 'COMPLIANCE was given the lookup, and with it a way to Delete').toBeNull();
      expect(deleteButton(container)).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('offers no Delete before a lookup, beside an outcome line, or on an account already DELETED', async () => {
      route({ [TEST_UUID]: accountBody('DELETED') }, async () => new Response(null, { status: 500 }));
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(deleteButton(container), 'before any lookup').toBeNull();
      await typeValue(container, OTHER_UUID);
      mockFetch.mockImplementationOnce(async () => new Response(null, { status: 404 }));
      await submit(container);
      expect(container.textContent).toContain(line(en.admin.accountNotFoundMessage, OTHER_UUID));
      expect(deleteButton(container), 'beside a not-found line').toBeNull();
      await typeValue(container, TEST_UUID);
      await submit(container);
      expect(container.querySelector('dl')?.textContent, 'the DELETED account did not render')
        .toContain(en.admin.statusDeleted);
      expect(deleteButton(container), 'on a DELETED account').toBeNull();
    });
  });

  describe('AC2 the target is the shown account, never the field', () => {
    it('deletes A after the field was changed to B', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      await typeValue(container, OTHER_UUID);
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expect(deletes()).toHaveLength(1);
      expect(pathnameOf(deletes()[0]!)).toBe(`${ACCOUNT_PATH}/${TEST_UUID}`);
    });
  });

  describe('AC3 the confirmation', () => {
    it('opens with focus on Cancel, which is described by a message naming the account', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      const cancel = cancelButton(container);
      expect(document.activeElement).toBe(cancel);
      const describedBy = cancel!.getAttribute('aria-describedby') ?? '';
      expect(document.getElementById(describedBy)?.textContent).toBe(line(en.admin.deleteConfirmMessage));
      expect(confirmButton(container)!.getAttribute('aria-describedby')).toBe(describedBy);
      expect(deletes()).toHaveLength(0);
    });

    it('Cancel closes it, sends nothing, and gives focus back to Delete', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(cancelButton(container), 'Cancel');
      expect(confirmButton(container)).toBeNull();
      expect(container.textContent).not.toContain(line(en.admin.deleteConfirmMessage));
      expect(document.activeElement).toBe(deleteButton(container));
      expect(deletes()).toHaveLength(0);
    });

    it('only Confirm sends', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 500 }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      expect(deletes(), 'opening the step sent a request').toHaveLength(0);
      await press(confirmButton(container), 'Confirm');
      expect(deletes()).toHaveLength(1);
      expect(deletes()[0]!.method).toBe('DELETE');
    });
  });

  describe('AC4 a 200', () => {
    it('shows the new state, withdraws Delete, and announces and focuses the deleted line', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') },
        async () => new Response(accountBody('DELETED'), { status: 200, headers: { 'content-type': 'application/json' } }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusDeleted);
      expect(container.querySelector('dl')?.textContent).not.toContain(en.admin.statusActive);
      expect(deleteButton(container)).toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.deletedMessage));
    });

    it.each([
      ['an unparseable body', 'not json'],
      ['the body of a different account', accountBody('DELETED', OTHER_UUID)],
    ])('with %s still says deleted, and clears the result rather than show the old status', async (_label, payload) => {
      route({ [TEST_UUID]: accountBody('ACTIVE') },
        async () => new Response(payload, { status: 200, headers: { 'content-type': 'application/json' } }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expect(container.querySelector('dl'), 'the pre-delete account is still shown').toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.deletedMessage));
    });
  });

  describe('AC5 every other outcome names the account and nothing the server said', () => {
    const TITLE = 'Server Title Zq7';
    const DETAIL = 'Server detail Xv9';
    const problem = (status: number) => new Response(JSON.stringify({ type: 'about:blank', title: TITLE, detail: DETAIL, status }),
      { status, headers: { 'content-type': 'application/problem+json' } });

    it.each([
      [404, en.admin.deleteNotFoundMessage],
      [403, en.admin.deleteForbiddenMessage],
      [409, en.admin.deleteAlreadyDeletedMessage],
      [500, en.admin.deleteFailedMessage],
    ])('%s: its own line, announced and focused; the result cleared', async (status, template) => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => problem(status));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expectAnnouncedAndFocused(container, line(template));
      expect(container.querySelector('dl'), 'the shown status may no longer be true').toBeNull();
      expect(container.textContent).not.toContain(TITLE);
      expect(container.textContent).not.toContain(DETAIL);
    });

    it('a transport failure says the account MAY not have been deleted', async () => {
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => { throw new TypeError('Failed to fetch'); });
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expectAnnouncedAndFocused(container, line(en.admin.deleteFailedMessage));
      expect(container.querySelector('dl')).toBeNull();
    });
  });

  describe('AC6 busy', () => {
    it('says Deleting in the region, marks Delete busy, and a press while busy opens nothing and sends nothing', async () => {
      const { promise } = held();
      route({ [TEST_UUID]: accountBody('ACTIVE') }, () => promise);
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      expect(region(container)?.textContent).toContain(en.admin.deleteSubmitting);
      expect(deleteButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(document.activeElement, 'focus was not returned to Delete on confirm').toBe(deleteButton(container));
      await press(deleteButton(container), 'Delete (busy)');
      expect(confirmButton(container), 'a second confirmation opened while busy').toBeNull();
      expect(deletes()).toHaveLength(1);
    });
  });

  describe('AC7 a lookup supersedes a delete in flight', () => {
    it.each([
      ['404', () => new Response(null, { status: 404 })],
      ['200', () => new Response(accountBody('DELETED'), { status: 200, headers: { 'content-type': 'application/json' } })],
    ])('a %s landing after a lookup of B renders nothing of A', async (_label, answer) => {
      const { promise, control } = held();
      route({ [TEST_UUID]: accountBody('ACTIVE'), [OTHER_UUID]: accountBody('ACTIVE', OTHER_UUID) }, () => promise);
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      await typeValue(container, OTHER_UUID);
      await submit(container);
      expect(container.querySelector('dl')?.textContent, 'B did not render').toContain(OTHER_UUID);
      await act(async () => { control.release(answer()); });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent).not.toContain(line(en.admin.deleteNotFoundMessage));
      expect(container.textContent).not.toContain(line(en.admin.deletedMessage));
      expect(region(container)?.textContent).not.toContain(en.admin.deleteSubmitting);
      expect(container.querySelector('dl')?.textContent).toContain(OTHER_UUID);
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusActive);
    });
  });

  describe('AC7b (Phase 7, TR-T83-26) a superseded delete still releases the guard', () => {
    it('after A settles under B, Delete on B opens and sends', async () => {
      const first = held();
      let call = 0;
      route({ [TEST_UUID]: accountBody('ACTIVE'), [OTHER_UUID]: accountBody('ACTIVE', OTHER_UUID) },
        () => (call++ === 0 ? first.promise : Promise.resolve(new Response(null, { status: 409 }))));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      await press(confirmButton(container), 'Confirm');
      await typeValue(container, OTHER_UUID);
      await submit(container);
      await act(async () => { first.control.release(new Response(null, { status: 404 })); });
      for (let i = 0; i < 10; i += 1) await settle();
      await press(deleteButton(container), 'Delete on B');
      expect(confirmButton(container), 'the step did not open for B: the guard is still held').not.toBeNull();
      await press(confirmButton(container), 'Confirm on B');
      expect(deletes().map((request) => pathnameOf(request))).toEqual([
        `${ACCOUNT_PATH}/${TEST_UUID}`, `${ACCOUNT_PATH}/${OTHER_UUID}`,
      ]);
      expectAnnouncedAndFocused(container, line(en.admin.deleteAlreadyDeletedMessage, OTHER_UUID));
    });
  });

  describe('AC8 catalogue and record', () => {
    it('every delete key is a catalogue word that renders, and no key name leaks', async () => {
      for (const key of ['deleteAction', 'deleteConfirmMessage', 'deleteCancelAction', 'deleteConfirmAction',
        'deleteSubmitting', 'deletedMessage', 'deleteNotFoundMessage', 'deleteForbiddenMessage',
        'deleteAlreadyDeletedMessage', 'deleteFailedMessage'] as const) {
        expect(typeof en.admin[key], key).toBe('string');
        expect(en.admin[key].length, key).toBeGreaterThan(0);
      }
      route({ [TEST_UUID]: accountBody('ACTIVE') }, async () => new Response(null, { status: 409 }));
      const container = await shown();
      await press(deleteButton(container), 'Delete');
      expect(container.textContent).not.toMatch(/admin\.delete/);
      await press(confirmButton(container), 'Confirm');
      expect(container.textContent).not.toMatch(/admin\.delete/);
    });

    it('still records T83 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/83\. \*\*adminDeleteAccount\.\*\*/);
    });
  });
});
