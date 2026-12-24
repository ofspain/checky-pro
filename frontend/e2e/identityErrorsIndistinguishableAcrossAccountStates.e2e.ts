/**
 * T136 - L4 (`tasks.md:249`): **identity errors stay indistinguishable across account states**, measured live.
 *
 * T29's vitest suite (`src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`) proves the SPA is indifferent
 * to hostile callbacks. A refused sign-in never reaches the SPA, though: it re-renders auth's hosted `/login`, which since
 * T134 is auth's own page. This file measures that surface against the running stack, as the page posts it, for six states:
 * an active account with a wrong password, an unknown email, and pending, suspended, locked and deleted accounts with their
 * right passwords. Same redirect, same page, no state word, and the same time to refuse (frozen D2-D4). The timing clause
 * failed before auth's 76c4a913 (6-9 ms against ~500 ms, 00 §2); the CONTROLs below are fed those measured numbers.
 * Run with `pnpm e2e`.
 */
import { readFileSync } from 'node:fs';
import { expect, request as playwrightRequest, test, type APIRequestContext } from '@playwright/test';

type Account = { email: string; password: string; accessToken: string };
const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as {
  admin: Account;
  states?: Record<'activeA' | 'activeB' | 'activeC' | 'suspended' | 'lockedA' | 'lockedB' | 'lockedC' | 'deleted', Account>;
} | null;
const ORIGIN = 'http://localhost:5173';
const REFUSED = `${ORIGIN}/login?error`;
const SENTENCE = 'Sign-in failed. Check your email, password and code, and try again.';
const WRONG = 'not-this-password-at-all';
const LOCKOUT_AT = 5; // themistra.auth.lockout.max-attempts
// Login is rate limited per submitted username, 10 a minute (themistra.auth.rate-limit.login-per-minute). Measured: with
// one locked account its 5 locking failures and 9 later attempts drew a 429 once the hash was gone, so that hand check
// failed for the limit, not the timing (07 §3). Every account here is kept at 10 or fewer: active and locked rotate.

/** Words that would name an account state. Not `email` or `password`: the one true sentence contains both. */
const STATE_WORDS = /\b(pending|unverified|verif(y|ied)|suspend(ed)?|lock(ed)?|delet(e|ed)|disabled?|exists?|inactive|unknown)\b/i;

/** The page after a refusal, comparable across states: the CSRF value is the one thing that should differ. */
const normalised = (html: string) => html.replace(/name="_csrf" value="[^"]*"/g, 'name="_csrf" value="X"');
const visibleText = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const alerts = (html: string) => [...html.matchAll(/<p role="alert">([^<]*)<\/p>/g)].map((m) => m[1]);

/** D3: the pages agree, and none says more than the one sentence. Returns what is wrong, empty when nothing is. */
function pageProblems(pages: Record<string, string>): string[] {
  const problems: string[] = [];
  const [first, ...rest] = Object.entries(pages);
  for (const [state, html] of rest) if (normalised(html) !== normalised(first![1])) problems.push(`${state}'s page differs from ${first![0]}'s`);
  for (const [state, html] of Object.entries(pages)) {
    if (JSON.stringify(alerts(html)) !== JSON.stringify([SENTENCE])) problems.push(`${state}: alerts ${JSON.stringify(alerts(html))}`);
    const word = visibleText(html).match(STATE_WORDS);
    if (word) problems.push(`${state}: says "${word[0]}"`);
  }
  return problems;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

/** D4: every state's median is within `tolerance` ms of the median of all of them. Returns the states that are not. */
function timingOutliers(medians: Record<string, number>, tolerance = 50): string[] {
  const overall = median(Object.values(medians));
  return Object.entries(medians).filter(([, ms]) => Math.abs(ms - overall) > tolerance)
    .map(([state, ms]) => `${state} ${Math.round(ms)} ms against ${Math.round(overall)} ms`);
}

type Refusal = { status: number; location: string | undefined; headers: string; page: string; ms: number };

/** The refusal's own headers, minus the ones that must differ per request (Phase 10): a header added for one state only
 * would leak before any page is read. */
const VARIES = new Set(['date', 'set-cookie', 'x-request-id', 'traceparent']);
const comparableHeaders = (headers: Record<string, string>) => JSON.stringify(Object.entries(headers)
  .filter(([name]) => !VARIES.has(name.toLowerCase())).map(([name, value]) => [name.toLowerCase(), value]).sort());

/** One sign-in as the hosted page posts it, in a fresh cookie jar: its form, its CSRF token, an empty code field. */
async function attempt(email: string, password: string): Promise<Refusal> {
  const browser = await playwrightRequest.newContext({ baseURL: ORIGIN });
  try {
    const form = await (await browser.get('/login')).text();
    const csrf = form.match(/name="_csrf" value="([^"]+)"/)?.[1];
    expect(csrf, 'the page offers its CSRF token').toBeDefined();
    const started = performance.now();
    const posted = await browser.post('/login', { form: { username: email, password, mfaCode: '', _csrf: csrf! }, maxRedirects: 0 });
    const ms = performance.now() - started;
    const location = posted.headers().location;
    const page = location ? await (await browser.get(location, { maxRedirects: 0 })).text() : '';
    return { status: posted.status(), location, headers: comparableHeaders(posted.headers()), page, ms };
  } finally {
    await browser.dispose();
  }
}

const subject = (token: string) => JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8')).sub as string;

test.describe('identityErrorsIndistinguishableAcrossAccountStates', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(ACCOUNTS?.states === undefined, 'run through `pnpm e2e`, which makes the accounts');
  test.setTimeout(180_000);

  /** Each state: who signs in, with what. Active and locked rotate over two accounts each (lockout, rate limit). */
  let states: Record<string, () => { email: string; password: string }>;

  test.beforeAll(async () => {
    const s = ACCOUNTS!.states!;
    const api: APIRequestContext = await playwrightRequest.newContext({
      baseURL: ORIGIN, extraHTTPHeaders: { authorization: `Bearer ${ACCOUNTS!.admin.accessToken}` },
    });
    expect((await api.post(`/admin/accounts/${subject(s.suspended.accessToken)}/suspend`)).status(), 'suspended').toBe(200);
    expect((await api.delete(`/admin/accounts/${subject(s.deleted.accessToken)}`)).status(), 'deleted').toBe(200);
    await api.dispose();
    const pending = { email: `pending-${Date.now()}@example.com`, password: 'Quiet-Lantern-Orbit-7741' };
    const register = await playwrightRequest.newContext({ baseURL: ORIGIN });
    expect((await register.post('/accounts', { data: pending })).status(), 'registered, never verified').toBe(202);
    await register.dispose();
    for (const locked of [s.lockedA, s.lockedB, s.lockedC]) for (let i = 0; i < LOCKOUT_AT; i += 1) await attempt(locked.email, WRONG);
    let turn = 0;
    let lockedTurn = 0;
    states = {
      'active, wrong password': () => ({ email: (turn++ % 2 ? s.activeB : s.activeA).email, password: WRONG }),
      'unknown email': () => ({ email: `nobody-${Date.now()}@example.com`, password: pending.password }),
      'pending, right password': () => pending,
      'suspended, right password': () => s.suspended,
      'locked, right password': () => (lockedTurn++ % 2 ? s.lockedB : s.lockedA),
      'deleted, right password': () => s.deleted,
    };
  });

  test('AC2 every state is refused the same way: one redirect, one page, one sentence, no state word', async () => {
    const pages: Record<string, string> = {};
    const headers: Record<string, string> = {};
    for (const [state, who] of Object.entries(states)) {
      const { email, password } = state.startsWith('active') ? { email: ACCOUNTS!.states!.activeC.email, password: WRONG }
        : state.startsWith('locked') ? ACCOUNTS!.states!.lockedC : who();
      const refusal = await attempt(email, password);
      expect([refusal.status, refusal.location], `${state} is refused and stays on the hosted page`).toEqual([302, REFUSED]);
      pages[state] = refusal.page;
      headers[state] = refusal.headers;
    }
    expect(pageProblems(pages)).toEqual([]);
    expect(new Set(Object.values(headers)).size, `the refusal's own headers are the same in every state: ${Object.values(headers)[0]}`).toBe(1);
    // The accounts are real, so the refusals above are about their states: the right password signs an active one in.
    const control = await attempt(ACCOUNTS!.states!.activeC.email, ACCOUNTS!.states!.activeC.password);
    expect([control.status, control.location], 'CONTROL: an active account with its password is not refused').toEqual([302, `${ORIGIN}/`]);
  });

  test('AC3 every state takes the same time to refuse: medians of 8 interleaved samples within 50 ms', async () => {
    const samples: Record<string, number[]> = Object.fromEntries(Object.keys(states).map((state) => [state, []]));
    for (let round = 0; round < 8; round += 1) {
      for (const state of Object.keys(states).sort(() => Math.random() - 0.5)) {
        const { email, password } = states[state]!();
        const refusal = await attempt(email, password);
        expect([refusal.status, refusal.location], `${state} was refused`).toEqual([302, REFUSED]);
        samples[state]!.push(refusal.ms);
      }
    }
    const medians = Object.fromEntries(Object.entries(samples).map(([state, ms]) => [state, median(ms)]));
    console.log('refusal medians (ms):', JSON.stringify(Object.fromEntries(Object.entries(medians).map(([k, v]) => [k, Math.round(v)]))));
    expect(timingOutliers(medians)).toEqual([]);
  });

  test('CONTROL: a page that names a state, or says more, or differs, is reported', () => {
    const page = `<main><p role="alert">${SENTENCE}</p><input type="hidden" name="_csrf" value="a"></main>`;
    expect(pageProblems({ one: page, two: page.replace('value="a"', 'value="b"') }), 'only the CSRF value differs').toEqual([]);
    expect(pageProblems({ one: page, two: page.replace('</main>', '<span hidden>locked</span></main>') })).toEqual([
      "two's page differs from one's", 'two: says "locked"',
    ]);
    expect(pageProblems({ one: page.replace(SENTENCE, 'This account is suspended.') })).toEqual([
      'one: alerts ["This account is suspended."]', 'one: says "suspended"',
    ]);
  });

  test('CONTROL: the medians measured before auth 76c4a913 fail the timing check, and those after pass', () => {
    const before = { active: 507, unknown: 9, pending: 6, suspended: 7, locked: 8, deleted: 7 };
    const after = { active: 504, unknown: 496, pending: 495, suspended: 498, locked: 500, deleted: 490 };
    expect(timingOutliers(before)).toEqual(['active 507 ms against 8 ms']);
    expect(timingOutliers(after)).toEqual([]);
  });

  test('AC5 records T136 in tasks.md', () => {
    const tasks = readFileSync(new URL('../../spec/frontend/tasks.md', import.meta.url), 'utf8');
    expect(tasks).toMatch(/136\. \*\*Enumeration gate\.\*\*[^\n]*Verifies `identityErrorsIndistinguishableAcrossAccountStates`/);
  });
});
