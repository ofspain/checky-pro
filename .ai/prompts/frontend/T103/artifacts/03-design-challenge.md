<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T103 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T103 — Invoice detail from list (`tasks.md:198`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: linking every list row to its detail while keeping accessibility and validation consistent

T103 adds a "View invoice" link to each row in the invoice list. The main concerns are sharing the UUID validation with the detail screen, ensuring keyboard accessibility and focus management, and avoiding regressions in T98's list suite.

---

## 2 · Findings

### 2.1 · Repeated "View invoice" link text may fail WCAG 2.4.9 (Link Purpose in Context) without programmatic context

**Issue:** OQ-T103-1 proposes the link text "View invoice" in every row. WCAG 2.4.4 (AA) allows purpose to come from context, but the context must be programmatically determinable: the link should be inside a list item or row that exposes the invoice reference/state/amount to assistive technologies. If the list item is not a semantic container (e.g., `<li>` with proper grouping), a screen-reader user navigating by links will hear only "View invoice, View invoice, View invoice".

**Severity:** Low-Medium — a11y/UX.

**Evidence:**
- OQ-T103-1: "The link reads 'View invoice' in every row. WCAG 2.4.4 (AA) lets a link's purpose come from its context, here the list item holding the reference, state and amount."
- `agents.md:94-97`: keyboard-operable; focus managed.

**Recommended brief amendment:**
> State that each link is rendered inside a `FieldList`/list item whose labels and values are programmatically associated with the link's row, or add an `aria-label`/`aria-describedby` that includes the invoice reference. Add a test asserting the link element is inside the same list-item container as the reference and amount.

---

### 2.2 · The UUID validation should be shared as a single exported function

**Issue:** The brief says the link's UUID check is the detail screen's own check, so the two cannot disagree. It also says "If it is shared, it moves to one function both import." The default working assumption seems to be duplicating the check, which risks drift. Since the brief explicitly notes T100's detail screen refuses padded/non-UUID ids, sharing is safer.

**Severity:** Low — maintainability.

**Evidence:**
- Brief constraint: "The check is the detail screen's, so the two cannot disagree. If it is shared, it moves to one function both import."
- OQ-T103-2: "The check is the detail screen's own: `id === id.trim() && isValidUuid(id)`."

**Recommended brief amendment:**
> Make the validation a shared helper (e.g., `isValidInvoiceUuid(id)` in `features/invoices/invoiceUuid.ts`) imported by both `InvoicesScreen` and `InvoiceDetailScreen`. Add a test that mutates the helper and breaks both list links and detail refusal.

---

### 2.3 · AC3's "padded or not a UUID" needs explicit fixtures

**Issue:** AC3 says a row whose `invoiceUuid` is padded or not a UUID gets no link. The brief should specify the exact bad shapes to test, building on T100's malformed-id cases.

**Severity:** Low — coverage clarity.

**Evidence:**
- AC3: "A row whose `invoiceUuid` is padded or not a UUID gets no link".
- OQ-T103-2: bad ids get no link.

**Recommended brief amendment:**
> Add test cases for: a valid UUID with leading/trailing spaces, a UUID missing a group, a UUID with an extra trailing character, a non-UUID string, and a number. Each asserts the row still renders its fields but has no link.

---

### 2.4 · The link target must be built from a route constant, not a raw string

**Issue:** AC1 says each link targets `/app/invoices/<its invoiceUuid>`. The constraint says the link's `to` is built only from an id that passed the check, never from a raw string. To avoid a literal path, the link should use the route constant `INVOICE_DETAIL_PATH` declared in `routes.tsx`.

**Severity:** Low — consistency with L14.

**Evidence:**
- AC1: link to `/app/invoices/<invoiceUuid>`.
- Brief constraint: "The link's `to` is built only from an id that passed the check; never from a raw string."
- `routes.tsx`: `INVOICE_DETAIL_PATH = 'invoices/:id'`.

**Recommended brief amendment:**
> State that the link uses `INVOICE_DETAIL_PATH` (or `useHref`/router helpers) to build the path, and that the literal `/invoices/` fragment is not hardcoded in `InvoicesScreen`. Add a source-scan or route-resolution test asserting the path comes from the route table.

---

### 2.5 · Focus management after navigation needs explicit testing

**Issue:** AC2 says selecting the link opens the detail and "the detail heading takes focus". This is existing behaviour from T100, but T103 should test it because navigation is the trigger.

**Severity:** Low — a11y.

**Evidence:**
- AC2: "Selecting it opens that invoice: a click, or Enter on the focused link, lands on the detail screen for that row ... the detail heading takes focus."
- `agents.md:94-97`: keyboard-operable; focus managed across navigation.

**Recommended brief amendment:**
> Add a test that focuses the link, presses Enter, and asserts `document.activeElement` is the detail screen heading (or its focusable wrapper) after navigation.

---

### 2.6 · T98 suite compatibility must be verified after adding the link

**Issue:** AC4 says the rest of the list is unchanged and T98's suite passes as it stands. However, adding a `TextLink` to each row changes the DOM and may affect T98 tests that count elements or assert text content. The brief should require a full T98 suite run after implementation.

**Severity:** Low — regression prevention.

**Evidence:**
- AC4: "The rest of the list is unchanged: T98's suite passes as it stands."
- Brief "Files to Modify": key-count pins may need updating.

**Recommended brief amendment:**
> Add an explicit gate: after implementing T103, run `invoiceListShowsStatesAndDecimalStringAmounts.test.tsx` and the whole suite; no T98 test may fail. Update the key-count and primitives pins as needed.

---

### 2.7 · Keyboard activation should be tested, not just click

**Issue:** AC2 mentions both click and Enter on the focused link. A click test alone does not satisfy agents.md's keyboard-operable requirement.

**Severity:** Low — a11y.

**Evidence:**
- AC2: "a click, or Enter on the focused link, lands on the detail screen".
- `agents.md:94-97`: keyboard-operable.

**Recommended brief amendment:**
> Add a dedicated test for keyboard activation: `userEvent.tab()` to the link, then `userEvent.keyboard('{Enter}')`, then assert navigation to the detail route.

---

### 2.8 · "Blocked on Q2" in the task statement conflicts with proceeding

**Issue:** The task statement says "Blocked on Q2." The brief says "Nothing blocks." As with T98–T102, the brief should explain why Q2 is resolved.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Invoice detail from list.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., MERCHANT role and payments contract are available). If unresolved, do not freeze the brief.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T103-1 | Link text "View invoice" | Acceptable if context is programmatically determinable. |
| OQ-T103-2 | Bad id gets no link | Acceptable if validation is shared. |
| OQ-T103-3 | No back link | Acceptable; browser back is sufficient. |

---

## 4 · Conclusion

T103 is a small linking task. The brief is mostly sound, but the accessibility of repeated "View invoice" link text and the sharing of UUID validation between list and detail are the main issues. Focus management and keyboard activation also need explicit tests. Once those are clarified, the brief can be frozen.

**Recommended verdict:** do not freeze the brief until finding 2.1 (link context/accessibility) and finding 2.2 (shared UUID validation) are resolved. Findings 2.3–2.8 are lower priority but should be folded in if accepted.
