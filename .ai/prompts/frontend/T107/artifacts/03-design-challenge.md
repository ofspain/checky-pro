<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T107 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T107 — Reorg SEEN to WATCHING (`tasks.md:205`, R32, L8) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a test-only task that must not duplicate T106 while pinning WATCHING-specific claims

T107 adds no production code. Its entire purpose is a named suite that proves the SEEN → WATCHING reversal renders correctly on the live body, with claims that are specific to WATCHING (not generic to any reorg). The challenge is keeping the suite focused and non-duplicative while making AC2 and AC3 testable.

---

## 2 · Findings

### 2.1 · The suite must import or duplicate the live SEEN → WATCHING fixture

**Issue:** The brief says the input is "T106's live SEEN → WATCHING body". The test file will need access to that fixture. It can either import it from T106's suite or duplicate it with a comment labelling it as captured. Duplication is safer for test isolation but risks drift; importing creates a cross-suite dependency.

**Severity:** Low-Medium — test maintenance.

**Evidence:**
- Brief "Inputs": "T106's live SEEN → WATCHING body (`reorgedAt` 19:16:00.794276Z, `seenAt` 19:15:44.662809Z), labelled as captured."
- Brief "Files to Create": `features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx`.

**Recommended brief amendment:**
> Define the fixture approach: duplicate the live body in `reorgSeenToWatchingShownTruthfully.test.tsx` with a comment citing T106 as the source and labelling it as captured from the local stack. Do not import from T106's test file to keep the named suite self-contained.

---

### 2.2 · AC2 requires a negative assertion about `seenAt`

**Issue:** AC2 says "no `<time>` carries `seenAt`". This is a negative assertion: the test must prove that the only timestamp rendered is `reorgedAt`, not `seenAt`. A simple "the moved-back time equals reorgedAt" is positive but does not rule out a second time element elsewhere in the entry.

**Severity:** Medium — test completeness.

**Evidence:**
- AC2: "no `<time>` carries `seenAt` (the only time shown is `reorgedAt`), and SEEN is not marked."

**Recommended brief amendment:**
> Define the test assertion: query all `<time>` elements within the payment entry and assert their `dateTime` values are exactly `[reorgedAt]`. Additionally assert no `<li>` corresponding to SEEN carries `aria-current="step"` or `font-semibold`.

---

### 2.3 · AC3 requires the line to show even when `confirmedAt` is null

**Issue:** AC3 says "With `confirmedAt` null (as sent), the line shows; it is not gated on `confirmedAt`." The live body already has `confirmedAt: null`, so the existing T106 case for SEEN → WATCHING implicitly covers this. T107 must make it explicit without restating T106.

**Severity:** Low — scope/test clarity.

**Evidence:**
- AC3: "With `confirmedAt` null (as sent), the line shows; it is not gated on `confirmedAt`."
- Brief "Constraints": "Do not restate T106's cases."

**Recommended brief amendment:**
> Add an explicit assertion in T107 that the moved-back line is present while the body's `confirmedAt` is `null`. This can be combined with AC1's case rather than being a separate test, provided the assertion is WATCHING-specific.

---

### 2.4 · The suite should avoid overlapping assertions with T106

**Issue:** T106 already tests the generic reorg behaviour: line shows, time is `reorgedAt`, no previous state named, path marks current step. T107 must not restate these as its primary claims. AC1 restates some of them, but framed for WATCHING.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Constraints": "Do not restate T106's cases. T106's `SEEN -> WATCHING (live)` case is cited; T107's cases are the WATCHING-specific claims above (AC2-AC3)."
- AC1: "Status 'Watching'; only step 1 (WATCHING) marked; the moved-back line's `<time dateTime>` equals `reorgedAt`."

**Recommended brief amendment:**
> Clarify that AC1 is acceptable as a setup/positive case for the WATCHING-specific assertions in AC2-AC3, but the suite's value is in the negative assertions of AC2 and the `confirmedAt` independence of AC3.

---

### 2.5 · No production change expected; failure handling must be explicit

**Issue:** The brief says "No production change: T106's `PaymentEntry` renders it. If a case fails, the fix is in scope." This means T107 is expected to pass against the current implementation. If it does not, the brief should define the fix boundary.

**Severity:** Low — process clarity.

**Evidence:**
- Brief "Scope": "**No production change**: T106's `PaymentEntry` renders it. If a case fails, the fix is in scope."

**Recommended brief amendment:**
> State: run T107 against the T106 implementation before freeze. If any case fails, the fix is limited to production code in `InvoiceDetailScreen.tsx` or `PaymentEntry` that makes the WATCHING-specific claims true; do not expand scope to other states or add new UI elements.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T107 is a narrow, test-only follow-up to T106. The brief is clear if it pins the fixture source, the negative `seenAt` assertion, and the `confirmedAt`-independence assertion. No production change is expected. Once the test structure is explicit, the brief can be frozen.

**Recommended verdict:** freeze the brief after clarifying findings 2.1 (fixture duplication vs import), 2.2 (negative `seenAt` assertion), and 2.3 (`confirmedAt` independence). Findings 2.4 and 2.5 are lower priority but should be folded in if accepted.
