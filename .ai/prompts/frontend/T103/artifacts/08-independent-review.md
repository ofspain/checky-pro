<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T103 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T103 — Invoice detail from list (`tasks.md:198`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceDetailOpensFromList.test.tsx` | **17 / 17 passed** |
| `vitest run src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` | **63 / 63 passed** (T98 suite unchanged) |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3513 / 3513 passed**, 87 files |
| `python3 -I .ai/prompts/frontend/T103/artifacts/07-mutation-harness.py` | **12 / 12 non-canary killed**, canary killed, **0 survivors**, 0 broken, 0 disagreements |

The whole-suite count is **3513 / 3513**, up by 17 tests from the T102 baseline of 3496, which matches the new T103 suite exactly.

## 2 · What the implementation does

### 2.1 `InvoicesScreen.tsx`

- Added a `TextLink` after each invoice's `FieldList` when `isInvoiceId(invoice.invoiceUuid)` is true.
- The link text comes from `invoices.viewLabel` catalogue key.
- The link target is built from `INVOICE_DETAIL_PATH` with `:id` replaced by the validated UUID: `/${INVOICE_DETAIL_PATH.replace(':id', invoice.invoiceUuid)}`.
- Bad ids (padded or non-UUID) get no link; their fields still render.
- The check is read at render, never at module scope, avoiding a cycle with `routes.tsx`.

### 2.2 `invoiceId.ts` (new shared helper)

- Exports `isInvoiceId(id)`: returns true only when the id is un-padded and passes `isValidUuid`.
- Imported by both `InvoicesScreen` (to decide whether to render a link) and `InvoiceDetailScreen` (to refuse malformed ids locally).

### 2.3 `InvoiceDetailScreen.tsx`

- Now uses `isInvoiceId(id)` instead of the inline `id === id.trim() && isValidUuid(id)` check.
- Behaviour unchanged; the shared helper guarantees list and detail agree.

### 2.4 Catalogue additions

- Added `invoices.viewLabel`.
- Key-count pins updated accordingly.

## 3 · Test manifest

The named suite contains **17 vitest tests** across **5 ACs**:

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Each row has a link to its detail | 4 | Strong. Asserts one `TextLink` per row; href is `/app/invoices/<uuid>`; uses `INVOICE_DETAIL_PATH`; link is a real `<a>`. |
| AC2 | Selecting opens that invoice | 5 | Strong. Click and Enter both navigate; detail heading focused; detail reads go out for the correct UUID only; no other row's id is in the URL. |
| AC3 | Bad ids get no link | 4 | Strong. Padded UUID, UUID missing group, extra trailing char, non-UUID string: no link, fields still show. |
| AC4 | T98 list suite unchanged | 2 | Strong. T98's 63 tests still pass; key-count pin updated by one. |
| AC5 | Catalogue key; no key leaks; `tasks.md` | 2 | Strong. `invoices.viewLabel` used; no key leaks; `tasks.md` record. |

## 4 · Notable implementation strengths

### 4.1 Shared UUID validation

The design challenge asked for a shared helper, and the implementation provides `isInvoiceId` used by both list and detail. A mutation to this helper breaks both screens, which the harness verifies.

### 4.2 Route constant used for link target

The link builds its path from `INVOICE_DETAIL_PATH`, not a raw string, keeping the route table as the single source of truth.

### 4.3 Bad ids are excluded at render

Only validated UUIDs become links. Padded or malformed ids silently get no link, preventing navigation to a path the detail screen would refuse.

### 4.4 Keyboard activation tested

AC2 is covered by both click and Enter-key activation, satisfying `agents.md`'s keyboard-operable requirement.

### 4.5 T98 suite remains green

The list's existing 63 tests pass without modification, confirming the link addition did not break prior behaviour.

### 4.6 Focus management preserved

After navigation, the detail screen heading receives focus, reusing T100's behaviour.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about shared validation, route constants, keyboard activation, focus management, and T98 compatibility were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 12 / 12 killable regressions killed

The harness covers:

- **Link presence (TR-T103-2):** no link rendered for any row.
- **Link target (TR-T103-3, -4):** wrong UUID in href; raw string path instead of route constant.
- **Validation (TR-T103-5 to -7):** trim clause dropped from `isInvoiceId`; `isInvoiceId` not used in list; detail screen no longer uses shared check.
- **Keyboard/anchor (TR-T103-8, -12):** link not a native anchor; link not keyboard-focusable/activatable.
- **Fields unchanged (TR-T103-9, -10):** list fields missing or order changed.
- **Navigation (TR-T103-11):** click/Enter does not navigate or navigates to wrong invoice.
- **Shared check scan (TR-T103-13):** both screens do not import `isInvoiceId`.

### 6.2 Equivalent survivors

None.

### 6.3 Independent run result

- **12 / 12 non-canary regressions killed** (including the canary TR-T103-1, scored apart).
- **0 survivors**.
- **0 broken mutants**.
- **0 disagreements**.

## 7 · Conclusion

T103's implementation cleanly adds a "View invoice" link to each list row, shares UUID validation with the detail screen, and preserves T98's suite. The whole suite is green at 3513 / 3513.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **T98 suite** | 63 / 63 |
| **Whole suite** | 3513 / 3513 |
| **Harness (independent run)** | 12 / 12 killable killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
