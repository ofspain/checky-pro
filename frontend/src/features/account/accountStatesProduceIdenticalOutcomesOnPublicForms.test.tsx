import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBLEM_VALIDATION_ERROR } from '@themistra/api-client';
import {
  APP_BASENAME, appRoutes, PASSWORD_RESET_REQUEST_PATH, REGISTER_PATH, REGISTER_SENT_PATH,
  RESEND_VERIFICATION_PATH,
} from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T58 - R30 and L4: **the five account states produce one outcome on every public form.**
 *
 * **THE SPEC'S VERIFICATION NAME IS ALREADY TAKEN**, which is why this file is called something else.
 * `identityErrorsIndistinguishableAcrossAccountStates` is T29's suite - 46 cases, `src/auth/` - and
 * `package.md` §8 maps that one name to R30 for T29 AND T58. Recorded as a spec finding in
 * `artifacts/04-frozen-task-brief.md` §6; `spec/` is never edited from here.
 *
 * **T29 PROVED THE CALLBACK. L4 IS WHY THAT IS NOT ENOUGH**, and L4 is the decision T29 does not cite:
 * enumeration-safe UI *"on every public or self-service surface, without carve-out there"*. T29's
 * behavioural half is the OAuth arrival; its AC6-AC9 scans are already tree-wide and are **cited** here
 * rather than re-run (AC7, the T173 pattern). What was unmeasured is the three public forms.
 *
 * **THE THREE SURFACES ARE NOT UNIFORM FOR THE SAME REASON, AND THAT ASYMMETRY IS THIS SUITE'S SPINE.**
 * `reset/request` and `resend-verification` never look at the response - their handler is
 * `.then(() => setStatus('acknowledged'), ...)`, a zero-argument arrow - so they are uniform **by not
 * looking**, which AC1b pins because it is an accident one refactor away from ending. `register` reads the
 * response, because T56 made it render the server's rejection sentence, so it is uniform only in what it
 * does with what it sees.
 *
 * **WHICH MEANS AC1 CANNOT CLAIM THE SAME THING OF ALL THREE, AND AC9 IS WHERE THAT IS WRITTEN DOWN.**
 * Five hostile responses carrying five different sentences produce five different texts on `register` -
 * by design, under R17. The owner's decision (frozen brief §1) is that the **contract** is the trust
 * boundary: `auth.yaml` declares no state-distinguishing response (AC3), so a state-carrying `detail`
 * requires a misbehaving or compromised server, and a client-side word filter over server prose would have
 * to catch every synonym, casing and future translation while corrupting legitimate copy when it missed.
 *
 * So AC1 compares the **full** outcome on the two non-reading surfaces and the **non-text** observables on
 * `register`, and AC9 asserts the text difference exists on purpose. **Reversing that decision breaks AC9**,
 * which is the signal a later task needs - the alternative was leaving it as prose in an artifact.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const repoRoot = dirname(dirname(srcDir));

/** The five states the task statement names, as RESPONSE BODIES - not T29's OAuth callback params. */
type StateFixture = { readonly state: string; readonly status: number; readonly detail: string };

const ACCOUNT_STATES: readonly StateFixture[] = [
  { state: 'unknown', status: 400, detail: 'No account exists for that email address' },
  { state: 'missing', status: 400, detail: 'The account record is missing' },
  { state: 'locked', status: 400, detail: 'This account is locked after too many attempts' },
  { state: 'suspended', status: 400, detail: 'This account has been suspended' },
  { state: 'deleted', status: 400, detail: 'This account was deleted' },
];

/**
 * **OUT-OF-CONTRACT ON PURPOSE** (frozen brief, finding 3). `auth.yaml` declares no response that names an
 * account state - AC3 pins exactly that - so these five are what a MISBEHAVING SERVER OR PROXY might send,
 * never what the platform does. Labelling them keeps AC1's behavioural claim and AC3's contract claim
 * separable; conflating them would let a contract regression hide behind a passing render.
 */
const SURFACES = [
  {
    route: PASSWORD_RESET_REQUEST_PATH,
    endpoint: '/accounts/password-reset-request',
    readsResponse: false,
    outcome: (_fixture: StateFixture) => en.passwordResetRequest.acknowledgedHeading,
  },
  {
    route: RESEND_VERIFICATION_PATH,
    endpoint: '/accounts/resend-verification',
    readsResponse: false,
    outcome: (_fixture: StateFixture) => en.resend.acknowledgedHeading,
  },
  {
    route: REGISTER_PATH,
    endpoint: '/accounts',
    readsResponse: true,
    // register stays on the form and shows the server's sentence, so ITS outcome marker is the detail.
    outcome: (fixture: StateFixture) => fixture.detail,
  },
] as const;

const T29_SUITE = 'auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx';

/** Register's outcome marker, named once so AC1's register arm and AC9 cannot drift apart. */
const surfaceOutcomeFor = (fixture: StateFixture): string => fixture.detail;

type Outcome = { text: string; pathname: string; shape: string[]; styles: string[] };

let mounted: { root: Root; container: HTMLElement } | undefined;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

function installTransport(reply: () => Response): { sent: string[] } {
  const sent: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push(new URL(request.url).pathname);
    return reply();
  }));
  return { sent };
}

const problem = (fixture: StateFixture) => () => new Response(
  JSON.stringify({ type: PROBLEM_VALIDATION_ERROR, status: fixture.status, detail: fixture.detail }),
  { status: fixture.status, headers: { 'Content-Type': 'application/problem+json' } },
);

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

/** The four observables R30 names, as ONE comparable struct, so "identical" is a single equality. */
function outcomeOf(container: HTMLElement, pathname: string): Outcome {
  const shape: string[] = [];
  const styles: string[] = [];
  for (const node of [container, ...container.querySelectorAll('*')]) {
    shape.push(node.nodeName.toLowerCase());
    for (const attribute of ['class', 'style']) {
      const value = node.getAttribute(attribute);
      if (value !== null) styles.push(`${node.nodeName.toLowerCase()}[${attribute}=${value}]`);
    }
  }
  return { text: container.textContent ?? '', pathname, shape, styles };
}

async function drive(route: string, reply: () => Response): Promise<Outcome> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${route}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  installTransport(reply);
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  await settle();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  for (const field of container.querySelectorAll<HTMLInputElement>('input')) {
    await act(async () => {
      setter.call(field, field.type === 'password' ? 'a-password-nobody-chose' : 'someone@example.test');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  await act(async () => { container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
  await settle();
  return outcomeOf(container, router.state.location.pathname);
}

beforeEach(() => { installBrowserRequest(); });

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => { root.unmount(); });
    container.remove();
  }
  mounted = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('accountStatesProduceIdenticalOutcomesOnPublicForms', () => {
  /**
   * AC2 COMES FIRST, AND T29 RECORDED WHY. Everything below compares five outcomes and asserts they are
   * indistinguishable. **Five fixtures that were secretly one fixture would satisfy every one of those
   * assertions while proving nothing at all** - the objection Kimi's F2 raised against T29 representing
   * five states with a single response, and the dominant vacuity risk in any equivalence suite.
   */
  describe('AC2: the five fixtures are genuinely five', () => {
    it('names the five states the task statement names, in order', () => {
      expect(ACCOUNT_STATES).toHaveLength(5);
      expect(ACCOUNT_STATES.map((f) => f.state)).toEqual([
        'unknown',
        'missing',
        'locked',
        'suspended',
        'deleted',
      ]);
    });

    it('carries five DISTINCT sentences, so an equivalence over them means something', () => {
      expect(new Set(ACCOUNT_STATES.map((f) => f.detail)).size).toBe(5);
      // AND EACH NAMES ITS OWN STATE AND NO OTHER'S - T29's precedent. Five distinct sentences that all
      // said "locked" would be distinct and still useless for telling the states apart.
      for (const fixture of ACCOUNT_STATES) {
        const others = ACCOUNT_STATES.filter((f) => f.state !== fixture.state);
        expect(fixture.detail.toLowerCase(), `${fixture.state}'s sentence does not name its own state`)
          .toContain(fixture.state === 'unknown' ? 'no account exists' : fixture.state);
        for (const other of others) {
          if (other.state === 'unknown') continue;
          expect(fixture.detail.toLowerCase(),
            `${fixture.state}'s sentence also names ${other.state}`).not.toContain(other.state);
        }
      }
    });

    it('CONTROL: T58 enumerates the same five states as T29, so the two suites cannot drift', async () => {
      // THE CROSS-SUITE CONTROL (frozen brief, finding 14). T58's fixtures are response bodies and T29's
      // are OAuth params, so the shapes cannot be shared - but the STATES must not diverge, or one suite
      // would silently stop covering a state the other still claims.
      const t29 = await readFile(join(srcDir, T29_SUITE), 'utf8');
      const block = t29.slice(t29.indexOf('const ACCOUNT_STATES'), t29.indexOf('const ACCOUNT_STATES') + 2000);
      const states = [...block.matchAll(/state:\s*'([a-z]+)'/g)].map((m) => m[1]);
      expect(states.length, 'the extraction found nothing, so this control proves nothing')
        .toBeGreaterThan(4);
      expect(states.slice(0, 5)).toEqual(ACCOUNT_STATES.map((f) => f.state));
    });

    it('pins the three surfaces, so a dropped row cannot shrink the claim', () => {
      expect(SURFACES).toHaveLength(3);
      expect(SURFACES.map((s) => s.endpoint)).toEqual([
        '/accounts/password-reset-request',
        '/accounts/resend-verification',
        '/accounts',
      ]);
      expect(SURFACES.filter((s) => s.readsResponse)).toHaveLength(1);
    });
  });

  describe('AC1: one outcome for five states, on the surfaces that never read the response', () => {
    it.each(SURFACES.filter((s) => !s.readsResponse).map((s) => [s.route, s] as const))(
      '%s produces an IDENTICAL outcome for all five states', async (_route, surface) => {
        const outcomes: Outcome[] = [];
        for (const fixture of ACCOUNT_STATES) {
          outcomes.push(await drive(surface.route, problem(fixture)));
          if (mounted) {
            const { root, container } = mounted;
            await act(async () => { root.unmount(); });
            container.remove();
            mounted = undefined;
          }
        }
        expect(outcomes).toHaveLength(5);
        expect(new Set(outcomes.map((o) => JSON.stringify(o))).size,
          `${surface.route} renders differently for at least one account state (R30, L4)`).toBe(1);
        /*
         * **AND EVERY ONE OF THE FIVE REACHED THE OUTCOME**, which is a stronger guard than the
         * non-emptiness this case used to carry - and the canary is what exposed the difference.
         *
         * The first version asserted `text.length > 20` and `shape.length > 3`. TR-T58-11 never submits
         * the form, so all five states render an identical IDLE FORM - still well over 20 characters and
         * 3 nodes - and this case passed under the canary. Five identical nothings satisfy sameness
         * perfectly: the vacuity T29's AC4 sat on for 27 units, arriving here by another route.
         *
         * This is exactly the correction made to AC5 earlier in this same phase - *presence of text is not
         * presence of the outcome* - and I did not propagate it. A lesson learned on one instrument has to
         * be carried to every instrument that shares the shape.
         */
        for (const [index, fixture] of ACCOUNT_STATES.entries()) {
          expect(outcomes[index].text,
            `${surface.route} never reached its outcome for the ${fixture.state} state, so "identical" `
            + 'is a comparison between five things that did not happen')
            .toContain(surface.outcome(fixture));
        }
        expect(outcomes[0].shape.length).toBeGreaterThan(3);
      });

    it('both of those surfaces reached their ACKNOWLEDGEMENT, not an error', async () => {
      // THE POSITIVE HALF. Identical-and-non-empty would still pass if all five showed a failure line, so
      // the acknowledged copy is named: a 400 must be acknowledged exactly as a 200 is, because
      // openapi-fetch RESOLVES for every HTTP answer and these handlers ignore what it resolved with.
      for (const surface of SURFACES.filter((s) => !s.readsResponse)) {
        const arrival = await drive(surface.route, problem(ACCOUNT_STATES[3]));
        expect(arrival.text, `${surface.route} did not acknowledge a 400 the way it acknowledges a 200`)
          .toContain(surface.outcome(ACCOUNT_STATES[3]));
        if (mounted) {
          const { root, container } = mounted;
          await act(async () => { root.unmount(); });
          container.remove();
          mounted = undefined;
        }
      }
      expect((await drive(PASSWORD_RESET_REQUEST_PATH, problem(ACCOUNT_STATES[3]))).text)
        .not.toContain(en.passwordResetRequest.unsent);
    });

    it('register keeps its redirect target, DOM shape and styling identical across all five', async () => {
      /*
       * REGISTER IS THE ASYMMETRIC ONE, AND AC9 OWNS THE PART THIS CASE EXCLUDES. T56 made this screen
       * render the server's sentence, so five hostile sentences produce five different TEXTS - by design,
       * under R17, with the contract as the trust boundary (frozen brief §1). What must still be identical
       * is everything the visitor could use to tell the states apart WITHOUT reading the sentence: where
       * they ended up, what the page is made of, and how it looks.
       */
        const outcomes: Outcome[] = [];
      for (const fixture of ACCOUNT_STATES) {
        outcomes.push(await drive(REGISTER_PATH, problem(fixture)));
        if (mounted) {
          const { root, container } = mounted;
          await act(async () => { root.unmount(); });
          container.remove();
          mounted = undefined;
        }
      }
      const withoutText = outcomes.map(({ pathname, shape, styles }) => JSON.stringify({ pathname, shape, styles }));
      expect(new Set(withoutText).size,
        'register changes its destination, structure or styling depending on the account state').toBe(1);
      expect(outcomes[0].pathname, 'register navigated away, so no sentence was shown at all')
        .toBe(`${APP_BASENAME}/${REGISTER_PATH}`);
      // AND EACH ARRIVAL REACHED ITS OWN OUTCOME, for the reason above: without this, a suite that never
      // submitted would compare five identical idle forms and call them indistinguishable.
      for (const [index, fixture] of ACCOUNT_STATES.entries()) {
        expect(outcomes[index].text, `register never reached an outcome for the ${fixture.state} state`)
          .toContain(surfaceOutcomeFor(fixture));
      }
    });
  });

  describe('AC1b: the two uniform surfaces are uniform BY NOT LOOKING', () => {
    it.each(SURFACES.filter((s) => !s.readsResponse).map((s) => [s.route] as const))(
      '%s settles with a zero-argument handler that reads neither status nor body', async (route) => {
        /*
         * THIS IS AN ACCIDENT ONE REFACTOR AWAY FROM ENDING, which is the only reason it is pinned.
         * AC1's equivalence holds on these two surfaces because the handler never receives the response -
         * `.then(() => setStatus('acknowledged'), () => setStatus('unsent'))`. The day someone adds a
         * parameter to read a field, the equivalence becomes a property of what the server happens to
         * send. Comments are stripped: three T56 cases matched their own explanation instead of code.
         */
        const file = route === PASSWORD_RESET_REQUEST_PATH
          ? 'features/account/PasswordResetRequestScreen.tsx'
          : 'features/account/ResendVerificationScreen.tsx';
        const code = (await readFile(join(srcDir, file), 'utf8'))
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

        expect(code, `${file}'s settle handler takes an argument, so it can read the response`)
          .toMatch(/\.then\(\(\)\s*=>/);
        for (const forbidden of [/response\.ok/, /\.status\b/, /\bclassifyRejection\b/, /\bdata\b/]) {
          expect(code, `${file} reads the response, so its uniformity is no longer "by not looking"`)
            .not.toMatch(forbidden);
        }
      });
  });

  describe('AC3: the contract declares no state-distinguishing response', () => {
    it('gives the three endpoints only their documented answers', async () => {
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      const codesFor = (path: string): string[] => {
        const start = yaml.indexOf(`\n  ${path}:`);
        expect(start, `${path} is not declared in auth.yaml at all`).toBeGreaterThan(-1);
        const after = yaml.indexOf('\n  /', start + 1);
        const block = yaml.slice(start, after === -1 ? undefined : after);
        return [...block.matchAll(/^\s{8}'?(\d{3})'?:/gm)].map((m) => m[1]).sort();
      };
      // A LOWER BOUND, BECAUSE A REGEX THAT MATCHES NOTHING MAKES EVERY ASSERTION PASS. T57's path
      // extraction returned zero paths on a single-vs-double quote mismatch and the empty allowlist
      // satisfied every case downstream (TR108).
      expect(codesFor('/accounts').length).toBeGreaterThan(1);
      expect(codesFor('/accounts')).toEqual(['202', '400']);
      expect(codesFor('/accounts/password-reset-request')).toEqual(['200']);
      expect(codesFor('/accounts/resend-verification')).toEqual(['200']);
      // NO STATE-SHAPED STATUS ANYWHERE: 403 and 423 are the two a state would arrive as.
      for (const path of SURFACES.map((s) => s.endpoint)) {
        expect(codesFor(path), `${path} declares a status an account state could travel in`)
          .not.toContain('423');
      }
    });

    it('admits exactly two problem types, neither of them a state', async () => {
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      const block = yaml.slice(yaml.indexOf('ProblemDetail:'));
      const types = [...block.matchAll(/- (https:\/\/\S+)/g)].map((m) => m[1]);
      expect(types.length, 'the enum extraction found nothing').toBeGreaterThan(1);
      expect(types).toHaveLength(2);
      for (const fixture of ACCOUNT_STATES) {
        for (const type of types) {
          expect(type, `the contract declares a problem type naming the ${fixture.state} state`)
            .not.toContain(fixture.state);
        }
      }
    });
  });

  describe('AC4: the styling is identical across the states AND non-empty', () => {
    it('reports styling on every surface, so sameness is a real claim', async () => {
      /*
       * **NON-EMPTINESS IS HALF THE CLAIM**, and the frozen brief §2 is why. Kimi's finding 8 said these
       * screens "use no className or inline style today" and recommended asserting absence. The screens'
       * own source carries none - they compose `app/ui` primitives, which carry plenty - so the RENDERED
       * DOM is richly classed. Asserting absence would have reproduced exactly the vacuity T29's AC4
       * recorded: `toEqual([[], [], [], [], []])` passed for 27 units because five empty lists are
       * perfectly identical. T173 landed; the claim is sameness AND presence.
       */
      for (const surface of SURFACES) {
        const outcome = await drive(surface.route, problem(ACCOUNT_STATES[2]));
        expect(outcome.styles.length,
          `${surface.route} carries no styling at all, so AC4 cannot tell two states apart`)
          .toBeGreaterThan(0);
        if (mounted) {
          const { root, container } = mounted;
          await act(async () => { root.unmount(); });
          container.remove();
          mounted = undefined;
        }
      }
    });

    it('CONTROL: the style collector sees a class and an inline style, including on the root', () => {
      const root = document.createElement('div');
      root.setAttribute('class', 'root-class');
      root.innerHTML = '<p style="color:red">x</p><span class="inner">y</span>';
      const styles = outcomeOf(root, '/x').styles;
      expect(styles).toContain('div[class=root-class]');
      expect(styles).toContain('p[style=color:red]');
      expect(styles).toContain('span[class=inner]');
    });
  });

  describe('AC5: every outcome is reached with the clock at zero', () => {
    it.each(SURFACES.map((s) => [s.route, s] as const))(
      '%s shows its outcome without advancing any timer', async (_route, surface) => {
        /*
         * **THE FIRST VERSION OF THIS CASE MEASURED NOTHING, AND THE HARNESS PROVED IT.** It asserted
         * `outcome.text.length > 20`, which passes on the form's own heading and field labels **whether or
         * not the outcome ever arrived**. TR-T58-5 defers the acknowledgement behind a `setTimeout` - the
         * exact regression L4's "No lockout timers" forbids - and killed only the acknowledgement case,
         * not one AC5 case.
         *
         * So the assertion is now the surface's OWN outcome marker: the acknowledged heading for the two
         * forms, and the server's sentence for register, which stays on the form. A length is not an
         * outcome, and T41's phase-11 F3 lesson - sameness is not correctness - has a sibling here:
         * PRESENCE OF TEXT IS NOT PRESENCE OF THE OUTCOME.
         */
        vi.useFakeTimers();
        try {
          const fixture = ACCOUNT_STATES[3];
          const outcome = await drive(surface.route, problem(fixture));
          expect(outcome.text,
            `${surface.route} deferred its outcome behind a timer, which L4 forbids (no lockout timers)`)
            .toContain(surface.outcome(fixture));
        } finally {
          vi.useRealTimers();
        }
      });

    it('CONTROL: the clock-at-zero assertion can fail, proven on a deliberately deferred render', async () => {
      // WITHOUT THIS THE AC5 CASES ARE UNFALSIFIABLE. They assert text is PRESENT at zero; a suite where
      // nothing is ever deferred would pass them whether or not the fake clock was installed at all.
      vi.useFakeTimers();
      try {
        const container = document.createElement('div');
        document.body.append(container);
        const root = createRoot(container);
        await act(async () => {
          root.render(<DeferredSentence />);
        });
        expect(container.textContent, 'a deferred sentence was visible at clock zero').toBe('');
        await act(async () => { await vi.advanceTimersByTimeAsync(100); });
        expect(container.textContent).toBe('late');
        await act(async () => { root.unmount(); });
        container.remove();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('AC6: L4 ADMIN carve-out has no SPA surface', () => {
    it('finds no production module that fetches or routes to an admin account-status path', async () => {
      /*
       * L4's CARVE-OUT IS INERT HERE AND THIS PINS THAT IT STAYS SO. D-033 excuses the ADMIN-only
       * `adminGetAccount` view as a deliberate disclosure to a trusted operator role. `auth.yaml` declares
       * eight `/admin/accounts/...` operations, so the generated client CAN reach them - the SPA simply has
       * no such screen. The day one lands, L4's carve-out becomes live and this task's conclusions need
       * re-reading, so the pin fails loudly rather than letting that happen quietly.
       *
       * BOUNDED TO PRODUCTION SOURCE (frozen brief, risk 1): counting `/admin` mentions tree-wide would
       * fail on any test that names one, which four already do.
       */
      const denylist = (await readFile(join(srcDir, 'pwa/navigationDenylist.ts'), 'utf8'));
      expect(denylist, 'the PWA denylist no longer names the admin prefix')
        .toMatch(/\/admin/);

      /*
       * THE FIRST VERSION OF THIS CASE FORBADE THE WORD `admin` IN `routes.tsx` AND FAILED - correctly,
       * and informatively. `AUTHENTICATED_ROUTE_PATHS` already lists `'admin'` as a path that REQUIRES A
       * SESSION, with no screen attached ("Screens are attached by their own tasks"). So L4's carve-out is
       * **pre-declared but inert**, which is a more precise finding than "absent", and the claim splits in
       * two: the path is session-gated (asserted POSITIVELY, so removing the gate fails), and nothing
       * renders or fetches it.
       *
       * This is Phase 5's risk 1 arriving exactly as predicted: a crude mention-count fails on a
       * legitimate reference, and the fix is to bound the scan and assert the positive half.
       */
      const routes = await readFile(join(srcDir, 'app/routes.tsx'), 'utf8');
      // TASK 81 promoted the literal to `ADMIN_PATH` and attached `AdminRoute`: an admin AREA, offered to
      // ADMIN and COMPLIANCE, that shows no account and fetches nothing. So the session half is asserted
      // through the constant, and L4's carve-out is still inert because of the fetch scan below - which is
      // the half that changes when `adminGetAccount` lands (task 82).
      expect(routes, 'the admin path constant is gone or renamed').toMatch(/export const ADMIN_PATH = 'admin';/);
      expect(routes, "the admin path is no longer listed as session-requiring, so it is reachable anonymously")
        .toMatch(/AUTHENTICATED_ROUTE_PATHS = \[[^\]]*\bADMIN_PATH\b/);
      expect(routes, 'an admin route now has an element attached outside the session list')
        .not.toMatch(/path:\s*'admin/);

      // TASK 82 TURNED L4'S CARVE-OUT LIVE for ADMIN. The old claim "nothing fetches one" becomes
      // "exactly one admin endpoint is fetched, from exactly one module", so a second endpoint or a
      // second module breaks this case and must be argued for (frozen D5, D6).
      const production: string[] = [];
      const walk = async (dir: string): Promise<void> => {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) await walk(full);
          else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) production.push(full);
        }
      };
      await walk(srcDir);
      expect(production.length, 'the walk found no production files, so this scan proves nothing')
        .toBeGreaterThan(20);

      const adminCallers: string[] = [];
      for (const file of production) {
        if (file.endsWith(join('pwa', 'navigationDenylist.ts'))) continue;
        const code = (await readFile(file, 'utf8'))
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
        if (/['"`]\/admin\//.test(code)) adminCallers.push(file);
      }
      // TASK 85 (frozen D7, owner's decision on OQ-T84-4): a SECOND module, COMPLIANCE's ID-only form. Each
      // module's paths and methods are pinned on their own, so the second module cannot quietly grow a GET -
      // which would be a lookup, the status view D-033 keeps ADMIN's alone.
      expect(adminCallers.map((f) => f.slice(srcDir.length + 1)).sort(),
        'the production modules reaching an admin endpoint are not exactly the lookup and the COMPLIANCE form')
        // TASK 93 (frozen D1): a THIRD, ADMIN's role catalogue. It reaches no account at all, so no status (below).
        // TASK 95 (frozen D1): a FOURTH, the template catalogue. It reaches no account either.
        // TASK 97 (frozen D1): a FIFTH, the audit log, and the first GET COMPLIANCE reaches. It is not a lookup: it
        // reads events, not an account's status, and the owner decided (2026-12-14, OQ-T97-1, "Full, as contract")
        // that COMPLIANCE reads it with the account filter the contract grants. Its one path and method are pinned below.
        // 2026-12-24 (owner): a SIXTH, ADMIN's list of merchant requests. It reads the pending requests and decides
        // them; it reads no account's status. Its paths and methods are pinned below.
        .toEqual(['features/admin/AccountLookup.tsx', 'features/admin/AuditLog.tsx',
          'features/admin/ComplianceAccountActions.tsx', 'features/admin/MerchantRequests.tsx',
          'features/admin/RoleCatalogue.tsx', 'features/admin/TemplateCatalogue.tsx']);

      const adminUse = async (file: string): Promise<{ paths: string[]; methods: string[] }> => {
        const code = (await readFile(join(srcDir, file), 'utf8'))
          .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
        return {
          paths: [...new Set([...code.matchAll(/['"`](\/admin\/[^'"`]+)['"`]/g)].map((m) => m[1]!))].sort(),
          methods: [...code.matchAll(/\.(GET|POST|PUT|PATCH|DELETE)\(\s*['"`]\/admin\//g)].map((m) => m[1]!).sort(),
        };
      };
      // TASK 83 (frozen D10): ONE path, called with GET (lookup) and DELETE. A set, so the second use of the same
      // path is not a second endpoint; the methods are pinned beside it, one entry per call.
      // TASK 84 (frozen D7): a SECOND path, activate's. TASK 85 (frozen D2): a THIRD, suspend's - a second POST.
      // TASK 86 (frozen D7): a FOURTH, reinstate's - a third POST. TASK 87: a FIFTH, unlock's - a fourth.
      // TASK 88 (frozen D1): a SIXTH, the roles read - a second GET, sent only after the lookup's 200.
      // TASK 89 (frozen D4): a SEVENTH, assigning a role - a fifth POST.
      // TASK 90 (frozen D3): no new path - removing a role is a second DELETE, on T89's path.
      // TASK 91 (frozen D5): an EIGHTH path, assigning a template - a sixth POST.
      // TASK 92 (frozen D5): no new path - removing a template is a third DELETE, on T91's path.
      expect(await adminUse('features/admin/AccountLookup.tsx'), 'the lookup does not reach exactly its admin calls')
        .toEqual({
          // 2026-12-24 (owner): `/admin/accounts` itself, the lookup by email - a third GET, ADMIN's as the lookup is.
          paths: ['/admin/accounts', '/admin/accounts/{accountUuid}', '/admin/accounts/{accountUuid}/activate',
            '/admin/accounts/{accountUuid}/reinstate', '/admin/accounts/{accountUuid}/role-templates/{templateName}',
            '/admin/accounts/{accountUuid}/roles',
            '/admin/accounts/{accountUuid}/roles/{roleName}', '/admin/accounts/{accountUuid}/suspend',
            '/admin/accounts/{accountUuid}/unlock'],
          methods: ['DELETE', 'DELETE', 'DELETE', 'GET', 'GET', 'GET', 'POST', 'POST', 'POST', 'POST', 'POST', 'POST'],
        });
      expect(await adminUse('features/admin/MerchantRequests.tsx'), 'the merchant-request list reaches more than its calls')
        .toEqual({
          paths: ['/admin/merchant-requests', '/admin/merchant-requests/{accountUuid}/approve',
            '/admin/merchant-requests/{accountUuid}/decline'],
          methods: ['GET', 'POST', 'POST'],
        });
      expect(await adminUse('features/admin/ComplianceAccountActions.tsx'),
        "COMPLIANCE's form reaches more than its actions - a GET here would be a lookup")
        // TASK 86 (frozen D7): reinstate joins suspend, a second POST. TASK 87: unlock, a third.
        .toEqual({
          paths: ['/admin/accounts/{accountUuid}/reinstate', '/admin/accounts/{accountUuid}/suspend',
            '/admin/accounts/{accountUuid}/unlock'],
          methods: ['POST', 'POST', 'POST'],
        });
      expect(await adminUse('features/admin/RoleCatalogue.tsx'), 'the role catalogue reaches more than creating a role')
        // TASK 93 (frozen D6): one path, one POST. TASK 94 (frozen D1): the list's GET on the same path.
        .toEqual({ paths: ['/admin/roles'], methods: ['GET', 'POST'] });
      expect(await adminUse('features/admin/TemplateCatalogue.tsx'),
        'the template catalogue reaches more than creating a template')
        // TASK 95 (frozen D6): one path, one POST. TASK 96 (frozen D1): the list's GET on the same path.
        .toEqual({ paths: ['/admin/role-templates'], methods: ['GET', 'POST'] });
      expect(await adminUse('features/admin/AuditLog.tsx'), 'the audit log reaches more than the audit trail')
        // TASK 97 (frozen D2): one path, one GET. No account path: never `/admin/accounts/…`.
        .toEqual({ paths: ['/admin/audit'], methods: ['GET'] });
    });
  });

  describe('AC7, AC8: what this suite does NOT claim', () => {
    it('cites T29 for the callback and for the tree-wide scans, by exact assertion', async () => {
      // T173's PATTERN: one claim, one instrument. T29's scans already cover these three surfaces for
      // state words, timers and state gates, so re-running them here would give one claim two owners.
      const t29 = await readFile(join(srcDir, T29_SUITE), 'utf8');
      expect(t29, "T29's callback equivalence was renamed, so nothing in T58 cites it")
        .toContain('produces an identical struct for all five');
      expect(t29, "T29's tree-wide state-word scan was renamed")
        .toContain('finds no globally-forbidden state word in the comment-stripped tree');
      expect(t29, "T29's timer scan was renamed")
        .toContain('finds no timer outside the permitted modules');
    });

    it('drives neither token-state surface, because those are T59', () => {
      // THE BOUNDARY, STATED SO A READER SEES IT. `verify` and `reset` fail on BAD, EXPIRED and USED
      // tokens - R30's other half - and T59 owns them. A suite that quietly drove them would make T59's
      // coverage ambiguous and its mutation rows attributable to the wrong task.
      const routes = SURFACES.map((s) => s.route);
      expect(routes).not.toContain('verify');
      expect(routes).not.toContain('reset');
      expect(routes, 'register/sent is a destination, not a surface that submits').not.toContain(REGISTER_SENT_PATH);
    });
  });

  describe('AC9: register renders the server sentence verbatim, BY DESIGN', () => {
    it('shows a state-carrying detail, which is the owner decision made executable', async () => {
      /*
       * **THIS CASE ASSERTS A LEAK EXISTS, AND THAT IS DELIBERATE.** Kimi's Phase 3 finding 4 found it:
       * after T56, a `400` whose `type` is `validation-error` and whose `detail` reads "This account has
       * been suspended" is rendered to the visitor. The owner decided (frozen brief §1) to TRUST THE
       * SERVER AND PIN THE CONTRACT - R17 says the server's message is shown as returned, `auth.yaml`
       * declares no such response (AC3), and a client-side denylist over free prose would have to catch
       * every synonym, casing and future translation while corrupting legitimate policy copy when it
       * missed.
       *
       * Writing it as a PASSING case was the only honest option. Omitting it would leave the decision as
       * prose in an artifact; asserting the opposite would be a production change nobody approved. The
       * value is that **a future reversal breaks this case**, which is the signal the next task needs.
       */
      const suspended = ACCOUNT_STATES[3];
      const outcome = await drive(REGISTER_PATH, problem(suspended));

      expect(outcome.text,
        'register no longer renders the server sentence - R17 changed, or a client-side filter was added '
        + 'without reversing the owner decision in artifacts/04-frozen-task-brief.md §1')
        .toContain(suspended.detail);
      expect(outcome.pathname).toBe(`${APP_BASENAME}/${REGISTER_PATH}`);
    });

    it('and the defence is the contract, so the two claims are never conflated', async () => {
      // AC3 is the defence AC9 relies on; this case names that dependency so neither can be weakened
      // alone. If the contract ever declares a state-shaped response, AC3 fails and AC9's rationale is
      // void - the pair must be read together.
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      for (const fixture of ACCOUNT_STATES) {
        expect(yaml.toLowerCase(),
          `auth.yaml now names the ${fixture.state} state, so AC9's "trust the server" rationale is void`)
          .not.toContain(fixture.detail.toLowerCase());
      }
    });
  });
});

/** AC5's control: the sentence exists only once the clock moves. */
function DeferredSentence() {
  const [text, setText] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setText('late'), 100);
    return () => clearTimeout(timer);
  }, []);
  return <div role="status">{text}</div>;
}
