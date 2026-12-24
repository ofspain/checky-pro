/// <reference types="node" />
/**
 * `bundleContainsNoSecretEnvKeys` (package.md §8, line 161) — R58, L10.
 *
 * The bundle is the one artifact the SPA hands to anyone who asks. R58: "WHEN the production bundle is built,
 * THEN it SHALL contain no secret value and no environment key outside the public configuration list in
 * `design.md` §4c." Two obligations, needing different instruments - the key half is decidable from a list, the
 * secret half is not.
 *
 * So the primary instrument is not pattern matching, which only ever catches the shapes someone thought of. It is
 * closing the routes by which Vite can inline a value at all: `envPrefix` pinned to `VITE_` (so nothing else on
 * the build machine can be baked in), no `define` block, no committed `.env` file, no surviving
 * `import.meta.env.` access, and no sourcemap. Shape matching is the second net, not the first.
 *
 * WHAT THIS SCANNER CANNOT DO, stated here because 32 passing cases invite the opposite conclusion. Vite inlines
 * an environment key's **value**, not its name: a build that reads `import.meta.env.VITE_X` ships the value with
 * no trace of `VITE_X` anywhere. The positive control below demonstrates exactly that. So the key scan cannot see
 * that class of leak at all, and the real-value scan catches it only for values this repository already knows.
 * For a genuine production secret, neither the name nor the value is known in advance and **no scan of the
 * artifact could find it**. The actual defence is the mechanism closure - nothing in `src/` reads the environment
 * object (T01), `envPrefix` is pinned, there is no `define` block, no `.env` file and no sourcemap - and those
 * cases, not the pattern scans, are the ones to keep working.
 *
 * Everything goes through one `scanBundle`, and the negative control feeds synthetic files to the *same* function.
 * A verification task whose scanner has never been shown to catch a leak has verified nothing - and a scan over an
 * empty tree satisfies every prohibition in this file at once, which is why `scanBundle` refuses one.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);

// This file is frontend/src/app/<name>; the repo root is one above frontend/.
const frontendDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const repoRoot = dirname(frontendDir);

/** The §4c allowlist, parsed from the spec rather than restated here (AC6). */
const EXPECTED_ALLOWLIST = [
  'VITE_API_BASE_PATH',
  'VITE_OIDC_CLIENT_ID',
  'VITE_OIDC_ISSUER',
  'VITE_OIDC_REDIRECT_URI',
] as const;

/**
 * Absolute URLs the build legitimately contains, every one from a dependency rather than from our own source -
 * which T01 already forbids from naming any absolute URL at all. Asserted by **set equality**, so a URL arriving
 * from a new dependency, a plugin or a slip of ours fails this file until someone justifies it here (AC8).
 */
const KNOWN_ABSOLUTE_URLS = [
  // react-router 8.4.0 internals: a fallback origin when there is no window, and a base for parsing relative
  // hrefs. Never a fetch target, and not configuration.
  'http://localhost',
  // XML namespace identifiers from React's SVG and MathML attribute handling. Names, not addresses.
  'http://www.w3.org/1998/Math/MathML',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/XML/1998/namespace',
  // Documentation links inside library warning and error messages.
  'https://bit.ly/wb-precache',
  // Added 2026-12-02 by T56, justified as this list's own comment requires. RFC 9457 problem-type
  // discriminators, declared as an enum in contracts/api/auth.yaml and mirrored as runtime values in
  // @themistra/api-client so a screen can compare against them at run time - openapi-typescript emits
  // types only. NEVER a fetch target: an opaque identifier, the same category as the four W3C namespaces
  // above, and the note there applies word for word - names, not addresses. They reach the bundle only
  // because the api-client package is bundled; they appear NOWHERE in frontend/src, which is why the two
  // blanket app-source scans needed no exception carved into them.
  'https://checky.pro/problems/current-password-mismatch',
  'https://checky.pro/problems/validation-error',
  // Added 2026-10-26 by T17, justified as this list's comment requires. react-router names this polyfill in the
  // error it throws when the runtime has no URLSearchParams. T17's callback screen reads the query through
  // useSearchParams, which is what made that code path reachable. A documentation link in a thrown message.
  'https://github.com/ungap/url-search-params.',
  'https://react.dev/errors/',
  // Added 2026-10-25 by T16, and justified as this list's own comment requires. react-i18next's useTranslation
  // puts this in the error it throws when no i18n instance can be found. The hook was already used by
  // RateLimitNotice, but nothing imported that component, so it was tree-shaken out of the bundle; T16's sign-in
  // screen is reachable from main.tsx, so the hook - and its error string - now ship. A vendor documentation
  // link in a thrown message: not a fetch target, not configuration, and not ours.
  'https://react.i18next.com/latest/usetranslation-hook',
  'https://reactrouter.com/en/main/routers/picking-a-router.',
  // Added 2026-11-09 by T173, and justified as this list's own comment requires. This one is NOT in a thrown
  // message like the three above it - it is in the compiled STYLESHEET, which is a new kind of entry for this
  // list. Tailwind 4 emits `/*! tailwindcss v4.3.5 | MIT License | https://tailwindcss.com */` as the first
  // line of its output, and the `/*!` form is what minifiers preserve by convention because it is a legal
  // notice. So it ships for as long as we ship Tailwind, and removing it would mean stripping a license
  // header. A vendor attribution in a comment: not a fetch target, not configuration, and not ours.
  'https://tailwindcss.com',
] as const;

/** This platform's own services. No emitted file may name one (L9, and the leak that would matter most). */
const PLATFORM_HOSTS = ['auth', 'payment', 'notification', 'crypto', 'postgres', 'localstack'] as const;

/**
 * Only Vite's own two shapes. A value inlined by a `define` block under an arbitrary name - `__API_BASE__` - is
 * invisible here by design: mechanism closure is the primary instrument, and the "declares no define block" case
 * below is this pattern's counterweight. Do not read a green key scan as "nothing was inlined".
 */
const ENV_KEY_PATTERNS = [/VITE_[A-Z0-9_]+/g, /process\.env\.([A-Za-z0-9_]+)/g];

const SECRET_PATTERNS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: 'private key block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: 'client_secret', pattern: /client_secret/g },
  { name: 'bearer token', pattern: /Bearer\s+ey[A-Za-z0-9._-]{10,}/g },
  { name: 'JWT', pattern: /\bey[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
  { name: 'AWS access key id', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
];

/**
 * The platform's real secret values, **derived from the repository at test time** (T137). T13 recited one value here,
 * `checky-local-only`; by December the repository held about 27, and the recital knew none of the others. A list typed
 * by hand goes stale, so this one is read from the git-tracked configuration on every run:
 *
 * - a **named** value: 8 or more characters assigned to a setting whose name says secret, quoted anywhere on a line
 *   (`password: '...'` inside an object literal) or unquoted at line start (`KEY=value`, `key: value`), taking the
 *   default of `${X:default}` and skipping a `${X}` reference without one;
 * - a **hex** value: any run of 64 hex digits, which is how the chain's private keys are written.
 *
 * No length filter beyond the floor: a short secret is still a secret, and anything public is excluded by name in
 * KNOWN_PUBLIC_VALUES. The stack's `AWS_*` settings are `test` (compose.yaml), under the floor. Each value keeps every
 * place it was found, so a hit is reported by setting and `file:line` - **never by its value**, or the failure message
 * would be the leak. `infra/deploy/` is never read.
 */
const REAL_VALUE_ROOTS = [
  'infra/local',
  'services/auth/src/main/resources',
  'services/crypto/src/main/resources',
  'services/notification/src/main/resources',
  'services/payment/src/main/resources',
  'frontend/e2e',
] as const;

const SECRET_NAME = /(secret|password|passwd|private|token|api[-_.]?key|key[-_.]?id|pepper|signing|credential|mnemonic|recovery|kek)/i;
const QUOTED_ASSIGNMENT = /([A-Za-z0-9_.-]+)["']?\s*[:=]\s*["'`]([^"'`\n]*)["'`]/g;
const BARE_ASSIGNMENT = /^\s*(?:export\s+|-\s+)?([A-Za-z0-9_.-]+)\s*[:=]\s*([^\s"'`#][^\s#]*)\s*$/;
const HEX_64 = /(?<![0-9a-fA-F])(?:0x)?([0-9a-fA-F]{64})(?![0-9a-fA-F])/g;
const REAL_VALUE_FLOOR = 8;

type RealValue = { value: string; foundAt: string[] };

/** A value as configured: the default of `${X:default}`, nothing for a bare `${X}` reference. */
function configuredValue(raw: string): string | undefined {
  const placeholder = raw.match(/^\$\{[A-Za-z0-9_.-]+:-?([^}]*)\}$/);
  if (placeholder) return placeholder[1];
  return raw.includes('${') || raw.startsWith('$') ? undefined : raw;
}

/** Pure over `{ path, text }` entries, so a planted tree can be fed to the same function as the repository. */
function deriveRealValues(entries: ReadonlyArray<{ path: string; text: string }>): RealValue[] {
  const found = new Map<string, string[]>();
  const add = (value: string | undefined, where: string) => {
    if (value === undefined || value.length < REAL_VALUE_FLOOR) return;
    found.set(value, [...(found.get(value) ?? []), where]);
  };
  for (const { path, text } of entries) {
    text.split('\n').forEach((line, index) => {
      const at = `${path}:${index + 1}`;
      for (const [, name, raw] of line.matchAll(QUOTED_ASSIGNMENT)) if (SECRET_NAME.test(name!)) add(configuredValue(raw!), `${name} at ${at}`);
      const bare = line.match(BARE_ASSIGNMENT);
      if (bare && SECRET_NAME.test(bare[1]!)) add(configuredValue(bare[2]!), `${bare[1]} at ${at}`);
      for (const [, hex] of line.matchAll(HEX_64)) add(hex!, `64-hex at ${at}`);
    });
  }
  return [...found].map(([value, foundAt]) => ({ value, foundAt })).sort((a, b) => a.foundAt[0]!.localeCompare(b.foundAt[0]!));
}

/** The git-tracked text files under REAL_VALUE_ROOTS: untracked build output (compiled bytecode) never feeds in. */
async function repositoryRealValues(): Promise<RealValue[]> {
  const { stdout } = await run('git', ['ls-files', '-z', '--', ...REAL_VALUE_ROOTS], { cwd: repoRoot, maxBuffer: 1 << 24 });
  const entries: Array<{ path: string; text: string }> = [];
  for (const path of stdout.split('\0').filter(Boolean)) {
    const bytes = await readFile(join(repoRoot, path));
    if (!bytes.includes(0)) entries.push({ path, text: bytes.toString('utf8') });
  }
  return deriveRealValues(entries);
}

/** Derived values that are public, excluded by name with a reason, as KNOWN_ABSOLUTE_URLS does for URLs (AC3). */
const KNOWN_PUBLIC_VALUES: ReadonlyArray<{ value: string; reason: string }> = [
  { value: 'ETHEREUM', reason: 'a public chain name the payment screens show; matched because its setting is `..._TOKENS_0_CHAIN`' },
];

/** Set in beforeAll from the repository; scanBundle reads it. */
let REAL_PLATFORM_VALUES: RealValue[] = [];

/** What a hit on a derived value says: where it is configured, never the value. Read inside a case, after beforeAll. */
function realHit(value: string): string {
  const real = REAL_PLATFORM_VALUES.find((candidate) => candidate.value === value);
  if (!real) throw new Error('realHit: not a derived value');
  return `the real value of ${real.foundAt.join(', ')}`;
}
const PLANTED_REAL = 'checky-local-only';

/**
 * Query and fragment characters are included deliberately. Without them the pattern stopped at `?`, so
 * `https://bit.ly/wb-precache?key=SECRET` reduced to an allowlisted entry and set equality passed - the secret
 * laundered through the allowlist. The negative control carries exactly that shape.
 */
const ABSOLUTE_URL_PATTERN = /https?:\/\/[A-Za-z0-9._:-]+(?:[/?#][A-Za-z0-9._\-/?#&=%+~]*)?/g;

type BundleScan = {
  files: string[];
  envKeys: string[];
  secrets: Array<{ file: string; hit: string }>;
  absoluteUrls: string[];
  sourcemaps: string[];
};

async function walk(dir: string, base = ''): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: string[] = [];
  for (const entry of entries) {
    const rel = join(base, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(join(dir, entry.name), rel)));
    else out.push(rel);
  }
  return out.sort();
}

/**
 * The single definition of "what counts as a hit", used by the real assertions and by the negative control.
 *
 * Throws on an empty tree. Every prohibition below is of the form "this set is empty", and over zero files they
 * are all satisfied by accident - the one failure mode that would make this whole file decorative.
 */
async function scanBundle(treeRoot: string): Promise<BundleScan> {
  const files = await walk(treeRoot);
  if (files.length === 0) throw new Error(`scanBundle: nothing to scan in ${treeRoot}`);

  const envKeys = new Set<string>();
  const secrets: Array<{ file: string; hit: string }> = [];
  const absoluteUrls = new Set<string>();

  for (const file of files) {
    // latin1, not utf8, because it is byte-exact and allocates no replacement characters. It is NOT the reason an
    // ASCII secret is found in a binary file: measured, Node's UTF-8 decoder resynchronises after an invalid
    // byte, so a contiguous ASCII needle survives either decode. Where it does not - a needle split by a stray
    // byte, or stored UTF-16 - latin1 fails too. The real limit of any text scan, stated so it is not mistaken
    // for a solved problem.
    const source = (await readFile(join(treeRoot, file))).toString('latin1');
    for (const pattern of ENV_KEY_PATTERNS) {
      for (const match of source.matchAll(pattern)) envKeys.add(match[1] ?? match[0]);
    }
    for (const { name, pattern } of SECRET_PATTERNS) {
      if (pattern.test(source)) secrets.push({ file, hit: name });
      pattern.lastIndex = 0;
    }
    for (const { value, foundAt } of REAL_PLATFORM_VALUES) {
      if (source.includes(value)) secrets.push({ file, hit: `the real value of ${foundAt.join(', ')}` });
    }
    for (const match of source.matchAll(ABSOLUTE_URL_PATTERN)) absoluteUrls.add(match[0]);
  }

  return {
    files,
    envKeys: [...envKeys].sort(),
    secrets,
    absoluteUrls: [...absoluteUrls].sort(),
    sourcemaps: files.filter((file) => file.endsWith('.map')),
  };
}

/** Vite loads `.env*` from its root, so the detector is a directory listing. Separated out so it can be tested. */
async function findEnvFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.startsWith('.env'))
    .map((entry) => entry.name)
    .sort();
}

/** The five-step parser from the frozen brief, over text, so it can be tested without editing the spec. */
function allowlistFromSpecText(design: string): string[] {
  const lines = design.split('\n');
  const headingIndex = lines.findIndex((line) => /Environment keys/i.test(line));
  if (headingIndex === -1) return [];

  // To the next Markdown heading, not the first blank line: a reflow into a bulleted list would otherwise cut
  // the section short. That direction fails *closed* - a smaller allowlist makes the key check stricter and the
  // set-equality case below fail - but reading the whole section is still the correct parse.
  const section: string[] = [];
  for (let i = headingIndex; i < lines.length; i += 1) {
    if (i > headingIndex && /^#{1,6}\s/.test(lines[i]!)) break;
    section.push(lines[i]!);
  }
  const paragraph = section;
  const tokens = [...paragraph.join(' ').matchAll(/`([^`]+)`/g)].map((match) => match[1]!);
  return [...new Set(tokens.filter((token) => /^VITE_[A-Z0-9_]+$/.test(token)))].sort();
}

async function allowlistFromSpec(): Promise<string[]> {
  return allowlistFromSpecText(await readFile(join(repoRoot, 'spec/frontend/design.md'), 'utf8'));
}

describe('bundleContainsNoSecretEnvKeys', () => {
  let outDir: string;
  let scan: BundleScan;
  let buildEnv: NodeJS.ProcessEnv;

  let derived: RealValue[];

  beforeAll(async () => {
    derived = await repositoryRealValues();
    const publicValues = new Set(KNOWN_PUBLIC_VALUES.map(({ value }) => value));
    REAL_PLATFORM_VALUES = derived.filter(({ value }) => !publicValues.has(value));
    outDir = await mkdtemp(join(tmpdir(), 'checky-bundle-scan-'));
    // The real CLI, as `pnpm build` runs it - not Vite's JS API. They do not produce the same artifact: invoked
    // in-process from vitest, NODE_ENV is already `test`, so React's development build survives into the output
    // (hundreds of react.dev warning links, which is how this was found). R58 is about the production bundle, so
    // the production bundle is what this file scans. T07 sets the precedent for shelling out to a real binary.
    // NODE_ENV must not be inherited. Vitest sets it to `test`, and a child build that sees it keeps React's
    // development build - so the environment is cleaned to what a shell running `pnpm build` would give, letting
    // `vite build` apply its own production default.
    buildEnv = { ...process.env };
    delete buildEnv.NODE_ENV;
    delete buildEnv.VITEST;
    delete buildEnv.VITEST_MODE;
    // Every VITE_ variable the shell carries is removed too. Not because one would be dumped into the bundle on
    // its own - the positive control below shows it would not; Vite only substitutes keys that source actually
    // reads - but because `{...import.meta.env}` in some future file would pull in whatever the host holds, and
    // this build should judge the repository rather than whose laptop it runs on.
    for (const key of Object.keys(buildEnv)) {
      if (key.startsWith('VITE_')) delete buildEnv[key];
    }
    await run(join(frontendDir, 'node_modules/.bin/vite'), ['build', '--outDir', outDir, '--emptyOutDir'], {
      cwd: frontendDir,
      env: buildEnv,
    });
    scan = await scanBundle(outDir);
  }, 120_000);

  afterAll(async () => {
    await rm(outDir, { recursive: true, force: true });
  });

  // ── The tree the prohibitions are asserted over (AC1) ──────────────────────────────────────────────────────

  describe('the artifact being scanned', () => {
    it('was built from an environment carrying no VITE_ variable (Kimi 11.5)', () => {
      // Pins the setup rather than the artifact: the scrubbing loop is what keeps this file judging the
      // repository instead of whichever shell ran it.
      expect(Object.keys(buildEnv).filter((key) => key.startsWith('VITE_'))).toEqual([]);
      expect(buildEnv.NODE_ENV).toBeUndefined();
    });

    it('is the whole emitted tree, discovered rather than assumed', () => {
      expect(scan.files.length).toBeGreaterThan(0);
      expect(scan.files).toContain('index.html');
      expect(scan.files.filter((file) => /^assets\/.+\.js$/.test(file))).toHaveLength(1);
      // The worker is found by shape, not by name, so a renamed or hashed filename is still scanned (D-5).
      expect(scan.files.filter((file) => /^serviceWorker(\.\w+)?\.js$/.test(file))).toHaveLength(1);
    });

    it('is a production build, not a development one carrying dev-only code', async () => {
      // The property that makes every assertion below meaningful. A development bundle is a different artifact
      // with a different surface: it keeps React's warning machinery, and it would keep anything else the build
      // strips. Asserted on the artifact, so a change of build invocation cannot quietly swap what is scanned.
      // Every emitted JS file, not only the app chunk: the worker is built by a second vite-plugin-pwa pipeline
      // and could be development-mode independently of it.
      const scripts = scan.files.filter((file) => file.endsWith('.js'));
      expect(scripts.length).toBeGreaterThanOrEqual(2);
      for (const file of scripts) {
        const source = await readFile(join(outDir, file), 'utf8');
        expect(source, file).not.toMatch(/react\.dev\/(link|warnings)/);
        expect(source, file).not.toContain('process.env.NODE_ENV');
      }
    });

    it('includes the files that sit outside assets/, which a JS glob would skip', () => {
      const outsideAssets = scan.files.filter((file) => !file.startsWith('assets/'));
      expect(outsideAssets).toEqual(['index.html', 'serviceWorker.js']);
    });
  });

  // ── AC7 · the negative control, through the same scanner ───────────────────────────────────────────────────

  describe('the scanner reports a leak when there is one (AC7)', () => {
    let controlScan: BundleScan;
    let controlDir: string;

    beforeAll(async () => {
      controlDir = await mkdtemp(join(tmpdir(), 'checky-bundle-control-'));
      await mkdir(join(controlDir, 'assets'), { recursive: true });
      await writeFile(
        join(controlDir, 'assets/leaky.js'),
        [
          'const a = import.meta.env.VITE_NOT_ALLOWLISTED;',
          'const b = process.env.POSTGRES_PASSWORD;',
          'const c = "checky-local-only";',
          'const d = "-----BEGIN RSA PRIVATE KEY-----";',
          'const e = "client_secret=hunter2";',
          'const f = "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.not-a-real-signature";',
          'const g = "AKIAIOSFODNN7EXAMPLE";',
          'const h = "http://auth:8080/oauth2/token";',
          // The S1 bypass: a secret hung off an allowlisted URL. Before the pattern consumed query characters
          // this scanned as plain "https://bit.ly/wb-precache" and passed set equality.
          'const i = "https://bit.ly/wb-precache?key=SUPERSECRET";',
        ].join('\n'),
      );
      // A secret inside a sourcemap body, not just the file's existence (Kimi 11.4).
      await writeFile(
        join(controlDir, 'assets/leaky.js.map'),
        JSON.stringify({ version: 3, sourcesContent: ['const k = "AKIAIOSFODNN7EXAMPLE";'] }),
      );
      // A binary asset carrying an ASCII secret between non-UTF-8 bytes (Kimi 11.1). It proves the scanner reads
      // binary files at all rather than skipping or failing on them - not that the latin1 decode rescues the
      // needle, which the comment in scanBundle corrects.
      await writeFile(
        join(controlDir, 'assets/font.woff2'),
        Buffer.concat([
          Buffer.from([0x77, 0x4f, 0x46, 0x32, 0xff, 0xfe, 0x80, 0x81]),
          Buffer.from('checky-local-only', 'ascii'),
          Buffer.from([0xff, 0xc0, 0x00, 0x90]),
        ]),
      );
      controlScan = await scanBundle(controlDir);
    });

    afterAll(async () => {
      await rm(controlDir, { recursive: true, force: true });
    });

    it('reports an environment key outside the allowlist', () => {
      expect(controlScan.envKeys).toContain('VITE_NOT_ALLOWLISTED');
      expect(controlScan.envKeys.filter((key) => !(EXPECTED_ALLOWLIST as readonly string[]).includes(key))).not.toEqual([]);
    });

    it('reports a process.env key', () => {
      expect(controlScan.envKeys).toContain('POSTGRES_PASSWORD');
    });

    it.each([
      'private key block',
      'client_secret',
      'bearer token',
      'JWT',
      'AWS access key id',
      'a derived real value (by its setting, not its value)',
    ])('reports %s', (hit) => {
      const expected = hit.startsWith('a derived real value') ? realHit(PLANTED_REAL) : hit;
      expect(controlScan.secrets.map((secret) => secret.hit)).toContain(expected);
    });

    it('reports an absolute URL naming one of this platform\'s services', () => {
      expect(controlScan.absoluteUrls).toContain('http://auth:8080/oauth2/token');
      expect(controlScan.absoluteUrls.filter((url) => !(KNOWN_ABSOLUTE_URLS as readonly string[]).includes(url))).not.toEqual([]);
    });

    it('reports a URL naming a platform service, by bare host and by label', () => {
      // The platform-host rule over the real bundle can only ever pass - no such URL is there. Here it is given
      // URLs that do violate it, so the rule itself is known to work (the bare form is in the control file; the
      // labelled form is checked against the same expression).
      const names = (url: string) =>
        PLATFORM_HOSTS.some((host) => new RegExp(`//(?:[^/]*\\.)?${host}(?:[.:/]|$)`).test(url));
      expect(controlScan.absoluteUrls.filter(names)).toEqual(['http://auth:8080/oauth2/token']);
      expect(names('https://auth.checky.example/oauth2/token')).toBe(true);
      expect(names('https://bit.ly/wb-precache')).toBe(false);
    });

    it('reports a secret appended to an allowlisted URL (S1)', () => {
      expect(controlScan.absoluteUrls).toContain('https://bit.ly/wb-precache?key=SUPERSECRET');
      expect(controlScan.absoluteUrls).not.toContain('https://bit.ly/wb-precache');
      // And it is rejected by the real assertion's instrument, not merely present in the record.
      expect(
        controlScan.absoluteUrls.filter((url) => !(KNOWN_ABSOLUTE_URLS as readonly string[]).includes(url)),
      ).toContain('https://bit.ly/wb-precache?key=SUPERSECRET');
    });

    it('reports a sourcemap, and a secret inside its body (Kimi 11.4)', () => {
      expect(controlScan.sourcemaps).toEqual(['assets/leaky.js.map']);
      expect(controlScan.secrets).toContainEqual({ file: 'assets/leaky.js.map', hit: 'AWS access key id' });
    });

    it('reports a secret inside a binary asset (Kimi 11.1)', () => {
      expect(controlScan.secrets).toContainEqual({
        file: 'assets/font.woff2',
        hit: realHit(PLANTED_REAL),
      });
    });

    it('refuses an empty tree instead of passing every prohibition vacuously', async () => {
      const empty = await mkdtemp(join(tmpdir(), 'checky-bundle-empty-'));
      try {
        await expect(scanBundle(empty)).rejects.toThrow('nothing to scan');
      } finally {
        await rm(empty, { recursive: true, force: true });
      }
    });
  });

  // ── AC7 · the positive control: Vite's inlining, and the scanner, on a project that does read a key ────────

  describe('a referenced key is baked in and reported (AC7, Kimi 8.1)', () => {
    let injectedScan: BundleScan;
    let projectDir: string;
    let injectedDir: string;

    beforeAll(async () => {
      // A throwaway Vite project, not this one. It reads an environment key, which no file in frontend/src may
      // do (T01), so the mechanism cannot be demonstrated against our own source without breaking that rule.
      projectDir = await mkdtemp(join(tmpdir(), 'checky-inline-project-'));
      injectedDir = join(projectDir, 'dist');
      await mkdir(join(projectDir, 'src'), { recursive: true });
      await writeFile(
        join(projectDir, 'index.html'),
        '<!doctype html><html><body><script type="module" src="/src/main.ts"></script></body></html>',
      );
      await writeFile(
        join(projectDir, 'src/main.ts'),
        'export const leaked = import.meta.env.VITE_INJECTED_SECRET;\nconsole.log(leaked);\n',
      );
      await writeFile(
        join(projectDir, 'vite.config.ts'),
        "import { defineConfig } from 'vite';\nexport default defineConfig({ envPrefix: ['VITE_'] });\n",
      );
      await run(join(frontendDir, 'node_modules/.bin/vite'), ['build', '--outDir', injectedDir, '--emptyOutDir'], {
        cwd: projectDir,
        env: { ...buildEnv, VITE_INJECTED_SECRET: 'checky-local-only' },
      });
      injectedScan = await scanBundle(injectedDir);
    }, 120_000);

    afterAll(async () => {
      await rm(projectDir, { recursive: true, force: true });
    });

    it('inlines the key\'s VALUE, not its name - which is what makes the real-value scan necessary', () => {
      // The correction that produced this case. A host variable is NOT dumped into a bundle wholesale: Vite
      // substitutes `import.meta.env.X` where source reads it, and the artifact then holds the *value* with no
      // trace of the key name. So a key-name scan alone cannot see this leak at all.
      expect(injectedScan.envKeys).toEqual([]);
      expect(injectedScan.secrets.map((secret) => secret.hit)).toContain(
        realHit(PLANTED_REAL),
      );
    });

    it('is caught by the real-value half of the scanner', () => {
      expect(injectedScan.secrets).not.toEqual([]);
      // And the real bundle has neither the key nor the value.
      expect(scan.envKeys).toEqual([]);
      expect(scan.secrets).toEqual([]);
    });
  });

  // ── AC1, AC7 · environment keys, default-deny ──────────────────────────────────────────────────────────────

  describe('environment keys (AC1, AC7)', () => {
    it('contains no key outside the §4c allowlist', async () => {
      const allowed = await allowlistFromSpec();
      expect(scan.envKeys.filter((key) => !allowed.includes(key))).toEqual([]);
    });

    it('contains no environment key at all today, which is stricter than R58 requires', () => {
      // Recorded separately so the present state is visible without being mistaken for the rule: the SPA derives
      // its OIDC configuration at runtime, so none of the four allowlisted keys is baked in. See OQ-1 - the
      // allowlist is a ceiling, not a plan, and T01 forbids reading one in source at all.
      expect(scan.envKeys).toEqual([]);
    });

    it('contains no surviving import.meta.env access (AC11)', async () => {
      for (const file of scan.files) {
        const source = await readFile(join(outDir, file), 'utf8');
        expect(source, file).not.toContain('import.meta' + '.env.');
      }
    });
  });

  // ── AC6 · the allowlist is the spec's ──────────────────────────────────────────────────────────────────────

  describe('the allowlist tracks design.md §4c (AC6)', () => {
    it('is exactly the four public keys', async () => {
      expect(await allowlistFromSpec()).toEqual([...EXPECTED_ALLOWLIST]);
    });

    it('is a set equality, so adding or removing a key in the spec fails here', async () => {
      const allowed = await allowlistFromSpec();
      expect(allowed).toHaveLength(4);
      for (const key of allowed) expect(key).toMatch(/^VITE_[A-Z0-9_]+$/);
    });

    it('reads the whole section, including a list with blank lines (Kimi 11.3)', () => {
      // Why the parser reads to the next heading rather than the first blank line. A reflow into bullets would
      // otherwise cut the section short - which fails closed, but is still the wrong parse.
      const reflowed = [
        '## 4c. Something',
        '',
        '**Environment keys**:',
        '',
        '- `VITE_OIDC_ISSUER`',
        '',
        '- `VITE_OIDC_CLIENT_ID`',
        '',
        '- `VITE_OIDC_REDIRECT_URI`',
        '',
        '- `VITE_API_BASE_PATH`',
        '',
        '## 5. Next section',
        '',
        '- `VITE_NOT_IN_THE_SECTION`',
      ].join('\n');
      expect(allowlistFromSpecText(reflowed)).toEqual([...EXPECTED_ALLOWLIST]);
    });

    it('returns nothing if the section disappears, so the equality case fails closed', () => {
      expect(allowlistFromSpecText('# Some other document\n\n`VITE_OIDC_ISSUER`\n'.replace('Some', 'Some'))).toEqual(
        [],
      );
    });
  });

  // ── AC2, AC5 · secrets ─────────────────────────────────────────────────────────────────────────────────────

  describe('secrets (AC2, AC5)', () => {
    it('contains no secret-shaped value and no real platform value', () => {
      expect(scan.secrets).toEqual([]);
    });
  });

  describe('the real values are derived from the repository, not recited (T137)', () => {
    it('finds at least 15 of them, so an empty or shrunken derivation fails closed', () => {
      // 20 today. The floor leaves room to delete a dev setting without failing a gate nothing leaked through; the
      // named locations in the next case are what catch a derivation that lost a shape (07 §1, rows 3-9).
      expect(derived.length).toBeGreaterThanOrEqual(15);
    });

    it('finds the ones T13 recited, the client secret, the database passwords and the chain keys', () => {
      const where = derived.flatMap(({ foundAt }) => foundAt);
      expect(REAL_PLATFORM_VALUES.some(({ value }) => value === PLANTED_REAL)).toBe(true);
      for (const expected of [
        'POSTGRES_PASSWORD at infra/local/compose.yaml:29',
        'themistra.payment.crypto.auth.client-secret at services/payment/src/main/resources/application.properties:',
        'spring.datasource.password at services/crypto/src/main/resources/application.properties:',
        'password at frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts:',
        '64-hex at infra/local/',
      ]) expect(where.some((at) => at.startsWith(expected)), expected).toBe(true);
    });

    it('excludes a public value only by name, and only one that is still derived (AC3)', () => {
      for (const { value, reason } of KNOWN_PUBLIC_VALUES) {
        expect(derived.some((real) => real.value === value), `${value} is still derived: ${reason}`).toBe(true);
        expect(REAL_PLATFORM_VALUES.some((real) => real.value === value)).toBe(false);
      }
    });

    it('reads no file under infra/deploy/', () => {
      expect(derived.flatMap(({ foundAt }) => foundAt).filter((at) => / at infra\/deploy\//.test(at))).toEqual([]);
      expect(REAL_VALUE_ROOTS.filter((root) => root.startsWith('infra/deploy'))).toEqual([]);
    });

    it('CONTROL: a planted tree yields each shape, and a reference without a default yields nothing', () => {
      const key = 'a'.repeat(63) + 'b';
      const values = deriveRealValues([
        { path: 'compose.yaml', text: '  NEW_SERVICE_SECRET: brand-new-value\n  OTHER: not-a-secret-at-all' },
        { path: 'app.properties', text: 'x.client-secret=${X_SECRET:the-default}\ny.password=${Y_PASSWORD}' },
        { path: 'run.e2e.ts', text: `const who = { email: 'a@b.c', password: 'Quoted-Inline-1234' };` },
        { path: 'deploy.sh', text: `KEY=0x${key}\nSHORT_TOKEN=abc` },
      ]);
      expect(values).toEqual([
        { value: key, foundAt: ['64-hex at deploy.sh:1'] },
        { value: 'brand-new-value', foundAt: ['NEW_SERVICE_SECRET at compose.yaml:1'] },
        { value: 'Quoted-Inline-1234', foundAt: ['password at run.e2e.ts:1'] },
        { value: 'the-default', foundAt: ['x.client-secret at app.properties:1'] },
      ]);
    });

    it('CONTROL: the scanner looks for every derived value, each reported once by its setting', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'checky-real-values-'));
      try {
        await writeFile(join(dir, 'all.js'), REAL_PLATFORM_VALUES.map(({ value }) => `"${value}"`).join(';'));
        const hits = (await scanBundle(dir)).secrets.filter(({ hit }) => hit.startsWith('the real value of '));
        expect(REAL_PLATFORM_VALUES.length).toBe(derived.length - KNOWN_PUBLIC_VALUES.length);
        expect(hits.map(({ hit }) => hit).sort()).toEqual(REAL_PLATFORM_VALUES.map(({ value }) => realHit(value)).sort());
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });

    it('CONTROL: a hit names the setting and never prints the value', async () => {
      // Through scanBundle, not realHit: the report the scanner itself makes is what would be shown (Phase 7, row 10).
      const dir = await mkdtemp(join(tmpdir(), 'checky-real-hit-'));
      try {
        await writeFile(join(dir, 'leak.js'), `const p = "${PLANTED_REAL}";`);
        const hits = (await scanBundle(dir)).secrets.map(({ hit }) => hit);
        expect(hits).toHaveLength(1);
        expect(hits[0]).toContain('POSTGRES_PASSWORD at infra/local/compose.yaml:29');
        expect(hits[0]).not.toContain(PLANTED_REAL);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });

  it('AC6 records T137 in tasks.md', async () => {
    const tasks = await readFile(join(repoRoot, 'spec/frontend/tasks.md'), 'utf8');
    expect(tasks).toMatch(/137\. \*\*Bundle gate\.\*\*[^\n]*Verifies `bundleContainsNoSecretEnvKeys`/);
  });

  // ── AC3, AC4 · the mechanisms by which a value could be inlined ────────────────────────────────────────────

  describe('the inlining mechanisms are closed (AC3, AC4)', () => {
    it('pins envPrefix to VITE_, so nothing else on the build machine can be baked in', async () => {
      const config = await readFile(join(frontendDir, 'vite.config.ts'), 'utf8');
      expect(config).toContain("envPrefix: ['VITE_']");
      // The catastrophic one-word edits: an empty prefix inlines every variable the build machine holds.
      expect(config).not.toMatch(/envPrefix:\s*\[?\s*''/);
      expect(config).not.toMatch(/envPrefix:\s*\[\s*\]/);
    });

    it('declares no define block, which would inline arbitrary values', async () => {
      const config = await readFile(join(frontendDir, 'vite.config.ts'), 'utf8');
      expect(config).not.toMatch(/^\s*define:/m);
    });

    it('has no .env file for Vite to load', async () => {
      expect(await findEnvFiles(frontendDir)).toEqual([]);
    });

    it('would find one if there were - the detector, not the invariant (Kimi 11.2)', async () => {
      // AC4 has no mutant: creating a real .env would commit the thing being prohibited. So the detector is
      // exercised against a temp directory instead, and the real case above calls the same function.
      const dir = await mkdtemp(join(tmpdir(), 'checky-envfiles-'));
      try {
        await writeFile(join(dir, '.env'), 'VITE_X=1\n');
        await writeFile(join(dir, '.env.local'), 'VITE_Y=2\n');
        await writeFile(join(dir, 'vite.config.ts'), '');
        expect(await findEnvFiles(dir)).toEqual(['.env', '.env.local']);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });

    it('emits no sourcemap, which would carry original source text (AC10)', () => {
      expect(scan.sourcemaps).toEqual([]);
    });
  });

  // ── AC8 · absolute URLs, by set equality ───────────────────────────────────────────────────────────────────

  describe('absolute URLs (AC8)', () => {
    it('contains exactly the enumerated vendor URLs and no others', () => {
      expect(scan.absoluteUrls).toEqual([...KNOWN_ABSOLUTE_URLS]);
    });

    it('names no service of this platform, as a bare host or a labelled one', () => {
      // Previously `//auth[:/]` only, which flagged http://auth:8080 but not https://auth.checky.example. The
      // service name is now matched as a host label anywhere in the authority. Set equality above is still the
      // real guard - this case exists to say *why* a URL would be rejected.
      for (const url of scan.absoluteUrls) {
        for (const host of PLATFORM_HOSTS) {
          expect(url, `${url} names ${host}`).not.toMatch(new RegExp(`//(?:[^/]*\\.)?${host}(?:[.:/]|$)`));
        }
      }
    });

    it('carries no query string or fragment on any emitted URL', () => {
      // None does today. One appearing is worth a human look, and it is the shape that used to be invisible.
      for (const url of scan.absoluteUrls) {
        expect(url, url).not.toMatch(/[?#]/);
      }
    });

    it('keeps the allowlist commented, which is a smell check and not a proof', async () => {
      // Honest about its reach: it counts comment lines in the KNOWN_ABSOLUTE_URLS block, so it would not notice
      // a new entry tucked under an existing comment. Review is what enforces one reason per entry; this only
      // fails if the reasons are deleted wholesale.
      const self = await readFile(expect.getState().testPath as string, 'utf8');
      const block = self.slice(
        self.indexOf('const KNOWN_ABSOLUTE_URLS'),
        self.indexOf('] as const;', self.indexOf('const KNOWN_ABSOLUTE_URLS')),
      );
      expect(block.split('\n').filter((line) => line.trim().startsWith('//')).length).toBeGreaterThanOrEqual(3);
      expect(relative(repoRoot, expect.getState().testPath as string)).toBe(
        'frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts',
      );
    });
  });
});
