<!-- MODEL: Claude Opus 5 — Phase 4 (Frozen Task Brief). -->

# frontend · T56 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy (R17 clause 1) |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` |
| **Status** | **FROZEN** |

> 56. **Breach rejection shows server copy.** A breach rejection shows the server's message as returned.
> Verifies `breachRejectionShowsServerMessageWithoutClientLookup`. Cites R17.

---

## 1 · Two of Kimi's findings rest on an artifact it did not open

**F1** says *"no `01b-blockers-cleared.md` artifact exists to record when or why"* and **F3** says *"the brief
mentions OQ-T56-4 but does not decide it."* `01b-blockers-cleared.md` was committed in **`9281a739`**,
before the brief Kimi consumed, and it records the owner's decision in a table. Both findings are
withdrawn on the facts.

**F10's line numbers are wrong** — `:271-291` is the success case. Its *concern* is real: `account.failureMessage`
is asserted in **six** places in T55's suite (`:267, :305, :346, :357, :489, :494`).

## 2 · F5 is false, and so was my own brief — measured, not read

Both Kimi's F5 and this task's own Phase 2 §3 claimed that `parseAs: 'stream'` leaves the typed `error`
unpopulated, so the screen must parse the body by hand.

**`parseAs` is consulted only inside `if (response.ok)`.** The error branch calls `response.text()` then
`JSON.parse` unconditionally. Measured against the real client:

| reply | `typeof error` | `error.detail` |
|---|---|---|
| well-formed `problem+json` | **object** | **the sentence** |
| malformed body | **string** | `undefined` |
| empty body, `content-length: 0` | **undefined** | `undefined` |

**So there is no manual parsing.** T175's protection and T56's need coexist untouched: the library parses
nothing on success and parses the problem document on failure. **AC7's three shapes are measured facts**,
not defensive guesswork — and `error` being a *string* or `undefined` is the exact hazard a naive
`error.detail` would hit.

## 3 · The status branching is DECIDED BY EXISTING INSTRUMENTS, and F4 was the best finding

F4 asked what 409 and 500 should do, and the suites already answer it. **Both registration suites send
409 and 500 today and expect navigation to `register/sent`:**

- `registrationAcknowledgementIsIdenticalForExistingAndNewEmails.test.tsx:218` → **409**
- `registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx:853-854` → **409, 500**

That is T47 and R2 doing their job: the acknowledgement is identical, so a caller learns nothing. The
branch is therefore **not** `response.ok`:

> **FROZEN:** registration stays on the form **only** for a `400` whose `type` is `validation-error`.
> **Every other status — 202, 409, 500 — navigates to `register/sent` as it does today.**

**Had this branched on `response.ok`, both suites would have broken and T47's enumeration protection would
have been weakened.** `ChangePasswordScreen` may branch on `response.ok` because it has no uniformity
requirement; registration may not. The two screens are deliberately asymmetric and a case must say so.

## 4 · Open questions, decided

| | Decision |
|---|---|
| **OQ-T56-5** mismatch copy | **Its own catalogue string.** The point of reading `type` is that the two 400s read differently; reusing one string throws that away. |
| **OQ-T56-6** raw `detail` | **Rendered through `<Text>`**, React escapes it, no `dangerouslySetInnerHTML`. A case asserts the screen contains no such call, because this is the first string in the SPA displayed from a **response body** rather than the catalogue. |
| **OQ-T56-7** clear the field | **Left filled.** The visitor must edit the password, and the field is `type="password"` so nothing is exposed. Clearing would also discard a long passphrase over one policy word. |
| **OQ-T56-8** *(new)* | **`detail` is shown verbatim, never matched.** The screen must not test `detail` for the word "breach" to decide anything — three policy reasons share `validation-error` and R17 asks for the message *as returned*. A row plants a substring test. |

## 5 · Acceptance criteria (frozen)

| | Criterion |
|---|---|
| AC1 | 400 `validation-error` on `/accounts/me/password` renders `detail` **verbatim** |
| AC2 | 400 `current-password-mismatch` renders **its own** copy; `detail` is absent and that absence is handled |
| AC3 | 400 `validation-error` on `/accounts` keeps the visitor **on the register form** and renders `detail` verbatim |
| AC4 | registration's `202` path is unchanged — `register/sent`, R2's identical acknowledgement |
| **AC5** | **409 and 500 on `/accounts` still navigate**, so T47's uniformity is preserved |
| AC6 | neither screen composes breach copy; the rendered string **came from the response** |
| AC7 | `error` as a **string** or **`undefined`** falls back to generic copy and crashes nothing |
| AC8 | `parseAs: 'stream'` is retained on both calls and nothing parses on the success path |
| AC9 | T57's no-client-lookup clause is **cited, not duplicated** |
| AC10 | `ChangePasswordScreen`'s header comment is **rewritten** — it currently says *"do not add a reason here while the contract is silent, and do not read the body to find one"*, which this task reverses |
| AC11 | `D-T55-2` discharged; `account.failureMessage` keeps only its mismatch role |

## 6 · Harness rows (frozen)

| Row | |
|---|---|
| TR120 | a hardcoded breach sentence **instead of** `detail` — AC6 provenance |
| TR121 | a hardcoded sentence **beside** the correct read — T52's TR50 shape; must still kill |
| TR122 | registration navigates on any resolved response (today's bug restored) — AC3 |
| TR123 | registration branches on `!response.ok` instead of 400+`validation-error` — **must kill AC5**, and it is the row that would have shipped |
| TR124 | the mismatch branch renders `detail` unconditionally → empty message — AC2 |
| TR125 | `error.detail` read without guarding a string/undefined `error` — AC7 |
| TR126 | `parseAs: 'stream'` removed from a call — AC8, should break T175's pin too |
| TR127 | the screen matches `detail` for "breach" to decide what to show — OQ-T56-8 |
| TR128 | T57's citation renamed — AC9 |
| canary | every reply is 204, so no failure state is ever reached |

## 7 · Files, measured by instrument

**Will change:** `ChangePasswordScreen.tsx`, `RegisterScreen.tsx`, `i18n/catalogue.ts`, the new suite, and
`changePasswordRequiresCurrentPassword.test.tsx` (six `account.failureMessage` assertions must be
retargeted to the mismatch `type`).

**Measured NOT to change, and this is the finding:** both registration suites, because AC5 keeps
409/500 navigating. `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` will need its key count
updated when the catalogue grows.

**Phase 4 complete. The brief is frozen.**
