<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T104 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T104-1 is owner-resolved and 2.2, 2.3, 2.5 are clarified" |
| **Owner items** | **OQ-T104-1** (a `ChoiceField` primitive for the chain): frozen as proposed, **open to override**. It was put to the owner, with the alternative, when Phases 0-2 were reported and again while Phase 3 was pending; no override. OQ-T98-7 still open |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | Record the chain decision | **Frozen as `ChoiceField`, open to override** (D1). An override to prefix inference drops the primitive, D1's markup cases and one render site |
| 2.2 | Define `toBaseUnits` | **Accepted, corrected** (D2). Kimi's version returns `"0"` for `"0"`: the contract's pattern is `^[1-9][0-9]*$`, so a zero result is **refused**, never sent |
| 2.3 | Field lines; several at once; no generic line for local errors | **Accepted** (D5) |
| 2.4 | Map violation fields to our lines | **Accepted** (D6), with keys named once in D5 |
| 2.5 | Visible busy state | **Accepted** (D7): `SubmitButton` already sets `aria-busy` (T85); a "Creating the invoice…" line joins the live region |
| 2.6 | 201 with a bad or missing id | **Accepted** (D8) |
| 2.7 | `/app/invoices/new` opens the form, not the detail | **Accepted** (D9) |
| 2.8 | The 140 limit | **Accepted, corrected** (D4): Kimi says JS `.length` matches Java's `String.length()` "for BMP characters"; both count **UTF-16 code units for every character**, so they agree everywhere, surrogate pairs included. Measured server side: 140 → 201, 141 → 400 (00 §2) |
| 2.9 | One failure line for every other failure | **Accepted** (D6) |
| 2.10 | Join `AMOUNT_MODULES` | **Accepted** (D10); the scan then forbids `Number` and float arithmetic in the screen |
| 2.11 | "Blocked on Q2" | **Already resolved, and recorded in 00's header** (`tasks.md:171-174`) |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **`ChoiceField`** (`app/ui/ChoiceField.tsx`): props `legend`, `name`, `options: {value, label}[]`, `value`, `onChange`, `aria-invalid`, `aria-describedby`. Renders a `fieldset`, a `legend`, and one native `input type="radio"` per option, each inside its own `label`, all sharing `name`. Arrow keys are the browser's. **No option is checked at first**: the merchant chooses ETHEREUM ("Ethereum") or TRON ("Tron") |
| D2 | **`toBaseUnits(text, decimals): string \| null`** in `amount.ts`, strings only. Accept `^[0-9]+(\.[0-9]+)?$` (no sign, no exponent, no spaces, one point at most, digits both sides of it) with at most `decimals` fraction digits; pad the fraction with zeros to `decimals`; join; strip leading zeros; **`null` if the result is empty or all zeros**, or on any refusal. `"2.5"`/6 → `"2500000"`; `"42"`/0 → `"42"`; `"0.000001"`/6 → `"1"`; `"1.500"`/2 → `"150"`; `"007"`/0 → `"7"`; `"0"`, `"0.0"`, `"1.5"`/0, `"1.2345678"`/6, `".5"`, `"5."`, `"1e3"`, `"-1"`, `"1,5"`, `""` → `null` |
| D3 | **Decimals:** a `TextField` whose trimmed value matches `^(0|[1-9][0-9]{0,2})$` and is ≤ 255, read with a string comparison against `"255"` padded, then sent as an integer by `parseInt` of that checked string (an integer field, not an amount) |
| D4 | **The rest of the body:** token and pay-to trimmed, non-blank; reference trimmed, omitted when blank, refused above 140 `.length`; `chain` from D1; `amount` from D2. Exactly those keys, nothing else |
| D5 | **Local refusals send nothing**, mark each failing field (`aria-invalid`, its own line by `aria-describedby`), and all failing fields show at once: `chainRequired` "Choose a chain."; `tokenRequired` "Enter the token contract address."; `decimalsInvalid` "Enter the token's decimals, a whole number from 0 to 255."; `amountInvalid` "Enter an amount above zero, with no more decimal places than the token has."; `payToRequired` "Enter the address to be paid."; `referenceTooLong` "Use 140 characters or fewer." (all under `invoiceCreate`). No live-region line for a local refusal; focus moves to the first marked field |
| D6 | **Answers:** **201** → D8. **400** → each recognised `violations[].field` marks its field with the same line as D5 (`chain`, `tokenContractAddress`, `tokenDecimals`, `amount`, `payToAddress`, `reference`), and the live region says `notCreated` "The invoice was not created. Check the details and try again."; unrecognised fields mark nothing. **Every other answer** (403, 429, 5xx, a network failure, any other status) → the same `notCreated` line. No server text is ever shown. Typed values stay. **401** is the boundary's |
| D7 | **One at a time:** while the POST is in flight the live region says `creating` "Creating the invoice…", `SubmitButton` is busy, and a second submit sends nothing |
| D8 | **201:** if the body's `invoiceUuid` passes `isInvoiceId`, navigate to `/app/invoices/<it>` (the detail screen focuses its heading); otherwise to `/app/invoices` |
| D9 | **Route** `INVOICE_CREATE_PATH = 'invoices/new'`, MERCHANT only through the same guard as the list; a case shows `/app/invoices/new` renders the form and sends no detail read. The list gains a `TextLink` "New invoice" (`invoices.newLabel`) above the list, shown in every list state |
| D10 | `InvoiceCreateScreen.tsx` joins `AMOUNT_MODULES`: "T104: builds the base-unit amount string from the typed decimal, by string shifting" |
| D11 | **Fixture:** the measured 201 body and 400 bodies (00 §2), re-captured verbatim for the suite. Named suite `features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx`; `tasks.md` records T104 |
