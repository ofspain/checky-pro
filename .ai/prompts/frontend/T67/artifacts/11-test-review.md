<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T67 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | **48 / 48 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2432 / 2432 passed**, 52 files |
| `python3 -I .ai/prompts/frontend/T67/artifacts/07-mutation-harness.py` | **39 / 39 regressions killed**, 1 canary killed, **1 declared unfalsifiable survivor**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 10 claim exactly.

---

## 1 · What Phase 10 added, and why it matters

Phase 7 ended with a clean-looking 27/27 and no survivors. Phase 10 ran a **per-case audit** — asking, for each of the 43 cases, which row kills it — and found **17 cases targeted by no row**. Writing ten rows to close that gap found three real defects in the suite itself.

### 1.1 AC3's session-ended notice case was vacuous

The case asserted `takeSignInNotice() === null`. Because `takeSignInNotice` is single-read and the sign-in screen consumes the notice to render its own copy, the store is empty whether the visitor was wrongly signed out or not. The case now asserts the visitor-visible sentence (`en.signIn.sessionEnded`) is absent on the enrollment screen.

**Verdict:** Fixed correctly. The new assertion reads what the visitor sees.

### 1.2 AC13's literal-sentence scan only caught quoted strings

A sentence drifting out of the catalogue would most naturally appear as JSX text — `<Text>Your authenticator app is set up now.</Text>` — which needs no quotes. The original scan only matched quoted sentences. The updated scan matches both shapes.

**Verdict:** Fixed correctly. The scan now guards the more likely failure mode.

### 1.3 AC16's no-password-field case checked the success render

A `200` unmounts the form (D4), so asserting no password input existed on that render was true for the wrong reason. The case now asserts the form render contains exactly one input (the TOTP field) and the success render contains none.

**Verdict:** Fixed correctly. The assertion is now tied to the render that actually matters.

These three fixes are the difference between a suite that kills all its mutants and a suite whose mutants die for the right reasons. Phase 10's headline number (39/39, 0 disagreements) was already true before the fixes, but two rows were being killed by the wrong cases. That distinction is exactly what per-case auditing is for.

## 2 · The test manifest

The named suite contains **43 logical cases**, which expand to **48 vitest tests** because AC2 and AC5 use `it.each`. All sixteen acceptance criteria from the frozen brief are covered; AC15's single case lives inside AC12's `describe` because both assert the same success render.

The manifest is well-structured:

| AC | Cases | Coverage quality |
|---|---|---|
| AC1 | 2 | Positive success assertion, route-table mount check |
| AC2 | 5 | All four failure statuses + transport rejection enumerated |
| AC3 | 5 | Token, notice, route, exactly-once, retry-to-success |
| AC4 | 4 | Header distinction, scoping to operation, declaration pin |
| AC5 | 5 | Empty/whitespace/tabs, control, trimmed-vs-raw |
| AC6 | 3 | Verbatim line, no blame, same line across statuses |
| AC7 | 1 | Double-submit guard |
| AC8 | 3 | Storage spies, code cleared on success, source scan |
| AC9 | 2 | Two-request count, off-origin source scan |
| AC10 | 4 | Label, keyboard/focus, focus transitions, `aria-describedby` |
| AC11 | 2 | Non-numeric 20-char code reaches wire, no constraints in source |
| AC12 | 3 | No recovery codes rendered/stored, `parseAs: 'stream'`, unmount on success |
| AC13 | 3 | Key-set equality, per-state keys, no literal sentences |
| AC14 | 3 | Primitive export/element census, no bare elements in screen, no `className`/`style` |
| AC15 | 1 | QR/URI unmount on success (inside AC12) |
| AC16 | 3 | Exclusion citations, scope scan, no password field |

## 3 · The mutation harness

### 3.1 Rows added in Phase 10

| Row | What it tests | Why it was needed |
|---|---|---|
| TR-T67-32 | Inverted header term + resolving renewal | Pins the post-renewal re-send now, while renewal always rejects |
| TR-T67-33 | Code written to `sessionStorage` | The thing AC8's spies exist for |
| TR-T67-34 | QR fetched from off-origin image service | The most expensive single line this screen could have |
| TR-T67-35 | `readOnly` input | Renders normally but accepts nothing |
| TR-T67-36 | Sixth unused catalogue key | The half of set equality nothing else measured |
| TR-T67-37 | Literal sentence as JSX text | The real shape of copy drift |
| TR-T67-38 | Primitive wrapped in `div` | Layout creep in the design-system layer |
| TR-T67-39 | Primitive accepts `className` | Rule 2 violation |
| TR-T67-40 | `PasswordField` added to this screen | T71 arriving early |
| TR-T67-41 | Call to T72's regenerate endpoint | Annexing a later task and invalidating fresh codes |

### 3.2 TR-T67-32 is the most important new row

It requires **two simultaneous edits** — inverting the header term so a wrong-code 401 renews, AND making `renew()` resolve — because no single mutation can reach the post-renewal re-send today. The only thing in the tree that pins this is AC3's "sends the confirm request EXACTLY ONCE" case. Until silent re-auth is built, this row is otherwise unreachable. Recording it now prevents a future silent re-auth build from re-introducing double submits for a wrong code.

### 3.3 TR-T67-3 remains honestly unfalsifiable

Moving the final-401 check above the public check changes no behaviour because no operation is in both sets. The harness records it as a declared survivor rather than counting it as killed. This is the right accounting.

### 3.4 Canary hygiene

The original canary edited `mfa.confirmAction` in the catalogue, but because the suite compares rendered strings to `en.mfa.*` by design, the edit changed both sides of the assertion and was invisible. It was only killed by accident in T66's literal scan. The replacement canary makes the submit control render the heading's words and is killed by AC13's per-state case. This is a good example of fixing a canary rather than accepting a coincidental kill.

## 4 · Notable test-design strengths

### 4.1 The boundary is tested at the right scope

AC4's third case (`scopes the rule to the OPERATION, not to the client`) drives a 401 on `GET /accounts/me` through the real `createSessionBoundary` with a stubbed token source and asserts it still renews. Without this, TR-T67-5 would be killed only by boundary suites outside T67. The own-suite case makes T67's harness result meaningful for T67.

### 4.2 F1 is tested honestly

The Phase 7 self-review noted that the spent code stays in React state. Phase 9 fixed it with `if (response.ok) setCode('')`. The test acknowledges the limitation: on success the form unmounts, so the cleared state is not reachable from jsdom. The positive half is a source scan; the negative half (code is kept on failure) is behavioural. This is honest instrumentation.

### 4.3 Recovery-code handling is pinned both positively and negatively

AC12's main case injects ten unmistakable recovery codes, asserts none appears in rendered output or storage, AND asserts the confirmed state is reached. A negative-only assertion would pass if nothing rendered at all; the positive half prevents that vacuity.

### 4.4 The failure line is tested as a claim about words

AC6's second case asserts the failure line does not blame the code with six phrasings and contains both "try again" and "start the setup again". This is stronger than checking a catalogue key, because a key can be assigned the wrong sentence.

### 4.5 The three exemptions are argued, not hidden

Phase 10 declares three cases as untargeted by any row and explains why each is still valuable:
- Route-table mount is a diagnostic whose failure would be visible through every other case.
- AC5's control is a non-vacuity check for the refusal cases.
- The spec-citation case cannot be mutated because `spec/` is never modified.

This is the right way to handle coverage gaps: explain them rather than invent rows to hit them.

## 5 · Minor observations

### 5.1 The suite is large but well-organised

At 973 lines, the test file is long, but each `describe` maps cleanly to an AC and the helper functions are well-commented. The length is justified by the number of distinct risks the task owns (401 semantics, secret handling, focus, copy, scope).

### 5.2 AC9's frozen brief wording was corrected

The frozen brief said "exactly ONE same-origin request", but T67's journey necessarily includes T66's begin request. The case asserts the ordered pair `['/accounts/me/mfa/totp', '/accounts/me/mfa/totp/confirm']`, which is stronger than the literal wording. The deviation is documented in Phase 10 §6.

### 5.3 TR-T67-20 has broad collateral

The focus-to-heading-on-failure mutant fails 41 tests across the tree. This is legitimate: moving focus off the field on a confirm failure breaks every focus-aware case in multiple suites, not just T67's. It does not look like a broken mutant.

## 6 · Conclusion

T67's test suite is now genuinely strong, not just clean by the headline numbers. Phase 10's per-case audit found and fixed three gaps that neither Phase 7's self-review nor Phase 8's independent review caught. The suite can now distinguish the chosen 401 mechanism from the rejected alternatives, scope the rule to the operation, and guard against the real ways copy and scope can drift.

The harness is clean: 39/39 regressions killed, the canary killed, one honestly unfalsifiable survivor, no broken rows, no disagreements. The whole suite remains green at 2432/2432.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 48 / 48 |
| **Whole suite** | 2432 / 2432 |
| **Harness** | 39 / 39 killed, 1 canary killed, 1 declared unfalsifiable survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
