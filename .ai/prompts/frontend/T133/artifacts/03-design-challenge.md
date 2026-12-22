<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T133 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T133 — Zero-decimal token (`tasks.md:243`; R37) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: pinning whole amounts for zero-decimal tokens without repeating every screen

T133 is a tests-only task (OQ-T133-1). The displays already handle zero decimals correctly, and the create form already refuses fractional amounts. The one measured hole is that a typed fraction of zeros past the token's decimals could be accepted by a slightly wrong check. The suite must close that hole, assert that zero-decimal amounts appear whole on every screen, and do so without duplicating the value matrices from T98–T132.

---

## 2 · Findings

### 2.1 · OQ-T133-1 must be locked to option (a): refuse `5.0` at 0 decimals

**Issue:** Option (b) would accept `5.0` as `5`. That changes production and contradicts T104's frozen rule that a typed value with more fraction digits than the token has is refused, not truncated.

**Severity:** High — behavior decision.

**Evidence:**
- OQ-T133-1: options (a) refuse, (b) accept. (a) proposed.
- `amount.ts:43`: `if (fraction.length > decimals) return null;` already refuses `5.0` at 0 decimals.
- 00 §3: "A typed fraction of zeros past the token's decimals is accepted" is the surviving mutant; production refuses both `5.0` at 0 and `2.50` at 1 today.

**Recommended brief amendment:**
> Lock option (a). `toBaseUnits('5.0', 0)`, `toBaseUnits('5.00', 0)`, and `toBaseUnits('2.50', 1)` must all return `null`. Do not change production code.

---

### 2.2 · AC1 should add one zero-decimal case per screen, citing the existing matrices

**Issue:** T98, T99, T130, and T131 already exercise zero-decimal amounts on the list, detail, and receipt. T133 needs its own name to stand for the rule, but should not rerun the full value matrix.

**Severity:** Medium — coverage and test identity.

**Evidence:**
- 00 §2 lists existing cases at 0 decimals for list, detail, receipt, and create form.
- Phase 2 question: "AC1: is citing 00 §2's cases enough, or should T133 repeat one per screen so its own name stands for the rule?"

**Recommended brief amendment:**
> For each screen, add **one** focused test that a zero-decimal amount is shown whole (no decimal point, no fraction). Cite the existing suites in a comment rather than repeating their values.
>
> Screens to cover:
> - **List:** a single row with `tokenDecimals: 0` and amount `'1200'` asserts the shown amount is `'1200'` and contains no `.`.
> - **Detail Amount / Paid / difference:** render an UNDERPAID invoice at 0 decimals and assert Amount, Paid, and Short by are all whole strings without a point.
> - **Receipt Amount:** render a receipt at 0 decimals and assert the scaled Amount is whole while the base-unit label still shows the raw digits.
>
> If an existing suite already explicitly asserts the absence of a point for that screen, the T133 test may simply reference it, but the suite should still contain at least one test per screen to make the rule traceable to T133.

---

### 2.3 · AC2 must refuse typed fractional zeros and also call `toBaseUnits` directly

**Issue:** The hole is in `toBaseUnits`: a regex mutant that ignores zeros can accept `5.0` at 0 decimals. The form shows the same behavior. Testing both the direct function and the form covers the function and its caller.

**Severity:** High — the task's unique value.

**Evidence:**
- AC2: "A typed amount for a zero-decimal token is whole: `5` is sent as `5`; `5.`, `5.0`, `5.00` and `.5` are refused, and nothing is sent. And past any token's decimals: `2.50` at 1 is refused."
- Constraint: "AC2 goes through the form, and also calls `toBaseUnits` directly: the hole is in the function, and the form shows it."
- 00 §3: the surviving mutant is "a typed fraction of zeros past the token's decimals is accepted."

**Recommended brief amendment:**
> AC2 has two parts:
> 1. **Direct `toBaseUnits` cases:**
>    - `toBaseUnits('5', 0)` → `'5'`
>    - `toBaseUnits('5.', 0)` → `null`
>    - `toBaseUnits('5.0', 0)` → `null`
>    - `toBaseUnits('5.00', 0)` → `null`
>    - `toBaseUnits('.5', 0)` → `null`
>    - `toBaseUnits('2.50', 1)` → `null`
>    - `toBaseUnits('2.5', 1)` → `'25'` (positive control)
> 2. **Create-form cases:** Render the invoices screen, fill the create form with `tokenDecimals: 0`, type each refused value, submit, and assert:
>    - the amount field is marked invalid (`aria-invalid`),
>    - no `POST /api/v1/invoices` request is made,
>    - a REACHED line confirms the form rendered.
>    - Also assert `5` at 0 decimals is accepted and posted as base units `'5'`.
>
> Include a REACHED assertion before every refusal: the form rendered and the amount field is marked.

---

### 2.4 · `.5` should be included in AC2

**Issue:** Phase 2 asks whether `.5` (no whole digit) should be in AC2. T104 already refuses it, but including it makes the zero-decimal refusal set complete and costs nothing.

**Severity:** Low — completeness.

**Evidence:**
- Phase 2 question: "Should `.5` (no whole digit) be in AC2? T104 refuses it already."
- `toBaseUnits` regex `^(\d+)(?:\.(\d+))?$` does not match `.5` because the whole part is required.

**Recommended brief amendment:**
> Include `.5` in AC2's refused shapes. It is already refused by the regex, so the test documents and pins the behavior.

---

### 2.5 · The harness must include the surviving mutant from 00 §3, written without a `-`

**Issue:** The mutant is a regex that accepts a fraction of zeros. The harness row must plant it in `toBaseUnits` without using a literal `-` character (which T98's arithmetic scan would catch for the wrong reason).

**Severity:** High — harness design.

**Evidence:**
- 00 §3: "The last was first planted with `/[1-9]/`; one case failed, and only because T98's arithmetic scan matches the `-` inside it. Planted as `/[^0]/`, nothing fails."
- Constraint: "Harness rows must include 00 §3's surviving mutant, written without a `-`."

**Recommended brief amendment:**
> Include one harness row that mutates `toBaseUnits` so a fraction of zeros is accepted when it exceeds the token's decimals. The mutation must be expressed without a `-` character (e.g., change `fraction.length > decimals` to `fraction.match(/[^0]/) === null` or similar). The AC2 direct cases will kill it because `5.0` at 0 decimals will no longer be refused.

---

### 2.6 · Owner match and REACHED assertions are required

**Issue:** T128's owner check will fail the list if `merchantAccountUuid` does not match the token's `sub`. For detail/receipt/create form, the token must be a merchant.

**Severity:** High — test validity.

**Evidence:**
- `InvoicesScreen.tsx:65`: owner check.
- Constraint: "A refusal is asserted with a REACHED line: the form rendered, and the amount field is marked."

**Recommended brief amendment:**
> Use a single merchant `sub` in the JWT and in every invoice/receipt `merchantAccountUuid`. For every refusal in AC2, first assert the create form is present and the amount field is marked invalid.

---

### 2.7 · Harness one run at a time, or two worktrees with nothing else running

**Issue:** Standard constraint, with a note that the harness should not contend with other runs.

**Severity:** Low — process.

**Evidence:**
- Constraint: "Harness one run at a time, or two worktrees with nothing else running; a light audit first."

**Recommended brief amendment:**
> Run the new suite alone, then the whole suite, then the mutation harness in two capped worktrees with no other long-running processes. The main checkout should never hold a mutant.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T133-1 | Refuse `5.0` at 0 decimals? | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T133 should be a single new test file that closes the zero-decimal typing hole and pins whole-amount display on every screen. The main design work is locking OQ-T133-1 to (a), adding one display case per screen, and thoroughly testing `toBaseUnits` and the create form against fractional zeros. The harness mutant must be expressed without a `-` so T98's scan does not accidentally kill it.

**Recommended verdict:** lock OQ-T133-1 to option (a), include `.5` in AC2, and proceed. Findings 2.2–2.5 (AC1 display cases, AC2 direct/form cases, harness mutant) are the priority. Findings 2.6–2.7 are mechanical and should be folded in.
