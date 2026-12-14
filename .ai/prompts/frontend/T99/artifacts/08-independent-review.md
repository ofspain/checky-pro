<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T99 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T99 — Invoice amount is a decimal string (`tasks.md:194`, R31, L7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceAmountRenderedAsDecimalStringOnly.test.tsx` | **26 / 26 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3360 / 3360 passed**, 83 files |
| `python3 -I .ai/prompts/frontend/T99/artifacts/07-mutation-harness.py` | **10 / 11 non-canary killed**, canary killed, **1 predicted survivor** (row 9), 0 broken, 0 disagreements (i.e. **10 / 10 killable killed**) |

The whole-suite count is **3360 / 3360**, up by 26 tests from the T98 baseline of 3334, which matches the new T99 suite exactly.

## 2 · What the test suite does

T99 is a **test-only** task. It does not create or modify production files (unless a scan finds a defect). The suite proves:

- **AC1 — End-to-end on the screen:** the Amount text is derived from the received string alone, scaled by `scaleBaseUnits`. Tests include 2^53 + 1 and neighbours, 30-digit and 78-digit amounts, and `"300000"`/6 → `"0.3"`.
- **AC2 — Nothing on the path makes a number of it:** spies on `Number`, `parseFloat`, `parseInt`, and `BigInt` record no direct conversion of the amount during render; a source scan of production modules that name `amount` forbids `Number(`, `parseFloat`, `parseInt`, `Math.`, `toFixed`, `toLocaleString`, `Intl.NumberFormat`, unary `+`, and arithmetic on an amount identifier. BigInt is **allowed** for amount shifting per `agents.md:70-72` (this was the Phase 7 fix).
- **AC3 — The scan's reach cannot shrink:** the scan produces a list of production modules that name an amount and asserts it equals an expected allowlist; T100+ must add theirs.
- **AC4 — A number on the wire is never shown:** a JSON-number amount fails the read and no digits of it reach the screen.
- **AC5 — `tasks.md` record:** the task is recorded.

## 3 · Test manifest

The named suite contains **26 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 7 | End-to-end amount rendering for boundary cases (2^53±1, 30/78 digits, `0.3` example); asserts exact text under Amount. |
| AC2 | 10 | Runtime spies on `Number`/`parseFloat`/`parseInt`/`BigInt`; source scan of `InvoicesScreen.tsx` and `amount.ts` for forbidden numeric operations; sentinel checks that the scan matches something. |
| AC3 | 2 | Allowlist equals discovered modules; new modules must be added. |
| AC4 | 3 | JSON-number amount rejected; no digits leak; whole and fractional JSON numbers tested. |
| AC5 | 4 | `tasks.md` record; source-scan reach pinned; spy scope and restoration. |

## 4 · Notable implementation/test strengths

### 4.1 The Phase 7 self-review caught and fixed a real LOCKED-rule conflict

Row 9 strips leading zeros through `BigInt`. `agents.md:70-72` explicitly allows "string or bigint shifting", but T98's original scan banned `BigInt`. The T99 self-review found that T98's suite killed this legal mutant. The fix removed `BigInt` from T98's two scans and renamed the case to note BigInt is allowed. This validates the design-challenge finding in T99 §2.1.

### 4.2 Spies are scoped and filtered

The spies record only calls whose argument is the received amount string or one of its digit runs, excluding vitest/React internals.

### 4.3 Source scan strips comments and string literals

The scan avoids false positives from explanatory text or test fixtures.

### 4.4 Sentinel checks guard negative assertions

Every negative assertion is paired with a sentinel proving the selector matches something, satisfying the brief constraint.

### 4.5 Large-amount coverage is aggressive

The suite tests 2^53 + 1 and neighbours, 30-digit, and 78-digit amounts, ensuring no `Number` precision loss can hide.

### 4.6 JSON-number-on-wire is thoroughly rejected

Both whole and fractional JSON numbers are tested, with assertions that no digits leak to the screen.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about BigInt, scan reach, spy filtering, and literal handling were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 10 / 10 killable regressions killed

Because T99 is test-only, the harness mutates T98's production path (and one module outside it) and checks whether T99's suite detects the regression:

- **Amount path (TR-T99-2 to -4):** the screen no longer reads amount; the scaler returns raw base units; the scaler divides by `10 ** decimals`.
- **Number conversion (TR-T99-5 to -9):** `Number(amount)`, `parseInt`, `parseFloat`, `BigInt` (allowed survivor), `Math.pow`.
- **Scan reach (TR-T99-10):** a new module names an amount but is not on the allowlist.
- **JSON-number wire (TR-T99-11):** the reader accepts a JSON-number amount.
- **Scale edge cases (TR-T99-12):** multiplying by `10 ** -decimals` (gives float artefacts like `0.09999999999999999`).

### 6.2 Equivalent survivor

- **TR-T99-9:** BigInt leading-zero stripping. Survives because `agents.md` allows bigint shifting, and the T98 scan no longer forbids `BigInt`.

### 6.3 Independent run result

- **10 / 11 non-canary regressions killed** (including the canary TR-T99-1, scored apart).
- **1 predicted equivalent survivor**: TR-T99-9 strips leading zeros through `BigInt`. `agents.md` allows bigint shifting, and after the Phase 7 fix T98's scan no longer forbids `BigInt`.
- **0 broken mutants**.
- **0 disagreements**.

In killable terms: **10 / 10 killed**.

## 7 · Conclusion

T99's test suite effectively proves that invoice amounts travel from wire to screen as strings without numeric conversion. The Phase 7 fix to T98's BigInt scan resolved the only LOCKED-rule conflict. The whole suite is green at 3360 / 3360.

**Recommended verdict: accept the implementation/tests.**

---

| | |
|---|---|
| **Named suite** | 26 / 26 |
| **Whole suite** | 3360 / 3360 |
| **Harness (independent run)** | 10 / 10 killable killed, canary killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
