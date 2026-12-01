import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCOUNT_PATH, APP_BASENAME, appRoutes, PASSWORD_RESET_PATH, REGISTER_PATH,
} from '../../app/routes';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { deriveCodeChallenge } from '../../auth/pkce';

/**
 * T57 - R17's second clause: **the client never calls a breach-range service.**
 *
 * **WHAT THE SERVER DOES, which is the shape being forbidden.** `BreachCheckClient` performs the Have I
 * Been Pwned k-anonymity lookup in four steps: SHA-1 the password as uppercase hex, take the first five
 * characters as a prefix, `GET {urlPrefix}/{prefix}`, then search the response body for the remaining 35.
 * **The network call is only the third step**, which is why a suite that held only that one would pass a
 * client that hashed the password and shipped the prefix out through an `<img>`.
 *
 * **THIS TASK'S CONTRIBUTION IS SCOPE, NOT VOCABULARY.** The needles below are not new. Five suites
 * already carry them - `signOutClearsMemoryAndEndsSasSession` twice (`:1715`, `:1818`),
 * `tokensAreNeverWrittenToAnyStorage:493`, `signOutPropagatesToAllTabs:331`, and
 * `publicRouteSetIsExactlyTheDeclaredSet:138,385` - and **every copy is scoped to the files of the task
 * that wrote it.** T36 wrote the reasoning out at `signOutClears...:1710`: the lint ban covers `fetch`
 * and `XMLHttpRequest`, "which is what makes the gap specific: `new Image().src` ... and
 * `navigator.sendBeacon` are both requests that neither of those bans covers."
 *
 * Nobody owned the UNSCOPED claim. That is T37's lesson by name - a scoped query cannot measure an
 * unscoped claim, and there a mutant outside `<main>` survived 1688 tests. Per FU-T39-1 the five existing
 * scans are left alone ("widen per-task, not shared") and this suite adds the tree-wide one.
 *
 * **COMMENTS ARE STRIPPED FIRST, and that is measured rather than tidy.** All of the added needles have
 * zero hits in production CODE, but `innerHTML` appears in `app/AppShell.tsx:10` **in a comment**
 * describing what a test asserts. A scan that did not strip would fail on prose and then be "fixed" by
 * excusing a file containing no violation at all. T52 had two cases matching its own header comments.
 *
 * **WHAT THIS SUITE DOES NOT DO.** It does not re-prove the `fetch`/`XMLHttpRequest` ban.
 * `lintRejectsHandWrittenBackendFetch` owns that, with controls, and duplicating it would give one claim
 * two instruments - the thing T173 declined, naming the owning case instead. AC8 cites it so a rename
 * breaks this suite.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const repoRoot = dirname(dirname(srcDir));

/** The source scans read CODE, not prose - see the header. */
const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

type Source = { path: string; code: string };

/**
 * EVERY ROOT THE SPA SHIPS FROM, and the second one is the point.
 *
 * This suite's first version walked `frontend/src` alone and called itself tree-wide. **It was not.** The
 * SPA imports `@themistra/api-client`, which is three TypeScript files in `libs/ts/api-client/src` that
 * no scan here could see - so a breach lookup placed in the shared client would have been invisible to
 * the whole task, and AC1's "exactly one production caller of `subtle.digest`" was a claim about one
 * directory wearing the words "the SPA".
 *
 * **That is the lesson this task was built on, turned on the task itself.** T57's whole contribution was
 * widening T36's two-file scan to a tree; "tree" then quietly meant `src/`. T37 is the precedent and its
 * wording is exact: a scoped query cannot measure an unscoped claim.
 *
 * Found by the phase 9 self-review. Kimi's phase 8 returned sixteen findings, every one Positive, and
 * did not ask what `production()` could not reach - which is the reason a review that raises nothing is
 * not a review that found nothing.
 *
 * The `api-client/` prefix is deliberate: paths stay distinguishable, so a failure names which root.
 */
const SCAN_ROOTS: readonly [string, string][] = [
  [srcDir, ''],
  [join(repoRoot, 'libs/ts/api-client/src'), 'api-client/'],
];

/** Every production file the SPA ships, from every root, comments stripped. Tests and this file excluded. */
async function production(): Promise<Source[]> {
  const found: Source[] = [];
  async function walk(dir: string, root: string, prefix: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full, root, prefix);
      else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        found.push({
          path: prefix + full.slice(root.length + 1),
          code: withoutComments(await readFile(full, 'utf8')),
        });
      }
    }
  }
  for (const [root, prefix] of SCAN_ROOTS) await walk(root, root, prefix);
  return found;
}

const PASSWORD = 'a password nobody else has ever chosen';
const TOKEN = 'a-token-this-tab-holds';
const RESET_TOKEN = 'reset-token-abc123';

// ----------------------------------------------------------------------------------------------------
// The behavioural recorder: one seam, three flows.
// ----------------------------------------------------------------------------------------------------

type Sent = { url: string; body: string };

let mounted: { root: Root; container: HTMLElement } | undefined;
let recorder: Sent[] | undefined;

/** Node's `Request` rejects a relative URL; a browser resolves it against the document (task 49's T05). */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/**
 * Records EVERY outbound request, whatever its destination. The allowlist is asserted over what this
 * collects, so the recorder must not filter - a recorder that only kept same-origin requests would make
 * AC6 vacuous by construction, which is the T42 failure mode (a negative assertion over an empty list).
 */
function installRecorder(status = 204): { sent: Sent[]; transport: (request: Request) => Promise<Response> } {
  const sent: Sent[] = [];
  recorder = sent;
  const transport = vi.fn(async (request: Request) => {
    sent.push({ url: request.url, body: await request.clone().text() });
    return new Response(null, { status });
  });
  vi.stubGlobal('fetch', transport);
  // The MOCK is handed back as well as the list, so the control below can drive it WITHOUT naming
  // `globalThis.fetch` - which this task's own lint ban forbids. A suite that proves a ban works cannot
  // violate it, the same bind `lintRejectsHandWrittenBackendFetch` solves by building its needles "from
  // parts so this file doesn't match its own scan". The three flow cases still exercise the stub for
  // real, through the generated client, so nothing is lost by the control not going through the global.
  return { sent, transport };
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/**
 * Arrives at a screen through the REAL route table, fills every field, submits, and settles.
 *
 * Every password field gets the same password, and any non-password field gets an address, so this one
 * helper drives all three flows rather than becoming a seventh copy of the per-screen harness (FU-T43-2).
 */
async function driveFlow(path: string): Promise<void> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  const tree = (
    <I18nextProvider i18n={createI18n()}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
  await act(async () => { root.render(tree); });
  await settle();

  for (const field of container.querySelectorAll<HTMLInputElement>('input')) {
    await type(field, field.type === 'password' ? PASSWORD : 'someone@example.test');
  }
  const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (submit) {
    await act(async () => { submit.click(); });
    await settle();
  }
}

/** The three screens that handle a password. `resend-verification` is excluded: it has no password. */
const PASSWORD_FLOWS: readonly [string, string][] = [
  ['registration', REGISTER_PATH],
  ['reset confirmation', `${PASSWORD_RESET_PATH}?token=${encodeURIComponent(RESET_TOKEN)}`],
  ['change password', ACCOUNT_PATH],
];

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => { root.unmount(); });
    container.remove();
  }
  mounted = undefined;
  recorder = undefined;
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  globalThis.history.replaceState({}, '', '/');
});

describe('noClientSideBreachLookup', () => {
  describe('AC1 the SPA has exactly one hashing primitive, and it is PKCE\'s', () => {
    it('finds one production caller of subtle.digest, and it is auth/pkce.ts', async () => {
      const files = await production();
      const callers = files.filter((file) => /subtle\s*\.\s*digest\s*\(/.test(file.code)).map((f) => f.path);

      // BOTH BOUNDS. An upper bound alone ("no more than one") passes when the real caller disappears,
      // because zero is not more than one - the hole T31 had to close elsewhere, and TR101 is the row
      // that proves this half fires.
      expect(callers, 'a second production file hashes something, or pkce.ts stopped')
        .toEqual(['auth/pkce.ts']);

      // Lower bound on the SCAN, not the claim: a walk that read nothing would satisfy the line above
      // only by accident of ordering, and would satisfy every other scan below outright.
      expect(files.length, 'the walk read no production files').toBeGreaterThan(30);
    });
  });

  describe('AC1b the scan covers every root the SPA ships from', () => {
    it('reaches BOTH frontend/src and the shared api-client, by name', async () => {
      // THE INSTRUMENT'S OWN SCOPE IS AN INSTRUMENT. Every scan in this suite is a negative over whatever
      // `production()` returns, so narrowing that set weakens all of them at once and no existing case
      // would notice - the T42 failure mode one level up. This case fails if a root is dropped.
      const paths = (await production()).map((file) => file.path);

      expect(paths, 'the frontend root is not being scanned').toContain('auth/pkce.ts');
      expect(paths, 'the shared api-client is not being scanned - the SPA imports it')
        .toContain('api-client/index.ts');
      expect(paths, 'the generated client is not being scanned')
        .toContain('api-client/generated/auth.ts');

      // And the SPA really does depend on it, or the pin above guards something the bundle never loads.
      const callers = (await production()).filter((file) => /@themistra\/api-client/.test(file.code));
      expect(callers.length, 'nothing imports @themistra/api-client, so this root is not shipped')
        .toBeGreaterThan(0);
    });

    it('the SPA has exactly one HTML entry and it loads one script (AC5b)', async () => {
      // `index.html` is the one shipped file AC5's `<script` needle cannot judge, because the module entry
      // IS a script tag. So the claim here is COUNT, not absence: a breach lookup added as a second inline
      // script is the channel this closes. Recorded as OQ-T57-4 rather than silently left out.
      const html = await readFile(join(dirname(srcDir), 'index.html'), 'utf8');
      const scripts = [...html.matchAll(/<script\b/g)];
      expect(scripts, 'index.html gained or lost a script tag').toHaveLength(1);
      expect(html, 'the one script is no longer the module entry').toMatch(/<script type="module" src="/);
    });
  });

  describe('AC2 the one digest is SHA-256; SHA-1 exists nowhere', () => {
    it('hashes with SHA-256 and names no SHA-1 in any casing', async () => {
      const files = await production();
      const pkce = files.find((file) => file.path === 'auth/pkce.ts');

      expect(pkce?.code, 'pkce.ts no longer names SHA-256').toContain("'SHA-256'");
      // HIBP's range API is defined over SHA-1. It is the one algorithm whose presence would be evidence
      // of a breach lookup rather than of anything this SPA legitimately does.
      for (const file of files) {
        expect(file.code, `${file.path} names SHA-1, which only a breach-range lookup needs`)
          .not.toMatch(/SHA-?1\b|\bsha1\b/i);
      }
    });

    it('CONTROL: the SHA-1 pattern catches every casing a lookup might use', () => {
      for (const spelling of ['SHA-1', 'SHA1', 'sha1', 'sha-1', 'Sha1']) {
        expect(spelling, `the pattern misses ${spelling}`).toMatch(/SHA-?1\b|\bsha1\b/i);
      }
      // And it does NOT catch the algorithm the SPA legitimately uses, or the case above is unfalsifiable.
      expect('SHA-256').not.toMatch(/SHA-?1\b|\bsha1\b/i);
    });
  });

  describe('AC3 the hashing primitive REFUSES anything that is not a code verifier', () => {
    it('throws for a password-shaped string and resolves for a real verifier', async () => {
      // BEHAVIOURAL, and stronger than the source scan this task first planned. `deriveCodeChallenge`
      // validates with `isValidCodeVerifier` and throws, so the SPA's only hashing primitive cannot be
      // handed a password by accident. Kimi's phase 11 F5 said a mutant planting a password literal would
      // be artificial; following that to its root found that the defence already existed.
      await expect(deriveCodeChallenge(PASSWORD)).rejects.toThrow(TypeError);

      // The other arm, or the case above passes on a function that rejects everything.
      const verifier = 'a'.repeat(43);
      await expect(deriveCodeChallenge(verifier)).resolves.toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('records the LIMIT of that guard, which is shape and not provenance (OQ-T57-3)', () => {
      // Written down because overclaiming here would be worse than the gap. The guard tests SHAPE:
      // 43-128 characters from the unreserved set. A password that happens to be verifier-shaped WOULD
      // pass it, so AC3 bounds the hazard rather than eliminating it. A provenance guard - one that knows
      // where the string came from - is not this task's to build.
      const verifierShapedPassword = 'A'.repeat(50);
      expect(verifierShapedPassword.length).toBeGreaterThanOrEqual(43);
      expect(verifierShapedPassword, 'the limit this case records has stopped being real')
        .toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    });
  });

  describe('AC4 no breach service is named anywhere', () => {
    it('names no breach host and no range endpoint', async () => {
      const files = await production();
      for (const file of files) {
        for (const needle of [/pwnedpasswords/i, /haveibeenpwned/i, /\/range\//]) {
          expect(file.code, `${file.path} names ${needle.source}`).not.toMatch(needle);
        }
      }
    });

    it('CONTROL: those needles match the real service the server uses', () => {
      const real = 'https://api.pwnedpasswords.com/range/ABCDE';
      expect(real).toMatch(/pwnedpasswords/i);
      expect(real).toMatch(/\/range\//);
    });
  });

  describe('AC5 no transport exists that the lint ban does not cover', () => {
    // D-T57-1: this vocabulary is the UNION of the frozen brief's and T36's measured list. T36's had four
    // the brief had missed - `new Audio` (the same trick as `Image`, and nobody thinks of it),
    // `performance.mark`, `innerHTML` and `document.write`.
    const FORBIDDEN: readonly [string, RegExp][] = [
      ['a beacon', /sendBeacon/],
      ['a server-sent-events stream', /\bEventSource\b/],
      ['a socket', /\bWebSocket\b/],
      ['an image GET', /new\s+Image\b/],
      ['an audio GET', /new\s+Audio\b/],
      ['a performance entry', /performance\s*\.\s*mark/],
      ['markup injection', /\binnerHTML\b/],
      ['document.write', /document\s*\.\s*write/],
      ['a script tag', /<script/i],
      ['a dynamic import of a non-literal', /import\s*\(\s*[^'")\s]/],
    ];

    it('pins the channel list itself, so deleting one is a failure (AC5c)', () => {
      /*
       * FOUND BY THE PHASE 12 AUDIT, and it is the hole with the widest blast radius in this suite.
       *
       * Every row below is a NEGATIVE over whatever `FORBIDDEN` happens to contain, and the control that
       * proves the needles work iterates the SAME list - so deleting an entry deletes its check AND its
       * control together. Measured rather than reasoned: removing `['a socket', /\bWebSocket\b/]` left
       * the suite GREEN at 28 passed. A channel could be dropped and nothing would say so.
       *
       * This is T42's failure mode on a list instead of a spy, and T173's lesson in its own words: pin
       * what the instrument OWNS, not just that it runs. The count alone is not enough either - swapping
       * one needle for another keeps the length - so the LABELS are pinned too, and TR118 is the row that
       * proves this case carries information.
       */
      expect(FORBIDDEN.map(([label]) => label).sort()).toEqual([
        'a beacon',
        'a dynamic import of a non-literal',
        'a performance entry',
        'a script tag',
        'a server-sent-events stream',
        'a socket',
        'an audio GET',
        'an image GET',
        'document.write',
        'markup injection',
      ]);
      // D-T57-1's union is ten channels. If a task legitimately adds one, this number moves WITH a reason
      // in its commit - which is the point of a pin rather than a comment.
      expect(FORBIDDEN, 'the channel list changed size').toHaveLength(10);
    });

    it.each(FORBIDDEN)('reaches no production file through %s', async (_label, pattern) => {
      const files = await production();
      for (const file of files) {
        expect(file.code, `${file.path} can send through ${pattern.source}`).not.toMatch(pattern);
      }
    });

    it('CONTROL: each needle catches a real lookup written that way', () => {
      const violations: Record<string, string> = {
        sendBeacon: "navigator.sendBeacon('https://api.pwnedpasswords.com/range/ABCDE', prefix);",
        EventSource: "new EventSource('https://x.test/range/ABCDE');",
        WebSocket: "new WebSocket('wss://x.test');",
        'new Image': "new Image().src = 'https://api.pwnedpasswords.com/range/' + prefix;",
        'new Audio': "new Audio('https://x.test/range/' + prefix);",
        'performance.mark': "performance.mark('https://x.test/' + prefix);",
        innerHTML: 'node.innerHTML = markup;',
        'document.write': "document.write('<img src=https://x.test/' + prefix + '>');",
        '<script': "el.append('<script src=https://x.test>');",
        // A NON-literal argument, which is what the pattern is aimed at: `import('./a-real-module')` is
        // ordinary code and must not match, so the control has to use a variable to be a real violation.
        import: 'void import(endpoint);',
      };
      for (const [, pattern] of FORBIDDEN) {
        const hit = Object.values(violations).some((sample) => pattern.test(sample));
        expect(hit, `nothing in the control set matches ${pattern.source}`).toBe(true);
      }
    });

    it('reads CODE, not prose - a needle in a comment is not a violation', async () => {
      // MEASURED, not tidy: `innerHTML` really does appear in `app/AppShell.tsx` in a comment. Without
      // stripping, this suite would have failed on its first run against prose and the "fix" would have
      // been to excuse a file containing no violation. TR109/TR110 are the two halves that hold it.
      const raw = await readFile(join(srcDir, 'app/AppShell.tsx'), 'utf8');
      expect(raw, 'the comment this case is about has gone, so it measures nothing').toContain('innerHTML');
      expect(withoutComments(raw), 'the stripper left a commented needle behind').not.toContain('innerHTML');
    });
  });

  describe('AC6, AC7 behaviourally, the password goes to its own endpoint and nowhere else', () => {
    /**
     * The claim a scan cannot make. T175 proved the limit: `openapi-fetch` parsed a body that no scanned
     * file mentioned, so source alone cannot see what a dependency does. Here the question is the same
     * shape - a transitive dependency could perform the lookup - and only watching the wire answers it.
     *
     * The allowlist is DERIVED from the generated client rather than written down (finding 3), so adding
     * an endpoint does not break this suite while a hand-built URL does.
     */
    async function declaredPaths(): Promise<string[]> {
      const generated = await readFile(
        // `srcDir` is `<repo>/frontend/src`, so the repo root is TWO levels up. The first version
        // used three and read `/Users/macbookpro/personal`, which ENOENT'd - a wrong path fails
        // loudly here, which is the right direction for a scan that would otherwise go blind.
        join(dirname(dirname(srcDir)), 'libs/ts/api-client/src/generated/auth.ts'),
        'utf8',
      );
      // DOUBLE quotes: the generator emits `"/accounts": {`. The first version matched single quotes and
      // found ZERO paths - caught only because this extraction asserts its own lower bound two lines
      // below. Without that bound it would have returned an empty allowlist and every assertion over it
      // would have passed, which is precisely what TR108 exists to prove cannot happen silently.
      const paths = [...generated.matchAll(/^\s*"(\/[^"]*)":/gm)].map((match) => match[1]!);
      // AC6's own lower bound, and TR108 is the row that proves it fires: an extraction that silently
      // returned nothing would make every assertion below pass over an empty allowlist.
      expect(paths.length, 'the path extraction found nothing, so the allowlist is empty').toBeGreaterThan(10);
      for (const known of ['/accounts', '/accounts/password-reset', '/accounts/me/password']) {
        expect(paths, `the extraction missed ${known}`).toContain(known);
      }
      return paths;
    }

    it.each(PASSWORD_FLOWS)('sends %s only to paths the generated client declares', async (_name, path) => {
      const { sent } = installRecorder();
      const allowed = await declaredPaths();
      await driveFlow(path);

      expect(sent.length, 'the flow sent nothing, so this case measures nothing').toBeGreaterThan(0);
      for (const request of sent) {
        const url = new URL(request.url);
        expect(url.origin, `${request.url} left this origin`).toBe(globalThis.location.origin);
        expect(allowed, `${url.pathname} is not a path the generated client declares`)
          .toContain(url.pathname);
      }
    });

    it.each(PASSWORD_FLOWS)('never puts the password in a URL during %s, DECODED', async (_name, path) => {
      const { sent } = installRecorder();
      await driveFlow(path);

      expect(sent.length, 'the flow sent nothing').toBeGreaterThan(0);
      for (const request of sent) {
        // DECODED, which is T53's miss: a percent-encoded password would pass a raw substring check
        // while sitting in the query string in plain sight. TR106 is percent-encoded for that reason.
        expect(decodeURIComponent(request.url), 'the password is in the URL').not.toContain(PASSWORD);
      }
    });

    it('CONTROL: the recorder sees a request to a third party, so the checks above can fail', async () => {
      const { sent, transport } = installRecorder();
      await transport(new Request(`https://api.pwnedpasswords.com/range/ABCDE?p=${
        encodeURIComponent(PASSWORD)}`));

      // Without this, every assertion above is a negative over a list the recorder might never fill -
      // which is exactly how T42's "writes no storage" was vacuous from birth.
      expect(sent).toHaveLength(1);
      expect(new URL(sent[0]!.url).origin).not.toBe(globalThis.location.origin);
      expect(decodeURIComponent(sent[0]!.url)).toContain(PASSWORD);
    });
  });

  describe('AC8 the fetch/XHR ban is cited, not duplicated', () => {
    it('names the case that owns it, so a rename breaks this suite', async () => {
      // T173's pattern: decline a duplicate instrument, but name the owning case by its exact assertion
      // so the coupling is real. The ban itself is NOT re-proved here.
      const owner = await readFile(join(srcDir, 'api/lintRejectsHandWrittenBackendFetch.test.ts'), 'utf8');
      expect(owner, 'the case that owns the transport ban was renamed, so nothing cites it any more')
        .toContain('bans exactly the four transports');
      expect(owner, 'the ban no longer covers the two globals T57 added').toContain("'EventSource'");
    });
  });
});
