<!-- MODEL: Claude Opus 5 — post-Phase-13 amendment, on the owner's decision. -->

# frontend · T54 · OQ-T54-4 — the owner reversed the no-action decision

| | |
|---|---|
| **Decided** | 2026-11-30, by the owner: **R15's import of "the uniform failure of R4" carries BOTH halves** |
| **Produces** | this artifact, `14-mutation-harness.py`, `14-mutation-run.txt` |

| | |
|---|---|
| **Whole suite** | **2214 / 2214** (2213 **+ 1** new case) · `tsc` 0 · `oxlint` 0 |
| **Harness** | **13/13 regressions killed**, 1 canary, **0 survivors**, **0 broken**, **0 disagreements** |
| **Files** | **6** |

---

## 1 · What changed

R4 requires *"one uniform failure message **with a neutral resend action**."* T54 shipped the message alone.
The owner decided the import carries both halves, so the failure state now offers **one** action — a
`TextLink` to `/app/reset/request`. **This also closes OQ-T52-3**: nothing in the bundle linked to that
screen.

| | |
|---|---|
| `i18n/catalogue.ts` | `passwordReset.failureAction: 'Request a new link'`, **plus two comments this change falsified** |
| `features/account/PasswordResetScreen.tsx` | the failure branch becomes a fragment; `PASSWORD_RESET_REQUEST_PATH` imported |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | the key-set pin — **the pin that caught T48 and T49** |
| `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | **the count pin, 7 → 8 — see §2** |
| `features/account/passwordResetFailureUsesSameUniformMessage.test.tsx` | the no-action case reshaped; one case added |
| `.ai/.../14-*` | the amendment harness and its run |

## 2 · The sixth file was a surprise, and it is the same lesson twice in one task

I predicted **five**. T53's provenance case **counts** the catalogue section and pinned it at **seven keys**;
the key-set pin in `screensRenderThrough…` **lists** them, and I updated the list by hand without looking for
a count.

**Phase 2 of this very task quoted the comment that warns about this** — *"Knowing a file holds four pins is
not knowing which one your change trips (D-T49-3)"* — and I then made a variant of it, in a different file,
one phase after closing the task. **The suite caught it; my file list did not.** The pin now carries the
history.

## 3 · Two comments this change falsified, rewritten rather than left

| | |
|---|---|
| `catalogue.ts` **verify** section | said `failureAction` is verify's own *"because a reset failure does not offer to resend a verification email."* Literally true, now **misleading** — not resending a verification email is not the same as offering nothing. Narrowed to name OQ-T54-4 |
| `catalogue.ts` **passwordReset** section | recorded OQ-T53-5 as *"the contract declares only 204, so nothing here can tell those two apart yet."* **T54's own Phase 0 measured that false** — the server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR` and orders the checks so they cannot co-occur. **The comment survived the task that refuted it**, which is exactly the rot Phase 12 looks for |

## 4 · The case changed shape rather than being replaced

`offers NO action…` became **`offers EXACTLY ONE action, the reset-request form, on every origin`**:
one anchor, `href` equal to `/app/reset/request`, text equal to the catalogue's, and **no button** — on all
three origins. *"Offers an action"* would be satisfied by a link to anywhere.

**And one case is new:** `keeps the ACTION reason-free too, not just the message`. **L4's uniformity covers
the control as much as the sentence**, and *"Request a new link — that one expired"* would otherwise pass:
the whole-screen case would see the needle, but the guard permits needles that are part of the screen's own
copy. The action's copy now goes under the vocabulary on its own.

## 5 · The rows

| Row | Kills | |
|---|---|---|
| **TR79** the action leads to **sign-in** instead — same copy, different `href` | **1** | **the sharp row.** Every text comparison stays true, because only the `href` moved. This is what proves the target assertion carries information rather than decorating the case |
| **TR78** the action is **removed** — exactly what T54 shipped before the reversal | 15 | the action is part of `FAILURE_TEXT`, so its absence is a uniformity failure like any other |
| **TR72** a **second** action appears | 15 | `exactly one` stops being true |
| **TR77** a **button** appears beside the action | 15 | the anchor count alone cannot see it |
| **TR80** the action's copy **names a reason** | 3 | the new case, `names no reason`, and the problem-document case — **the same needle overlap TR68 produced**, and legible for the same reason: the guard |
| TR67–TR71, TR73–TR76, canary | unchanged | all still kill |

## 6 · Open

| | |
|---|---|
| **OQ-T52-3** | **CLOSED** by this amendment — `/app/reset/request` is now reachable from the failure state |
| **OQ-T54-4** | **CLOSED** — the owner decided yes |
| **OQ-T53-5** | still **task 56's**: a contract gap, with the catalogue comment now stating it correctly |
| **Carried** | FU-T52-1 · **FU-T43-2 (sixth copy)** · OQ-T43-9 · FU-T49-1 · FU-T42-1 |

---

**Amendment complete. T54 remains CLOSED PASS, now with the action. Next is task 55.**
