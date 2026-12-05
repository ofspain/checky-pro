<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze Task). -->

# frontend · T70 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Verifies** | `recoveryCodesRequireAcknowledgement` |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Status** | **FROZEN** |

Kimi answers all five open questions and **overrules the brief's weakest decision with a better argument
than the brief's own.** Three of its factual claims are wrong and are corrected here by measurement.

---

## 1 · Phase 3, verified

| Claim | Verdict |
|---|---|
| checkbox over button — a state, not an action (§2.1) | ✅ accepted |
| **build copy-to-clipboard now** (§2.3) | ✅ **accepted — the overrule stands, §2** |
| link to `account`, labelled honestly, via `TextLink` (§2.2) | ✅ accepted |
| shared scope table now (§2.4) | ✅ accepted — and the **justification is stronger than either of us had**, §4 |
| undoable: untick hides the affordance (§2.5) | ✅ accepted |
| nothing sent, nothing stored (§2.6), no `beforeunload` (§2.7) | ✅ accepted |
| **census "union becomes 14, derived set becomes 9"** (§3.3) | ❌ **invented, §3** |
| **the shared table's five rows** (§2.4) | ❌ **three rows are wrong and one task is invented, §4** |
| focus "should move to it or to the heading" (§4.2) | ⚠️ **under-specified, §5** |

## 2 · The clipboard overrule is accepted, and measurement strengthens it

Kimi's argument is better than my brief's:

> *"A checkbox that says 'I have saved these' when saving is practically impossible is weaker than it
> looks."*

That is right, and it is the point my D7 missed: **T70 asks the visitor to attest to something the UI gives
them no reasonable way to do.** Ten 43-character base64url strings containing `l I 1 O 0`, transcribed by
hand, is the failure `font-mono` exists to *mitigate*, not to make acceptable.

**Measured, and it makes the decision easier rather than harder:** jsdom has **no `navigator.clipboard`**
(`undefined`). So:

- T69's AC14 could only ever have been a **source scan** — there was no API to spy on.
- T70's copy action, by contrast, is tested by **stubbing** `navigator.clipboard.writeText`, which makes it
  **directly observable**: what was written, how many times, and that the codes stayed on screen.

**So building it converts a text-only claim into a behavioural one.** That is the opposite of reopening a
closed surface.

**Frozen:** a visitor-initiated copy control; codes remain visible after copying; copying is **not** required
before acknowledging; T69's AC14 is **narrowed to `MfaEnrollmentScreen.tsx` with the gate asserted**, per
that case's own failure message — *"narrow this case to that file and assert the gate — do not delete it"*.

## 3 · The census numbers are invented; the real ones are measured

Kimi's §3.3 says *"union becomes 14, derived set becomes 9, etc."* **No such pins exist.** Measured in
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`:

| pin | line | value today | with `Checkbox` |
|---|---|---|---|
| `RENDER_SITES` | `:344` | **15** | **measure** — grows only if a new screen renders |
| `PRIMITIVES` | `:346` | **16** | **17** |
| a derived list | `:375` | **15** | measure |
| **the union of the two pinned lists** | `:406` | **31** | **measure — do not predict** |
| `ELEMENT_COUNT_EXCEPTIONS` | `:520` | **6** | 6 or 7, depending on the primitive's tag count |

T68 hit this exact error in its own freeze — it predicted the union would reach 34 and measured 31 — and
recorded that the union is `RENDER_SITES ∪ PRIMITIVE_FILES`, not the two catalogue lists. **This is the
fifth or sixth recited table to be wrong in this pipeline.**

**Frozen: every census number is derived from a failing assertion, never typed from a prediction.**

## 4 · The shared table: Kimi's rows are wrong, and the real reason for the table is better

**Derived from the three files, not recited:**

| suite | line | needles | count |
|---|---|---|---|
| T66 `enrollmentBeginShowsProvisioningUriAndQr` | `:1259-1261` | `acknowledge`, `disable`, `regenerate` | **3** |
| T67 `enrollmentConfirmRequiresLiveCode` | `:1052-1053` | + `currentPassword`, `PasswordField` | **5** |
| T68 `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce` | `:807-811` | + `recovery-codes` | **6** |
| **T69** | — | **none — it has no such scan at all** | **0** |

Kimi's table gets T67 and T68 wrong and **invents a T69 row** (*"`acknowledge` (to be removed)"*). T69's
only mention of the word is prose about the clipboard deferral.

### 4.1 · The real finding: three lists, one file, and they disagree

**All three scans read the same file** — `stripComments(await read(SCREEN))`, where `SCREEN` is
`features/mfa/MfaEnrollmentScreen.tsx` (verified in all three).

So three suites run **three different needle lists against one file**, and the effective rule is their
**union**, which no single list states and no reader can discover without opening all three. T66's list
permits `currentPassword` while T67's and T68's forbid it **in the same file**.

**Two consequences that decide the design:**

1. **Removing `/acknowledge/i` from fewer than all three narrows nothing** — the union still forbids it. The
   "narrowing" only works in triplicate, which is exactly the failure `FU-T68-2` named.
2. **A reader of any one suite is misinformed** about what the screen may contain.

This is a better justification than "it erodes a needle at a time", and it is the argument the freeze
records.

**Frozen:** one module exporting the per-task table; each MFA suite asserts **its own row** and applies the
**union**; T70's AC12 pins the table's contents so a row cannot be emptied silently, and the pin must not be
satisfiable by a comment (T68's lesson).

## 5 · Focus is specified, not left to "should"

Kimi's §4.2 says focus *"should move to it or to the heading"* — two different behaviours. T68 already
settled this surface: focus stays on the **heading** after confirmation, so the visitor reads from the top,
and the list carries `aria-describedby` to the warning.

**Frozen:** the acknowledgement control appearing **moves no focus**. It is added below content the visitor
is already reading; stealing focus to it would skip the warning the acknowledgement is *about*. When the
affordance appears on tick, focus **stays on the checkbox** — the visitor's own position. **No focus trap,
no `autoFocus`.**

## 6 · Frozen decisions

| # | |
|---|---|
| **D1** | the acknowledgement gates an **onward affordance on the same screen**; **no new route** (T68's AC13 stays true) |
| **D2** | acknowledging **does not remove the codes** |
| **D3** | the control is a **checkbox**, the **17th primitive**, built in `app/ui/Checkbox.tsx` |
| **D4** | **undoable** — untick hides the affordance |
| **D5** | **nothing is sent** (no operation exists) and **nothing is stored** (T69 forbids it); AC7 cites T69's instruments |
| **D6** | **no `beforeunload`**, and the suite records that the gate is a deliberateness device, not a barrier |
| **D7** | **copy-to-clipboard is built** — §2 |
| **D8** | the onward affordance is a `TextLink` to `account`, labelled with its destination, never "Finish" |
| **D9** | one **shared scope table**, three real rows, union applied — §4 |
| **D10** | **every census number is measured**, never predicted — §3 |
| **D11** | the acknowledgement **moves no focus**; the affordance appearing moves no focus — §5 |
| **D12** | the authority is R11's *"with an explicit acknowledgement"*; **"explicit"** rules out inferring it from navigation, a pre-checked control, or time on page |

## 7 · Frozen acceptance criteria

Phase 1 §6's sixteen, amended by Phase 3 and this phase:

| AC | |
|---|---|
| **AC1** | after confirmation the codes render **and** an acknowledgement control renders with them |
| **AC2** | the onward affordance is **absent** until the visitor acts; the control is not pre-checked |
| **AC3** | ticking reveals the affordance; **unticking hides it again** |
| **AC4** | **the codes stay on screen** after acknowledgement, and after copying |
| **AC5** | the control's accessible name says **what** is acknowledged |
| **AC6** | **no request** follows the acknowledgement or the copy |
| **AC7** | **nothing is persisted** — citing T69, not restating it |
| **AC8** | a remount shows no codes and remembers no acknowledgement |
| **AC9** | **no `beforeunload`** is registered, and navigating away is not an acknowledgement |
| **AC10** | **no new route** |
| **AC11** | keyboard-operable; the control follows the list in document order; **no focus theft** (D11) |
| **AC12** | the **shared table** is asserted, each suite applies its row, the union is what holds — §4 |
| **AC13** | T68's `gates completion on nothing` case is **narrowed, not deleted** |
| **AC14** | **copy writes every code exactly once** to a stubbed clipboard, leaves the codes visible, and is **not** required before acknowledging; T69's AC14 is narrowed to this file with the gate asserted |
| **AC15** | the limits are written: **no barrier, no record, no `beforeunload`**, and the clipboard is the OS's after the write |
| **AC16** | the authority is R11's clause, and the **sense** of "acknowledgement" is stated (it means the opposite elsewhere in this spec) |
| **AC17** | the `Checkbox` primitive obeys the layer: ARIA inside, no `className`/`style`, copy passed in, counted in **every** census pin |

## 8 · Not this task's

Disable MFA and the password (T71) · regenerating codes (T72) · the cross-tab channel payload
(`FU-T69-1`) · the transport helper's ten copies (`FU-T43-2`) · `spec/` and `contracts/`.

**Phase 4 complete — FROZEN.**
