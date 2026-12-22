<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T132 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T132 — Scaling uses no Number (`tasks.md:242`; R37, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: catching numeric conversions by behavior, not by variable name

T132 is a tests-only task (OQ-T132-1). Existing guards (T98, T99, T130) catch conversions that use an `amount`-like name or that happen on the list screen. Repository understanding measured five conversions that slip through because they use unrelated names (`raw`, `typed`, `n`, `d`) or happen on screens not watched. The new suite must close those gaps with a name-agnostic source check and runtime watches on the other screens.

---

## 2 · Findings

### 2.1 · OQ-T132-1 must be locked to option (a): tests only

**Issue:** The scaling path already uses string and bigint shifting. Option (b) would introduce an amount type and touch every reader, which no requirement asks for and would be a large, risky refactor.

**Severity:** High — scope decision.

**Evidence:**
- OQ-T132-1: options (a) tests-only, (b) add a type. (a) proposed.
- `amount.ts:10-46`: `scaleBaseUnits` and `toBaseUnits` use string shifting; `baseUnitDifference` uses `BigInt`.
- Callers pass strings to `scaleBaseUnits` / `toBaseUnits` without conversion today.

**Recommended brief amendment:**
> Lock option (a). Create only `frontend/src/features/invoices/amountScalingUsesNoNumberType.test.ts` (or `.tsx` if rendering is needed). Do not modify any production file or existing suite.

---

### 2.2 · AC1 must parse the five files with Vite's `parseSync` and enumerate every numeric operation

**Issue:** A name-based scan misses renamed variables. An AST-based scan can catch every arithmetic operator, sign, increment, compound assignment, and call to `Number`, `parseInt`, `parseFloat`, `Math`, or `Intl`.

**Severity:** High — the task's core mechanism.

**Evidence:**
- AC1: "The five files are parsed (Vite's `parseSync`), and each arithmetic or bitwise operation, sign, `++`, compound assignment, and use of `Number`, `parseInt`, `parseFloat`, `Math` or `Intl` must match a written list of nine, each with what it counts."
- 00 §5: TypeScript 7.0.2's compiler API is unstable; Vite's `parseSync` is installed and parsed the five files in ~10 ms, finding both renamed conversions from §4.
- 00 §4: five mutants with renamed locals all survive today.

**Recommended brief amendment:**
> Use `import { parseSync } from 'vite'` to parse the five files:
> - `frontend/src/features/invoices/amount.ts`
> - `frontend/src/features/invoices/InvoicesScreen.tsx`
> - `frontend/src/features/invoices/InvoiceDetailScreen.tsx`
> - `frontend/src/features/invoices/ReceiptScreen.tsx`
> - `frontend/src/features/invoices/InvoiceCreateForm.tsx`
>
> Walk the AST and collect every:
> - binary arithmetic/bitwise operator (`+`, `-`, `*`, `/`, `%`, `<<`, `>>`, `>>>`, `|`, `&`, `^`)
> - unary sign (`+expr`, `-expr`)
> - update expression (`++`, `--`)
> - compound assignment (`+=`, `-=`, `*=`, `/=`, etc.)
> - call or member access to `Number`, `parseInt`, `parseFloat`, `Math.*`, `Intl.NumberFormat`
>
> Compare the collected list against a hard-coded allowlist of nine operations, each annotated with file, line, and reason. Anything not in the allowlist fails the test. Expected values in the allowlist must be literals/counts.
>
> Include a **sentinel** test that temporarily plants one of the §4 mutants (e.g., unary `+` on `digits` in `amount.ts`) and asserts the scan fails.

---

### 2.3 · AC2 must watch `Number`, `parseInt`, and `parseFloat` on the unwatched screens

**Issue:** The list is already watched by T99/T130. The detail, receipt, and create form are not. A runtime watch catches conversions that happen during render or submit on those screens.

**Severity:** High — runtime coverage.

**Evidence:**
- AC2: "`Number`, `parseInt` and `parseFloat` are watched while the detail (underpaid and overpaid) and the receipt render, and while the create form is submitted."
- T99/T130 watch only the list.
- 00 §4: detail payment amount, receipt amount, and create form typed amount conversions survive today.

**Recommended brief amendment:**
> Add a `watchConversions(digits)` helper that wraps `Number`, `parseInt`, and `parseFloat` and records any call whose argument contains three or more consecutive digits from the supplied amounts. Use long digit strings (e.g., `7041963852` and uint256-max) so they do not collide with dates, ids, or counters.
>
> Run the watch during:
> - `InvoiceDetailScreen` render with an underpaid invoice + payment.
> - `InvoiceDetailScreen` render with an overpaid invoice + payment.
> - `ReceiptScreen` render.
> - `InvoiceCreateForm` submit with a valid amount.
>
> Assert the calls array is empty in each case. Include a sentinel that calls `Number` on an amount digit run and proves the watch catches it.

---

### 2.4 · AC1's caller upkeep is justified, even though AC2 watches conversions

**Issue:** AC1 lists nine operations across five files. A new counter in a screen (e.g., `cycle += 1`) must be added to the allowlist. A unary `+` in a caller would be missed by AC2's watch if it does not receive the amount's digits (e.g., `+someIndex`).

**Severity:** Medium — trade-off.

**Evidence:**
- Phase 2 question: "Is AC1's scan worth its upkeep in the callers, or does AC2's watch suffice there? A unary `+` in a caller would then go unseen."
- 00 §4 mutants include unary `+` and `* 1` inside `amount.ts`, but callers could also introduce a unary `+` on an amount.

**Recommended brief amendment:**
> Keep the callers in AC1. The source scan is the only thing that catches a unary `+` or `* 1` that does not pass the amount's digits to `Number`/`parseInt`/`parseFloat`. To keep upkeep manageable:
> - Annotate each allowlisted operation with its exact expression and a one-line reason.
> - Separate the allowlist into `amount.ts` (scaling logic) and `callers` (UI logic). A new counter in a caller is added to the caller section with its reason.
> - The test fails with a clear diff showing the unexpected operation, so the developer knows what to allowlist.
>
> This small upkeep is justified: it prevents silent numeric routes on the scaling path.

---

### 2.5 · AC1 must not miss a helper file outside the five

**Issue:** If a new helper is extracted from `amount.ts`, the fixed file list will not see it.

**Severity:** Medium — coverage gap.

**Evidence:**
- Phase 2 question: "What numeric route does AC1 still miss? One is known: a helper in a file outside the five."

**Recommended brief amendment:**
> Before running the AST scan, compute the set of files reachable from `amount.ts` via static imports/exports within `frontend/src/features/invoices` (or `frontend/src` if broader). Assert that the explicit five-file list equals this reachable set. If a new helper file appears, the test fails and the developer adds it to the list.
>
> If dynamic traversal is too complex for this task, add an explicit assertion that the list of scanned files matches a hard-coded set, with a comment that any new scaling-path file must be added.

---

### 2.6 · The harness must include the five mutants from 00 §4

**Issue:** All five survive today, so they are the evidence the task adds value.

**Severity:** High — harness design.

**Evidence:**
- 00 §4 measured:
> 1. Detail, payment amount, through a local called `raw` — not caught.
> 2. Receipt, amount, through a local called `raw` — not caught.
> 3. Create form, the typed amount, through a parameter called `typed` — not caught.
> 4. `toBaseUnits`: unary `+` on `digits`, renamed `n` and cast — not caught.
> 5. `baseUnitDifference`: `* 1` on the result, called `d` and cast — not caught.
> 6. `scaleBaseUnits`: `Number(whole)` — caught (3 cases).
> 7. `baseUnitDifference` and `toBaseUnits`: `Number(...)` — caught by T98.
>
> The first five were planted together and passed 631/631.

**Recommended brief amendment:**
> Include five harness rows, one for each surviving mutant:
> 1. Detail payment amount converted through a renamed local.
> 2. Receipt amount converted through a renamed local.
> 3. Create form typed amount converted through a renamed parameter.
> 4. `toBaseUnits`: unary `+` on a renamed `digits` local.
> 5. `baseUnitDifference`: `* 1` on a renamed result local.
>
> All five should be killed by the new suite: rows 1–3 by AC2's watch on the detail/receipt/create screens, rows 4–5 by AC1's AST scan.

---

### 2.7 · Vite's `parseSync` is acceptable

**Issue:** The TypeScript compiler's API is unstable in the installed version, so another parser is needed.

**Severity:** Low — tooling.

**Evidence:**
- 00 §5: "TypeScript is 7.0.2. Its package exports only the version; the classic `createProgram` API is gone, and what replaces it is exported as `unstable`. Vite's `parseSync` is installed and parses TypeScript and TSX."

**Recommended brief amendment:**
> Use `import { parseSync } from 'vite'` for AC1. It is already a dependency, handles TSX, and was prototyped successfully. No new parser needs to be installed.

---

### 2.8 · Light audit and harness in two capped worktrees

**Issue:** Standard constraint.

**Severity:** Low — process.

**Evidence:**
- Constraint: "Two capped worktrees; a light audit first."

**Recommended brief amendment:**
> Run the new suite alone, then the whole suite, then the mutation harness in two worktrees with capped workers. The main checkout should never hold a mutant.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T132-1 | Is this task tests only? | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T132 should be a single new test file that closes the five measured gaps with a name-agnostic AST scan and runtime watches on the previously unwatched screens. The main design work is locking OQ-T132-1 to (a), using Vite's `parseSync` for AC1, building an explicit allowlist of the nine known numeric operations, extending the watch to detail/receipt/create screens, and including the five surviving mutants in the harness. AC1's caller upkeep is justified because it catches unary `+` and compound assignments that AC2 cannot see.

**Recommended verdict:** lock OQ-T132-1 to option (a), use Vite `parseSync`, keep callers in AC1, add helper-file coverage, and proceed. Findings 2.2–2.7 (AST scan, watch, caller upkeep, helper coverage, harness mutants, Vite tooling) are the priority. Finding 2.8 is mechanical and should be folded in.
