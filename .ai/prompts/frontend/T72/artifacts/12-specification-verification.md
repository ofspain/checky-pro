<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T72 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |
| **Produces** | `artifacts/12-specification-verification.md` |

## 1 · R13, verbatim, clause by clause

> **R13.** WHEN an authenticated user asks to regenerate recovery codes, THEN the SPA SHALL show the new set
> exactly once, as in R11. Blocked on Q1. (backend T19)
> — `requirements.md:39-40`. `tasks.md:138`: *"Regenerated recovery codes show exactly once. Verifies
> `regenerateRecoveryCodesShowsOnce`."*

| Clause | Where it is met | Verdict |
|---|---|---|
| "an authenticated user" | `/app/account/mfa` (`routes.tsx:119`, `:214`) sits under the authenticated layout; the call goes through `tabSessionBoundary` with a bearer. | **MET** |
| "asks to regenerate" | An explicit `ActionButton` (`MfaEnrollmentScreen.tsx:837`) opens a credential form; nothing regenerates on arrival. **Unlike T71's R12 reading (`OQ-T71-5`), this "ask" is a click**, because regenerating destroys a working set and a screen visit must not cost one. | **MET** |
| *(the operation)* | `POST /accounts/me/mfa/recovery-codes` with `PasswordAndTotpRequest` (`:483-502`). R13 itself names no credentials; the **contract** requires both, so they are required before the call (AC2). | **MET** |
| "the new set" | The 200's `recoveryCodes` replace state (`:531`); fixtures are disjoint (0 of 10 overlapping, measured against the live stack) and AC5 asserts **no first-set code survives**, in text and in every attribute. | **MET** |
| "exactly once" | Rendered from state only, never re-fetched, never written anywhere (AC4, AC7). As in R11/T68, this is a claim **about this client**: the server can mint another set, and the header records that. | **MET, as scoped** |
| "as in R11" | One shared display, `showingCodes = 'confirmed' \|\| 'regenerated'` (`:591`): the same list, acknowledgement gate and copy control, with the gate and copy outcome **re-armed** (`:532-533`, AC6). | **MET** |

## 2 · Traceability matrix

| Requirement | Implemented? | Evidence (file:line) | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| R13 — regenerate on request | Yes | `MfaEnrollmentScreen.tsx:471-562`, `:837` | AC1, AC3 | — | AC1 placement, §3 |
| R13 — new set shown | Yes | `:531`, `:591` | AC4, AC5 | — | — |
| R13 — exactly once | Yes | `:531` (state only); no storage API in the file | AC4, AC7 | — | — |
| R13 — "as in R11" gate + copy | Yes | `:532-533` | AC6 | — | — |
| Contract: both credentials, code trimmed | Yes | `:483-489`, `:500` | AC2, AC3 | — | — |
| One request per action | Yes | ref `:202`, `:475`, `:490` | AC3 | — | — |
| 400 read by `type` (D2) | Yes | `:541-550` | AC8 ×2 | — | — |
| 401 → code, 404 → not enrolled | Yes | `:553` | AC8 | — | — |
| Failure leaves codes untouched | Yes | failure arms never call `setRecoveryCodes` (`:538-561`) | AC8 retry case | — | — |
| Final-401 (D9) | Yes | `api/client.ts:73` | AC9 ×3 | — | — |
| Announced; focus (AC10) | Yes | `<StatusRegion>` `:610`, `:633`; focus effect `:256-258`, `:289` | AC10 ×4 | — | — |
| Distinct state (D1) | Yes | `:536`, `:591`, `:633` | AC15 ×3 | — | — |
| Catalogue only, no route (Rule 3, L14) | Yes | `catalogue.ts:404-431`; `routes.tsx` unchanged | AC11 ×3 | — | — |
| Predecessors released (AC12) | Yes | five suites; T70 union empty | AC12 ×3 | — | "six" → five, §3 |
| One `<Form>` (L2 budget) | Yes | `:682` | AC14 ×2 | — | — |
| Header records limits (AC13) | Yes | suite header | AC13, AC13b | — | — |

## 3 · Deviations from the frozen brief, all recorded before this phase

1. **AC1 said the affordance appears on `'offering'` "and nowhere else".** It also renders on
   `'regenerated'`. Phase 6 §3 found this during implementation, when AC5's "offers the action again"
   failed. Offering it on `'offering'` alone limits replacement to **once per page load**, so a visitor
   who mistypes the new list while copying it cannot replace it without signing out. Every exclusion
   AC1 actually lists still holds: not on `'ready'`, `'confirmed'` or `'disabled'` (`TR-T72-16`, `-17`,
   `-66`). Kimi reviewed this at Phase 8 and accepted it. **A widening justified by R13, not a breach of it.**
2. **AC12 said "six predecessor scans".** There are five. Phase 5 §0 measured this, and T69's suite
   holds no needle list.

**No LOCKED decision is violated.**

| Rule | Check | Verdict |
|---|---|---|
| **L2** — interactive login is SAS-hosted | The password re-authenticates a management action, as in R12/R16; it goes to an `/accounts/me` path with a bearer, never an authorization endpoint. The budget row names R13. | **MET** |
| **L3 / L16** — storage | Nothing written: behavioural dump (sentinel-probed at Phase 10), no storage API in the screen, nothing in the URL or left in the DOM. | **MET** |
| **L6** — generated client only | `.POST` through `createAuthApi`; census row `reader`. | **MET** |
| **L14** — route set | No route added (AC11). | **MET** |
| **Rule 3** — catalogue | 11 `mfa.regenerate*` keys, used in both directions. | **MET** |
| **Primitives only** | No bare element (AC11). | **MET** |

## 4 · The four questions

1. **Is the task fully complete?** Yes. R13 is built on the screen it belongs to, through the contract's
   operation, with the named test `regenerateRecoveryCodesShowsOnce` at 60 cases.
2. **Does it satisfy every acceptance criterion?** Yes, all of AC1–AC15, with the two recorded readings in
   §3.
3. **Does it violate any LOCKED decision?** No.
4. **Remaining risks?**
   - **`OQ-T72-1`**: `MfaEnrollmentScreen.tsx` is 843 lines across four flows. The next task on this route
     should split management from enrollment.
   - **`OQ-T72-2`**: no cancel from the regenerate form.
   - **"Exactly once" is this client's promise.** Another tab, or a direct API call, can mint a new set
     and silently invalidate the one on screen. R13 does not ask for more, and nothing on the client can
     detect it.
   - Carried, not T72's: `FU-T43-2`, `FU-T71-1`, T67's render-value guard in `confirm`.
   - **The two spec defects in §5**, now carried by **seven** reviews.

## 5 · The two spec defects, re-measured

`spec/**` is not mine to edit. Both items from T71 §5 still stand, measured again today:

- **`requirements.md:36/38/40`**: R11, R12 **and R13** still say *"Blocked on Q1"*. `package.md` closed
  Q1 on 2026-10-08. R13 is now built as well, so the marker is false on all three requirements it is on.
- **`design.md:127-129`** still lists `accounts/me/mfa/recovery-codes` under *"Not present in `auth.yaml`
  (do NOT invent)"*. That is T72's own endpoint. `contracts/api/auth.yaml` declares it, and this task
  measured it against the running stack (Phase 4 §0). T71 predicted this would mislead T72, and it was the
  first thing T72's Phase 0 had to overrule.

## 6 · Kimi's Phase 11 manifest sums to 61 against its own stated 60

Measured per `describe` block from the suite:

| AC | Kimi | Actual |
|---|---|---|
| AC5 | 6 | **5** |
| all others | as stated | as stated |
| **Total** | **61** | **60** |

Its "15 ACs" heads a table of 17 rows (fixture, AC1–AC15, AC13b). **The verdict is unaffected**: the
reasoning per AC is sound, and its harness reading matches the run (its "72 / 72" counts the two canaries
with the 70 regressions). **This is the sixth consecutive recited table in this pipeline to be wrong.** **And this artifact's own first draft made a seventh:** eleven of its `file:line` citations were off by one to four lines (R13 cited at `:40` when it starts at `:39`, the codes write at `:530` when it is `:531`, and so on). Each was re-derived with `sed -n` before commit.

## 7 · Gates

| | |
|---|---|
| Named suite | **60 / 60** |
| Whole suite | **2659 / 2659**, 57 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Harness | **70 / 70 killed**, 2 canaries killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **60 / 60 measured**, all with this suite among the failing files |

**PASS** — R13 is met on the screen it belongs to. Two recorded readings of the frozen ACs, no LOCKED decision breached, and every case can fail for the reason it states.
