/**
 * T86 - R27: **ADMIN and COMPLIANCE are both offered `adminReinstateAccount`.** (`tasks.md:158`)
 *
 * Frozen brief: `.ai/prompts/frontend/T86/artifacts/04-frozen-task-brief.md`. ADMIN reinstates the account its lookup
 * shows, offered only when it is SUSPENDED (every other state 409s, measured); the 200 shows what it became - ACTIVE,
 * or PENDING_VERIFICATION if its email was never verified. COMPLIANCE reinstates BY ID from its form, now an action
 * table with no submit button (T86 D2, D3), and is told only a line naming that ID.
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


const reinstateButton = (container: HTMLElement) => buttonNamed(container, en.admin.reinstateAction)[0] ?? null;
const activateButton = (container: HTMLElement) => buttonNamed(container, en.admin.activateAction)[0] ?? null;
const reinstateCancel = (container: HTMLElement) => buttonNamed(container, en.admin.reinstateCancelAction)[0] ?? null;
const reinstateConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.reinstateConfirmAction)[0] ?? null;
const reinstatePath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/reinstate`;
const STATUS_WORD: Record<string, string> = {
  ACTIVE: en.admin.statusActive, LOCKED: en.admin.statusLocked, SUSPENDED: en.admin.statusSuspended,
  DELETED: en.admin.statusDeleted, PENDING_VERIFICATION: en.admin.statusPendingVerification,
};

function unverified(status: string, uuid: string = TEST_UUID): string {
  return JSON.stringify({ accountUuid: uuid, email: EMAIL, emailVerified: false, status, createdAt: '2026-01-01T00:00:00Z' });
}

/** Enter in COMPLIANCE's field: the form is submitted with no submit button (implicit submission, T86 D3). */
async function enter(container: HTMLElement): Promise<void> {
  const form = container.querySelector('form');
  expect(form, 'the form is missing').not.toBeNull();
  await act(async () => {
    form!.requestSubmit();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

/** COMPLIANCE: enter `uuid`, press Reinstate, then Confirm. */
async function reinstateById(container: HTMLElement, uuid: string = TEST_UUID): Promise<void> {
  await typeValue(container, uuid);
  await press(reinstateButton(container), 'Reinstate');
  await press(reinstateConfirm(container), 'Confirm');
}

describe('adminOperation_adminReinstateAccount_matchesRoleMatrix', () => {
  describe('AC1 role matrix, and where Reinstate is offered', () => {
    it.each(['ACTIVE', 'LOCKED', 'PENDING_VERIFICATION', 'DELETED'])('ADMIN: a %s account is not offered Reinstate',
      async (status) => {
        route({ [TEST_UUID]: body(status) }, never);
        const container = await shown();
        expect(container.querySelector('dl')?.textContent, 'the probe: the shown status').toContain(STATUS_WORD[status]);
        expect(reinstateButton(container)).toBeNull();
      });

    it('ADMIN: a SUSPENDED account is offered exactly Reinstate, then Delete', async () => {
      route({ [TEST_UUID]: body('SUSPENDED') }, never);
      const container = await shown();
      const actions: string[] = [en.admin.activateAction, en.admin.reinstateAction, en.admin.suspendAction,
        en.admin.deleteAction];
      const names = [...container.querySelectorAll('button')].map((button) => button.textContent)
        .filter((name) => actions.includes(name ?? ''));
      expect(names).toEqual([en.admin.reinstateAction, en.admin.deleteAction]);
    });

    it('COMPLIANCE: Suspend then Reinstate (then Unlock), no submit button, no lookup, nothing sent', async () => {
      const container = await compliance();
      const actions: string[] = [en.admin.suspendAction, en.admin.reinstateAction, en.admin.unlockAction,
        en.admin.lookupAction];
      const names = [...container.querySelectorAll('button')].map((button) => button.textContent)
        .filter((name) => actions.includes(name ?? ''));
      // T87 D5: Unlock joined the form after Reinstate.
      expect(names).toEqual([en.admin.suspendAction, en.admin.reinstateAction, en.admin.unlockAction]);
      expect(submitButton(container)).toBeNull();
      expect(lookupButton(container)).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('AC2 ADMIN reinstates the shown account', () => {
    it('A after the field changed to B; a 200 ACTIVE shows Active, withdraws Reinstate, offers Suspend', async () => {
      route({ [TEST_UUID]: body('SUSPENDED') }, async () => new Response(body('ACTIVE'), { status: 200, headers: JSON_HEADERS }));
      const container = await shown();
      await typeValue(container, OTHER_UUID);
      await press(reinstateButton(container), 'Reinstate');
      expect(document.activeElement, 'the step did not focus Cancel').toBe(reinstateCancel(container));
      await press(reinstateConfirm(container), 'Confirm');
      expect(sent('POST')).toEqual([reinstatePath()]);
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusActive);
      expect(reinstateButton(container)).toBeNull();
      expect(suspendButton(container)).not.toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.reinstateSucceededMessage));
    });

    it('a 200 PENDING_VERIFICATION (never verified) shows that, and offers Activate and Suspend', async () => {
      route({ [TEST_UUID]: unverified('SUSPENDED') },
        async () => new Response(unverified('PENDING_VERIFICATION'), { status: 200, headers: JSON_HEADERS }));
      const container = await shown();
      await press(reinstateButton(container), 'Reinstate');
      await press(reinstateConfirm(container), 'Confirm');
      expect(container.querySelector('dl')?.textContent).toContain(en.admin.statusPendingVerification);
      expect(reinstateButton(container)).toBeNull();
      expect(activateButton(container)).not.toBeNull();
      expect(suspendButton(container)).not.toBeNull();
      expectAnnouncedAndFocused(container, line(en.admin.reinstateSucceededMessage));
    });

    it('ADMIN: a 409 says the suspension is already lifted, and no server text', async () => {
      route({ [TEST_UUID]: body('SUSPENDED') }, async () => problem(409));
      const container = await shown();
      await press(reinstateButton(container), 'Reinstate');
      await press(reinstateConfirm(container), 'Confirm');
      expectAnnouncedAndFocused(container, line(en.admin.reinstateAlreadyLiftedMessage));
      expect(container.textContent).not.toMatch(/SERVER/);
    });
  });

  describe('AC3 COMPLIANCE reinstates by ID, and sees nothing of the account', () => {
    it('the step names A and focuses Cancel; Confirm after the field changed to B still reinstates A', async () => {
      route({}, async () => new Response(null, { status: 500 }));
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(reinstateButton(container), 'Reinstate');
      expect(container.textContent).toContain(line(en.admin.reinstateConfirmMessage));
      expect(document.activeElement, 'the step did not focus Cancel').toBe(reinstateCancel(container));
      await typeValue(container, OTHER_UUID);
      // The step still names the ID it acts on, not the one the field now holds.
      expect(container.textContent).toContain(line(en.admin.reinstateConfirmMessage));
      expect(container.textContent).not.toContain(line(en.admin.reinstateConfirmMessage, OTHER_UUID));
      await press(reinstateConfirm(container), 'Confirm');
      expect(sent('POST')).toEqual([reinstatePath()]);
      expect(sent('GET')).toEqual([]);
    });

    it('a 200 carrying the email and ACTIVE: one line naming A; neither appears, and the body is not read', async () => {
      route({}, async () => new Response(body('ACTIVE'), { status: 200, headers: JSON_HEADERS }));
      const container = await compliance();
      // TASK 97: the spies start AFTER arrival. The audit log reads (and parses) its own page on arrival; this case is
      // about the action's 200, which is still never read.
      const json = vi.spyOn(Response.prototype, 'json');
      const text = vi.spyOn(Response.prototype, 'text');
      await reinstateById(container);
      expectAnnouncedAndFocused(container, line(en.admin.reinstateSucceededMessage));
      expect(document.body.textContent).not.toContain(EMAIL);
      for (const word of ['ACTIVE', en.admin.statusActive, en.admin.statusPendingVerification]) {
        expect(document.body.textContent, word).not.toContain(word);
      }
      expect(json, 'the 200 body was parsed').not.toHaveBeenCalled();
      expect(text, 'the 200 body was read').not.toHaveBeenCalled();
    });

    it('Cancel sends nothing, closes the step and returns focus to Reinstate', async () => {
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(reinstateButton(container), 'Reinstate');
      await press(reinstateCancel(container), 'Cancel');
      expect(reinstateConfirm(container)).toBeNull();
      expect(document.activeElement).toBe(reinstateButton(container));
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('AC4 COMPLIANCE outcomes name the ID and nothing the server said', () => {
    it.each([
      [404, en.admin.reinstateNotFoundMessage],
      [403, en.admin.reinstateForbiddenMessage],
      [409, en.admin.reinstateConflictMessage],
      [500, en.admin.reinstateFailedMessage],
    ])('%i', async (status, template) => {
      route({}, async () => problem(status));
      const container = await compliance();
      await reinstateById(container);
      expectAnnouncedAndFocused(container, line(template));
      expect(container.textContent).not.toMatch(/SERVER/);
    });

    it('transport failure', async () => {
      route({}, async () => { throw new TypeError('Failed to fetch'); });
      const container = await compliance();
      await reinstateById(container);
      expectAnnouncedAndFocused(container, line(en.admin.reinstateFailedMessage));
    });
  });

  describe('AC5 one COMPLIANCE action at a time', () => {
    it("opening Suspend while Reinstate's step is open replaces it", async () => {
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(reinstateButton(container), 'Reinstate');
      expect(container.textContent, 'the probe: Reinstate opened its step').toContain(line(en.admin.reinstateConfirmMessage));
      await press(suspendButton(container), 'Suspend');
      expect(container.textContent).not.toContain(line(en.admin.reinstateConfirmMessage));
      expect(container.textContent).toContain(line(en.admin.suspendConfirmMessage));
      expect(document.activeElement?.textContent).toBe(en.admin.suspendCancelAction);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('while Reinstate is in flight: both busy, neither opens, Enter shows nothing; the late line names A', async () => {
      const { promise, control } = held();
      route({}, () => promise);
      const container = await compliance();
      await reinstateById(container);
      expect(region(container)?.textContent).toContain(en.admin.reinstateSubmitting);
      expect(suspendButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(reinstateButton(container)?.getAttribute('aria-busy')).toBe('true');
      await typeValue(container, OTHER_UUID);
      await press(suspendButton(container), 'Suspend');
      await press(reinstateButton(container), 'Reinstate');
      expect(container.textContent, 'a step opened while busy').not.toMatch(/will be (suspended|reinstated)/);
      await typeValue(container, 'not-a-uuid');
      await enter(container);
      await press(suspendButton(container), 'Suspend');
      expect(container.textContent, 'a validation line appeared while busy').not.toContain(en.admin.enterAccountId);
      await act(async () => control.release(new Response(null, { status: 200 })));
      for (let i = 0; i < 10; i += 1) await settle();
      expectAnnouncedAndFocused(container, line(en.admin.reinstateSucceededMessage));
      expect(reinstateButton(container)?.getAttribute('aria-busy')).toBe('false');
      expect(sent('POST')).toEqual([reinstatePath()]);
    });
  });

  describe('AC6 Enter in the field only validates', () => {
    it('an invalid ID: the line, announced and focused; nothing sent', async () => {
      const container = await compliance();
      await typeValue(container, 'not-a-uuid');
      await enter(container);
      expectAnnouncedAndFocused(container, en.admin.enterAccountId);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('a valid ID: no step, nothing sent, and the earlier refusal is withdrawn', async () => {
      const container = await compliance();
      await typeValue(container, 'not-a-uuid');
      await enter(container);
      expect(container.textContent, 'the probe: Enter reaches the form').toContain(en.admin.enterAccountId);
      expect(container.querySelector('input')?.getAttribute('aria-invalid'), 'the probe: the field is marked').toBe('true');
      await typeValue(container, TEST_UUID);
      await enter(container);
      expect(container.textContent).not.toMatch(/will be (suspended|reinstated)/);
      expect(region(container)?.textContent ?? '', 'the refusal still describes a valid entry').toBe('');
      expect(container.querySelector('input')?.getAttribute('aria-invalid')).not.toBe('true');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('a valid Enter while a step is open leaves it open', async () => {
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(reinstateButton(container), 'Reinstate');
      await enter(container);
      expect(container.textContent).toContain(line(en.admin.reinstateConfirmMessage));
      expect(reinstateConfirm(container)).not.toBeNull();
    });

    it('every reinstate key is a catalogue word, and no key name leaks', async () => {
      route({}, async () => problem(409));
      const container = await compliance();
      await typeValue(container, TEST_UUID);
      await press(reinstateButton(container), 'Reinstate');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(reinstateConfirm(container), 'Confirm');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T86 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/86\. \*\*adminReinstateAccount\.\*\*/);
    });
  });
});
