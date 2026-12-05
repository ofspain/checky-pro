<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T70 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

Every site below was **found by grep against the tree**, not recited. The freeze named five pins in the
design-system suite; **the real number is nine, in two files** — §3. And **one frozen decision cannot be
built as frozen**: D9's shared module has three possible homes and each one costs something measurable, so
this phase changes its shape and records why — §4.

---

## 1 · The new primitive — `app/ui/Checkbox.tsx`

```ts
export const Checkbox = forwardRef<HTMLInputElement, {
  label: ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  'aria-describedby'?: string;
}>(…)
```

Renders `<input type="checkbox" id={useId()} checked onChange>` **then** `<label htmlFor={id}>`.

| Rule | How it is kept |
|---|---|
| no `className`/`style` | absent from the type (layer rule 1) |
| `type="checkbox"` is not a prop | set inside (rule 2), exactly as `type="password"` is on `PasswordField` |
| the `htmlFor`/`id` pair is not a prop | set inside from `useId()`, as on all three existing fields |
| carries no copy | `label` is a `ReactNode` the screen passes from the catalogue (rule 3) |
| `onChange` hands back a **boolean** | the three text fields hand back a string; a primitive passing the `ChangeEvent` would put `event.target` back into a screen |
| forwards its ref to the **control** | `INPUT`, not the `<label>` and not a wrapper — the field precedent |

**THE CONTROL COMES BEFORE THE LABEL, WHICH INVERTS WHAT THE OTHER THREE FIELDS ASSERT.**
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:528-534` asserts `tags[0] === 'label'` for
`EmailField`, `PasswordField` and `TotpCodeField`, with the reason that *"the visible order matches the
reading order … and a label-after-control layout quietly inverts"* it. For a checkbox the correct order is
the other one: a box precedes the sentence it is a box for in every convention, and a label-before-box
checkbox reads as a heading over an orphan control. So §3's edit **adds `Checkbox` to that case with its own
expected order** rather than leaving it silently outside a loop that reads as though it covered every
labelled control — which is the `I3`/`F3` defect that case's own neighbour records against itself.

## 2 · `features/mfa/MfaEnrollmentScreen.tsx`

### 2.1 State — two additions

```ts
const [acknowledged, setAcknowledged] = useState(false);
const [copyOutcome, setCopyOutcome] = useState<'untried' | 'copied' | 'failed'>('untried');
```

`acknowledged` is **not** part of `status`: the status union was flattened so no render branch asks two
questions, and an acknowledgement is orthogonal to every arm of it (`submitting`, `ready`, `confirming`,
`confirmed`, `failure`). It initialises **`false`** — AC2's "not pre-checked" is this literal, and D12's
"explicit" is what forbids the other value.

### 2.2 The copy action

```ts
function copyCodes(): void {
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (clipboard === undefined) { setCopyOutcome('failed'); return; }
  void clipboard.writeText(recoveryCodes.join('\n')).then(
    () => setCopyOutcome('copied'),
    () => setCopyOutcome('failed'),
  );
}
```

- **`join('\n')`** — one `writeText` call carrying every code exactly once, which is AC14's claim verbatim.
- **The value comes from `recoveryCodes` state**, the same array the list renders. Reading the codes back
  out of the DOM would make the copy a second source of truth for a secret.
- **`navigator.clipboard` can be absent** and `writeText` can reject — a permissions policy, a non-secure
  context, a browser that has not implemented it. Both are the same outcome to the visitor: *not copied*,
  write them down. jsdom is itself the absent case (measured: `undefined`), so the `undefined` branch is not
  defensive decoration — it is the branch the test environment takes.
- **Nothing is retried and nothing is awaited by the gate.** AC14: copying is not required before
  acknowledging.

### 2.3 Render — appended inside the existing non-missing branch, after `RecoveryCodeList`

```tsx
<ActionButton onClick={copyCodes}>{t('mfa.recoveryCodesCopyAction')}</ActionButton>
<Checkbox
  label={t('mfa.recoveryCodesAcknowledgeLabel')}
  checked={acknowledged}
  onChange={setAcknowledged}
  aria-describedby="mfa-recovery-warning"
/>
{acknowledged ? <TextLink to="account">{t('mfa.accountLinkLabel')}</TextLink> : null}
```

| Decision | Why |
|---|---|
| inside `codesMissing ? … : (…)` | there is nothing to acknowledge when no code was shown, and nothing to copy. A gate over an empty list would ask the visitor to attest to having saved nothing. |
| `ActionButton`, not a new primitive | it exists, it takes `onClick`, and `type="button"` is set inside it. **No sixteenth-primitive case to argue.** |
| the copy control **before** the checkbox | the order of the sentence: here are your codes → take them → say you took them → go on. |
| `aria-describedby="mfa-recovery-warning"` on the checkbox | the same relationship the list already carries. A visitor who reaches the box by rotor hears *what* they are attesting to and *why* it cannot be undone. The screen owns the id, as rule 2 requires. |
| `{acknowledged ? … : null}` | AC3 both ways — ticking renders it, unticking unrenders it. Not `aria-disabled`: an inert link is a thing to wonder about, and D4 says the gate is undoable, not decorative. |
| `TextLink to="account"` | D8. `account` is a declared authenticated route (`AUTHENTICATED_ROUTE_PATHS`), so no route is added — AC10. |
| **no `autoFocus`, no `.focus()`** | D11/AC11. The only focus effects on this screen stay the two that exist (`status === 'ready' \|\| 'confirmed'` → heading; confirm failure → field). |
| **no `beforeunload`** | D6/AC9. Nothing registers one, and the suite says so as a claim about the source. |
| **no new request** | AC6. The POST count stays **2** — which T66's, T67's and T68's scans each already assert. |

### 2.4 The copy outcome is reported, and that is an addition to the freeze

AC14 does not require feedback. **A control whose effect is invisible is indistinguishable from a broken
one**, and the clipboard is the one action on this screen whose result the visitor cannot see: the codes stay
on screen whether the write succeeded or not. So two more conditional lines go in the existing
`StatusRegion`, beside `confirmSuccessMessage` rather than replacing it:

```tsx
{copyOutcome === 'copied' ? <Text>{t('mfa.recoveryCodesCopiedMessage')}</Text> : null}
{copyOutcome === 'failed' ? <Text>{t('mfa.recoveryCodesCopyFailedMessage')}</Text> : null}
```

`StatusRegion` is the right home for exactly this and the wrong home for T68's warning, for the reason T68
recorded: it is `text-step--1 text-muted`, deliberately quiet, **because its job is transient async
chatter** — which is what the result of a clipboard write is. The warning was content; this is status.

**The failure line may not blame the visitor and may not promise a retry**, because the realistic causes are
a permissions policy and an absent API, neither of which clicking again fixes. It says the codes were not
copied and names the alternative.

## 3 · The pins — nine, in two files, derived by grep

### 3.1 `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` — eight

| # | line | pin | edit |
|---|---|---|---|
| 1 | `:62` | the import list the harness renders from | add `Checkbox` |
| 2 | `:143-186` | `PRIMITIVES` | add `'Checkbox'` — it sorts **first**, before `ActionButton`? No: `'ActionButton' < 'Checkbox'`, so after it. The sortedness pin at `:348` is what settles it, not this sentence. |
| 3 | `:346` | `PRIMITIVES` length **16** | **17** |
| 4 | `:216-233` | `ELEMENT_COUNT_EXCEPTIONS` | add `'app/ui/Checkbox.tsx': 2` — a labelled control, the fourth such row |
| 5 | `:520` | exception-table size **6** | **7** |
| 6 | `:375` | bearer count **15** | **16** |
| 7 | `:406` | the union of the two pinned lists **31** | **measure** — `RENDER_SITES` does not change, so 32 is the expectation and the assertion is the authority |
| 8 | `:528-534` | the labelled-pair order loop | becomes a per-file table: `label` first for the three fields, `input` first for `Checkbox` (§1) |
| 9 | `:720` | the per-primitive utility-token table | add a `Checkbox` row |
| 10 | `:946` | the ref-forwarding harness | render `<Checkbox ref={…} label="saved" checked={false} onChange={…} />` |
| 11 | `:963` | the expected `nodeName` map | `Checkbox: 'INPUT'` |
| 12 | `:1055-1210` | the catalogue key-set equality | add the **five** new keys, sorted |

That is **twelve edits in one file**, against the freeze's five and against a lineage of tasks that each
discovered one more. `RENDER_SITES` is **not** among them: `MfaEnrollmentScreen.tsx` has been a render site
since T66, and T70 adds no screen — the same reason T68's four keys did not move it.

**Number 7 is the one D10 exists for.** The freeze records that T68 predicted 34 and measured 31. This plan
predicts 32 **and will not write it until the assertion prints it.**

### 3.2 `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` — one table, several rows

`:322-375` is a permitted-hit census: `{ file, hit, count, why }` rows over production files for the needles
`mfa`, `totp`, `recovery`, `one-time`. T70 moves counts in `i18n/catalogue.ts` and
`features/mfa/MfaEnrollmentScreen.tsx` (five new `recoveryCodes*`/`account*` keys and their call sites), and
`app/ui/Checkbox.tsx` is a new file that names **no** needle — `Checkbox` is named for what it is, not for
what it holds, so it needs no row unless its header prose trips the scan. **Every count here is read off the
failure, never computed by hand.**

### 3.3 `i18n/catalogue.ts` — five keys

| key | value | why this wording |
|---|---|---|
| `mfa.recoveryCodesAcknowledgeLabel` | *I have saved my recovery codes somewhere I can get to them.* | The accessible name must say **what** is acknowledged (AC5). Not "I understand" — understanding is not saving, and R11's clause is about the codes leaving the screen, not about comprehension. |
| `mfa.recoveryCodesCopyAction` | *Copy codes* | A verb and its object. Not "Copy to clipboard": the destination is the OS's business and naming it promises a place the write may not reach. |
| `mfa.recoveryCodesCopiedMessage` | *Your recovery codes were copied.* | Past tense, and it stops there. "…to your clipboard" would assert where they went; AC15 records that the clipboard is the OS's after the write. |
| `mfa.recoveryCodesCopyFailedMessage` | *Your recovery codes were not copied. Write them down instead.* | No blame, no retry, and the alternative named — §2.4. |
| `mfa.accountLinkLabel` | *Go to your account* | D8: labelled with its destination. **Never "Finish"** — the enrollment finished when the server confirmed it, and a link that claims to complete something already complete invites the visitor to believe the codes are recoverable afterwards. |

## 4 · D9 cannot be built as frozen — the module has no home

The freeze says *"one module exporting the per-task table; each MFA suite asserts its own row and applies
the union"*. **Measured, a shared module has exactly three possible homes and each costs something real:**

| home | cost |
|---|---|
| a `.test.ts` the suites import | vitest registers `describe`/`it` **at import**, so the table file's own pins would run again inside every importer. Four suites importing it means its cases run five times and the whole-suite count inflates by four copies. |
| a plain `.ts` under `src/` | `productionFiles()` is *every non-`.test` file under `src/`* (`:271-278`), so a test fixture would join the design-system sweep, the module-scope scan, the permitted-hit census and the bundle scans — as **production code** that nothing in production imports. |
| outside `src/`, e.g. `frontend/test/` | `tsconfig.json`'s `include` is `["src", "vite.config.ts"]` and the lint gate is `oxlint src`, so the one file holding the rule for four suites would be **neither type-checked nor linted**. |

**So the shape changes and the purpose does not.** The table lives **in T70's own suite**, as data, and T70's
AC12 case does three things no shared module would have done better:

1. **States the union once** — the thing §4.1 of the freeze found nobody could discover.
2. **Applies the union itself** to `stripComments(MfaEnrollmentScreen.tsx)`. The three predecessors go on
   applying their own rows; the union is enforced in one place that says it is the union.
3. **Pins every predecessor's row** — not just the remainder T68 pinned, and in both directions: each list
   is exactly its row, and nothing outside the union is forbidden anywhere.

This is **stronger than "each suite asserts its own row"**, because a suite cannot state a union it does not
hold. Recorded as **D-T70-1**, a deviation from the freeze's mechanism, taken on three measurements.

### 4.1 The rows, and the one that changes

| suite | row today | row after T70 |
|---|---|---|
| T66 `enrollmentBeginShowsProvisioningUriAndQr` | `acknowledge`, `disable`, `regenerate` | **`disable`, `regenerate`** |
| T67 `enrollmentConfirmRequiresLiveCode` | + `currentPassword`, `PasswordField` | **minus `acknowledge`** |
| T68 `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce` | + `recovery-codes` | **minus `acknowledge`** |
| T70 (new) | — | the union, applied: `disable`, `regenerate`, `currentPassword`, `PasswordField`, `recovery-codes` |

`/acknowledge/i` leaves **all three at once**, which is the freeze's §4.1 finding acted on: removing it from
fewer than all three narrows nothing, because the union still forbids it and all three scans run against the
same file. The word then appears in the screen twice — the state `acknowledged` and the key
`recoveryCodesAcknowledgeLabel` — and nothing forbids it, because T70 is the task that owns it.

**T68's remainder pin (`:836-852`) is superseded, not deleted.** It asserted that two predecessors still
forbid three needles; T70's AC12 asserts all three lists exactly and in both directions. T68's case becomes a
one-line delegation naming the case that now holds the claim, so a reader of T68 is not left believing
nothing watches the remainder.

## 5 · The two cases T70 narrows

### 5.1 `recoveryCodesNeverPersistedClientSide.test.tsx` AC14 (`:653-660`)

Its own failure message is the instruction: *"if this is T70 building copy-to-clipboard behind the
acknowledgement gate, narrow this case to that file and assert the gate — do not delete it."*

| from | to |
|---|---|
| no production file calls a clipboard API | **exactly one** does, and it is `features/mfa/MfaEnrollmentScreen.tsx` |
| — | the written value is derived from the `recoveryCodes` **state**, not from any store: the call site matches `recoveryCodes.join` |
| — | the call sits inside the confirmed branch, so it cannot run before a code exists |
| — | T70's suite is named as the owner of the behavioural claim |

The last line matters because T69's instrument is a **source scan** — jsdom has no `navigator.clipboard`, so
T69 could never have spied on it. T70's suite stubs it, which is why the behavioural half belongs there and
why building the control **converts a text-only claim into an observable one**.

### 5.2 `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` (`:845-853`)

`gates completion on nothing, which is T70's to add and not T68's` has three assertions. **Only one of them
stops being true**: `input[type="checkbox"]` is no longer null. `submitControl` is
`button[type="submit"]` (`:197`) and the copy control is `type="button"` — set inside `ActionButton` — so
that assertion survives T70 untouched, which is a small piece of evidence that the layer's rule 2 is doing
real work.

The surviving T68 claim is **that the codes are not themselves gated**: they render with no interaction at
all, and nothing on the screen must be clicked for them to appear. The case keeps `submitControl === null`,
keeps `list !== null`, drops the checkbox line, and cites T70 for the gate.

## 6 · Order of work

1. `app/ui/Checkbox.tsx` + the barrel export and its header paragraph (the seventeenth primitive).
2. The five catalogue keys.
3. The screen: state, `copyCodes`, the three render additions, the two status lines.
4. Run `vitest run` and **let it name every pin**. Fix each from the failure, never from this plan.
5. `tsc --noEmit`, `oxlint src`.
6. T70's suite (Phase 6 writes the suite with the implementation; the ACs are Phase 7's harness subject).
7. Narrow T69's AC14 and T68's completion case; supersede T68's remainder pin.
8. Commit **before** the harness runs — the harness reverts `frontend/src` with `git checkout`.

## 7 · What this plan predicts, so Phase 6 can be judged against it

| prediction | how it will be checked |
|---|---|
| the union at `:406` becomes **32** | the assertion prints the real number |
| `ELEMENT_COUNT_EXCEPTIONS` reaches **7** and `Checkbox` renders exactly `input` + `label` | the element-count case |
| the whole suite fails in **at least nine** places before the first fix | the first `vitest run` after step 3 |
| no `RENDER_SITES` edit | the render-site pins stay green through every other edit |
| T68's `submitControl` assertion survives | T68 stays green except for its checkbox line |

**Phase 5 complete.**
