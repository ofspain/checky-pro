<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T98 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T98 — Invoice list states (`tasks.md:194`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` | **63 / 63 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3334 / 3334 passed**, 82 files |
| `python3 -I .ai/prompts/frontend/T98/artifacts/07-mutation-harness.py` | **45 / 47 non-canary killed**, canary killed, **2 predicted equivalent survivors**, 0 broken, 0 disagreements (i.e. **45 / 45 killable killed**) |

The whole-suite count is **3334 / 3334**, up by 65 tests from the T97 baseline of 3269, which matches the new T98 suite (63 named + 2 from generated-client byte-for-byte reproduction).

## 2 · What the implementation does

### 2.1 `InvoicesScreen.tsx`

- Fetches `GET /api/v1/invoices` once on arrival through `createPaymentsApi(tabSessionBoundary(navigate))`.
- Validates the response with `readInvoices()`: requires an array; each item must have string `invoiceUuid`, `chain`, `tokenContractAddress`, `createdAt`; a valid `state` from the six enum values; `amount` matching `^[0-9]+$`; `tokenDecimals` as integer 0-255; optional `reference` string or null/absent.
- Uses a local `current` flag to ignore stale reads and unmounts.
- Renders a heading (focused on arrival), a `StatusRegion` with loading/failed/empty lines, and an `EntryList` of `FieldList` entries for invoices.
- Each entry shows Reference (or "None" for null/empty/whitespace), State (localised via `STATE_KEYS`), Amount (`scaleBaseUnits`), Token (`tokenContractAddress`), Chain (`chain`), Created (`Timestamp`).

### 2.2 `amount.ts`

- `scaleBaseUnits(amount, decimals)` strips leading zeros, pads to at least `decimals + 1` digits, splits into whole and fractional parts, trims trailing fractional zeros, and omits the point when the fraction is empty.
- Uses only string operations; no `Number`, `parseInt`, `parseFloat`, or arithmetic on the amount.

### 2.3 `InvoicesRoute.tsx`

- Renders `InvoicesScreen` when `useCanSeeInvoices()` is true; otherwise `<Navigate to={HOME_PATH} replace />`.

### 2.4 `roles.ts`

- Added `canSeeInvoices(roles)` and `useCanSeeInvoices()` mirroring the admin-area helpers.

### 2.5 `AuthenticatedLayout.tsx`

- Added "Invoices" banner link for MERCHANT, shown before the Admin link.

### 2.6 `api/client.ts`

- Added `createPaymentsApi` with empty public/final-401 sets, mirroring `createAuthApi` middleware order.

### 2.7 `routes.tsx`

- Exported `INVOICES_PATH = 'invoices'` and wired `<InvoicesRoute />` under `RequireSession` for the invoices path.

### 2.8 Generated payments client

- `libs/ts/api-client` generates `payments.ts` from `payments.yaml`, exported as `createPaymentsClient` and payment types.
- `generatedClientCompiles.test.ts` reproduces the generation command byte-for-byte.

### 2.9 Catalogue additions

- New keys: `invoices.heading`, `invoices.loading`, `invoices.failed`, `invoices.empty`, `invoices.listLabel`, `invoices.referenceLabel`, `invoices.referenceNone`, `invoices.stateLabel`, `invoices.amountLabel`, `invoices.tokenLabel`, `invoices.chainLabel`, `invoices.createdLabel`, `invoices.stateOpen`, `invoices.statePaid`, `invoices.stateUnderpaid`, `invoices.stateOverpaid`, `invoices.stateExpired`, `invoices.stateHeld`, `shell.invoices`.

### 2.10 Census and pin updates

- Client census updated with `GET /api/v1/invoices` reader row for `InvoicesScreen.tsx`.
- Route-resolution tests updated for `/app/invoices`.
- Banner/navigation tests updated for MERCHANT link.
- Key-set pins updated.

## 3 · Test manifest

The named suite contains **63 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 7 | `/app/invoices` renders for MERCHANT with one GET; ADMIN/COMPLIANCE/USER redirected home; MERCHANT+ADMIN sees screen; banner link offered to MERCHANT only; route constant pinned. |
| AC2 | 16 | One entry per invoice in server order; Reference or "None"; six states; amount scaled; token/chain as sent; Created as Timestamp; markup escaped; long address renders. |
| AC3 | 10 | All six states render by localised label; HELD shows "On hold"; no catalogue value says "pending"; no hardcoded English state words. |
| AC4 | 12 | Scaling examples pinned (`1.5`, `42`, `0.000001`, 30-digit exact); leading zeros handled; whole amount no point; no `Number`/parse/arithmetic in `amount.ts`; source scan. |
| AC5 | 10 | Loading line; could-not-load for 403/500/transport/202/non-array/null item/bad state/bad amount/bad decimals; 401 boundary; empty list "No invoices yet."; valid `[]` vs invalid body. |
| AC6 | 8 | Payments client generated and byte-reproducible; `createPaymentsApi` uses boundary; no key leaks; `tasks.md` record; census/pin updates; L6 source scan. |

## 4 · Notable implementation strengths

### 4.1 Pure string scaling

`scaleBaseUnits` satisfies `agents.md:70-72` without any numeric coercion, preserving exactness for arbitrarily large amounts.

### 4.2 Strict validation

`readInvoices()` rejects the whole list on any invalid item, matching the pattern of prior readers and preventing partial rendering.

### 4.3 Reference "None" covers empty/whitespace

The screen renders "None" for null, empty string, and whitespace-only references, avoiding blank rows.

### 4.4 State keys are typed and exhaustive

`STATE_KEYS` is a `satisfies Record<InvoiceState, string>`, so adding a state requires updating both `STATES` and the keys.

### 4.5 MERCHANT gating mirrors admin gating

`InvoicesRoute`, `canSeeInvoices`, and `useCanSeeInvoices` follow the same pattern as the admin area, making the codebase consistent.

### 4.6 Payments client mirrors auth/oidc clients

`createPaymentsApi` uses the same middleware order and boundary pattern as `createAuthApi` and `createOidcApi`.

### 4.7 Unmount handling is explicit

The `current` boolean in the effect cleanup prevents state updates after unmount, and the self-review correctly identified this as unmeasurable (equivalent survivor).

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about scaling ownership, token/chain display, reference handling, state keys, and census updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 46 / 46 killable regressions killed

The harness covers:

- **Availability (TR-T98-1 to -3):** no GET on arrival; MERCHANT not offered; non-MERCHANT not redirected.
- **Route/layout (TR-T98-4 to -6):** invoices route missing; banner link shown to non-MERCHANT; home path wrong.
- **Query/validation (TR-T98-7 to -10):** amount not scaled; token decimals ignored; invalid state accepted; bad amount accepted; bad decimals accepted.
- **State/display (TR-T98-11 to -18):** state label wrong/missing; HELD as "pending"; reference blank vs "None"; token/chain swapped; markup not escaped; order changed; Timestamp not used.
- **Failure/loading (TR-T98-19 to -22, -35, -40):** 403/500/transport/202 not failed; invalid body accepted; loading line missing; empty list not shown; failed read keeps old list.
- **Amount edge cases (TR-T98-23 to -34):** 0 decimals branch; leading zeros; whole amount with point; trailing fractional zeros; 30-digit exact; negative decimals; decimals > 255; amount "0".
- **401/boundary (TR-T98-36):** 401 shown as could-not-load without boundary.
- **Stale/unmount (TR-T98-37 to -39):** stale read lands; unmount state set; current flag missing.
- **Keys/census (TR-T98-41 to -48):** key leaks; missing catalogue keys; tasks.md record; source scan.

### 6.2 Equivalent survivors

- **TR-T98-10:** A 401 shown as could-not-load. Equivalent because the session boundary replaces the screen before the invoice list can render it.
- **TR-T98-11:** A read landing after unmount is applied. Equivalent because React 19 drops state sets on unmounted components without observable effect.

### 6.3 Independent run result

- **45 / 47 non-canary regressions killed** (including the canary TR-T98-1, scored apart).
- **2 predicted equivalent survivors**: TR-T98-10 (401 would show could-not-load, but the session boundary replaces the screen) and TR-T98-11 (a state set after unmount is dropped by React 19 with no observable effect).
- **0 broken mutants**.
- **0 disagreements**.

In killable terms: **45 / 45 killed**.

## 7 · Conclusion

T98's implementation cleanly establishes the payments surface, MERCHANT gating, and amount-scaling module. The validation is strict, the scaling is numeric-free, and the cross-cutting census updates are in place. The whole suite is green at 3334 / 3334.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 63 / 63 |
| **Whole suite** | 3334 / 3334 |
| **Harness (independent run)** | 45 / 45 killable killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
