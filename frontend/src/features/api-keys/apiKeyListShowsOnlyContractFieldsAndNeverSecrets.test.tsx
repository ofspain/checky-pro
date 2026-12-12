/**
 * T77 - R25's first half: **"The list shows `name`, `prefix`, `scopes`, `createdAt`, `lastUsedAt`, `expiresAt`,
 * and `revokedAt`."** (`tasks.md:146`)
 *
 * **THIS FILE IS SHARED WITH T78** (`tasks.md:147`, *"List never shows a secret"*), which verifies the same name.
 * T77 owns what the list SHOWS, and the allow-list that makes it show nothing else (frozen AC4). T78 owns the
 * stronger "no secret, anywhere in the list" claim and will add its cases here (`OQ-T77-3`).
 *
 * Every fixture is the MEASURED shape (T77 Phase 0 §2, 2026-12-12): a padded name kept as sent, a 32-character
 * `prefix`, `scopes: ["merchant.api"]`, `expiresAt` always null, a revoked key that stays listed, and fractional
 * seconds of varying length. The extra fields (`plaintextKey`, `secretHash`) are NOT measured: they are the
 * future contract drift AC4 exists to survive.
 *
 * The `Request` shim and the transport are further copies of the shared ones (`FU-T43-2`, still open).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_KEYS_PATH, APP_BASENAME, appRoutes } from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/api-keys/ApiKeysScreen.tsx';
const KEYS_PATH = '/api-keys';

/** Measured shape; the UUIDs and the two extra fields carry `QXJZ` so a search for them cannot match by accident. */
const USED = {
  keyUuid: '3355b704-7725-4674-a5e0-4e0e1f9f25b0', name: 'first', prefix: 'ck_live_eAiigiQSTm4Tfxa7850OqLTI',
  scopes: ['merchant.api'], createdAt: '2026-12-12T10:56:31.556380Z', lastUsedAt: '2026-12-12T10:56:31.692724Z',
  expiresAt: null, revokedAt: null,
};
const REVOKED = {
  keyUuid: 'cae503fb-97b3-420c-81bf-c6dbd9b42368', name: 'second', prefix: 'ck_live_oI90bpxsnC8N2GvjtCrsyybk',
  scopes: ['merchant.api'], createdAt: '2026-12-12T10:56:31.573210Z', lastUsedAt: null, expiresAt: null,
  revokedAt: '2026-12-12T10:56:31.634558Z',
};
const PADDED = {
  keyUuid: 'e3386027-a7d7-48a3-81fa-b79a323a6f3a', name: '  padded  ', prefix: 'ck_live_pM3PrRYq0OxtonFQGKuVyMGd',
  scopes: ['merchant.api'], createdAt: '2026-12-12T10:56:31.592144Z', lastUsedAt: null, expiresAt: null,
  revokedAt: null,
};
/** Not measured: a key that expires, has two scopes, a nine-digit fraction, and one that has none. */
const VARIED = {
  keyUuid: '7d1e1c1a-0b3c-4f5e-9a8b-0c1d2e3f4a5b', name: 'varied', prefix: 'ck_live_QXJZvariedvariedvaried00',
  scopes: ['merchant.api', 'merchant.read'], createdAt: '2026-12-12T08:26:18.430423758Z',
  lastUsedAt: null, expiresAt: '2027-01-01T00:00:00Z', revokedAt: null,
};
const NO_SCOPES = { ...VARIED, keyUuid: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9', name: 'scopeless', scopes: [] };
const SECRET = 'ck_live_QXJZsecretsecretsecret00.QXJZsecretsecretsecretsecretsecret';
const HASH = 'sha256:QXJZ0000000000000000000000000000000000000000000000000000000000';
const withSecrets = (key: object) => ({ ...key, plaintextKey: SECRET, secretHash: HASH });
const MEASURED = [USED, REVOKED, PADDED];

type Answer = { status: number; body?: string; headers?: Record<string, string> } | 'rejects';
const listOf = (keys: object[]): Answer => ({
  status: 200, body: JSON.stringify(keys), headers: { 'Content-Type': 'application/json' },
});
const NEW_KEY = 'ck_live_NEWK0000000000000000NEWK.NEWKabcdefghijklmnopqrstuvwxyz01';
const CREATED: Answer = {
  status: 201, headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ keyUuid: '9a9a9a9a-0000-4000-8000-000000000001', plaintextKey: NEW_KEY, name: 'new', createdAt: '2026-12-12T11:00:00.000001Z' }),
};
const NEW_META = {
  keyUuid: '9a9a9a9a-0000-4000-8000-000000000001', name: 'new', prefix: 'ck_live_NEWK0000000000000000NEWK',
  scopes: ['merchant.api'], createdAt: '2026-12-12T11:00:00.000001Z', lastUsedAt: null, expiresAt: null, revokedAt: null,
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
 * `GET /api-keys` answers from `lists` in order (the last repeats); `POST /api-keys` from `creates`. A list answer
 * may be held by index, so a slow first load can be released after a later one.
 */
function installTransport({ lists, creates = [CREATED], hold = {} }: {
  lists: Answer[]; creates?: Answer[]; hold?: Record<number, Promise<void>>;
}): { gets: () => number; posts: () => number } {
  let gets = 0;
  let posts = 0;
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    if (new URL(request.url).pathname !== KEYS_PATH) return new Response(null, { status: 404 });
    let answer: Answer;
    if (request.method === 'GET') {
      const index = gets;
      gets += 1;
      const held = hold[index] as Promise<void> | undefined;
      if (held) await held;
      answer = lists[Math.min(index, lists.length - 1)]!;
    } else {
      answer = creates[Math.min(posts, creates.length - 1)]!;
      posts += 1;
    }
    if (answer === 'rejects') throw new TypeError('Failed to fetch');
    return new Response(answer.body ?? null, { status: answer.status, headers: answer.headers ?? {} });
  }));
  return { gets: () => gets, posts: () => posts };
}

let mounted: { root: Root; container: HTMLElement } | undefined;
let lastRouter: ReturnType<typeof createMemoryRouter> | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});
async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

async function arrive(): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${API_KEYS_PATH}`],
  });
  lastRouter = router;
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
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
}

async function click(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.focus();
    element.click();
  });
  await settle();
}

const text = (container: HTMLElement) => container.textContent ?? '';
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[role="status"]') ?? container.querySelector('[aria-live]');
const list = (container: HTMLElement) =>
  container.querySelector<HTMLUListElement>(`ul[aria-label="${en.apiKeys.listLabel}"]`);
const entries = (container: HTMLElement) => [...(list(container)?.querySelectorAll(':scope > li') ?? [])];
/** One entry's fields as `[label, value]` pairs, from its `<dl>`'s direct `<dt>`/`<dd>` children. */
const fields = (entry: Element) => {
  const children = [...(entry.querySelector('dl')?.children ?? [])];
  const pairs: [string, Element][] = [];
  for (let i = 0; i + 1 < children.length; i += 2) {
    expect(children[i]!.tagName, 'a label is not a <dt>').toBe('DT');
    expect(children[i + 1]!.tagName, 'a value is not a <dd>').toBe('DD');
    pairs.push([children[i]!.textContent ?? '', children[i + 1]!]);
  }
  return pairs;
};
const field = (entry: Element, label: string) => fields(entry).find(([l]) => l === label)?.[1];
const everyAttribute = (container: HTMLElement) =>
  [...container.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((a) => a.value)).join('\n');
const formatted = (value: string) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const formPresent = (container: HTMLElement) => container.querySelector('input[type="text"]') !== null;

/** Mounts with `lists`, settles the first load, and PROVES the list rendered before any case reads it. */
async function showList(keys: object[]): Promise<HTMLElement> {
  installTransport({ lists: [listOf(keys)] });
  const container = await arrive();
  await settleUntil(() => !text(container).includes(en.apiKeys.listLoading));
  expect(entries(container).length, 'the list never rendered, so nothing below is about it').toBe(keys.length);
  return container;
}

  /** Types a name, submits, and PROVES the created key is on screen. (Hoisted from AC7 for T78.) */
async function createAndShow(container: HTMLElement): Promise<void> {
    await act(async () => {
      const nameInput = container.querySelector<HTMLInputElement>('input[type="text"]')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(nameInput, 'new');
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
      submit.focus();
      submit.click();
    });
    await settleUntil(() => text(container).includes(NEW_KEY));
    expect(text(container), 'the new key was never shown').toContain(NEW_KEY);
  }
  const button = (container: HTMLElement, name: string) =>
    [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name)!;

const R25_LABELS = [
  en.apiKeys.nameLabel, en.apiKeys.prefixLabel, en.apiKeys.scopesLabel, en.apiKeys.createdAtLabel,
  en.apiKeys.lastUsedAtLabel, en.apiKeys.expiresAtLabel, en.apiKeys.revokedAtLabel,
];

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken('a-token-this-tab-holds');
});

afterEach(async () => {
  await unmount();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('apiKeyListShowsOnlyContractFieldsAndNeverSecrets', () => {
  // =================================================================================================
  describe('the fixtures are the measured shape', () => {
    it('pins the eight contract fields, the 32-character prefix, the measured nulls and the fractions', () => {
      for (const key of MEASURED) {
        expect(Object.keys(key).sort()).toEqual(
          ['createdAt', 'expiresAt', 'keyUuid', 'lastUsedAt', 'name', 'prefix', 'revokedAt', 'scopes']);
        expect(key.prefix).toMatch(/^ck_live_[0-9A-Za-z]{24}$/);
        expect(key.scopes).toEqual(['merchant.api']);
        expect(key.expiresAt, 'measured: create takes no expiry').toBeNull();
      }
      expect(PADDED.name, 'the padded name lost its padding').toBe('  padded  ');
      expect(REVOKED.revokedAt).not.toBeNull();
      expect(USED.createdAt).toMatch(/\.\d{6}Z$/);
      expect(VARIED.createdAt).toMatch(/\.\d{9}Z$/);
    });
  });

  // =================================================================================================
  describe('AC1 one labelled entry per key, seven labelled fields, in R25\'s order', () => {
    it('renders a labelled list with one entry per key, in the server\'s order', async () => {
      const container = await showList(MEASURED);
      expect(list(container)!.getAttribute('aria-label')).toBe(en.apiKeys.listLabel);
      expect(entries(container).map((e) => field(e, en.apiKeys.nameLabel)?.textContent))
        .toEqual(MEASURED.map((k) => k.name));
    });

    it('labels seven fields, in R25\'s order, and nothing else', async () => {
      const container = await showList(MEASURED);
      for (const entry of entries(container)) {
        expect(fields(entry).map(([label]) => label), 'not the seven R25 fields, in its order').toEqual(R25_LABELS);
      }
    });

    it('shows name and prefix byte-for-byte, padding kept', async () => {
      const container = await showList(MEASURED);
      entries(container).forEach((entry, i) => {
        expect(field(entry, en.apiKeys.nameLabel)!.textContent).toBe(MEASURED[i]!.name);
        expect(field(entry, en.apiKeys.prefixLabel)!.textContent).toBe(MEASURED[i]!.prefix);
      });
    });
  });

  // =================================================================================================
  describe('AC2 times, exact and readable, and three different nulls', () => {
    it('puts the server\'s exact string in <time dateTime>, six and nine fractional digits alike', async () => {
      const container = await showList([USED, REVOKED, VARIED]);
      const [used, revoked, varied] = entries(container);
      const timeIn = (entry: Element, label: string) => field(entry, label)!.querySelector('time');
      for (const [entry, label, value] of [
        [used, en.apiKeys.createdAtLabel, USED.createdAt], [used, en.apiKeys.lastUsedAtLabel, USED.lastUsedAt],
        [revoked, en.apiKeys.revokedAtLabel, REVOKED.revokedAt], [varied, en.apiKeys.createdAtLabel, VARIED.createdAt],
        [varied, en.apiKeys.expiresAtLabel, VARIED.expiresAt],
      ] as const) {
        const time = timeIn(entry!, label);
        expect(time, `${label}: not a <time>`).not.toBeNull();
        expect(time!.getAttribute('dateTime'), `${label}: the machine value is not the server's`).toBe(value);
        expect(time!.textContent, `${label}: not formatted for a reader`).toBe(formatted(value!));
      }
    });

    it('reads each null as its own word', async () => {
      const container = await showList([PADDED]);
      const [entry] = entries(container);
      expect(field(entry!, en.apiKeys.lastUsedAtLabel)!.textContent).toBe(en.apiKeys.neverUsed);
      expect(field(entry!, en.apiKeys.expiresAtLabel)!.textContent).toBe(en.apiKeys.doesNotExpire);
      expect(field(entry!, en.apiKeys.revokedAtLabel)!.textContent).toBe(en.apiKeys.active);
      expect(new Set([en.apiKeys.neverUsed, en.apiKeys.doesNotExpire, en.apiKeys.active]).size,
        'two nulls read the same, so a reader cannot tell them apart').toBe(3);
    });

    it('shows an unparseable time as given, and the screen survives', async () => {
      const container = await showList([{ ...USED, lastUsedAt: 'not-a-date' }]);
      const time = field(entries(container)[0]!, en.apiKeys.lastUsedAtLabel)!.querySelector('time');
      expect(time?.textContent, 'the unparseable value is not shown as given').toBe('not-a-date');
      expect(formPresent(container), 'the screen did not survive an unparseable time').toBe(true);
    });
  });

  // =================================================================================================
  describe('AC3 scopes', () => {
    it('lists every scope in order, and says when there are none', async () => {
      const container = await showList([VARIED, NO_SCOPES]);
      const [varied, none] = entries(container);
      expect(field(varied!, en.apiKeys.scopesLabel)!.textContent).toBe('merchant.api, merchant.read');
      expect(field(none!, en.apiKeys.scopesLabel)!.textContent).toBe(en.apiKeys.noScopes);
    });
  });

  // =================================================================================================
  describe('AC4 only the seven: the screen renders an allow-list, never the object', () => {
    it('shows no keyUuid and no extra field, in text or attribute', async () => {
      const keys = [withSecrets(USED), withSecrets(REVOKED)];
      const container = await showList(keys);
      expect(text(container), 'the driver: the list is on screen').toContain(USED.prefix);
      for (const needle of [USED.keyUuid, REVOKED.keyUuid, SECRET, HASH, 'QXJZ']) {
        expect(text(container), `${needle} reached the text`).not.toContain(needle);
        expect(everyAttribute(container), `${needle} reached an attribute`).not.toContain(needle);
      }
    });

    it('never spreads or iterates a metadata object in the screen', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code, 'the driver: the list is rendered from `keys.map`').toMatch(/keys\.map\(\(key\) =>/);
      expect(code, 'a metadata object is iterated').not.toMatch(/Object\.(entries|keys|values)\(\s*key\b/);
      expect(code, 'a metadata object is spread').not.toMatch(/\{\s*\.\.\.key\b/);
      expect(code.match(/key\.(\w+)/g)?.map((m) => m.slice(4)).filter((f, i, a) => a.indexOf(f) === i).sort(),
        'the screen reads a field R25 does not name').toEqual(
        ['createdAt', 'expiresAt', 'keyUuid', 'lastUsedAt', 'name', 'prefix', 'revokedAt', 'scopes']);
    });
  });

  // =================================================================================================
  describe('AC5 loading, empty and failed, and the form survives each', () => {
    it('announces the load while it is in flight', async () => {
      let release!: () => void;
      installTransport({ lists: [listOf(MEASURED)], hold: { 0: new Promise<void>((r) => { release = r; }) } });
      const container = await arrive();
      expect(liveRegion(container)?.textContent, 'the load is not announced').toContain(en.apiKeys.listLoading);
      release();
      await settleUntil(() => entries(container).length > 0);
      expect(text(container)).not.toContain(en.apiKeys.listLoading);
    });

    it('says there are no keys for an empty list', async () => {
      installTransport({ lists: [listOf([])] });
      const container = await arrive();
      await settleUntil(() => text(container).includes(en.apiKeys.listEmpty));
      expect(liveRegion(container)?.textContent).toContain(en.apiKeys.listEmpty);
      expect(list(container)).toBeNull();
      expect(formPresent(container)).toBe(true);
    });

    it('fails without server text for a 500, an unparseable body, a non-array and a transport failure', async () => {
      for (const answer of [
        { status: 500, body: JSON.stringify({ title: 'QXJZ server title', detail: 'QXJZ detail' }), headers: { 'Content-Type': 'application/problem+json' } },
        { status: 200, body: 'not json', headers: { 'Content-Type': 'application/json' } },
        { status: 200, body: JSON.stringify({ items: [] }), headers: { 'Content-Type': 'application/json' } },
        'rejects',
      ] as Answer[]) {
        installTransport({ lists: [answer] });
        const container = await arrive();
        await settleUntil(() => !text(container).includes(en.apiKeys.listLoading));
        const label = answer === 'rejects' ? 'transport' : `${answer.status} ${answer.body!.slice(0, 12)}`;
        expect(liveRegion(container)?.textContent, `${label}: no failure line`).toContain(en.apiKeys.listFailure);
        expect(text(container), `${label}: server text`).not.toContain('QXJZ');
        expect(text(container), `${label}: called empty`).not.toContain(en.apiKeys.listEmpty);
        expect(formPresent(container), `${label}: the list's failure hid the create form`).toBe(true);
        await unmount();
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });
  });

  // =================================================================================================
  describe('AC6 a revoked key stays listed', () => {
    it('shows the revoked key with its revocation time', async () => {
      const container = await showList(MEASURED);
      const revoked = entries(container)[1]!;
      expect(field(revoked, en.apiKeys.nameLabel)!.textContent).toBe('second');
      expect(field(revoked, en.apiKeys.revokedAtLabel)!.querySelector('time')?.getAttribute('dateTime'))
        .toBe(REVOKED.revokedAt);
    });
  });

  // =================================================================================================
  describe('AC7 the list refreshes after dismiss, never while a key is shown, and the latest load wins', () => {
    it('sends no GET while the key is shown, one on dismiss, and lists the new key', async () => {
      const { gets } = installTransport({ lists: [listOf([USED]), listOf([USED, NEW_META])] });
      const container = await arrive();
      await settleUntil(() => entries(container).length === 1);
      expect(gets()).toBe(1);
      await createAndShow(container);
      await settle();
      expect(gets(), 'the list was fetched while the plaintext key was on screen').toBe(1);
      await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
      await click(button(container, en.apiKeys.dismissAction));
      await settleUntil(() => entries(container).length === 2);
      expect(gets(), 'dismiss did not refresh exactly once').toBe(2);
      expect(field(entries(container)[1]!, en.apiKeys.prefixLabel)!.textContent).toBe(NEW_META.prefix);
    });

    it('does not let a slow first load overwrite a newer one', async () => {
      let releaseFirst!: () => void;
      installTransport({
        lists: [listOf([USED]), listOf([USED, NEW_META])],
        hold: { 0: new Promise<void>((r) => { releaseFirst = r; }) },
      });
      const container = await arrive();
      await createAndShow(container);
      await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
      await click(button(container, en.apiKeys.dismissAction));
      await settleUntil(() => entries(container).length === 2);
      expect(entries(container).length, 'the refresh never rendered').toBe(2);
      releaseFirst();
      await settle();
      await settle();
      expect(entries(container).length, 'the stale first load overwrote the newer list').toBe(2);
    });

    it('does not let a slow first load that FAILS mark a newer, loaded list as failed', async () => {
      let releaseFirst!: () => void;
      installTransport({
        lists: ['rejects', listOf([USED, NEW_META])],
        hold: { 0: new Promise<void>((r) => { releaseFirst = r; }) },
      });
      const container = await arrive();
      await createAndShow(container);
      await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
      await click(button(container, en.apiKeys.dismissAction));
      await settleUntil(() => entries(container).length === 2);
      expect(entries(container).length, 'the refresh never rendered').toBe(2);
      releaseFirst();
      await settle();
      await settle();
      expect(text(container), 'the stale failure was announced over a loaded list').not.toContain(en.apiKeys.listFailure);
      expect(entries(container).length).toBe(2);
    });
  });

  // =================================================================================================
  // TASK 78 - R25's second half: "No secret field is rendered anywhere in the list." (`tasks.md:147`)
  //
  // A key is `<prefix>.<secret>`, and the prefix is LISTED (T77). So EVERY NEEDLE BELOW IS THE SECRET HALF, the text
  // after the `.`: a search for the whole plaintext passes when the secret half leaks on its own (frozen D2). And
  // every negative follows a positive proving the surface it searches was rendered.
  // =================================================================================================
  describe('T78 no secret anywhere in the list', () => {
    const SECRET_HALF = NEW_KEY.slice(NEW_KEY.indexOf('.') + 1);
    const HANDLE = NEW_KEY.slice(0, NEW_KEY.indexOf('.'));
    const SENTINEL = 'T78NEEDLEb1f4c2';
    const withExtras = (key: object) => ({
      ...key, plaintextKey: SENTINEL, secret: SENTINEL, key: SENTINEL, token: SENTINEL, apiKey: SENTINEL,
      secretHash: SENTINEL, nested: { value: SENTINEL }, list: [SENTINEL],
    });
    const occurrences = (haystack: string, needle: string) => haystack.split(needle).length - 1;

    it('pins the fixture: the handle is the listed prefix, and the secret half is not inside it', () => {
      expect(HANDLE).toBe(NEW_META.prefix);
      expect(SECRET_HALF.length).toBeGreaterThan(16);
      expect(HANDLE).not.toContain(SECRET_HALF);
    });

    it('AC1 lists the new key after dismiss with its handle, and its secret half nowhere', async () => {
      installTransport({ lists: [listOf([USED]), listOf([USED, NEW_META])] });
      const container = await arrive();
      await settleUntil(() => entries(container).length === 1);
      await createAndShow(container);
      await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
      await click(button(container, en.apiKeys.dismissAction));
      await settleUntil(() => entries(container).length === 2);
      expect(field(entries(container)[1]!, en.apiKeys.prefixLabel)?.textContent, 'the new key never listed').toBe(HANDLE);
      expect(text(container), 'the secret half reached the text').not.toContain(SECRET_HALF);
      expect(everyAttribute(container), 'the secret half reached an attribute').not.toContain(SECRET_HALF);
    });

    it('AC2 while the key is shown, the secret half is once, in the key view, and not in the list', async () => {
      installTransport({ lists: [listOf([USED])] });
      const container = await arrive();
      await settleUntil(() => entries(container).length === 1);
      await createAndShow(container);
      expect(list(container), 'the list is not on screen beside the key, so this case says nothing').not.toBeNull();
      expect(occurrences(text(container), SECRET_HALF), 'the secret half is not shown exactly once').toBe(1);
      expect(list(container)!.textContent, 'the list holds the secret half').not.toContain(SECRET_HALF);
      expect(list(container)!.textContent, 'the list holds the key').not.toContain(NEW_KEY);
      expect(everyAttribute(container), 'the secret half reached an attribute').not.toContain(SECRET_HALF);
    });

    it('AC3 renders no extra field under any name, nested or in an array', async () => {
      const container = await showList([withExtras(USED), withExtras(REVOKED)]);
      expect(text(container), 'the driver: the list is on screen').toContain(USED.prefix);
      expect(text(container), 'an extra field reached the text').not.toContain(SENTINEL);
      expect(everyAttribute(container), 'an extra field reached an attribute').not.toContain(SENTINEL);
    });

    it('AC4 shows a prefix that carries a credential only up to its dot', async () => {
      const container = await showList([{ ...USED, prefix: NEW_KEY }]);
      expect(field(entries(container)[0]!, en.apiKeys.prefixLabel)?.textContent).toBe(HANDLE);
      expect(text(container), 'the secret half in a prefix reached the text').not.toContain(SECRET_HALF);
      expect(everyAttribute(container), 'the secret half in a prefix reached an attribute').not.toContain(SECRET_HALF);
    });

    it('AC5 treats a create response returned to the list read as a failure, and shows none of it', async () => {
      installTransport({ lists: [CREATED] });
      const container = await arrive();
      await settleUntil(() => !text(container).includes(en.apiKeys.listLoading));
      expect(liveRegion(container)?.textContent, 'no failure line').toContain(en.apiKeys.listFailure);
      for (const needle of [SECRET_HALF, HANDLE]) {
        expect(text(container), `${needle} reached the text`).not.toContain(needle);
        expect(everyAttribute(container), `${needle} reached an attribute`).not.toContain(needle);
      }
    });

    it('AC6 leaves the secret half and the extras in no storage, URL, history state or console call', async () => {
      // EVERY console method, not a list of six: `console.dir` does not route through `log` in Node, and a six-name
      // list let it through (TR-T78-16, Phase 10). The count probe proves the set is not empty or tiny.
      const methods = (Object.keys(console) as (keyof Console)[])
        .filter((m) => typeof console[m] === 'function') as ('log')[];
      expect(methods.length, 'the console method set is suspiciously small').toBeGreaterThan(15);
      expect(methods, 'console.dir is not watched').toContain('dir');
      const spies = methods.map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
      installTransport({ lists: [listOf([withExtras(USED)]), listOf([withExtras(USED), withExtras(NEW_META)])] });
      const container = await arrive();
      await settleUntil(() => entries(container).length === 1);
      await createAndShow(container);
      await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
      await click(button(container, en.apiKeys.dismissAction));
      await settleUntil(() => entries(container).length === 2);
      expect(entries(container).length, 'the flow never reached the refreshed list').toBe(2);
      const stored = [localStorage, sessionStorage].flatMap((store) =>
        Object.keys(store).map((k) => `${k}=${store.getItem(k)}`)).join('\n');
      const surfaces = {
        storage: stored,
        url: window.location.href + JSON.stringify(lastRouter!.state.location),
        history: JSON.stringify(window.history.state) + JSON.stringify(lastRouter!.state.location.state ?? null),
        console: JSON.stringify(spies.flatMap((spy) => spy.mock.calls)),
      };
      for (const [surface, content] of Object.entries(surfaces)) {
        expect(content, `the secret half reached ${surface}`).not.toContain(SECRET_HALF);
        expect(content, `an extra field reached ${surface}`).not.toContain(SENTINEL);
      }
    });
  });

  // =================================================================================================
  describe('AC8 the words, and the shared verification', () => {
    it('renders every list key through t(), each by its literal name', async () => {
      const code = stripComments(await read(SCREEN));
      for (const key of ['listLabel', 'listLoading', 'listEmpty', 'listFailure', 'prefixLabel', 'scopesLabel',
        'createdAtLabel', 'lastUsedAtLabel', 'expiresAtLabel', 'revokedAtLabel', 'neverUsed', 'doesNotExpire',
        'active', 'noScopes'] as const) {
        expect(en.apiKeys[key], `apiKeys.${key} is missing`).toBeTruthy();
        expect(code, `apiKeys.${key} is never rendered`).toContain(`t('apiKeys.${key}')`);
      }
    });

    it('records that T78 verifies this same name, and both are still in tasks.md', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks).toMatch(/^77\. \*\*List shows contract fields\.\*\*.*`apiKeyListShowsOnlyContractFieldsAndNeverSecrets`/m);
      expect(tasks).toMatch(/^78\. \*\*List never shows a secret\.\*\*.*`apiKeyListShowsOnlyContractFieldsAndNeverSecrets`/m);
    });
  });
});
