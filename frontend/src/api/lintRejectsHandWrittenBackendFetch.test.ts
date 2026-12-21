/// <reference types="node" />
import { execFile } from 'node:child_process';
import { access, copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);

// This file is frontend/src/api/<name>. Vitest's own test path is used because jsdom gives
// import.meta.url a non-file URL.
const frontendDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const configPath = join(frontendDir, '.oxlintrc.json');
const oxlintBin = join(frontendDir, 'node_modules/.bin/oxlint');
const L6_MESSAGE = 'Call the backend through @themistra/api-client (L6).';
const WINDOW_OBJECTS = ['window', 'globalThis', 'self', 'top', 'parent', 'opener', 'frames'];

type Rule = 'no-restricted-globals' | 'no-restricted-properties';

/** Every hand-written way to reach the backend that the L6 rule must report (AC1). */
const BANNED: ReadonlyArray<{ form: string; source: string; rule: Rule }> = [
  { form: 'bare fetch()', source: 'fetch("/accounts/me");', rule: 'no-restricted-globals' },
  { form: 'const f = fetch', source: 'const f = fetch; f("/accounts/me");', rule: 'no-restricted-globals' },
  { form: 'new XMLHttpRequest()', source: 'new XMLHttpRequest();', rule: 'no-restricted-globals' },
  ...WINDOW_OBJECTS.map((object) => ({
    form: `${object}.fetch`,
    source: `${object}.fetch("/accounts/me");`,
    rule: 'no-restricted-properties' as const,
  })),
  { form: "window['fetch']", source: 'window["fetch"]("/accounts/me");', rule: 'no-restricted-properties' },
  { form: "globalThis['fetch']", source: 'globalThis["fetch"]("/accounts/me");', rule: 'no-restricted-properties' },
  { form: "self['fetch']", source: 'self["fetch"]("/accounts/me");', rule: 'no-restricted-properties' },
  { form: 'window.fetch.bind', source: 'window.fetch.bind(window);', rule: 'no-restricted-properties' },
  { form: 'window.fetch.call', source: 'window.fetch.call(window, "/accounts/me");', rule: 'no-restricted-properties' },
  { form: 'const { fetch } = window', source: 'const { fetch } = window; fetch("/x");', rule: 'no-restricted-properties' },
  { form: 'window.XMLHttpRequest', source: 'new window.XMLHttpRequest();', rule: 'no-restricted-properties' },
  { form: 'self.XMLHttpRequest', source: 'new self.XMLHttpRequest();', rule: 'no-restricted-properties' },
  { form: "window['XMLHttpRequest']", source: 'new window["XMLHttpRequest"]();', rule: 'no-restricted-properties' },
  { form: "self['XMLHttpRequest']", source: 'new self["XMLHttpRequest"]();', rule: 'no-restricted-properties' },
  {
    form: "globalThis['XMLHttpRequest']",
    source: 'new globalThis["XMLHttpRequest"]();',
    rule: 'no-restricted-properties',
  },
];

/** Code that names `fetch` without hand-writing a backend call (AC3). */
const ALLOWED: ReadonlyArray<{ form: string; source: string }> = [
  { form: 'a parameter named fetch', source: 'export function h(fetch: (u: string) => void) { fetch("/x"); }' },
  { form: 'a local const fetch', source: 'const fetch = (u: string) => u; fetch("/x");' },
  {
    form: 'the generated client',
    source: 'import { createAuthClient } from "@themistra/api-client";\nvoid createAuthClient().GET("/accounts/me");',
  },
  {
    form: 'the generated OIDC client',
    source:
      'import { createOidcClient } from "@themistra/api-client";\nvoid createOidcClient().POST("/oauth2/token");',
  },
  { form: "vi.spyOn(globalThis, 'fetch')", source: 'import { vi } from "vitest";\nvi.spyOn(globalThis, "fetch");' },
  // A type position makes no request; oxlint 1.87.0 doesn't report it, and test mocks may need it.
  { form: 'XMLHttpRequest as a type only', source: 'export const echo = (xhr: XMLHttpRequest) => xhr;' },
];

let fixtureDir: string;

/** Runs oxlint and returns its exit code and output; a non-zero exit is a result, not an error. */
async function lint(args: string[], cwd = frontendDir): Promise<{ code: number; output: string }> {
  try {
    const { stdout, stderr } = await run(oxlintBin, args, { cwd });
    return { code: 0, output: stdout + stderr };
  } catch (error) {
    const failed = error as { code?: unknown; stdout?: string; stderr?: string };
    if (typeof failed.code !== 'number') throw error;
    return { code: failed.code, output: `${failed.stdout ?? ''}${failed.stderr ?? ''}` };
  }
}

/** Lints one fixture file with the real config and the lint script's flags. */
async function lintSource(name: string, source: string) {
  const file = join(fixtureDir, `${name.replace(/[^A-Za-z0-9]+/g, '_')}.ts`);
  await writeFile(file, `${source}\n`);
  return lint(['--no-ignore', '-c', configPath, file]);
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

type RuleEntry = ['error' | 'warn' | 'off', ...Array<Record<string, string>>];
type OxlintConfig = {
  rules: Record<string, RuleEntry>;
  overrides?: Array<{ files: string[]; rules: Record<string, RuleEntry> }>;
};

beforeAll(async () => {
  fixtureDir = await mkdtemp(join(tmpdir(), 'lint-l6-'));
});

afterAll(async () => {
  await rm(fixtureDir, { recursive: true, force: true });
});

describe('lintRejectsHandWrittenBackendFetch', () => {
  it.each(BANNED)('reports $form with $rule and the L6 message (AC1)', async ({ form, source, rule }) => {
    const { code, output } = await lintSource(`banned ${form}`, source);
    expect(code, output).toBe(1);
    expect(output).toContain(`eslint(${rule})`);
    expect(output).toContain(L6_MESSAGE);
  }, 30_000);

  it.each(ALLOWED)('allows $form (AC3)', async ({ form, source }) => {
    const { code, output } = await lintSource(`allowed ${form}`, source);
    expect(code, output).toBe(0);
  }, 30_000);

  it('passes today\'s frontend/src through the lint script with no diagnostic at all (AC4)', async () => {
    const { code, output } = await lint(['--no-ignore', '-c', '.oxlintrc.json', 'src']);
    expect(code, output).toBe(0);
    // ASSERT THE ABSENCE OF OUTPUT, NOT THE PRESENCE OF A SUMMARY. This case used to read
    // `toContain('Found 0 warnings and 0 errors')` and `toContain('with 2 rules')`. oxlint 1.87.0
    // prints NEITHER - measured directly, it emits no summary line on any run, clean or failing -
    // so both assertions asserted chatter the tool had stopped producing and the case could never
    // pass. It had been failing on that alone, which is why the L6 gate looked dead when it was not:
    // the rule itself still fires, and the `BANNED` table above is what proves it.
    //
    // Empty output is the stronger claim anyway. `code === 0` alone would pass with WARNINGS
    // printed, because oxlint exits 0 for them; this says nothing was reported at any severity.
    // `lint()` concatenates stdout and stderr, so a diagnostic on either stream fails this.
    //
    // It is deliberately brittle against the tool: if a future oxlint restores a summary line this
    // breaks immediately and loudly, which is exactly the signal the old assertion failed to give
    // when the summary was REMOVED. A pinned version (AC2 asserts `1.87.0`) is what makes that safe.
    expect(output.trim(), 'oxlint reported something against today\'s src').toBe('');
    // THE "only the two L6 rules" HALF OF THE OLD NAME LIVES IN AC5, and lives there better: that
    // case reads `.oxlintrc.json` and asserts the enabled rules BY NAME - `no-restricted-globals`
    // and `no-restricted-properties` - where `with 2 rules` only ever asserted a count, which two
    // entirely different rules would have satisfied. Restating it here would duplicate the claim
    // without strengthening it; this name no longer makes it.
  }, 30_000);

  it('runs lint first in build, with no ignore files honoured (AC2)', async () => {
    const pkg = await readJson<{ scripts: Record<string, string>; devDependencies: Record<string, string> }>(
      join(frontendDir, 'package.json'),
    );
    expect(pkg.scripts.lint).toBe('oxlint --no-ignore -c .oxlintrc.json src');
    expect(pkg.scripts.build).toBe('pnpm run lint && tsc --noEmit && vite build');
    expect(pkg.devDependencies.oxlint).toBe('1.87.0');

    // The binary that actually runs is the pinned one, not a stale or global install.
    const { stdout } = await run(oxlintBin, ['--version']);
    expect(stdout.trim()).toBe('Version: 1.87.0');
  });

  it('stops build at lint, so tsc and Vite never run on a violation (AC2, end to end)', async () => {
    // A copy of frontend/ with its real scripts, config and sources. Dependencies are dropped from the copy's
    // manifest so pnpm doesn't try to install them; node_modules is linked from the real package.
    const project = join(fixtureDir, 'build-project');
    await mkdir(project);
    for (const file of ['.oxlintrc.json', 'index.html', 'tsconfig.json', 'vite.config.ts']) {
      await copyFile(join(frontendDir, file), join(project, file));
    }
    const pkg = await readJson<Record<string, unknown>>(join(frontendDir, 'package.json'));
    delete pkg.dependencies;
    delete pkg.devDependencies;
    await writeFile(join(project, 'package.json'), JSON.stringify(pkg));
    await symlink(join(frontendDir, 'node_modules'), join(project, 'node_modules'), 'dir');
    await cp(join(frontendDir, 'src'), join(project, 'src'), { recursive: true });

    const build = async () => {
      try {
        const { stdout, stderr } = await run('pnpm', ['run', 'build'], { cwd: project });
        return { code: 0, output: stdout + stderr };
      } catch (error) {
        const failed = error as { code?: unknown; stdout?: string; stderr?: string };
        if (typeof failed.code !== 'number') throw error;
        return { code: failed.code, output: `${failed.stdout ?? ''}${failed.stderr ?? ''}` };
      }
    };
    const distExists = () => access(join(project, 'dist')).then(() => true, () => false);

    // Control: the same copy, with today's clean sources, runs all three steps.
    const clean = await build();
    expect(clean.code, clean.output).toBe(0);
    expect(await distExists()).toBe(true);
    await rm(join(project, 'dist'), { recursive: true, force: true });

    // One violation, which is also a type error, so tsc would report it if it ran.
    await writeFile(
      join(project, 'src/handWritten.ts'),
      'export const call = () => fetch("/accounts/me");\nexport const wrong: number = "not a number";\n',
    );
    const violating = await build();
    expect(violating.code, violating.output).not.toBe(0);
    expect(violating.output).toContain('eslint(no-restricted-globals)');
    expect(violating.output).not.toMatch(/error TS\d+/);
    expect(violating.output).not.toContain('built in');
    expect(await distExists()).toBe(false);
  }, 120_000);

  it('keeps a violation listed in .eslintignore failing under the lint script', async () => {
    const pkg = await readJson<{ scripts: Record<string, string> }>(join(frontendDir, 'package.json'));
    const [bin, ...args] = pkg.scripts.lint!.split(' ');
    expect(bin).toBe('oxlint');

    const project = join(fixtureDir, 'ignored-project');
    await mkdir(join(project, 'src'), { recursive: true });
    await copyFile(configPath, join(project, '.oxlintrc.json'));
    await writeFile(join(project, 'src/hidden.ts'), 'fetch("/accounts/me");\n');
    await writeFile(join(project, '.eslintignore'), 'src/hidden.ts\n');

    const { code, output } = await lint(args, project);
    expect(code, output).toBe(1);
    expect(output).toContain('src/hidden.ts');
  }, 30_000);

  it('bans exactly the four transports, on the seven window objects, with exactly the one stream override (AC5, T123 D3)', async () => {
    /*
     * GROWN BY TASK 57, and this pin failing was the plan rather than a surprise. T57 owns R17's second
     * clause - the SPA performs no client-side breach lookup - and `fetch`/`XMLHttpRequest` were never the
     * whole surface. T36 had already written down what the gap was, at
     * `signOutClearsMemoryAndEndsSasSession.test.tsx:1710`: "AC11 already forbids `fetch` and
     * `XMLHttpRequest`, which is what makes the gap specific: `new Image().src` ... and
     * `navigator.sendBeacon` are both requests that neither of those bans covers."
     *
     * `EventSource` and `WebSocket` join as GLOBALS and as window properties. `sendBeacon` joins as a
     * property of `navigator` ONLY, because it is not a global - and the blanket `<window object>.navigator`
     * ban its first version used was WRONG IN BOTH DIRECTIONS: it forbade `globalThis.navigator`, which
     * `pwa/registerServiceWorker.ts:83` needs for `navigator.serviceWorker`. oxlint caught that, not
     * reasoning about it. `new Image()` and `new Audio()` are deliberately NOT banned here: a blanket ban
     * on them would be false, since both are ordinary UI, so T57's tree-wide source scan owns those.
     *
     * The messages now differ by rule, so the single-message assertion below became a per-entry one.
     */
    const config = await readJson<OxlintConfig>(configPath);
    /*
     * CHANGED BY TASK 123, DELIBERATELY, AND NOT LOOSENED (D3). This line said `not.toHaveProperty('overrides')`.
     * The notification stream is L6's one named exception (R59, O7 a): `EventSource` cannot set an `Authorization`
     * header, so `notificationStream.ts` reads it with `fetch`. The override is pinned EXACTLY: one entry, that one
     * file, `no-restricted-globals` alone, and its list is the other three transports - `fetch` is the only thing
     * lifted, and only there. `no-restricted-properties` is untouched there, so `window.fetch` stays banned even in
     * that file. A second override, a glob, or a fourth lifted name fails this.
     */
    expect(config.overrides).toHaveLength(1);
    const [override] = config.overrides!;
    expect(override!.files).toEqual(['src/features/notifications/notificationStream.ts']);
    expect(Object.keys(override!.rules)).toEqual(['no-restricted-globals']);
    const [overrideLevel, ...overrideGlobals] = override!.rules['no-restricted-globals']!;
    expect(overrideLevel).toBe('error');
    expect(overrideGlobals.map((entry) => entry.name).sort()).toEqual(['EventSource', 'WebSocket', 'XMLHttpRequest']);
    expect(Object.keys(config.rules).sort()).toEqual(['no-restricted-globals', 'no-restricted-properties']);

    const [globalsLevel, ...globals] = config.rules['no-restricted-globals']!;
    expect(globalsLevel).toBe('error');
    expect(globals.map((entry) => entry.name).sort())
      .toEqual(['EventSource', 'WebSocket', 'XMLHttpRequest', 'fetch']);

    const [propertiesLevel, ...properties] = config.rules['no-restricted-properties']!;
    expect(propertiesLevel).toBe('error');
    const pairs = properties.map((entry) => `${entry.object}.${entry.property}`).sort();
    const expected = [
      ...WINDOW_OBJECTS.flatMap((object) => ['fetch', 'XMLHttpRequest', 'EventSource', 'WebSocket']
        .map((transport) => `${object}.${transport}`)),
      // The one entry that is NOT on a window object, and the reason is the point: `sendBeacon` is reached
      // through `navigator`, so banning it on `window` would ban nothing that exists.
      'navigator.sendBeacon',
    ].sort();
    expect(pairs).toEqual(expected);

    // Every entry still carries a reason, and the EventSource ban names the task that may lift it: L6's
    // single permitted exception is the notification stream (R59), so whoever builds it must do so
    // deliberately rather than find an unexplained ban in the way.
    for (const entry of [...globals, ...properties]) {
      expect(entry.message, 'a ban with no message tells the next reader nothing').toMatch(/\S/);
    }
    const eventSource = globals.find((entry) => entry.name === 'EventSource');
    expect(eventSource?.message, 'the EventSource ban does not name R59, so it reads as an oversight')
      .toContain('R59');
    expect(globals.find((entry) => entry.name === 'fetch')?.message).toBe(L6_MESSAGE);
  });

  it('finds no inline directive in frontend/src that could silence the rule', async () => {
    // Built from parts so this file doesn't match its own scan.
    const directive = new RegExp('(?:oxlint|eslint)' + '-disable');
    // Positive control: the pattern matches the directive forms that silence oxlint.
    for (const sample of [
      '// oxlint' + '-disable-next-line no-restricted-globals',
      '// eslint' + '-disable-next-line',
      '/* oxlint' + '-disable */',
      '/* eslint' + '-disable no-restricted-properties */',
    ]) {
      expect(directive.test(sample), sample).toBe(true);
    }
    const srcDir = join(frontendDir, 'src');
    const files = (await readdir(srcDir, { recursive: true })).filter((path) => /\.(?:ts|tsx)$/.test(path));
    expect(files.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of files) {
      if (directive.test(await readFile(join(srcDir, file), 'utf8'))) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
