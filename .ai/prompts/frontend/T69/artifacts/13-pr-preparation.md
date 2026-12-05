<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T69 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Branch** | `spec/service-specs-and-ai-framework` |
| **Verifies** | `recoveryCodesNeverPersistedClientSide` |

| | |
|---|---|
| **Named suite** | **25 / 25** |
| **Whole suite** | **2505 / 2505**, 54 files (2480 at T68's close) |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | **25 rows** · **24/24 killed** · canary killed · **0 survivors** · **0 broken** · **0 disagreements** |
| **Per-case coverage** | **25 / 25**, **no exemptions**, 12 sole witnesses |
| **Diff** | **2 files, +690 / −1** |
| **Production code changed** | **none** |

---

## 1 · What shipped

| File | |
|---|---|
| `features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` | **new**, 25 cases in 13 blocks |
| `auth/tokensAreNeverWrittenToAnyStorage.test.tsx` | its prose deferral of *"recovery codes (69)"* now names this suite as owner |

**No production code.** That is the finding, not an omission — and **AC9 proves it** rather than asserting
it, on Kimi's Phase 3 condition that the conclusion be tested.

## 2 · The risk in this task was never a bug

The claim was **already true**, and three instruments already stood between a recovery code and a storage
surface: task 26 pins the sessionStorage carve-out at exactly four keys; T22's `STORAGE_ALLOWLIST` fails on
any storage call from an unsanctioned file, and the MFA screen is not in it; T68's AC8 spies `setItem` with
a control.

**So the real risk was decoration** — a suite named `recoveryCodesNeverPersistedClientSide` that re-asserts
what already holds, passes forever, and protects nothing. The whole task is built on the surfaces nothing
covered.

## 3 · Two findings a reviewer should read first

### 3.1 · Task 26 already sweeps for a recovery code, and it can never match

`sessionStorageHoldsOnlyTheL16Items.test.tsx:90` defines `A_RECOVERY_CODE` and `:493` searches for it across
every surface that suite touches. **Measured: that file mentions `mfa` or `totp` zero times.** It never
enrolls, so no recovery code exists at runtime for its needle to find — and its own header says so at `:48`:

> *"Where a needle is a shape that no flow here produces — a password, a recovery code, an API key — the
> case says so, and the sentinel beside it is what makes the search worth running."*

**T69 is the first suite in the tree where a real recovery code exists at runtime**, produced by the real
confirm reply, through the real route table, rendered on the real screen, and then swept for. That is the
non-redundancy argument, and it is stronger than the value-versus-key one the brief opened with, because it
does not depend on anyone choosing a clever key.

### 3.2 · Every existing sweep filters keys; `TR-T69-3` is the row that proves it matters

The codes packed into the **value** of a key the carve-out already permits:

| | |
|---|---|
| task 26 | passes — the key is in its inventory |
| T22 | passes — `auth/returnTarget.ts` is a sanctioned writer and this is its key |
| T68 | passes — no new key, and its sweep is its own flow |
| **AC1** | **kills it** |

## 4 · Five surfaces swept here for the first time

| | |
|---|---|
| stored **values** under permitted keys | AC1 |
| `history.state` | AC2 — measured first: nothing in the tree asserted on it |
| the URL — path, query, fragment | AC3 |
| **`window.name`** and `document.title` | AC5 — `window.name` has **no key and no inventory**, so no pre-existing instrument could ever have caught it. **Kimi's Phase 3 added both; my Phase 0 and Phase 1 missed them** |
| `caches`, `cookieStore`, and the cross-tab channel | AC6, AC9 — labelled **text**, because jsdom has none of them |

## 5 · The placement deviates from Phase 3, on measured evidence

Kimi recommended `auth/`, because the task is a package sweep and the existing one lives there. **The
convention is requirement-based, not instrument-shape-based:**

- `package.md:194` maps this name to **R11**; `design.md:204` assigns R11 to `features/mfa/`.
- T22 sits in `auth/` because **its** requirement (R7) is an auth requirement.
- **`features/account/noClientSideBreachLookup.test.tsx`** (`package.md:184` → R17) is already a negative,
  package-wide sweep living under `features/`.

Phase 11 accepted the deviation.

## 6 · Eight instrument faults, six mine, none found by reading code

| | Fault | Found by |
|---|---|---|
| 1 | `OWN_TESTS` named **T68's** suite — 23 rows' attribution invalid | run 1's disagreements |
| 2 | three rows emitted `${{…}}`, unparseable TypeScript | run 1's `BROKEN` |
| 3 | sweep and control held **separate copies** of the mapping | `TR-T69-14` surviving |
| 4 | **the vacuity guard was itself unguarded** | `TR-T69-18` surviving |
| 5 | `TR-T69-9`'s premise was false | run 2's disagreement |
| 6 | AC8's pin was file-scoped for a structural claim | the pin failing on arrival |
| 7 | AC9's control was targeted by no row | run 3's per-case audit |
| 8 | `TR-T69-25` mutated **a comment** — a no-op in a strong description | run 4's survivor |

Plus a ninth in Phase 12: **AC12 and AC15 sliced the header with a magic `.slice(0, 6000)`**, so a note
written below it was uncovered. Both now derive the header from the file. A pin anchored on a character
count silently stops covering whatever is added beneath it.

**Fault 4 is the one to keep.** `TR-T69-18` stops the flow driver asserting the codes *rendered*, and
thirteen blocks of negative claims then pass against a screen that showed nothing. It cannot be killed
behaviourally, so it took a source pin — now AC10, the most important case in the file. **A negative claim
about a screen that rendered nothing is free.**

**Fault 5 is the one that taught the most**, because the fix went to the *claim*. AC7 had asserted sole
ownership of module-scope caching. The codes render is gated on `status === 'confirmed'`
(`MfaEnrollmentScreen.tsx:267`), which resets on every mount, so the defect is invisible to any render
assertion — and `auth/signOutClearsMemoryAndEndsSasSession.test.tsx:670` already owns the surface
package-wide. AC7 now cites it. **Citing an existing instrument beats restating it, and claiming a surface I
could not reach would have been exactly the decoration this task existed to avoid.**

## 7 · Five runs, and the headline was misleading in three

| Run | printed | the audit said |
|---|---|---|
| 1 | `17/22, 2 survivors, 3 BROKEN` | the `own`/`inherited` column was invalid |
| 2 | `22/22, 0 survivors` | one disagreement — the **row** was wrong |
| 3 | `22/22, 0 survivors, 0 disagreements` | **one case targeted by no row** |
| 4 | `23/23, 0 survivors, 0 disagreements` | missing the surface Phase 9 found |
| **5** | **`24/24, 0 survivors, 0 broken, 0 disagreements`** | **25/25 targeted** |

A kill count answers *"did every row die?"*. The per-case audit answers *"is every case measured?"*.
**Neither answers *"is every surface rowed?"*** — which is what Phase 7's open questions were for, and why
one of them produced a new case and a new follow-up.

## 8 · Both Kimi reviews credited something that did not exist

- **Phase 8** left Phase 7's question 3 unexamined; measurement answered it with **two production
  `BroadcastChannel` modules**, a keyless surface nothing sweeps for codes.
- **Phase 11 §3.3** stated `FU-T69-1` *"is documented in the suite header"*. **It was not** — it existed
  only in a phase artifact. Same class as T68's I14, and reads identically to having the documentation until
  somebody needs it.

Both times the review was right about what *should* exist, so both times it was built. `FU-T69-1` is now in
the suite header with its measurement, pinned by AC12 — because a phase artifact is not where someone
editing `api/crossTabRenewal.ts` will look.

## 9 · R11 after this task

| clause | task | state |
|---|---|---|
| URI and QR | T66 | done |
| live code | T67 | done |
| codes shown exactly once | T68 | done |
| **not stored afterwards** | **T69** | **done** |
| *explicit acknowledgement* | **T70** | **not built** |

**One clause outstanding, and it is T70's.**

## 10 · Carried

`FU-T69-1` (new, §8) · `FU-T68-1` clipboard → T70 · `FU-T68-2` the shared MFA scope scan · `FU-T43-2`
**tenth** transport helper · `FU-T67-1` · **T67 `F6`** — `WWW-Authenticate` is not CORS-safelisted, carried
unexamined by **three** Kimi reviews · `OQ-T57-3/4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T42-1`, `FU-T56-1`,
`FU-T39-1`, `FU-T07-1`, `R26` · the four spec findings in §6 of Phase 12.

## 11 · Commits

`a8132f40` (Phase 2) → `c0ec51b1`, with Kimi's `03-design-challenge`, `08-independent-review` and
`11-test-review` pulled in between.

**Phase 13 complete. T69 closed.**
