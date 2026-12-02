<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T56 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/01-specification-extraction.md`, `artifacts/01a-owner-decisions.md`, `artifacts/01b-blockers-cleared.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |

**Task statement, verbatim from `spec/frontend/tasks.md:105`:**

> 56. **Breach rejection shows server copy.** A breach rejection shows the server's message as returned.
> Verifies `breachRejectionShowsServerMessageWithoutClientLookup`. Cites R17.

*(Quoted from the file. T57's Phase 3 supplied a "verbatim" statement that was fabricated — zero hits in
`spec/` — so the quote above was taken by reading line 105.)*

---

## 1 · The verification name covers two clauses, and T57 owns the second

`breachRejectionShowsServerMessageWithoutClientLookup` asserts **both** that the rejection shows the
server's message **and** that no client lookup happened. T57 closed the second clause yesterday with 30
cases and its own tree-wide scan.

**T56 therefore cites T57 rather than re-proving it** — the T173 pattern, by naming the owning case's
exact assertion so a rename breaks this suite. Duplicating it would give one claim two instruments, and
T57's is the stronger: it reads every root the SPA ships from.

## 2 · What the server actually sends, measured

| | |
|---|---|
| Exception | `PasswordPolicyViolationException("Password has appeared in a known data breach")` |
| Handler | `AccountExceptionHandler:63-69` |
| Status | `400` |
| `type` | `about:blank#validation-error` |
| `title` | `"Password does not meet policy requirements"` — **generic, not the reason** |
| `detail` | **the reason**, and the copy R17 requires shown |

**The discriminator is `type`, not status, and the tell is `detail`'s absence.** On
`/accounts/me/password` a wrong current password is *also* a 400:
`about:blank#current-password-mismatch`, title `"Current password is incorrect"`, **no `detail`**.

So the two failures a change-password form can hit are distinguishable only by reading the body. **A
screen that keys on status alone cannot tell them apart**, and one that renders `detail` unconditionally
shows an empty message for a mismatch.

Three reasons share `validation-error` — blank, length and breach — and `detail` differs for each. R17
asks for the server's message *as returned*, so rendering `detail` verbatim satisfies all three uniformly
and the screen needs no vocabulary of its own. **This is the opposite of T54**, where four named reasons
had to collapse into one case because the server made them one event; here the server makes them one
*shape* with distinct copy.

## 3 · The `parseAs: 'stream'` tension, and how it resolves

Both screens in scope pass `parseAs: 'stream'`. **That is T175's fix and it must not be undone**: without
it a `202` whose body is not valid JSON made `openapi-fetch` reject, and the visitor saw nothing happen
for a registration the server had accepted.

T56 must now read a JSON body — but only on failure. T175's invariant is narrower than "always parse" or
"never parse", and its own words are:

> *"IF YOU DO NOT READ THE BODY, DO NOT LET THE LIBRARY PARSE IT."*

**Keeping `parseAs: 'stream'` and reading the error body explicitly satisfies it.** The library still
parses nothing; the success path is untouched; the failure path reads what it uses. Phase 5 measures
whether `generatedClientCallsDoNotParseBodiesTheyNeverRead`'s scan classifies these calls differently once
`response.json()` appears beside them — the scan keys on the *statement*, and that is a measurement, not
a prediction.

## 4 · Proposed acceptance criteria

| | Criterion |
|---|---|
| AC1 | A 400 `validation-error` on `/accounts/me/password` renders `detail` **verbatim** |
| AC2 | A 400 `current-password-mismatch` renders its own copy, **not** an empty message — `detail` is absent and that absence is handled |
| AC3 | A 400 on `/accounts` keeps the visitor **on the register form** and renders `detail` verbatim — the measured bug |
| AC4 | Registration's `202` path is **unchanged**: still navigates to `register/sent` with R2's identical acknowledgement |
| AC5 | Neither screen composes breach copy of its own — the rendered string **came from the response** |
| AC6 | `parseAs: 'stream'` is retained on both calls, and the library parses nothing |
| AC7 | A malformed or absent problem body does not crash either screen; it falls back to existing generic copy |
| AC8 | T57's no-client-lookup clause is **cited, not duplicated** |
| AC9 | `D-T55-2` is discharged — `account.failureMessage`'s stand-in role ends |

## 5 · Provenance is the hard part, and T52 is the precedent

AC5 is the criterion most likely to pass vacuously. **A screen interpolating a literal renders identically
to one reading the response** — T45 measured exactly that, where a screen passed 126/126 until the mutant
was applied. T52's lesson is the shape of the fix: *provenance has two ends*, and a case that asserts the
copy is "from the server" must be falsifiable by a hardcoded fallback **beside** the correct read.

So the planned rows include one that hardcodes the real breach sentence in the screen while leaving the
read in place. If that survives, AC5 measures nothing.

## 6 · Planned harness rows (TR120 onward)

| Row | |
|---|---|
| TR120 | the screen renders a **hardcoded** breach sentence instead of `detail` — AC5's provenance row |
| TR121 | a hardcoded sentence **beside** the correct read — T52's TR50 shape; must still kill |
| TR122 | registration's `.then` success arm fires on any response (today's bug restored) — AC3 |
| TR123 | the mismatch branch renders `detail` unconditionally, so a mismatch shows an empty message — AC2 |
| TR124 | `parseAs: 'stream'` removed from a call — AC6, and it should break T175's pin too |
| TR125 | the problem body is read without a guard, so a malformed body throws — AC7 |
| TR126 | the citation of T57's owning case is renamed — AC8 |
| canary | the fetch stub returns 204 for every call, so no failure state is ever reached |

## 7 · Files expected to change

**By topic** — Phase 5 will redo this **by instrument**, because T55's freeze predicted by topic and was
wrong three times:

- `features/account/ChangePasswordScreen.tsx`, `features/account/RegisterScreen.tsx`
- `i18n/catalogue.ts` (mismatch copy, and the removal of `D-T55-2`'s stand-in)
- the new suite `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx`
- **expected to need updating**: `changePasswordRequiresCurrentPassword.test.tsx` (T55's failure cases
  assert the generic message), `registrationAcknowledgementIsIdentical*.test.tsx` (T47), and possibly
  `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`

## 8 · Open questions for Phase 4

| | |
|---|---|
| **OQ-T56-5** | Does the mismatch branch get its own catalogue string, or reuse `account.failureMessage`? The latter keeps the catalogue smaller; the former lets the two 400s read differently, which is the point of distinguishing them. |
| **OQ-T56-6** | Is `detail` rendered raw? It is server-authored, React escapes it, and it is not HTML — but it is the first string in this SPA displayed **from a response body** rather than the catalogue, so the precedent deserves a deliberate answer. |
| **OQ-T56-7** | Does registration's 400 clear the password field? Leaving it lets the visitor edit; clearing it is the safer default. R2 says nothing. |

**Phase 2 complete.** No production or test code changed.
