/**
 * T74 - R24's first half: **"Without confirmed MFA, creation shows fixed copy."** (`tasks.md:143`)
 *
 * R24 (`requirements.md:80-83`): submit `POST /api-keys`; *"IF the server rejects the request because MFA is
 * not confirmed, THEN the SPA SHALL show fixed copy directing the user to enrollment."*
 *
 * **THE SERVER CANNOT SAY WHY, AND THIS SUITE PINS THAT THE SCREEN NEVER CLAIMS TO.** Measured against the
 * running stack on 2026-12-12 (frozen brief §0): a USER with two-factor, a USER without it, and a MERCHANT
 * whose two-factor was turned off after promotion all receive the same 403, `api-key-not-authorized`, with
 * the same title. So the copy states what an API key requires (frozen D1), AC4 scans it for any claimed
 * cause, and AC3 proves the copy is the same whatever the server's title says.
 *
 * **WHAT THIS SUITE DOES NOT CLAIM, AND WHO DOES.**
 * - Showing the 201's key once, with copy and acknowledgement, is T75's
 *   (`apiKeyIsShownExactlyOnceWithAcknowledgement`). T74's AC6 pinned the key's ABSENCE until T75 existed;
 *   T75's frozen D10 lifted exactly the two halves that said "not on screen" and "never named", and kept
 *   the storage, URL, console and attribute searches here.
 * - Not redisplaying it is T76's; the list is T77's. Both are cited in AC7.
 * - The sign-in refusal's silence about enrollment is T28's (R10), and that suite's `PERMITTED_COPY`
 *   carries this screen's two keys with R24 as the reason.
 * - The wizard the link leads to is T66-T73's.
 *
 * **THE SHIM AND THE TRANSPORT ARE THE SIXTEENTH AND SEVENTEENTH COPIES** (`FU-T43-2`, still open).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_KEYS_PATH, APP_BASENAME, appRoutes, AUTHENTICATED_ROUTE_PATHS, MFA_PATH, SIGN_IN_PATH,
} from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/api-keys/ApiKeysScreen.tsx';
const TOKEN = 'a-token-this-tab-holds';
const KEYS_PATH = '/api-keys';
const ACCOUNT_UUID = '2aa0c5d5-1f2e-4d6b-80b1-f6b591ffbc1a';

type Answer = { status: number; body?: string; headers?: Record<string, string> };
type Sent = { path: string; method: string; body: string; authorization: string | null };

const PROBLEM = { 'Content-Type': 'application/problem+json' };
const problem = (status: number, fields: Record<string, unknown>): Answer => ({
  status, body: JSON.stringify({ status, instance: KEYS_PATH, ...fields }), headers: PROBLEM,
});

/** All four fields MEASURED (frozen §0), identical for USER ± two-factor and MERCHANT without it. */
const NOT_AUTHORIZED = problem(403, {
  type: 'https://checky.pro/problems/api-key-not-authorized', title: 'Not authorized to perform this action',
});
/** The same 403 with a title the server does not send, to prove the copy never depends on it (AC3). */
const NOT_AUTHORIZED_OTHER_TITLE = problem(403, {
  type: 'https://checky.pro/problems/api-key-not-authorized', title: 'Merchant role and MFA are required',
});
const BLANK_NAME = problem(400, {
  type: 'https://checky.pro/problems/validation-error', title: 'Validation failed',
  violations: [{ field: 'name', message: 'must not be blank' }],
});
/** MEASURED for a suspended account. Its `detail` names the account UUID, which must never render (D8). */
const SUSPENDED = problem(409, {
  type: 'https://checky.pro/problems/invalid-state', title: 'Account does not permit this transition',
  detail: `Account ${ACCOUNT_UUID}: cannot create an API key while SUSPENDED`,
});
const SERVER_ERROR: Answer = { status: 500 };

/**
 * The measured 201: 65 characters, `ck_live_` + suffix + `.` + secret. `ZQXJ` makes every search for it
 * unambiguous, and the length matches so no case can reason about a shorter key.
 */
const PLAINTEXT_KEY = `ck_live_ZQXJsuffix.${'s'.repeat(65 - 'ck_live_ZQXJsuffix.'.length)}`;
const CREATED: Answer = {
  status: 201,
  body: JSON.stringify({
    keyUuid: '8ee53833-f8f9-40ba-895e-b484b2038e50', plaintextKey: PLAINTEXT_KEY, name: 'ci deploys',
    createdAt: '2026-12-12T08:26:18.430423758Z',
  }),
  headers: { 'Content-Type': 'application/json' },
};

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/**
 * Answers `POST /api-keys` with `answer`, or throws for `'rejects'`; anything else is a 404.
 *
 * TASK 77 ADDED A `GET /api-keys` ON MOUNT (the key list, R25), and it is answered `[]` and kept OUT of
 * `sent`: every count in this suite is about the CREATE request, and a list read is not one. It is recorded
 * in `listed` instead, so nothing here can mistake it for a second key.
 */
function installTransport(answer: Answer | 'rejects', hold?: Promise<void>): { sent: Sent[]; listed: () => number } {
  const sent: Sent[] = [];
  let listed = 0;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path === KEYS_PATH && request.method === 'GET') {
      listed += 1;
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    sent.push({
      path, method: request.method, body: await request.clone().text(),
      authorization: request.headers.get('Authorization'),
    });
    if (path !== KEYS_PATH) return new Response(null, { status: 404 });
    if (hold) await hold;
    if (answer === 'rejects') throw new TypeError('Failed to fetch');
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { sent, listed: () => listed };
}

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router!} />
      </I18nextProvider>,
    );
  });
  await settle();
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
  router = undefined;
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const nameField = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="text"]');
const submitControl = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('button[type="submit"]');
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[role="status"]') ?? container.querySelector('[aria-live]');
const mfaLink = (container: HTMLElement) =>
  [...container.querySelectorAll('a')].find((link) => link.textContent === en.apiKeys.requirementAction);
const text = (container: HTMLElement) => container.textContent ?? '';
const everyAttribute = (container: HTMLElement) =>
  [...container.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((a) => a.value)).join('\n');

/**
 * **THE DRIVER ASSERTS IT REACHED THE FORM** before any case submits: a negative over a screen that never
 * rendered passes for the wrong reason (`TR-T71-41`, and every MFA suite since).
 */
async function arriveAtForm(answer: Answer | 'rejects' = NOT_AUTHORIZED, hold?: Promise<void>): Promise<{
  container: HTMLElement; sent: Sent[];
}> {
  const { sent } = installTransport(answer, hold);
  const container = await arrive(API_KEYS_PATH);
  expect(nameField(container), 'the API-key screen rendered no name field, so nothing below is about it')
    .not.toBeNull();
  expect(submitControl(container), 'the API-key screen rendered no submit').not.toBeNull();
  return { container, sent };
}

/** Types `name`, submits, and settles until the in-flight line is gone (never a fixed tick count). */
async function submitName(container: HTMLElement, name: string): Promise<void> {
  await type(nameField(container)!, name);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settleUntil(() => !text(container).includes(en.apiKeys.submitting));
}

async function createWith(answer: Answer | 'rejects', name = 'ci deploys'): Promise<{ container: HTMLElement; sent: Sent[] }> {
  const { container, sent } = await arriveAtForm(answer);
  await submitName(container, name);
  expect(sent.length, 'the submit sent nothing, so the outcome below is not the server\'s').toBe(1);
  return { container, sent };
}

/**
 * A sentence that CLAIMS A CAUSE. The copy must state what an API key requires; any of these would tell
 * a visitor something the server never said (frozen D1).
 */
const CLAIMED_CAUSE = new RegExp([
  String.raw`\byou (?:do not|don't|have not|haven't)\b`,
  String.raw`\byour account (?:is not|isn't|has not|hasn't|lacks|does not|doesn't)\b`,
  String.raw`\b(?:is|are) not (?:a )?merchants?\b`,
  String.raw`\bnot (?:yet )?(?:set up|turned on|enabled|confirmed)\b`,
  String.raw`\bturn on [^.]* first\b`,
  String.raw`\bbecause\b`,
].join('|'), 'i');

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  await unmount();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('apiKeyCreationRejectedWithoutMfaShowsFixedCopy', () => {
  // =================================================================================================
  describe('the fixtures are the shapes the server really sends', () => {
    it('pins every measured status, problem type and the key\'s length', () => {
      for (const [answer, status, type] of [
        [NOT_AUTHORIZED, 403, 'api-key-not-authorized'],
        [BLANK_NAME, 400, 'validation-error'],
        [SUSPENDED, 409, 'invalid-state'],
      ] as const) {
        expect(answer.status, `the ${type} fixture lost its measured status`).toBe(status);
        expect(JSON.parse(answer.body!).type).toBe(`https://checky.pro/problems/${type}`);
      }
      expect(JSON.parse(NOT_AUTHORIZED.body!).title).toBe('Not authorized to perform this action');
      expect(JSON.parse(SUSPENDED.body!).detail, 'the 409 no longer carries the identifier D8 hides')
        .toContain(ACCOUNT_UUID);
      expect(PLAINTEXT_KEY, 'the key is not the measured 65-character ck_live_ shape').toMatch(/^ck_live_[^.]+\.[^.]+$/);
      expect(PLAINTEXT_KEY).toHaveLength(65);
      expect(Object.keys(JSON.parse(CREATED.body!)).sort()).toEqual(['createdAt', 'keyUuid', 'name', 'plaintextKey']);
    });
  });

  // =================================================================================================
  describe('AC1 the screen exists where §4c put it, behind the session gate', () => {
    it('renders a heading, a labelled name field and a submit at /app/api-keys', async () => {
      const { container } = await arriveAtForm();
      expect(container.querySelector('h1')?.textContent).toBe(en.apiKeys.heading);
      const field = nameField(container)!;
      const label = container.querySelector(`label[for="${field.id}"]`);
      expect(label?.textContent, 'the name field has no label naming it').toBe(en.apiKeys.nameLabel);
      expect(submitControl(container)!.textContent).toBe(en.apiKeys.submit);
    });

    it('keeps `api-keys` at its place in the route set, and sends a visitor with no session to sign-in', async () => {
      expect(API_KEYS_PATH).toBe('api-keys');
      expect(AUTHENTICATED_ROUTE_PATHS.indexOf(API_KEYS_PATH), 'the path moved in the route set').toBe(4);
      clearAccessToken();
      const container = await arrive(API_KEYS_PATH);
      expect(nameField(container), 'the form rendered without a session').toBeNull();
      expect(router!.state.location.pathname).toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
    });

    it('renders through primitives only: the screen spells no lowercase JSX tag', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code, 'the screen does not render through the primitive barrel').toMatch(/from '\.\.\/\.\.\/app\/ui'/);
      expect([...code.matchAll(/(?<![A-Za-z0-9_$])<([a-z][a-zA-Z0-9-]*)(?=[\s/>])/g)].map((m) => m[1]))
        .toEqual([]);
    });
  });

  // =================================================================================================
  describe('AC2 one request, with the name as typed, and nothing sent for a name the server refuses', () => {
    it('sends exactly one POST /api-keys with { name } as typed, carrying the bearer', async () => {
      const { sent } = await createWith(NOT_AUTHORIZED, '  ci deploys  ');
      expect(sent.map((call) => `${call.method} ${call.path}`)).toEqual([`POST ${KEYS_PATH}`]);
      expect(JSON.parse(sent[0]!.body), 'the name was trimmed, but the server keeps padding (measured)')
        .toEqual({ name: '  ci deploys  ' });
      expect(sent[0]!.authorization).toBe(`Bearer ${TOKEN}`);
    });

    it('refuses a blank or whitespace-only name locally, saying so, and sends nothing', async () => {
      for (const name of ['', '   ']) {
        const { container, sent } = await arriveAtForm();
        await submitName(container, name);
        expect(sent, `"${name}" was sent; the server would answer 400 validation-error`).toEqual([]);
        expect(liveRegion(container)?.textContent).toContain(en.apiKeys.nameRequired);
        expect(nameField(container)!.getAttribute('aria-invalid')).toBe('true');
        await unmount();
      }
    });

    it('counts length the way the server does: 100 is sent, 101 units and sixty 🔑 are refused', async () => {
      for (const [name, refused] of [['a'.repeat(100), false], ['a'.repeat(101), true], ['\u{1F511}'.repeat(60), true]] as const) {
        const { container, sent } = await arriveAtForm();
        await submitName(container, name);
        expect(sent.length, `${name.length} UTF-16 units: the server ${refused ? 'refuses' : 'accepts'} it`)
          .toBe(refused ? 0 : 1);
        if (refused) expect(liveRegion(container)?.textContent).toContain(en.apiKeys.nameTooLong);
        await unmount();
      }
    });

    it('sends one request for two submits made while the first is in flight', async () => {
      let release!: () => void;
      const hold = new Promise<void>((resolve) => { release = resolve; });
      const { container, sent } = await arriveAtForm(NOT_AUTHORIZED, hold);
      await type(nameField(container)!, 'ci deploys');
      await act(async () => {
        submitControl(container)!.click();
        submitControl(container)!.click();
      });
      await settle();
      expect(text(container), 'the first submit never went in flight').toContain(en.apiKeys.submitting);
      await act(async () => {
        submitControl(container)?.click();
      });
      release();
      await settleUntil(() => !text(container).includes(en.apiKeys.submitting));
      expect(sent.length, 'a second key would have been created').toBe(1);
    });
  });

  // =================================================================================================
  describe('AC3 the 403 shows the fixed copy, announced, with the way to enrollment', () => {
    it('announces the requirement and links to the MFA wizard', async () => {
      const { container } = await createWith(NOT_AUTHORIZED);
      expect(liveRegion(container)?.textContent, 'the requirement is on screen but not announced')
        .toContain(en.apiKeys.requirementMessage);
      const link = mfaLink(container);
      expect(link, 'R24 asks for copy directing the user to enrollment; there is no link').not.toBeUndefined();
      expect(link!.getAttribute('href')).toBe(`${APP_BASENAME}/${MFA_PATH}`);
    });

    it('renders byte-identical copy whatever the title says, and renders neither title', async () => {
      const renders: string[] = [];
      for (const answer of [NOT_AUTHORIZED, NOT_AUTHORIZED_OTHER_TITLE]) {
        const { container } = await createWith(answer);
        expect(text(container)).toContain(en.apiKeys.requirementMessage);
        expect(text(container), 'the server\'s title reached the screen').not.toContain(JSON.parse(answer.body!).title);
        renders.push(text(container));
        await unmount();
      }
      expect(renders[0], 'the copy is not fixed: it changed with the server\'s title').toBe(renders[1]);
    });

    it('shows the same copy for a 403 with no body at all', async () => {
      const { container } = await createWith({ status: 403 });
      expect(liveRegion(container)?.textContent).toContain(en.apiKeys.requirementMessage);
      expect(mfaLink(container)).not.toBeUndefined();
    });
  });

  // =================================================================================================
  describe('AC4 the copy claims no cause the server did not give', () => {
    it('flags a cause-claiming sentence of every shape, and passes the frozen copy', () => {
      for (const sentinel of [
        'You do not have two-factor authentication turned on.', 'Your account is not a merchant account.',
        'Two-factor authentication is not set up.', 'Turn on two-factor authentication first.',
        'Refused because MFA is off.', "You haven't enabled two-factor.",
      ]) {
        expect(sentinel, `the cause scan misses "${sentinel}"`).toMatch(CLAIMED_CAUSE);
      }
      expect(en.apiKeys.requirementMessage).not.toMatch(CLAIMED_CAUSE);
    });

    it('renders no claimed cause on the refusal, and no apiKeys value claims one', async () => {
      const { container } = await createWith(NOT_AUTHORIZED);
      expect(text(container), 'the refusal never rendered, so the scan below reads nothing')
        .toContain(en.apiKeys.requirementMessage);
      expect(text(container)).not.toMatch(CLAIMED_CAUSE);
      const values = Object.entries(en.apiKeys ?? {});
      expect(values.length, 'the apiKeys section is missing').toBeGreaterThan(5);
      for (const [key, value] of values) expect(value, `apiKeys.${key} claims a cause`).not.toMatch(CLAIMED_CAUSE);
      expect(en.apiKeys.requirementMessage, 'the copy no longer names BOTH requirements, so it is reading B')
        .toMatch(/merchant[\s\S]*two-factor/i);
    });
  });

  // =================================================================================================
  describe('AC5 every other failure is generic, honest, and never the enrollment copy', () => {
    it('shows the generic line for 400, 409, 500 and a transport failure, and nothing the server said', async () => {
      for (const answer of [BLANK_NAME, SUSPENDED, SERVER_ERROR, 'rejects'] as const) {
        const { container } = await createWith(answer);
        const label = answer === 'rejects' ? 'transport' : String(answer.status);
        expect(liveRegion(container)?.textContent, `${label}: no failure line`).toContain(en.apiKeys.failureMessage);
        expect(text(container), `${label}: the enrollment copy is not this failure`).not.toContain(en.apiKeys.requirementMessage);
        expect(mfaLink(container), `${label}: a link to enrollment cannot fix this`).toBeUndefined();
        expect(text(container), `${label}: "try again" cannot help a suspended account`).not.toMatch(/try again/i);
        if (answer !== 'rejects' && answer.body) {
          const body = JSON.parse(answer.body) as Record<string, unknown>;
          for (const field of ['title', 'detail'] as const) {
            if (typeof body[field] === 'string') expect(text(container)).not.toContain(body[field]);
          }
        }
        expect(text(container), `${label}: the account identifier reached the screen`).not.toContain(ACCOUNT_UUID);
        await unmount();
      }
    });

    it('never shows the enrollment copy for the local refusal', async () => {
      const { container } = await arriveAtForm();
      await submitName(container, '   ');
      expect(text(container), 'the local refusal never rendered').toContain(en.apiKeys.nameRequired);
      expect(text(container)).not.toContain(en.apiKeys.requirementMessage);
      expect(mfaLink(container)).toBeUndefined();
    });
  });

  // =================================================================================================
  describe('AC6 the 201 leaves the form, and the key leaks nowhere (T75 shows it once)', () => {
    it('removes the form, and the key reaches no attribute, storage, URL or console', async () => {
      const logged: unknown[] = [];
      for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        vi.spyOn(console, method).mockImplementation((...args: unknown[]) => { logged.push(...args); });
      }
      const { container } = await createWith(CREATED);
      expect(nameField(container), 'the form is still there, so "created" was never reached').toBeNull();
      expect(container.querySelector('h1')?.textContent, 'the screen went blank').toBe(en.apiKeys.heading);
      const secret = PLAINTEXT_KEY.slice(PLAINTEXT_KEY.indexOf('.') + 1);
      // THE DRIVER PROBE T75 MADE POSSIBLE: the key IS on screen, so the searches below are over a page
      // that holds it, not one that never received it.
      expect(text(container), 'the 201 was never shown, so nothing below searched a page holding the key')
        .toContain(PLAINTEXT_KEY);
      for (const needle of [PLAINTEXT_KEY, secret, 'ck_live_ZQXJ']) {
        expect(everyAttribute(container)).not.toContain(needle);
        expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain(needle);
        expect(router!.state.location.pathname + router!.state.location.search + router!.state.location.hash)
          .not.toContain(needle);
        expect(JSON.stringify(logged)).not.toContain(needle);
      }
    });

    it('streams the reply rather than letting the client parse it, and destructures no body', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code).toMatch(/\.POST\('\/api-keys', \{ body: \{ name \}, parseAs: 'stream' \}\)/);
      expect(code, 'the reply\'s body is destructured, so it can be read').not.toMatch(/\{\s*response,\s*(data|error)/);
    });
  });

  // =================================================================================================
  describe('AC7 the words are the catalogue\'s, and the next tasks are cited', () => {
    it('uses every apiKeys key, and no key it does not define', async () => {
      const code = stripComments(await read(SCREEN));
      // TASK 79 widened `'\)` to `'[,)]`: an INTERPOLATED key, `t('apiKeys.revokeAction', { name })`, was invisible
      // to the old pattern, so this case would have called a rendered key unused.
      const used = [...new Set([...code.matchAll(/t\('apiKeys\.([A-Za-z]+)'[,)]/g)].map((m) => m[1]!))].sort();
      expect(used).toEqual(Object.keys(en.apiKeys).sort());
      expect(code, 'a key is chosen inside t(), which the catalogue scans cannot see').not.toMatch(/t\([^)'"]*\?/);
    });

    it('cites T75, T76 and T77 by verification name, and each is still in tasks.md', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      for (const [number, name] of [
        [75, 'apiKeyIsShownExactlyOnceWithAcknowledgement'],
        [76, 'apiKeyNotRedisplayedAfterDismiss'],
        [77, 'apiKeyListShowsOnlyContractFieldsAndNeverSecrets'],
      ] as const) {
        expect(tasks).toMatch(new RegExp(`^${number}\\. \\*\\*.*\`${name}\``, 'm'));
      }
      expect(tasks).toMatch(/^74\. \*\*Create blocked without MFA\.\*\*.*`apiKeyCreationRejectedWithoutMfaShowsFixedCopy`/m);
    });
  });
});
