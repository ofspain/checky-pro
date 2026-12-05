<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T70 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Verifies** | `recoveryCodesRequireAcknowledgement` |
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Next** | **Phase 3 — design challenge (Kimi 2.7)** |

---

## 1 · What this task is

**T70 closes R11**, the requirement four tasks have been building. T68 left the absence deliberately and
named this task as its owner (`voluntaryEnrollment…:845`), so the provenance is unusually clean: three of
that case's four assertions invert when T70 lands.

**It is the first MFA task since T66 to add real interaction**, and the only one in the series whose
deliverable is a control.

## 2 · Decisions

### D1 · The acknowledgement gates an **onward affordance on the same screen**

Not a navigation and not nothing. Phase 0 §4 measured that there is nowhere to continue to: one MFA route,
and `ACCOUNT_PATH` renders `ChangePasswordScreen`. **T68's AC13 forbids adding a route**, and inverting a
predecessor's assertion needs a reason better than convenience.

So: until the visitor acknowledges, **no onward affordance exists**. After, one appears — a link to
`account`, which is where a signed-in visitor manages their account.

### D2 · Acknowledging does **not** remove the codes

Phase 1 §2.1. Nothing is stored, nothing can be re-fetched, nothing records the acknowledgement — so a
control that cleared the codes would be the fastest way to lose them. **The gate opens what comes next; it
does not revoke what came before.** AC4 asserts the codes are still on screen afterwards.

### D3 · The control is a **checkbox**, and it is the seventeenth primitive

T68 asserted the absence of **both** a checkbox and a submit control, so either choice inverts one of its
assertions. The checkbox is the better fit:

- **It is a statement, not an action.** "I have saved my recovery codes" is a claim the visitor makes about
  the world; a button is a request to do something. R11 asks for an *acknowledgement*.
- **It is re-inspectable.** A visitor can see that they ticked it. A pressed button leaves no trace, so the
  only evidence is the affordance that appeared — which is exactly the thing they are about to rely on.
- **It cannot be mistaken for the confirm step.** A second `SubmitButton` on a screen that just submitted a
  TOTP code invites the visitor to think the enrollment did not take.

No checkbox primitive exists, so T70 builds one. **It is a design-system change and carries the layer's
rules**: the ARIA contract inside, no `className`, copy passed in, and a new row in every census the
sixteen primitives are pinned by — eleven sites in
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` when T68 added `RecoveryCodeList`.

### D4 · `FU-T68-2` is paid off here, with one shared asserted table

Phase 0 §3: **three suites** forbid `/acknowledge/i`, and T68's own remainder pin asserts two of them still
do. T70 removing the needle from three lists would mean editing four files and re-pinning a fourth time.

**`FU-T68-2` says the fix is one shared asserted table, and that it belongs to whoever next narrows the
scan.** That is this task. The table names, per task, what that task's scan excludes and why — asserted once,
referenced by each suite, so the next narrowing is a one-line change with a pin that cannot be satisfied by
a comment.

**This is scope T70 did not ask for.** It is taken because the alternative is a fifth re-pin and because the
follow-up was registered against exactly this moment.

### D5 · Nothing is sent and nothing is stored

There is no operation to record an acknowledgement (Phase 1 §2) and T69 forbids persisting anything about
the codes. **AC6 and AC7 assert both**, AC7 by citing T69's instruments rather than restating them — the
discipline T69 itself used for `console.*`.

### D6 · No `beforeunload`, and the suite says why

A `beforeunload` handler would *look* like a barrier. Browsers suppress it for pages without sufficient
interaction, its dialog text cannot be set, and it would fire on every navigation away from a confirmed
enrollment including ones the visitor intends. **AC9 asserts none is registered**, and AC15 records that the
acknowledgement is a deliberateness device rather than a barrier.

### D7 · Copy-to-clipboard: **recommended out of scope**, decided in Phase 3

`FU-T68-1` deferred it here, and T69's AC14 snapshot instructs T70 to narrow rather than delete it if built.

**The argument against building it now:** the clipboard is a persistence surface outside the page, so it
reopens the question T69 just closed, and it would require narrowing T69's AC14 in the same task that adds
its first real interaction. The argument for: a visitor who cannot copy will transcribe 43-character
base64url strings containing `l I 1 O 0` by hand, which is the exact failure `font-mono` exists to mitigate.

**This brief recommends deferring to T72** (which regenerates codes and will show them the same way) **and
flags it as Phase 3's call.** It is the brief's weakest decision.

## 3 · Acceptance criteria

Phase 1 §6's sixteen, unchanged.

## 4 · Files

| | |
|---|---|
| **create** | `app/ui/Checkbox.tsx` (17th primitive) · `features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` · the shared scope table (D4) |
| **modify** | `MfaEnrollmentScreen.tsx` (the gate) · `app/ui/index.ts` · `i18n/catalogue.ts` · `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` (the primitive census) · T66's, T67's and T68's suites (D4) · T68's `gates completion on nothing` case (AC13) |
| **do not touch** | `spec/**` · `contracts/**` · `RecoveryCodeList.tsx` |

## 5 · Risks

| | Mitigation |
|---|---|
| the gate is cosmetic — acknowledging changes nothing observable | AC2/AC3 assert the affordance's absence **and** appearance; AC15 records the limit |
| acknowledging destroys the codes | **D2**, AC4 |
| a second `SubmitButton` reads as "the enrollment did not take" | **D3** |
| the primitive census is pinned in eleven places | T68's `RecoveryCodeList` addition is the worked example |
| the shared table (D4) becomes a fifth thing to re-pin | it is asserted once and referenced; the pin must not be satisfiable by a comment (T68's lesson) |
| `beforeunload` smuggled in as a barrier | **D6**, AC9 |

## 6 · Open questions for Phase 3

1. **Checkbox or button?** (D3) — the argument is about what kind of speech act R11 asks for, and I may be
   over-reading "acknowledgement".
2. **Copy-to-clipboard: now or T72?** (D7) — the brief's weakest decision.
3. **Is a link to `account` the right onward affordance**, when `account` is the change-password screen? The
   alternatives are `home` or no destination at all — just a completion message.
4. **Does `FU-T68-2`'s shared table belong in this task** (D4), or is taking unasked-for refactoring scope
   the wrong call when T70 already adds a primitive and a control?
5. **Should the acknowledgement be undoable** — can the visitor untick it, and if so does the affordance
   disappear again? Nothing in R11 says, and both answers are defensible.

**Phase 2 complete. Stopping at the Phase 3 Kimi gate.**
