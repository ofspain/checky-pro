<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T108 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T108 — HELD from any state (`tasks.md:206`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving HELD renders correctly no matter what evidence the predecessor state left behind

T108 is a **test-only task**. T105 already renders HELD without a forward path; T106 adds a moved-back line when `reorgedAt` is set. T108 must now prove that HELD suppresses every predecessor state's evidence: timestamps, step names, receipts, and the FINALIZED status line. The challenge is building representative predecessor bodies and making the negative assertions tight enough.

---

## 2 · Findings

### 2.1 · The suite must build predecessor bodies and label them as synthetic

**Issue:** Only the FINALIZED → HELD body is live. Bodies for HELD from WATCHING, CREATED, SEEN, CONFIRMING, ATTESTED, and a reorged state must be built from the code. If they are not clearly labelled, future maintainers may treat them as live fixtures.

**Severity:** Medium — test integrity.

**Evidence:**
- Brief "Inputs": live FINALIZED → HELD body; built bodies labelled one per preceding state.
- Brief "Constraints": "Do not restate T105's HELD case: that one covers the minimal body."

**Recommended brief amendment:**
> Require each built body to carry a code comment: "Synthetic HELD from `<predecessor>` body. The live stack cannot produce this transition (00 §2); built from the measured FINALIZED → HELD shape by replacing state and predecessor-specific fields."

---

### 2.2 · AC3's negative assertions need precise scoping

**Issue:** AC3 says no entry text contains any forward step's name, the FINALIZED status line, or a receipt/link. This must be asserted per entry, not over the whole screen, to avoid false positives from unrelated text. It also must handle the ATTESTED body, which carries `receiptUuid`.

**Severity:** Medium — test completeness.

**Evidence:**
- AC3: "no entry's text contains any forward step's name or the FINALIZED status line ('Finalized, receipt pending'), and none shows a receipt or a link, even with `receiptUuid` set."
- Brief "Inputs": ATTESTED body has `attestedAt` and `receiptUuid`.

**Recommended brief amendment:**
> Define the assertion: for each HELD entry, `entry.textContent` must not match any of the six forward step names (`Created`, `Watching`, `Seen`, `Confirming`, `Finalized`, `Attested`) or the FINALIZED status line (`Finalized, receipt pending`). Additionally assert the entry contains no `<a>` and no element that would render a receipt identifier. This is in addition to the existing "no step list" assertion.

---

### 2.3 · The reorged HELD case must assert the moved-back line

**Issue:** AC2 says the reorged HELD entry's labels are "Status + Moved back". This verifies T106's behaviour extends to HELD and prevents a regression where HELD suppresses the moved-back line.

**Severity:** Low-Medium — regression coverage.

**Evidence:**
- AC2: "For the reorged one, the labels are Status + Moved back (T106)."
- T106 already has a HELD reorg case; T108 should reinforce it with a predecessor-specific fixture.

**Recommended brief amendment:**
> Add an explicit test: a HELD payment with `reorgedAt` set shows exactly two labels, "Status" and "Moved back", in that order, and no step list.

---

### 2.4 · The suite must avoid duplicating T105's minimal HELD case

**Issue:** T105 already tests a minimal HELD body. T108's value is in covering predecessor evidence. The brief should make it clear that the minimal case is out of scope for T108.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Constraints": "Do not restate T105's HELD case: that one covers the minimal body."
- T105 test: "HELD shows 'On hold' and no path: it is not a step, and where it was entered from is not shown."

**Recommended brief amendment:**
> State explicitly: T108 does not test a HELD body with no predecessor evidence. Its cases start from the live FINALIZED → HELD body and built variants that carry evidence from earlier states.

---

### 2.5 · Live fixture source must be cited

**Issue:** The live FINALIZED → HELD body needs provenance: when and how it was captured, and what state it came from.

**Severity:** Low — documentation.

**Evidence:**
- Brief "Inputs": "The live FINALIZED → HELD body (00 §2)."

**Recommended brief amendment:**
> Require a comment on the live fixture: "Live FINALIZED → HELD body captured on the local stack (date); see 00 §2."

---

### 2.6 · No production change expected, but failure handling must be explicit

**Issue:** The brief says "No production change expected; a failing case's fix is in `InvoiceDetailScreen.tsx` only." This boundary should be explicit so the implementation phase does not drift into new components.

**Severity:** Low — process clarity.

**Evidence:**
- Brief "Scope": "**No production change** expected; a failing case's fix is in `InvoiceDetailScreen.tsx` only."

**Recommended brief amendment:**
> State: if any T108 case fails against the T106/T105 implementation, the fix is limited to `InvoiceDetailScreen.tsx` (reader or `PaymentEntry` rendering). Do not add new UI primitives or change `paymentState.ts` unless a design defect is found.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T108 is a focused, test-only regression suite for HELD rendering across all predecessor states. The brief is clear if it pins the fixture labelling, the negative-assertion scope, and the reorged-HELD case. No production change is expected. Once the test structure is explicit, the brief can be frozen.

**Recommended verdict:** freeze the brief after clarifying findings 2.1 (fixture labelling), 2.2 (negative-assertion scope), and 2.3 (reorged HELD case). Findings 2.4–2.6 are lower priority but should be folded in if accepted.
