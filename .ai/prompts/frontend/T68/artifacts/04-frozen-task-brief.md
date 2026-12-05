<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze). -->

# frontend · T68 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN.** Phases 5-13 implement this document and deviate from it only by recording the
deviation.

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Produces** | `artifacts/04-frozen-task-brief.md` |

---

## 1 · Phase 3 disposition

Kimi's challenge is the most useful one it has produced in this package: it agrees with the brief where the
brief was right, and two of its three substantive refinements are improvements. **Three of its claims are
wrong, and two were checked against source rather than reasoned about.**

| § | Kimi's point | Disposition |
|---|---|---|
| 2.1 | accept the separate `recoveryCodes` state, *"initialised from the confirm response only, never from props or storage"* | **ACCEPTED**, and the caveat is adopted verbatim as **D3** |
| 3 | remove `parseAs: 'stream'`, keep optional chaining, flip the census | **ACCEPTED** — it is the brief's D1 and Kimi's §3.2 argument (*a parse failure on a declared body is a server contract violation, not a client ambiguity*) is a better justification than the brief's |
| **4.3** | model "missing" as a **separate boolean** from `data?.recoveryCodes === undefined`, not from `length === 0` | **REJECTED** — §2.1 |
| 5.1 | keep `<ul>`, not `<ol>` | **ACCEPTED** |
| 5.2 | keep `label: string` | **ACCEPTED** — and verified: `QrSymbol.tsx:43` is `{ matrix: QrMatrix; label: string }` |
| 5.3 | the heading stays in the screen; rule 3 forbids a primitive carrying copy | **ACCEPTED** |
| **5.4** | the variable `<li>` count *"breaks the existing element count table, which expects a fixed count per primitive"*; add a special case | **REJECTED — FACTUALLY WRONG** — §2.2 |
| 6 | keep focus on the heading | **ACCEPTED** |
| **9.2** | put the warning **inside `StatusRegion`** so it is announced | **REJECTED, CONCERN ACCEPTED** — §2.3 |
| 7.3 | test "exactly once" by remounting and asserting no codes, rather than by counting requests | **ACCEPTED** — stronger, and it becomes AC4's main case |
| 8.2 | the predecessor-scan pattern is acceptable but Phase 4 must require a **minimal** inversion | **ACCEPTED** as **D11** |
| **10** | T68 *creates* `enrollmentConfirmRequiresLiveCode.test.tsx`, which *"Replaces T67's named suite"* | **REJECTED — FACTUALLY WRONG AND DESTRUCTIVE** — §2.4 |
| 10 | file list | **ACCEPTED, INCOMPLETE** — it misses T66's suite entirely — §2.5 |
| 13 | twelve acceptance criteria | **ACCEPTED as a shape**, with `agents.md:82` restored — §2.6 |

### 2.1 · Why "missing" is derived, not a second state

Kimi wants `setRecoveryCodesMissing(response.ok && codes === undefined)` so that an absent field and an
empty array are distinguishable in code.

**They are not distinguishable to anyone who matters.** Both mean *the enrollment is confirmed and there
are no codes to show*; the copy is identical and no behaviour forks. What a second `useState` does add is
the ability to **contradict the first** — `missing === false` while `recoveryCodes` is `[]`, or the reverse
— which is precisely the class of illegal state T67 flattened its status union to make unrepresentable. A
second state that can disagree with the first is worse than a derived value that cannot.

**FROZEN:** `const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;`

Kimi's testing argument (§4.3, *"a bug that always sets `[]` would pass the negative case and fail the
positive one"*) is an argument that the collapse **is** detectable, not that it is dangerous: such a bug
fails the positive case, which is a kill. Phase 7 will carry a row for it.

### 2.2 · The element census counts source tags, not rendered elements

Kimi says the variable number of `<li>` elements breaks `ELEMENT_COUNT_EXCEPTIONS`. **Measured:**
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:474` is

```ts
const tags = new Set(lowercaseJsxTags(await read(file)));
```

— a **set of distinct tags in the source text**. A `.map()` that renders a hundred `<li>` spells `<li`
once. `RecoveryCodeList.tsx` will have `{ul, li}`, exactly the two that `TotpCodeField` (`{label, input}`)
and `QrSymbol` (`{svg, path}`) already have.

**FROZEN:** an ordinary **sixth row** with the value `2`. No special case, no variable-count exception.
Kimi reasoned about an instrument it did not read.

### 2.3 · The warning is not a status, and `StatusRegion` is styled to be ignored

Kimi's concern is real: a screen-reader user navigating by rotor or landmark can land on the list without
passing the warning. Its two proposed remedies are both wrong.

**Putting the warning in `StatusRegion` is wrong twice over.** Measured at
`app/ui/StatusRegion.tsx:19`, the region is

```tsx
<div role="status" aria-live="polite" className="text-step--1 text-muted">
```

— the **smallest step and the muted colour in the type scale**, deliberately de-emphasised because its job
is transient async chatter. The single most consequential sentence on this screen would render in the
quietest style the design system has. And semantically it is **content, not status**: it is true for as
long as the codes are on screen, where a live region's contract is that it carries what just changed.

**`aria-describedby` on the list, which Kimi raised and then talked itself out of, is the right
mechanism.** It is announced exactly when a user reaches the list — the one moment the warning must not
have been missed — and T67 already established the pattern in this very screen
(`aria-describedby={confirmFailed ? 'mfa-confirm-failure' : undefined}` pointing at a `Text` with that id).
Reusing an established pattern for the same purpose is not over-announcing.

**FROZEN:** the warning is a `Text` with id `mfa-recovery-warning`, rendered as content between the
heading and the list, and `RecoveryCodeList` takes an `aria-describedby` prop the screen points at it.

### 2.4 · T68 does not touch T67's named suite's identity

Kimi's §10 "Create" table lists `features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` as a file T68
creates, *"Replaces T67's named suite; T68's verification is `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`"*.

That file **is** T67's named suite, 48 cases, closed PASS two commits ago. Kimi contradicts itself four
rows later by listing the same path under "Modify (T67)". Following the Create row would delete a closed
task's verification.

**FROZEN:** T68's named suite is a **new file**,
`frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx`, named for the
verification `tasks.md:134` cites. T67's suite is **narrowed, never replaced**.

### 2.5 · Kimi's file list misses a second predecessor

`enrollmentBeginShowsProvisioningUriAndQr.test.tsx:1232` — **T66's suite** — forbids `/recovery/i` in the
shared screen, and its own comment at `:1229-1230` says why:

> *"`/recovery/i` is the needle that matters most, because T67's own 200 response carries the ten codes T68
> must show exactly once."*

T67 wrote that sentence while narrowing the same list. **T68 is the task it was waiting for**, so T68 edits
**two** predecessors' suites, not one.

### 2.6 · `agents.md:82` is the only rule that names this task's subject, and Kimi dropped it

Kimi's §13 item 6 reduces the non-storage claim to *"T69's domain, but T68 can assert non-storage"* and
never mentions logging. `agents.md:82` is unambiguous and is the **only** standing rule in this package
that names recovery codes outright:

> *"Never log or send to analytics: tokens, PINs, **recovery codes**, API keys, passwords, or PII."*

**FROZEN as AC7.** A code reaching `console.*` is a showing, and it is a showing on every developer machine
and in every browser-extension-readable log for the rest of the session. It is squarely T68's.

## 2bis · What nobody has challenged, and should have been

**The warning must not imply a remedy, because there is none.** If the visitor loses this render the codes
are gone; T72's regenerate mints a *different* set and requires a password and a live TOTP code to do it.
Copy that says "you can get them again later" would be false, and copy that says "contact support" would
be a promise this product has not made. **FROZEN as D8:** the warning states the fact — this is the only
time they are shown, save them now — and offers nothing.

## 3 · Frozen decisions

| # | Decision |
|---|---|
| **D1** | The confirm call parses its body: `parseAs: 'stream'` removed, handler destructures `{ response, data }`. The reversal is argued in the screen's header **and** in the census's comment block. |
| **D2** | `setRecoveryCodes(data?.recoveryCodes ?? [])`. Optional-chained: `data` is `undefined` on a non-`2xx` **and** on a `200` whose body does not parse. |
| **D3** | The codes live in `useState<readonly string[]>([])` beside `provisioningUri`, **initialised from the confirm response only — never from props, storage, or a default other than `[]`** (Kimi §2.1). |
| **D4** | `codesMissing` is **derived**, not stored: `status === 'confirmed' && recoveryCodes.length === 0`. |
| **D5** | **The client asserts no count.** No `slice`, no `length === 10`, no layout sized for ten. The contract declares no `minItems`/`maxItems`. |
| **D6** | A `200` with no codes renders the success line **plus** `mfa.recoveryCodesMissingMessage`, and **no list**. It is not a failure: the server confirmed the enrollment, and saying otherwise invites a retry that answers 409. |
| **D7** | The codes render **only** in the `confirmed` branch, which T67 already made exclusive — it unmounts the QR, the URI and the field. |
| **D8** | The warning states the fact and offers **no remedy**. |
| **D9** | Focus stays on the heading (T67's D7). Reading order: heading → status line → warning → list. |
| **D10** | `RecoveryCodeList` is a new `app/ui` primitive: `{ codes: readonly string[]; label: string; 'aria-describedby'?: string }`, rendering `<ul aria-label={label} aria-describedby={…}>` with one `<li>` per code. No `className`, no `style`, no index numbering, no grid. |
| **D11** | Both predecessor edits are **minimal**: every claim still true is kept, and only what T68 is defined as reversing is dropped. Each edit records what it dropped and why, in the file. |
| **D12** | **No new route** (L14), no second origin (L9), no second request, no clipboard (FU-T68-1). |

## 4 · Catalogue keys (four)

| Key | Content shape |
|---|---|
| `mfa.recoveryCodesHeading` | names the list |
| `mfa.recoveryCodesWarning` | the one-time fact, no remedy (D8) |
| `mfa.recoveryCodesAccessibleName` | the `<ul>`'s accessible name |
| `mfa.recoveryCodesMissingMessage` | D6's line |

## 5 · Acceptance criteria

| # | Criterion |
|---|---|
| **AC1** | On a `200`, **every code in the response** is rendered, compared against the response and never against a constant |
| **AC2** | The client asserts no count: responses of 1, 10 and 17 codes all render in full (D5) |
| **AC3** | The codes are absent before the confirm call, during it, and on every failure status (D7) |
| **AC4** | **No second showing.** After a successful confirm, a remount whose begin call answers already-enrolled renders no code; and no second request is made for them (D12) |
| **AC5** | The confirm request is still sent **exactly once** across the change from streamed to parsed |
| **AC6** | A `200` with an empty array, with `recoveryCodes` absent, and with an unparseable body all reach D6's branch: success line + missing message, **no list** |
| **AC7** | **No code reaches `console.*`** (`agents.md:82`), asserted with a spy **and** a control that proves the spy intercepts |
| **AC8** | The codes reach no storage API — asserted narrowly, as the one claim T69 will own in full |
| **AC9** | The list is a real list: `<ul>` with one `<li>` per code, an accessible name from the catalogue, and `aria-describedby` pointing at the rendered warning (§2.3) |
| **AC10** | Focus is on the heading after success; the warning precedes the list in document order |
| **AC11** | Every word is a catalogue key; `mfa.*` set equality holds in both directions; no literal sentence in either new file, **in a string or as JSX text** (T67's Phase 10 lesson) |
| **AC12** | The feature renders no lowercase element; `RecoveryCodeList` is exported from `app/ui` and renders exactly `{ul, li}` |
| **AC13** | No new route, no off-origin URL, exactly two same-origin requests |
| **AC14** | Nothing owned by **T69, T70, T71, T72** is built — cited by verification name and asserted present in `tasks.md`; no acknowledgement control, no clipboard call, no `recovery-codes` endpoint, no password field |

## 6 · Risks

1. **Reading a body this screen streamed re-opens the parse path T67 closed.** `openapi-fetch` surfaces an
   unparseable `200` as `data === undefined` with `response.ok === true` — which is D6's branch. So D6 is
   not only for an empty array, and AC6 enumerates all three inputs to it. The visitor is told the codes
   could not be shown, which is true, rather than that their enrollment failed, which would not be.
2. **The census comment argues the old value at length, in T68's name.** A mechanical row flip would leave
   a block of prose asserting the opposite of the row beneath it.
3. **"Exactly once" is easy to assert vacuously** — a case that finds no codes passes equally when nothing
   rendered. Every negative in AC3, AC4 and AC6 is paired with a positive in the same render.
4. **430 characters of opaque text.** No case may depend on a code being short, grouped or speakable; the
   fixtures use realistic 43-character base64url strings.
5. **Two predecessor suites, three consecutive tasks.** D11 bounds the edits; Phase 13 should carry the
   observation that a scope-exclusion scan over a shared file is a standing liability, not an accident.

**Phase 4 complete — FROZEN.**
