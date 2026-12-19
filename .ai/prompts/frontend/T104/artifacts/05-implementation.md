<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T104 · Phase 5 — Implementation

## 1 · Changed

| File | Change |
|---|---|
| `app/ui/ChoiceGroup.tsx` (new) | a `fieldset` and its `legend`; takes `aria-invalid` and `aria-describedby` for the group's refusal; forwards its ref to the fieldset |
| `app/ui/ChoiceOption.tsx` (new) | a `label` that wraps a native `input type="radio"`, the same shape as `Checkbox`. Takes `name`, `value`, `checked` (required) and `onChange(value)`; uses `htmlFor`/`useId`; target classes `h-6 w-6 shrink-0`; forwards its ref to the input |
| `app/ui/index.ts` | exports both |
| `features/invoices/amount.ts` | `toBaseUnits(text, decimals): string \| null`, exactly as D2 says. Accepts `^(\d+)(?:\.(\d+))?$`, refuses more fraction digits than `decimals`, pads, joins, strips leading zeros, and refuses an empty result |
| `features/invoices/InvoiceCreateForm.tsx` (new) | the form, D1-D8. Reads its decimals by D3, builds the body from exactly D4's keys, applies D5's local refusals (all at once, focus to the first) and D6's mapping of 400 violations. Shows no server text, keeps typed values, ignores a 401 (the boundary handles it), and allows one submission at a time (`inFlight` ref, `aria-busy`). A 201 with a usable id navigates to `/invoices/<id>` |
| `features/invoices/InvoicesScreen.tsx` | renders `<InvoiceCreateForm>` under the heading, in every list state. Its one `StatusRegion` carries the form's creating and not-created lines. The list read now re-runs when `reads` changes (D8's fallback); the heading focus moved into its own mount-only effect, so a re-read does not move focus |
| `i18n/catalogue.ts` | `invoiceCreate.*`, 17 keys: legend, two chain names, five labels, submit, creating, notCreated and six refusals |

## 2 · Deviations

**2.1 · D1: one `ChoiceField` became two primitives, `ChoiceGroup` and `ChoiceOption`.** The design-system suite lets
no primitive render more than two element types (`ELEMENT_COUNT_EXCEPTIONS`, every row is 2), and a fieldset, a
legend, a label and an input make four. T77 split `FieldList` from `FieldListItem` for exactly this reason. Behaviour is
what D1 froze: a native radio group, nothing checked at first, Ethereum then Tron, one tab stop, arrow keys from the
browser. OQ-T104-1 is still open to the owner's override in this form.

**2.2 · D9: there is no `invoices/new` route. The form sits on the invoices screen.** L14 (`design.md:53`) says "The
route paths are listed verbatim in §4c". §4c (`design.md:136-150`) lists `/app/invoices` and, through the 2026-10-19
note the author confirmed, `/app/invoices/:id`, and nothing else under invoices. A new authenticated path is a
change to a verbatim set, which is the author's to make (that is how `invoices/:id` was added), not a task's. I
built the route first and the suite showed what it would touch: six suites pin the authenticated set
(`routesResolveUnderAppPrefixOnly` "exactly the 20 §4c paths", `unauthenticatedRoutesRedirectToSignIn`'s
"eleven", among others). Every one of those pins is right to refuse a path §4c does not list. I reverted the route,
and D9's "New invoice" link and its key went with it. The form renders above the list in every list state, so
"a merchant can create an invoice" (R31) is met without a new path. **This is an owner item: OQ-T104-2.** If the
author adds `/app/invoices/new` to §4c, moving the form to its own screen means a route element plus the six pins.

**2.3 · D7/D8, which follow from 2.2.**
- The form renders no live region of its own. The list screen has one, and a second region would split what is
  announced. The form reports `creating` / `notCreated` / `null` through `onStatus`, and the screen renders the line.
- D8's fallback, "else go to /app/invoices", becomes "read the list again": the merchant is already on it.
  `onCreated` bumps `reads`.

**2.4 · D3's reader is `Number(text)` after the regex, not `parseInt`.** Both are exact for three digits. The scan
allows either, since neither names an amount.

## 3 · Older suites edited

| Suite | Change | Why |
|---|---|---|
| `screensRenderThroughDesignSystemPrimitivesOnly` | PRIMITIVES +ChoiceGroup +ChoiceOption (23→25, sorted); RENDER_SITES +InvoiceCreateForm (24→25); bearers 22→24; ELEMENT_COUNT_EXCEPTIONS +2 rows at 2 (10→12); labelled-control loop +ChoiceOption (appended last, see below); REQUIRED_UTILITIES ChoiceOption `h-6 w-6 shrink-0`, ChoiceGroup `text-step-0 text-text`; FOCUSABLE +ChoiceOption; ref map ChoiceGroup FIELDSET, ChoiceOption INPUT, with both mounted in the ref case; union 47→50; key pin +17 `invoiceCreate.*` | two primitives and one render site. Every row is the measured delta |
| `recoveryCodesRequireAcknowledgement` (not edited) | — | it reads `'app/ui/Checkbox.tsx', 'app/ui/EmailField.tsx'` as neighbours in the loop line, so ChoiceOption is appended last rather than sorted in |
| `homeRouteRendersLandingScreenAndManagesFocus`, `unauthenticatedRoutesRedirectToSignIn`, `registrationAcceptsTwelveAndOneTwentyEightCodePoints` | the quoted pin text: union `fifty').toBe(50)`, render sites `toHaveLength(25)`, primitives `toHaveLength(25)` | they read the design suite's source as text |
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | census +`InvoiceCreateForm.tsx POST reader` (sorted before the detail rows) | the form reads the 201 body (id) and the 400 body (violations) |
| `loginChallengeRunsInsideSasFlowAndResumesAtCallback` | PERMITTED_CREDENTIAL_HITS +InvoiceCreateForm `a form element` ×1, size 15→16 | a MERCHANT form behind the gate that collects no credential |
| `signOutClearsMemoryAndEndsSasSession` | NOT_SESSION_STATE +InvoiceCreateForm, 5 declarations | CHAINS, CHAIN_KEYS, FIELDS, REFUSAL_KEYS, VIOLATION_FIELDS: build-time constants |
| `invoiceAmountRenderedAsDecimalStringOnly` | AMOUNT_MODULES +InvoiceCreateForm (scanned); amount.ts reason + `toBaseUnits` | D10 |

`toBaseUnits` uses `\d`, not `[0-9]`. T98's arithmetic scan in `invoiceListShowsStatesAndDecimalStringAmounts`
reads `0-9` as a subtraction, and that scan is right to stay as strict as it is.

## 4 · Verified

`tsc --noEmit` 0; `oxlint src` exit 0; whole suite **3516/3516**, 87 files (the T103 baseline was 3513; +3 is,
measured, `it.each(PRIMITIVES)` at `:949` gaining two rows and `it.each(FOCUSABLE)` at `:977` gaining one). No T104 suite yet: that is Phase 6.
