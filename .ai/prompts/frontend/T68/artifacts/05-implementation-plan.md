<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T68 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

Every site below was **derived by grep against the file**, not predicted. T67's freeze said "at least
eight" sites in the design-system suite and the real number was twelve; the freeze for this task predicted
a list and this phase measured it. **Two predictions were wrong in the cheap direction** — §2.

---

## 1 · Production changes

### 1.1 `app/ui/RecoveryCodeList.tsx` — new

```ts
export const RecoveryCodeList = forwardRef<HTMLUListElement, {
  codes: readonly string[];
  label: string;
  'aria-describedby'?: string;
}>(…)
```

Renders `<ul aria-label={label} aria-describedby={…} className="…">` with `{codes.map((code) => <li key={code} className="…">{code}</li>)}`.

**`key={code}`**, not the index: the codes are 32 bytes of `SecureRandom` each, so a collision is not a
practical concern, and a stable key means a re-render cannot reorder or reuse a row.

**No `className`/`style` props, no index numbering, no grid, no count.** D5 and D10.

### 1.2 `features/mfa/MfaEnrollmentScreen.tsx`

| Change | Detail |
|---|---|
| state | `const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>([]);` beside `provisioningUri` |
| the call | drop `parseAs: 'stream'` |
| the handler | `.then(({ response, data }) => { … setRecoveryCodes(response.ok ? (data?.recoveryCodes ?? []) : []); … })` |
| derived | `const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;` |
| confirmed branch | `Text` heading → `Text id="mfa-recovery-warning"` warning → `RecoveryCodeList`; or the missing line instead of warning+list |
| the header | the paragraph asserting the codes are never read is **rewritten**, not deleted — the reversal is the record |

### 1.3 `app/ui/index.ts` and `i18n/catalogue.ts`

The barrel export, and four keys inserted in the `mfa.` group.

## 2 · The design-system suite: eleven sites, and two the freeze got wrong

`app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`:

| # | Line | Edit |
|---|---|---|
| 1 | `:143-177` | `PRIMITIVES` + `'RecoveryCodeList'`, sorted between `'QrSymbol'` and `'Screen'` (Q < R < S) |
| 2 | `:197-210` | `ELEMENT_COUNT_EXCEPTIONS` + `'app/ui/RecoveryCodeList.tsx': 2` — the **sixth** row |
| 3 | `:322` | `PRIMITIVES` length `15` → `16` |
| 4 | `:345` | `expectedBearers` `14` → `15` |
| 5 | `:371` | the union pin `30` → `34` |
| 6 | `:485` | exception-table size `5` → `6` |
| 7 | `:663` | `REQUIRED_UTILITIES` + a row — §2.1 |
| 8 | `:852` | the case title *"all fifteen"* → *"all sixteen"* |
| 9 | `:899` | the ref map + `RecoveryCodeList: 'UL'` |
| 10 | the ref harness | a render with `codes` and `label` props |
| 11 | `:1112-1125` | the catalogue key-set, four keys between `'mfa.qrAccessibleName'` and `'mfa.submitting'` |

### Two predictions the freeze made that measurement refuted

- **`RENDER_SITES` does not change.** `:88-...` lists the files that *render* primitives, and
  `features/mfa/MfaEnrollmentScreen.tsx` has been in it since T66. `:320`'s `toHaveLength(15)` stays 15.
- **`FOCUSABLE` does not change**, and there is **no completeness pin** tying it to `PRIMITIVES` — `:750`
  simply iterates the literal list. A `<ul>` is not focusable, so no row is owed and none is forced.

Both were on the freeze's predicted list. Deriving cost one grep each and removed two edits that would
have been wrong.

**Two of the eleven are enforced by `tsc`, not by a case:** `REQUIRED_UTILITIES` and the ref map at `:899`
are `Record<(typeof PRIMITIVES)[number], …>`, so adding to `PRIMITIVES` without adding to both is a
compile error. That is a stronger instrument than the assertions around them.

### 2.1 · What `RecoveryCodeList` owes, and why it is not a field's row

Copying `TotpCodeField`'s `['text-step-0', 'text-text', 'bg-surface']` would measure nothing about this
primitive. The row models `QrSymbol`'s instead — *the one visual claim its own header makes*:

```ts
RecoveryCodeList: ['font-mono', 'break-all', 'text-step-0', 'text-text'],
```

- **`font-mono`** is a correctness claim, not a style. A recovery code is base64url, so it can contain
  `l`, `I`, `1`, `0` and `O`; in a proportional face those are indistinguishable, and a visitor who
  transcribes one wrong is locked out of their own account with no way to tell which character was wrong.
- **`break-all`** because each code is **43 characters with no spaces**. Normal word-breaking does not
  break an unbroken token, so without this the list overflows a phone viewport horizontally — which L11's
  reflow expectations forbid and which the layout would not reveal on a desktop.

## 3 · The other instruments

| File | Edit |
|---|---|
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | `:263` flips to `{ kind: 'reader', streams: false }`, **and `:257-262`'s comment block is rewritten** — it argues the old value at length and in T68's name (freeze risk 2) |
| `features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` (**T67's**) | AC12: drop the `parseAs` assertions and the "renders none of them" case's two reversed halves; AC16: remove `[68, …]` from `EXCLUDED` and narrow the needles to T69-T72. Keep **every** still-true claim: not stored, not acknowledged, not regenerated, no password field (D11) |
| `features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` (**T66's**) | `:1232` drop `/recovery/i`; keep `/acknowledge/i`, `/\bdisable\b/i`, `/regenerate/i`. **The comment at `:1229-1230` names T68 as the task it is waiting for**, so the edit is the one that comment predicted |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | the MFA-identifier table: a new file, raised counts for the screen, the catalogue and the barrel; new `PERMITTED_MFA_COPY` rows. `recovery` and `backup[-_ ]?code` are both needles |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | four `PERMITTED_COPY` rows; an enrollment-shaped-path row for the new primitive |
| three suites mirroring the union pin | `30` → `34` |

## 4 · Execution order

1. **The primitive and the barrel**, alone. `tsc` is green and nothing renders it yet.
2. **The catalogue's four keys.** Expect the key-set pin and both copy tables to go red — that is the
   signal the keys are visible to the instruments.
3. **The screen**: state, the call, the handler, the confirmed branch. Expect the census row and both
   predecessor suites to go red.
4. **The design-system suite's eleven sites as one unit** — items 1, 3, 4, 6, 8 are counts that only agree
   with each other once all of them move, so a partial edit reports noise.
5. **The census and the two predecessor suites**, each with its comment rewritten rather than flipped.
6. **The remaining copy and identifier tables**, with counts measured by a replica of each scan's own regex
   over the stripped source — never estimated (T67's method).
7. `tsc`, `oxlint`, the whole suite.
8. **The named suite** `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` — a new file (§2.4 of
   the freeze), reusing T67's harness shape, whose transport stub must answer the confirm call with a
   **parsed JSON body** rather than a stream.

## 5 · Fixtures

Realistic codes, not short placeholders (freeze risk 4):

```ts
const CODES = Array.from({ length: 10 }, (_, i) =>
  `${'ZQX'}${i}${'fIl1O0_-'}${'a'.repeat(31)}`.slice(0, 43));
```

43 characters each, containing the **confusable set** `I l 1 O 0` on purpose, so a case can assert the
monospace claim has something to be true about, and distinctive enough that `toContain` cannot pass by
accident.

## 6 · What is not touched

`routes.tsx`, `api/client.ts`, `api/sessionBoundary.ts`, `accessToken.ts`, `problemDetail.ts`,
`QrSymbol.tsx`, `encodeQr.ts`, `contracts/`, `spec/`.

**Phase 5 complete.**
