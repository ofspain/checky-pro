<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T102 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T102 — Expired invoice (`tasks.md:197`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/expiredInvoiceShownAsExpired.test.tsx` | **20 / 20 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3496 / 3496 passed**, 86 files |
| `python3 -I .ai/prompts/frontend/T102/artifacts/07-mutation-harness.py` | **17 / 17 non-canary killed**, canary killed, **0 survivors**, 0 broken, 0 disagreements |

The whole-suite count is **3496 / 3496**, up by 20 tests from the T101 baseline of 3476, which matches the new T102 suite exactly.

## 2 · What the implementation does

### 2.1 `InvoiceDetailScreen.tsx`

- Added a conditional around the "Pay to" `FieldListItem`: it renders only when `invoice.state !== 'EXPIRED'`.
- The comment cites `payment-service/design.md:27` and T102 D2: an EXPIRED invoice's address is no longer watched, so showing it would invite a payment the platform will not record. Every other state keeps the address for paying or reconciling.
- All other invoice fields (Reference, State, Amount, Token, Chain, Created, Expires) remain unchanged for EXPIRED.

### 2.2 `InvoicesScreen.tsx`

- Unchanged. It already reads EXPIRED as "Expired" from the catalogue and shows no address in the list.

### 2.3 Catalogue

- No new keys added. Reuses `invoices.stateExpired` and `invoice.payToLabel` from earlier tasks.

### 2.4 Test suite

- `expiredInvoiceShownAsExpired.test.tsx` contains 20 tests covering:
  - EXPIRED invoice on list and detail reads "Expired" from the live body.
  - OPEN invoice with past `expiresAt` still reads "Open" (no client-side expiry).
  - EXPIRED invoice with future `expiresAt` still reads "Expired".
  - EXPIRED detail hides Pay to; OPEN, PAID, UNDERPAID, OVERPAID, HELD keep Pay to.
  - No `Date.now()` or date comparison in the invoice code (source scan).
  - No key leaks; `tasks.md` record.

## 3 · Test manifest

The named suite contains **20 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | EXPIRED invoice reads "Expired" in list and detail from live body. |
| AC2 | 4 | State is server's: OPEN past `expiresAt` reads "Open"; EXPIRED future `expiresAt` reads "Expired"; no client clock. |
| AC3 | 6 | EXPIRED detail hides Pay to; OPEN/PAID/UNDERPAID/OVERPAID/HELD keep Pay to. |
| AC4 | 3 | EXPIRED detail still shows Reference, Amount, Token, Chain, Created, Expires. |
| AC5 | 3 | No new catalogue key; no key leaks; `tasks.md` record. |

## 4 · Notable implementation strengths

### 4.1 Minimal, targeted change

Only the Pay to row is conditionally hidden; nothing else in the detail screen changes, reducing regression risk.

### 4.2 State-driven, not clock-driven

The condition uses the server-provided `state` field, not `Date.now()` or `expiresAt` comparison. This aligns with payment-service R5 (a payment may still be in flight for an OPEN invoice past its expiry) and the brief constraint.

### 4.3 Precise condition

The guard is `invoice.state !== 'EXPIRED'`, not "not OPEN", so PAID, UNDERPAID, OVERPAID, and HELD all keep the address as required.

### 4.4 Source scan for clock usage

The suite includes a scan asserting no invoice module uses `Date.now()`, `Date.parse`, or compares `expiresAt`, strengthening AC2.

### 4.5 No new catalogue keys

Reuse of existing keys keeps the change minimal and avoids translation churn.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about the owner decision, server-state test cases, and no-clock assertion were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 17 / 17 killable regressions killed

The harness covers:

- **State display (TR-T102-2 to -4):** EXPIRED shown as Open; OPEN past expiry shown as Expired; state derived from clock.
- **Pay to row (TR-T102-5 to -8):** EXPIRED shows Pay to; non-EXPIRED hides Pay to; condition uses "not OPEN" instead of EXPIRED; condition derived from clock/expiresAt.
- **Clock usage (TR-T102-9 to -11):** `Date.now()` or `Date.parse` in detail screen, list screen, or list reader.
- **Fields unchanged (TR-T102-12 to -15):** Amount, Token, Chain, Created, Expires missing or wrong for EXPIRED.
- **Failure/404/key leaks (TR-T102-16 to -18):** malformed ID not refused; 404 not shown; key name leaks.

### 6.2 Equivalent survivors

None.

### 6.3 Independent run result

- **17 / 17 non-canary regressions killed** (including the canary TR-T102-1, scored apart).
- **0 survivors**.
- **0 broken mutants**.
- **0 disagreements**.

## 7 · Conclusion

T102's implementation is a minimal, correct state-driven change that hides the Pay to address for EXPIRED invoices while preserving it for all other states. The no-client-clock rule is enforced and tested. The whole suite is green at 3496 / 3496.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 20 / 20 |
| **Whole suite** | 3496 / 3496 |
| **Harness (independent run)** | 17 / 17 killable killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
