<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T69 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

| | |
|---|---|
| **Named suite** | **25 / 25** |
| **Whole suite** | **2505 / 2505**, 54 files |
| **Harness** | **25 rows** · **24 / 24 killed** · canary killed · **0 survivors** · **0 broken** · **0 disagreements** |
| **Per-case coverage** | **25 / 25** · **12 sole-witness rows** |

---

## 1 · Citation check

Kimi's figures reproduce Phase 7 exactly, and every file-and-line claim it makes checks out. Its I16 is the
only finding with a measurable error, and it is in the **explanation**, not the count.

| Claim | Verdict |
|---|---|
| no `recoveryCodesNeverPersistedClientSide` under `auth/` (I1) | ✅ |
| `writtenThrough` shared by sweep and control (I2) | ✅ |
| AC2 spies both history APIs; AC3 samples `location.href` (I3) | ✅ |
| AC5 covers `window.name` **and** `document.title`, with controls (I4) | ✅ |
| `MfaEnrollmentScreen.tsx:40` names the exact APIs AC9 forbids (I6) | ✅ |
| AC8 slices `PERMITTED_WRITERS` rather than searching the file (I10) | ✅ |
| `loginChallengeRunsInsideSasFlow` appears in **11 of 24** rows (I16) | ✅ **count right** |
| …"likely sensitive to global `fetch` stubs or `retainAccessToken`" (I16) | ❌ **wrong, §2** |

## 2 · I16's diagnosis is wrong, and the distinction is the one this task was built on

Kimi reads the co-firing file as a flow sensitivity. **It is not.** The cases that actually fire there are a
**permitted-hit table** and a **module-name census** — accounting scans that move because a mutant changes
how many times something is *spelled* in the tree.

They measure nothing about persistence. That is the `TR-T68-7` shape, and it is exactly why the
`own`/`inherited` column had to be repaired (Phase 7 §3.1) before any of this run could be read: for 23
rows that column was crediting kills to T68's suite. A reader taking I16's explanation at face value would
conclude those eleven rows have a second, independent witness. **They have a counting coincidence.**

## 3 · Phase 7's question 3 had an answer, and Phase 8 did not look for it

Phase 7 asked whether further **keyless** surfaces exist — no key for an inventory to reject, no `setItem`
for an allowlist to catch — of the kind Kimi's own Phase 3 had added as `window.name`. Phase 8 does not
mention the question.

**Measured: the SPA has two production `BroadcastChannel` modules.**

| | |
|---|---|
| `api/crossTabRenewal.ts:82, :140` | constructs a channel, `postMessage`s a renewal outcome to sibling tabs |
| `api/crossTabSignOut.ts:115-123, :152-156` | the same for sign-out |
| jsdom | **no `BroadcastChannel` at all** (measured: `undefined`) |

So it is the same class as `window.name`, and like `indexedDB` it can only ever be a **text** claim. And
nothing sweeps a channel for a recovery code: T22 covers **tokens** there, and task 26's `A_RECOVERY_CODE`
needle never drives MFA, so it has nothing to find.

### 3.1 · Only the narrow half is this task's

**The discipline here is the same D5 that kept L3 out of the authority line.** R11 clause 5 is about
*storing*. Whether `crossTabRenewal`'s own payload could ever carry a code is that module's business and
T22's, and asserting on it from here would annex another module's rules — the mirror of the clipboard
mistake AC14 exists to avoid.

**Taken:** AC9 now also asserts the **MFA files reach for no channel API** (`BroadcastChannel`,
`SharedWorker`, `postMessage`), labelled as text beside the three jsdom-absent APIs, with `TR-T69-25` as
its witness.

**Recorded, not taken:** `FU-T69-1` — the cross-tab channel's *payload* is a keyless surface whose contents
no suite sweeps for secrets other than tokens. It belongs with T22's channel cases or with whoever next
touches `crossTab*`.

## 4 · `TR-T69-25` survived its first run, because the row was a no-op

The row's text described a channel leak; its edit changed a **comment**, which AC9 strips. The string
replacement meant to build it never matched, so it was a no-op wearing a strong description — and it
**survived**, which is how it was found.

Eighth instrument fault in this task, sixth of mine. Rebuilt against the setter line: `KILLED/own`, AC9's
channel scan its witness.

**The pattern across this task is worth stating plainly: every fault was found by the harness disagreeing
with its own paperwork, never by reading the code.** Three rows of bad codegen, a column measuring another
task, a control that did not share its sweep's code, an unguarded vacuity guard, a row whose premise was
false, a row that was a no-op, and one case nothing targeted.

## 5 · Disposition of all sixteen findings

| | | |
|---|---|---|
| I1 | the `features/mfa/` deviation accepted | **agreed** — the evidence is in Phase 4 §2; `noClientSideBreachLookup` is the precedent |
| I2–I8, I10–I14 | positive | **accepted**, no action |
| I9 | `TR-T69-9` honestly inherited | **accepted.** Kimi describes it as "the implementation tried to claim sole ownership and the harness proved it could not" — accurate, and the correction went to the claim |
| I15 | tenth transport helper | **accepted**, tracked under `FU-T43-2`; not T69's to fix |
| **I16** | co-firing suite | **count accepted, explanation corrected — §2** |

## 6 · What Phase 8 did not examine

Said plainly, because an all-positive review is the easiest kind to over-read:

1. **Phase 7's question 3** — answered here, and it produced a new case and a new follow-up (§3).
2. **Phase 7's question 1** — whether AC7 should exist at all now that it cites another suite for the
   surface, rather than living as a header note. I9 endorses the `inherited` recording without engaging the
   question. AC7 stays, on the narrow claim it can make; the question stays open for anyone narrowing it.
3. **Phase 7's question 2** — AC14 is *designed* to fail when T70 builds a copy affordance. I12 calls it
   correct without addressing whether a case built to fail on a planned change is the right instrument.
4. **T67's `F6`** — `WWW-Authenticate` is not CORS-safelisted, so T67's D1 degrades silently cross-origin.
   **Carried unexamined by three Kimi reviews now.**

## 7 · Carried

`FU-T69-1` (new, §3.1) · `FU-T68-1` clipboard → T70 · `FU-T68-2` the shared MFA scope scan → whoever next
narrows it · `FU-T43-2` tenth transport helper · `FU-T67-1` `useMemo` the QR encode · T67 `F6` ·
`OQ-T57-3/4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T42-1`, `FU-T56-1`, `FU-T39-1`, `FU-T07-1`, `R26`.

**Phase 9 complete.**
