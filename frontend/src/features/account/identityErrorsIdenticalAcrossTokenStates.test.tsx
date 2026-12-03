import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBLEM_VALIDATION_ERROR } from '@themistra/api-client';
import { APP_BASENAME, appRoutes, PASSWORD_RESET_PATH, VERIFY_PATH } from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

/**
 * T59 - R30 clause 2 and L4: **bad, expired and already-used tokens render one outcome.**
 *
 * **THE THREE STATES ARE INDISTINGUISHABLE BY CONSTRUCTION, AND THAT IS THE CLAIM TO MAKE FALSIFIABLE.**
 * Both surfaces settle on `response.ok` and nothing else - measured with comments stripped, one hit each
 * for `response.ok` and zero for `.status`, `error`, `data`, `detail` and `.json(`. Three token states
 * collapse into one boolean before any rendering decision. "By construction" reassures only until someone
 * adds an `error.title` read, so AC4 pins the construction rather than trusting it.
 *
 * **THIS IS THE THIRD UNIFORMITY MECHANISM IN THE PACKAGE AND THE STRONGEST.** T58's `reset/request` and
 * `resend-verification` are uniform because their settle handler takes no argument; `register` reads
 * `error` and renders `detail`, which is why T58's AC9 had to record a deliberate leak. These two read a
 * single boolean. **T59 HAS NO AC9 ANALOGUE** - stated here because a reader arriving from T58 will look
 * for one, and its absence is a structural fact, not an omission.
 *
 * **THE TWO SURFACES HAVE DIFFERENT OPPORTUNITY, AND SAYING SO IS THE POINT OF `canReadError`.**
 * `auth.yaml` declares `verify-email` with ONE response and no reachable `ProblemDetail`, so
 * openapi-fetch's typed `error` is effectively `never` there: **verify could not read a problem document
 * even if it tried.** `password-reset` declares a `400` carrying `ProblemDetail`, so reset **could** and
 * chooses not to. Phrasing the claim identically for both would credit verify with a restraint the
 * contract already enforces, and would hide that **reset is the surface where this is a real decision** -
 * the one to watch if the contract ever grows.
 *
 * **AC1 ASSERTS IDENTITY AND ARRIVAL IN THE SAME CASE**, and the canary is why. It answers every state with
 * `ok: true`, so three identical SUCCESSES are still perfectly identical and a bare equivalence would pass.
 * T58 reached that arrangement only after its Phase 9 found the same vacuity twice; here it is the starting
 * point. **The marker is `failureMessage`, never the heading** - neither catalogue group has a
 * `failureHeading`, so the heading is shared with the idle state and an idle screen would satisfy it.
 *
 * **WHAT THIS SUITE DOES NOT CLAIM:** status-uniformity, tokenless links, empty tokens and dead transports
 * belong to `verifyFailureShowsOneUniformMessage` (30 cases) and `passwordResetFailureUsesSameUniformMessage`
 * (13 cases), both parametrised over `[400, 401, 403, 404, 409, …]`. Account states belong to T58. AC7 and
 * AC8 cite all three by exact assertion rather than re-proving them.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const repoRoot = dirname(dirname(srcDir));

const TOKEN = 'a-token-that-looks-real-enough';

type TokenFixture = { readonly state: string; readonly status: number; readonly detail: string };

/**
 * OUT OF CONTRACT ON PURPOSE. `verify-email` declares no failure response at all (AC3a), so ANY error body
 * it answers with is by definition what a misbehaving server or proxy would send. AC3 pins the contract
 * separately; the behavioural claim and the contract claim are never conflated.
 */
const TOKEN_STATES: readonly TokenFixture[] = [
  { state: 'bad', status: 400, detail: 'That verification token is not valid' },
  { state: 'expired', status: 410, detail: 'That link has expired' },
  { state: 'used', status: 409, detail: 'That link has already been used' },
];

type Surface = {
  readonly route: string;
  readonly endpoint: string;
  readonly marker: () => string;
  readonly action: () => string;
  /** False where the CONTRACT forecloses it, true where the SCREEN declines it. See the header. */
  readonly canReadError: boolean;
  /**
   * SEPARATE FROM `canReadError` ON PURPOSE. The two coincide today - verify POSTs on mount and its
   * contract declares no problem schema; reset POSTs on submit and its contract declares one - and reusing
   * one field for both would make the harness row that flips `canReadError` change how the driver DRIVES,
   * so the mutant would break the instrument instead of failing the claim it is aimed at.
   */
  readonly trigger: 'mount' | 'submit';
  readonly file: string;
};

const SURFACES: readonly Surface[] = [
  {
    route: `${VERIFY_PATH}?token=${TOKEN}`,
    endpoint: '/accounts/verify-email',
    marker: () => en.verify.failureMessage,
    action: () => en.verify.failureAction,
    canReadError: false,
    trigger: 'mount',
    file: 'features/account/VerifyScreen.tsx',
  },
  {
    route: `${PASSWORD_RESET_PATH}?token=${TOKEN}`,
    endpoint: '/accounts/password-reset',
    marker: () => en.passwordReset.failureMessage,
    action: () => en.passwordReset.failureAction,
    canReadError: true,
    trigger: 'submit',
    file: 'features/account/PasswordResetScreen.tsx',
  },
];

type Outcome = {
  text: string; pathname: string; shape: string[]; styles: string[];
  /**
   * THE PATHS ACTUALLY POSTED TO, COMPARED ACROSS TOKEN STATES AND NOT AGAINST A NAME.
   *
   * **THIS FIELD DOES NOT CATCH A SCREEN POSTING TO THE WRONG ENDPOINT, AND IT IS NOT MEANT TO.** Both
   * claims below were measured by swapping `VerifyScreen`'s path to `/accounts/password-reset`: all 21
   * cases here still passed, while `verifyFailureShowsOneUniformMessage` and
   * `verifyFromLinkShowsSuccessState` failed 4 cases between them. Three states posting to the same wrong
   * path are still three identical outcomes, and a lower bound on a non-empty list cannot tell which path
   * it holds.
   *
   * Endpoint IDENTITY is therefore owned by those suites and cited in AC4; what this field adds is that
   * the path does not **vary by token state**, which is T59's dimension and nobody else's. Phase 9 wrote
   * the behavioural version of the identity check first, found four existing assertions already covering
   * it, and replaced it with the citation - so stating the division here is what stops a reader (or a
   * reviewer: Kimi's Phase 11 R1 made exactly this error) crediting AC1 with a guarantee it does not give.
   */
  sent: string[];
};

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

const problem = (fixture: TokenFixture) => () => new Response(
  JSON.stringify({ type: PROBLEM_VALIDATION_ERROR, status: fixture.status, detail: fixture.detail }),
  { status: fixture.status, headers: { 'Content-Type': 'application/problem+json' } },
);

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

function outcomeOf(container: HTMLElement, pathname: string, sent: string[]): Outcome {
  const shape: string[] = [];
  const styles: string[] = [];
  for (const node of [container, ...container.querySelectorAll('*')]) {
    shape.push(node.nodeName.toLowerCase());
    for (const attribute of ['class', 'style']) {
      const value = node.getAttribute(attribute);
      if (value !== null) styles.push(`${node.nodeName.toLowerCase()}[${attribute}=${value}]`);
    }
  }
  return { text: container.textContent ?? '', pathname, shape, styles, sent: [...sent] };
}

async function mount(route: string, reply: () => Response) {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${route}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  const transport = installTransport(reply);
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  await settle();
  return { container, router, transport };
}

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => { root.unmount(); });
  container.remove();
  mounted = undefined;
}

/**
 * TWO DRIVERS, BECAUSE THE TRIGGERS DIFFER (frozen brief F15). `verify` POSTs from a `useEffect` on mount,
 * so arriving IS the action. `reset` POSTs on submit, so a password has to be typed first. A single driver
 * would branch on the trigger anyway and the branch is clearer as two named functions.
 */
async function arrive(surface: Surface, fixture: TokenFixture): Promise<Outcome> {
  const { container, router, transport } = await mount(surface.route, problem(fixture));
  if (surface.trigger === 'submit') {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    for (const field of container.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
      await act(async () => {
        setter.call(field, 'a-new-password-nobody-chose');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    await act(async () => { container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
    await settle();
  }
  return outcomeOf(container, router.state.location.pathname, transport.sent);
}

const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

beforeEach(() => { installBrowserRequest(); });

afterEach(async () => {
  await unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('identityErrorsIdenticalAcrossTokenStates', () => {
  describe('AC2: the three fixtures are genuinely three', () => {
    it('names bad, expired and used, in the order R30 names them', () => {
      expect(TOKEN_STATES).toHaveLength(3);
      expect(TOKEN_STATES.map((f) => f.state)).toEqual(['bad', 'expired', 'used']);
    });

    it('carries three distinct sentences, each naming its own state and no other', () => {
      // THE VACUITY GATE, FIRST IN THE FILE. Every equivalence below compares three outcomes; three
      // fixtures that were secretly one would satisfy all of them while proving nothing - Kimi's F2
      // objection to T29, which T58 inherited and which applies to any equivalence suite.
      expect(new Set(TOKEN_STATES.map((f) => f.detail)).size).toBe(3);
      expect(new Set(TOKEN_STATES.map((f) => f.status)).size).toBe(3);
      const own: Record<string, RegExp> = {
        bad: /not valid/i, expired: /expired/i, used: /already been used/i,
      };
      for (const fixture of TOKEN_STATES) {
        expect(fixture.detail, `${fixture.state}'s sentence does not name its own state`)
          .toMatch(own[fixture.state]);
        for (const other of TOKEN_STATES.filter((f) => f.state !== fixture.state)) {
          expect(fixture.detail, `${fixture.state}'s sentence also names ${other.state}`)
            .not.toMatch(own[other.state]);
        }
      }
    });

    it('pins the two surfaces and their opportunity asymmetry', () => {
      expect(SURFACES).toHaveLength(2);
      expect(SURFACES.map((s) => s.endpoint)).toEqual(['/accounts/verify-email', '/accounts/password-reset']);
      // EXACTLY ONE SURFACE COULD READ A PROBLEM DOCUMENT. If both were `false` the AC4 asymmetry case
      // would be comparing two identical claims; if both were `true` it would credit verify with a
      // decision the contract makes for it.
      expect(SURFACES.filter((s) => s.canReadError)).toHaveLength(1);
      expect(SURFACES.find((s) => s.canReadError)?.endpoint).toBe('/accounts/password-reset');
      // AND THE TRIGGER IS PINNED SEPARATELY, so neither field can be quietly folded into the other.
      expect(SURFACES.map((s) => s.trigger)).toEqual(['mount', 'submit']);
    });
  });

  describe('AC1: one outcome for three token states, on both surfaces', () => {
    it.each(SURFACES.map((s) => [s.endpoint, s] as const))(
      '%s renders an IDENTICAL outcome, and each arrival REACHED it', async (_endpoint, surface) => {
        const outcomes: Outcome[] = [];
        for (const fixture of TOKEN_STATES) {
          outcomes.push(await arrive(surface, fixture));
          await unmount();
        }
        expect(outcomes).toHaveLength(3);
        /*
         * `sent` IS INSIDE THIS COMPARISON, and that part is T59's alone: no other suite asserts the
         * posted path does not VARY BY TOKEN STATE. The existing suites pin which endpoint each screen
         * calls, once, for their own scenario - cited in AC4 rather than re-driven here.
         */
        expect(new Set(outcomes.map((o) => JSON.stringify(o))).size,
          `${surface.endpoint} renders differently for at least one token state (R30, L4)`).toBe(1);
        for (const outcome of outcomes) {
          expect(outcome.sent, `${surface.endpoint} posted nothing for at least one token state`)
            .not.toHaveLength(0);
        }
        /*
         * AND EACH ONE ARRIVED. The canary answers every state with `ok: true`, so three identical
         * SUCCESSES are still perfectly identical - a bare equivalence passes it. T58 learned this twice,
         * in AC5 and then AC1, because a non-emptiness assertion is satisfied by a screen's own heading.
         * The marker is `failureMessage` and NOT the heading: neither catalogue group has a
         * `failureHeading`, so the heading is shared with idle.
         */
        for (const [index, fixture] of TOKEN_STATES.entries()) {
          expect(outcomes[index].text,
            `${surface.endpoint} never reached its failure for the ${fixture.state} token, so "identical" `
            + 'compares three things that did not happen')
            .toContain(surface.marker());
          expect(outcomes[index].text).toContain(surface.action());
        }
      });

    it.each(SURFACES.map((s) => [s.endpoint, s] as const))(
      '%s shows none of the server sentence it was sent', async (_endpoint, surface) => {
        // THE LEAK CHECK, which on these two surfaces must find nothing. T56 made `register` render the
        // server's `detail` verbatim and T58's AC9 had to record that; here the body is never read, so the
        // sentence must appear nowhere - not in the copy, not in an attribute, not in the DOM at all.
        for (const fixture of TOKEN_STATES) {
          const outcome = await arrive(surface, fixture);
          expect(outcome.text, `${surface.endpoint} rendered the server's ${fixture.state} sentence`)
            .not.toContain(fixture.detail);
          expect(JSON.stringify(outcome.styles)).not.toContain(fixture.state);
          await unmount();
        }
      });
  });

  describe('AC4: neither screen reads anything but response.ok', () => {
    it.each(SURFACES.map((s) => [s.endpoint, s] as const))(
      '%s consults response.ok and nothing else', async (_endpoint, surface) => {
        const code = stripComments(await readFile(join(srcDir, surface.file), 'utf8'));
        // POSITIVE FIRST: deleting the branch would satisfy every forbidden-read assertion below.
        expect(code, `${surface.file} no longer consults response.ok, so it cannot report failure at all`)
          .toMatch(/response\.ok/);
        for (const forbidden of [
          /response\.status/, /\berror\b/, /error\.type/, /error\.title/, /error\.detail/,
          /\bdata\b/, /\.json\(/, /classifyRejection/,
        ]) {
          expect(code, `${surface.file} reads a response field that can carry a token state`)
            .not.toMatch(forbidden);
        }
      });

    it('CITES the existing endpoint assertions instead of re-proving them', async () => {
      /*
       * PHASE 9 FIRST WROTE THIS AS A BEHAVIOURAL CASE, AND THAT WAS DUPLICATION.
       *
       * The gap was real: `installTransport` collected every posted path and no assertion here read it, so
       * AC3a's contract claim and AC4's source claim were joined by nothing INSIDE this suite. But the
       * codebase already pins both links four times over, and re-driving each screen to re-prove it is the
       * duplication T173's pattern - and this suite's own AC7 - exist to prevent. The honest fix is the one
       * the package already uses: cite them, so deleting them breaks T59's premise visibly.
       */
      const cites: readonly [string, string][] = [
        ['features/account/verifyFailureShowsOneUniformMessage.test.tsx',
          "expect(sent[0]!.path).toBe('/accounts/verify-email');"],
        ['features/account/verifyFromLinkShowsSuccessState.test.tsx',
          "expect(sent[0]!.path).toBe('/accounts/verify-email');"],
        ['features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx',
          "      .toBe('/accounts/password-reset');"],
      ];
      for (const [file, assertion] of cites) {
        const code = await readFile(join(srcDir, file), 'utf8');
        expect(code, `${file} no longer pins which endpoint the screen posts to, so T59's contract and `
          + 'source claims are joined to that screen by nothing')
          .toContain(assertion);
      }
    });

    it('states the asymmetry: verify COULD NOT read a problem document, reset CHOOSES not to', async () => {
      /*
       * THE TWO SURFACES EARN THIS PROPERTY DIFFERENTLY, and a claim phrased identically for both would
       * hide it. `auth.yaml` gives `verify-email` one response and no reachable `ProblemDetail`, so
       * openapi-fetch's typed `error` is effectively `never` there - the contract forecloses the read.
       * `password-reset` declares a `400` carrying `ProblemDetail`, so the restraint is the SCREEN's.
       *
       * That makes reset the surface to watch: if the contract grows, verify's guarantee changes character
       * while reset's does not, and only this case records which is which.
       */
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      for (const surface of SURFACES) {
        const start = yaml.indexOf(`\n  ${surface.endpoint}:`);
        expect(start, `${surface.endpoint} is not declared in auth.yaml`).toBeGreaterThan(-1);
        const after = yaml.indexOf('\n  /', start + 1);
        const block = yaml.slice(start, after === -1 ? undefined : after);
        expect(block.includes('ProblemDetail'),
          `${surface.endpoint}'s canReadError says ${String(surface.canReadError)}, but the contract `
          + 'block says otherwise - the asymmetry recorded in SURFACES has gone stale')
          .toBe(surface.canReadError);
      }
    });
  });

  describe('AC3: what the contract declares', () => {
    it('AC3a: verify-email declares exactly one response and no reachable problem schema', async () => {
      /*
       * THE CLAIM IS AN ABSENCE, AND T58's AC3 WAS ITS INVERSE. `ProblemDetail` exists in the document and
       * other endpoints reference it, so this is about reachability from verify-email's OWN block - sliced,
       * then asserted. The screen's `response.ok` branch is the entire defence for this endpoint, so an
       * amendment adding a token-discriminating `400` must fail here and force T59 to be re-read.
       */
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      const start = yaml.indexOf('\n  /accounts/verify-email:');
      const block = yaml.slice(start, yaml.indexOf('\n  /', start + 1));
      const codes = [...block.matchAll(/^\s{8}'?(\d{3})'?:/gm)].map((m) => m[1]);
      expect(codes.length, 'the response extraction found nothing, so this claim proves nothing')
        .toBeGreaterThan(0);
      expect(codes).toEqual(['204']);
      expect(block, 'verify-email now references a problem schema, so a token state could reach the SPA')
        .not.toContain('ProblemDetail');
    });

    it('AC3b: password-reset declares 204 and 400, with an enum naming no token state', async () => {
      const yaml = await readFile(join(repoRoot, 'contracts/api/auth.yaml'), 'utf8');
      const start = yaml.indexOf('\n  /accounts/password-reset:');
      const block = yaml.slice(start, yaml.indexOf('\n  /', start + 1));
      const codes = [...block.matchAll(/^\s{8}'?(\d{3})'?:/gm)].map((m) => m[1]).sort();
      expect(codes.length).toBeGreaterThan(1);
      expect(codes).toEqual(['204', '400']);

      const schema = yaml.slice(yaml.indexOf('ProblemDetail:'));
      const types = [...schema.matchAll(/- (https:\/\/\S+)/g)].map((m) => m[1]);
      expect(types.length, 'the enum extraction found nothing').toBeGreaterThan(1);
      expect(types).toHaveLength(2);
      for (const fixture of TOKEN_STATES) {
        for (const type of types) {
          expect(type, `the contract declares a problem type naming the ${fixture.state} token state`)
            .not.toContain(fixture.state);
        }
      }
    });
  });

  describe('AC5: styling identical across the three states AND non-empty', () => {
    it.each(SURFACES.map((s) => [s.endpoint, s] as const))(
      '%s reports styling, so sameness is a real claim', async (_endpoint, surface) => {
        // T58's correction, applied without needing to rediscover it: the screens carry no `className`
        // themselves - they compose `app/ui` primitives, which carry plenty - so asserting ABSENCE would
        // be satisfied by three empty arrays, which are perfectly identical. Sameness AND presence.
        const outcome = await arrive(surface, TOKEN_STATES[1]);
        expect(outcome.styles.length,
          `${surface.endpoint} carries no styling at all, so AC5 cannot tell two states apart`)
          .toBeGreaterThan(0);
      });

    it('CONTROL: the style collector sees a class and an inline style, including on the root', () => {
      const root = document.createElement('div');
      root.setAttribute('class', 'root-class');
      root.innerHTML = '<p style="color:red">x</p><span class="inner">y</span>';
      const styles = outcomeOf(root, '/x', []).styles;
      expect(styles).toContain('div[class=root-class]');
      expect(styles).toContain('p[style=color:red]');
      expect(styles).toContain('span[class=inner]');
    });
  });

  describe('AC6: each outcome is reached with the clock at zero', () => {
    it.each(SURFACES.map((s) => [s.endpoint, s] as const))(
      '%s shows its failure without advancing any timer', async (_endpoint, surface) => {
        vi.useFakeTimers();
        try {
          const outcome = await arrive(surface, TOKEN_STATES[2]);
          expect(outcome.text,
            `${surface.endpoint} deferred its failure behind a timer, which L4 forbids (no lockout timers)`)
            .toContain(surface.marker());
        } finally {
          vi.useRealTimers();
        }
      });

    it('CONTROL: the clock-at-zero assertion can fail, on a deliberately deferred render', async () => {
      vi.useFakeTimers();
      try {
        const container = document.createElement('div');
        document.body.append(container);
        const root = createRoot(container);
        await act(async () => { root.render(<DeferredSentence />); });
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

  describe('AC7, AC8: what this suite does not claim', () => {
    it('cites both uniform-failure suites for status, tokenless and empty-token arrivals', async () => {
      // T173's PATTERN: one claim, one instrument. These two suites parametrise over
      // [400, 401, 403, 404, 409, ...] and own the dimensions T59 deliberately does not re-prove.
      const verify = await readFile(
        join(srcDir, 'features/account/verifyFailureShowsOneUniformMessage.test.tsx'), 'utf8');
      expect(verify, "verify's status-uniformity case was renamed, so nothing in T59 cites it")
        .toContain('renders the uniform failure for');
      expect(verify, "verify's tokenless case was renamed")
        .toContain('shows the same failure for a tokenless link');

      const reset = await readFile(
        join(srcDir, 'features/account/passwordResetFailureUsesSameUniformMessage.test.tsx'), 'utf8');
      expect(reset, "reset's status-uniformity case was renamed")
        .toContain('renders the uniform failure for every status');
      expect(reset, "reset's problem-document case was renamed, and it is the closest neighbour to AC1's "
        + 'leak check').toContain('shows none of the server problem document');
    });

    it('cites T58 for the account-state half of R30, and claims neither surface it owns', async () => {
      const t58 = await readFile(
        join(srcDir, 'features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx'),
        'utf8');
      expect(t58, "T58's boundary case was renamed, so the R30 split is no longer pinned from this side")
        .toContain('drives neither token-state surface, because those are T59');
      // AND THE SPLIT HOLDS FROM HERE: T59 drives the two surfaces T58 excluded, and no others.
      expect(SURFACES.map((s) => s.endpoint)).not.toContain('/accounts');
      expect(SURFACES.map((s) => s.endpoint)).not.toContain('/accounts/resend-verification');
      expect(SURFACES.map((s) => s.endpoint)).not.toContain('/accounts/password-reset-request');
    });
  });
});

/** AC6's control: the sentence exists only once the clock moves. */
function DeferredSentence() {
  const [text, setText] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setText('late'), 100);
    return () => clearTimeout(timer);
  }, []);
  return <div role="status">{text}</div>;
}
