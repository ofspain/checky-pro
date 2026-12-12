/**
 * T81 - R27: **"Users without ADMIN or COMPLIANCE do not see the admin area."** (`tasks.md:153`)
 *
 * The roles come from the access token's `roles` claim, the only client-visible source (measured at phase 0:
 * `["ADMIN"]`, `["COMPLIANCE"]`, `["MERCHANT"]`, and `[]` for a plain user; `/userinfo` and the ID token carry
 * none). Every token below is built in that shape. What the suite holds:
 *
 * - AC1 ADMIN and COMPLIANCE are offered the area: a banner link, and the screen behind it, focused.
 * - AC2 every other role set sees no trace of it, and `/app/admin` lands home without the screen ever mounting.
 * - AC3 a token the decoder cannot read is a token with no roles, and nothing throws.
 * - AC4 the area follows the CURRENT token at the next navigation (frozen D6 records the limit between them).
 * - AC5 nothing derived from the token is stored, logged or held at module scope.
 * - AC6 the words are the catalogue's, and the task is still recorded where this suite says it is.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PATH, APP_BASENAME, appRoutes, HOME_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { canSeeAdminArea, currentRoles } from '../../auth/roles';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** An access token in the measured shape: a header, a payload carrying `roles`, and a signature nobody checks. */
const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', ...claims })}.c2lnbmF0dXJl`;

const ALLOWED: ReadonlyArray<readonly string[]> = [['ADMIN'], ['COMPLIANCE'], ['MERCHANT', 'ADMIN']];
/** `[]` is a plain USER, as measured. The last three are near-misses: case, and a role R27 does not name. */
const REFUSED: ReadonlyArray<readonly string[]> = [[], ['MERCHANT'], ['USER'], ['admin'], ['Compliance'], ['SUPPORT']];

const ADMIN_ROUTE = `${APP_BASENAME}/${ADMIN_PATH}`;
const HOME_ROUTE = `${APP_BASENAME}/${HOME_PATH}`;

let mounted: { root: Root; container: HTMLElement; observer: MutationObserver } | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/**
 * Mounts the real route table at `path`. Every `<h1>` that ever enters the document is recorded, so a screen
 * that rendered and was then swapped for a redirect is still seen (AC2's "never mounts").
 */
async function arrive(path: string) {
  const container = document.createElement('div');
  document.body.append(container);
  const headings: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        for (const h1 of [node, ...node.querySelectorAll('h1')].filter((el) => el.tagName === 'H1')) {
          headings.push(h1.textContent ?? '');
        }
      }
    }
  });
  observer.observe(container, { childList: true, subtree: true, characterData: true });
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [path] });
  const root = createRoot(container);
  mounted = { root, container, observer };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  for (let i = 0; i < 10; i += 1) await settle();
  return { container, router, headings };
}

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container, observer } = mounted;
  observer.disconnect();
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = undefined;
}

const links = (container: HTMLElement) => [...container.querySelectorAll('a')];
const adminLinks = (container: HTMLElement) =>
  links(container).filter((a) => a.textContent === en.shell.admin || /admin/i.test(a.getAttribute('href') ?? ''));
const heading = (container: HTMLElement) => container.querySelector('h1');

/** Focus, then click: jsdom's `click()` moves no focus, and a focus claim must not pass on that. */
async function follow(link: HTMLAnchorElement): Promise<void> {
  await act(async () => {
    link.focus();
    link.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

async function go(router: { navigate: (to: string) => Promise<void> }, to: string): Promise<void> {
  await act(async () => {
    await router.navigate(to);
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

/** The admin area left no trace: no link, no `admin` in any text or `href`. */
function expectNoTrace(container: HTMLElement, label: string): void {
  // The link and `href` checks below run over a set that is EMPTY on home for these visitors (home renders no
  // link at all), so on their own they could not fail. AC1 is their probe: the same `adminLinks` finds exactly
  // one link for ADMIN and COMPLIANCE. The text check is the one that bites here regardless.
  expect(adminLinks(container), `${label}: an admin link is offered`).toEqual([]);
  expect(container.textContent ?? '', `${label}: the page says "admin"`).not.toMatch(/admin/i);
  for (const element of container.querySelectorAll('[href]')) {
    expect(element.getAttribute('href'), `${label}: an href names the admin area`).not.toMatch(/admin/i);
  }
}

beforeEach(() => {
  // Home and the admin shell fetch nothing. A request here is a finding, so it fails loudly.
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  }));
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

describe('adminAreaHiddenFromOtherRoles', () => {
  describe('AC1 ADMIN and COMPLIANCE are offered the area', () => {
    it('shows one banner link to /app/admin, and following it focuses the admin heading', async () => {
      for (const roles of ALLOWED) {
        retainAccessToken(jwt({ roles }));
        const { container, router } = await arrive(HOME_ROUTE);
        const label = JSON.stringify(roles);
        expect(heading(container)?.textContent, `${label}: did not reach home first`).toBe(en.home.heading);
        const offered = adminLinks(container);
        expect(offered, `${label}: not exactly one admin link`).toHaveLength(1);
        expect(offered[0]!.textContent, label).toBe(en.shell.admin);
        expect(offered[0]!.getAttribute('href'), label).toBe(ADMIN_ROUTE);
        expect(offered[0]!.closest('header'), `${label}: the link is not in the banner`).not.toBeNull();

        await follow(offered[0]!);
        expect(router.state.location.pathname, label).toBe(ADMIN_ROUTE);
        expect(heading(container)?.textContent, label).toBe(en.admin.heading);
        expect(document.activeElement, `${label}: focus is not on the admin heading`).toBe(heading(container));
        expect(container.textContent, label).toContain(en.admin.explanation);
        await unmount();
      }
    });

    it('renders the admin screen on arrival at /app/admin, focused, with the link still offered', async () => {
      for (const roles of ALLOWED) {
        retainAccessToken(jwt({ roles }));
        const { container, router } = await arrive(ADMIN_ROUTE);
        const label = JSON.stringify(roles);
        expect(router.state.location.pathname, label).toBe(ADMIN_ROUTE);
        expect(heading(container)?.textContent, label).toBe(en.admin.heading);
        expect(document.activeElement, label).toBe(heading(container));
        expect(adminLinks(container), label).toHaveLength(1);
        await unmount();
      }
    });
  });

  describe('AC2 every other role set sees no trace of it', () => {
    it('offers no link and says "admin" nowhere, on home', async () => {
      for (const roles of REFUSED) {
        retainAccessToken(jwt({ roles }));
        const { container } = await arrive(HOME_ROUTE);
        const label = JSON.stringify(roles);
        expect(heading(container)?.textContent, `${label}: did not reach home`).toBe(en.home.heading);
        expect(container.textContent, `${label}: the banner did not render`).toContain(en.shell.signOut);
        expectNoTrace(container, label);
        await unmount();
      }
    });

    it('sends /app/admin home, replacing the entry, and the admin screen never mounts', async () => {
      for (const roles of REFUSED) {
        retainAccessToken(jwt({ roles }));
        const { container, router, headings } = await arrive(ADMIN_ROUTE);
        const label = JSON.stringify(roles);
        expect(router.state.location.pathname, label).toBe(HOME_ROUTE);
        expect(router.state.historyAction, `${label}: the admin entry was pushed past, not replaced`)
          .toBe('REPLACE');
        expect(heading(container)?.textContent, label).toBe(en.home.heading);
        expect(headings, `${label}: a heading was recorded, so the observer is live`).toContain(en.home.heading);
        expect(headings, `${label}: the admin screen rendered before the redirect`).not.toContain(en.admin.heading);
        expectNoTrace(container, label);
        await unmount();
      }
    });
  });

  describe('AC3 a token the decoder cannot read is a token with no roles', () => {
    const payload = (text: string) => btoa(text).replace(/=+$/, '');
    const UNREADABLE: ReadonlyArray<readonly [string, string]> = [
      ['opaque, no dots', 'a-token-this-tab-holds'],
      ['two segments', `${segment({})}.${segment({ roles: ['ADMIN'] })}`],
      ['four segments', `${jwt({ roles: ['ADMIN'] })}.extra`],
      ['payload is not base64url', 'h.%%%not-base64%%%.s'],
      ['payload is not JSON', `h.${payload('{"roles": ["ADMIN"')}.s`],
      ['payload is JSON null', `h.${payload('null')}.s`],
      ['payload is a JSON string', `h.${payload('"ADMIN"')}.s`],
      ['no roles claim', jwt({})],
      ['roles is a string', jwt({ roles: 'ADMIN' })],
      ['roles holds no strings', jwt({ roles: [1, { name: 'ADMIN' }, null, ['ADMIN']] })],
    ];

    it('reads each as no roles, without throwing', () => {
      for (const [label, token] of UNREADABLE) {
        retainAccessToken(token);
        expect(() => currentRoles(), label).not.toThrow();
        expect(currentRoles(), label).toEqual([]);
      }
      clearAccessToken();
      expect(currentRoles(), 'no token at all').toEqual([]);
    });

    it('CONTROL: each malformed token differs from a readable one only in what makes it malformed', () => {
      // A table of tokens that were unreadable for some OTHER reason would make the case above vacuous.
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      expect(currentRoles()).toEqual(['ADMIN']);
      retainAccessToken(`h.${payload('{"roles": ["ADMIN"]}')}.s`);
      expect(currentRoles(), 'the hand-built payload is readable when it is complete').toEqual(['ADMIN']);
      retainAccessToken(jwt({ roles: [1, 'ADMIN'] }));
      expect(currentRoles(), 'strings beside non-strings are kept').toEqual(['ADMIN']);
    });

    it('renders AC2 for each, and offers nothing', async () => {
      for (const [label, token] of UNREADABLE) {
        retainAccessToken(token);
        const { container, router } = await arrive(ADMIN_ROUTE);
        expect(router.state.location.pathname, label).toBe(HOME_ROUTE);
        expectNoTrace(container, label);
        await unmount();
      }
    });

    it('decodes base64url with "-", "_" and no padding, and a payload carrying non-ASCII text', async () => {
      // Chosen so the payload segment needs all three: `?>` encodes to `/` and `+` in base64.
      const claims = { roles: ['COMPLIANCE'], note: '???>>>~~~ Zoë ✓!' };
      const token = jwt(claims);
      const body = token.split('.')[1]!;
      expect(body, 'the fixture has no "-", so the translation is untested').toContain('-');
      expect(body, 'the fixture has no "_", so the translation is untested').toContain('_');
      expect(body.length % 4, 'the fixture needs no padding, so padding is untested').not.toBe(0);
      retainAccessToken(token);
      expect(currentRoles()).toEqual(['COMPLIANCE']);
      const { container } = await arrive(HOME_ROUTE);
      expect(adminLinks(container)).toHaveLength(1);
    });
  });

  describe('AC4 the area follows the current token', () => {
    it('withdraws the area at the next navigation after the token loses ADMIN', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const { container, router } = await arrive(HOME_ROUTE);
      expect(adminLinks(container), 'the starting state did not offer the area').toHaveLength(1);

      retainAccessToken(jwt({ roles: [] }));
      await go(router, '/account/sessions');
      expect(router.state.location.pathname).toBe(`${APP_BASENAME}/account/sessions`);
      expectNoTrace(container, 'after the demotion');
      await go(router, `/${ADMIN_PATH}`);
      expect(router.state.location.pathname).toBe(HOME_ROUTE);
    });

    it('offers the area at the next navigation after the token gains COMPLIANCE', async () => {
      retainAccessToken(jwt({ roles: [] }));
      const { container, router } = await arrive(HOME_ROUTE);
      expectNoTrace(container, 'the starting state');

      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      await go(router, '/account/sessions');
      expect(adminLinks(container), 'the promotion was not offered').toHaveLength(1);
      await go(router, `/${ADMIN_PATH}`);
      expect(router.state.location.pathname).toBe(ADMIN_ROUTE);
      expect(heading(container)?.textContent).toBe(en.admin.heading);
    });
  });

  describe('AC5 nothing derived from the token is kept or told', () => {
    it('reads the token inside the function, and holds, stores and logs nothing', async () => {
      const code = stripComments(await read('auth/roles.ts'));
      expect(code, 'module-scope mutable state').not.toMatch(/^\s*(?:let|var)\s/m);
      for (const reach of [/localStorage/, /sessionStorage/, /indexedDB/i, /\bconsole\./, /document\.cookie/,
        /\bpostMessage\b/, /BroadcastChannel/]) {
        expect(code, `roles.ts reaches ${String(reach)}`).not.toMatch(reach);
      }
      const body = code.slice(code.indexOf('export function currentRoles'), code.indexOf('export function canSee'));
      expect(body, 'the token is not read per call').toContain('accessToken.current()');
    });

    it('calls no console method and writes no storage across every arrival above', async () => {
      const spies = Object.keys(console)
        .filter((name) => typeof (console as unknown as Record<string, unknown>)[name] === 'function')
        .map((name) => vi.spyOn(console, name as keyof Console));
      expect(spies.length, 'the spy set is too small to mean "every console method"').toBeGreaterThan(15);
      for (const roles of [...ALLOWED, ...REFUSED]) {
        retainAccessToken(jwt({ roles }));
        await arrive(ADMIN_ROUTE);
        await unmount();
      }
      for (const spy of spies) expect(spy, spy.getMockName()).not.toHaveBeenCalled();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
    });

    it('decides by exact name: R27 two roles, and no other spelling', () => {
      for (const roles of ALLOWED) expect(canSeeAdminArea(roles), JSON.stringify(roles)).toBe(true);
      for (const roles of REFUSED) expect(canSeeAdminArea(roles), JSON.stringify(roles)).toBe(false);
    });
  });

  describe('AC6 the words and the record', () => {
    it('takes every word from the catalogue', async () => {
      const screen = stripComments(await read('features/admin/AdminScreen.tsx'));
      expect(screen).toContain("t('admin.heading')");
      expect(screen).toContain("t('admin.explanation')");
      const layout = stripComments(await read('app/AuthenticatedLayout.tsx'));
      expect(layout).toContain("t('shell.admin')");
      for (const sentence of [en.admin.heading, en.admin.explanation]) {
        expect(screen, `the screen spells "${sentence}"`).not.toContain(sentence);
      }
      expect(layout, 'the layout spells the link').not.toMatch(/['">]Admin['"<]/);
    });

    it('is still recorded as task 81, citing R27, under this name', async () => {
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks).toMatch(/81\. \*\*Admin area hidden from other roles\.\*\*.*`adminAreaHiddenFromOtherRoles`.*R27/);
    });
  });
});
