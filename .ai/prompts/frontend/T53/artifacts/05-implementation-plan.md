<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T53 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

Two things the freeze carried forward are **false by measurement**, and both were found by looking at the
exact precedent instead of reasoning from the rule.

---

## 1 · Kimi's "eleventh edit" does not exist

The freeze accepted Kimi's addition: `routesResolveUnderAppPrefixOnly` resolves `/app/reset?token=abc` at
`:163`, *"so it must now also mount the screen, so it needs a transport stub."*

**It does not mount anything.**

```ts
function leafPath(location: string) {
  const matches = matchRoutes(appRoutes, location, APP_BASENAME);   // ← matches, never renders
```

And nothing else in that file renders the path either — every `renderAt` call is `/verify?token=abc`,
`/no-such-route`, `/` and the bare basename. **`matchRoutes` reads the table; attaching an element changes
nothing for it.** The file still needs `SCREENS_ATTACHED_SO_FAR`, which the TIB already listed.

## 2 · The credential table needs **one** row, not two

The TIB predicted two rows *(a `<Form>` and a `<PasswordField>`)* and Kimi predicted the same. **The exact
precedent says one.**

```
file: 'features/account/RegisterScreen.tsx'     what: 'a form element'     count: 1
```

`RegisterScreen` **renders a `PasswordField`** and carries exactly one row. The mechanism: **the scan reads
source**, and a screen's source names `<PasswordField>` — the string `type="password"` lives in
`app/ui/PasswordField.tsx`, which has **its own** row. The three patterns are `<form` (case-insensitive, so
`<Form` counts), `type=password`, and the **hyphenated** `current-password|new-password` — and the screen's
`newPassword` body key is camelCase, so it matches nothing.

**Prediction, falsifiable at step 3:** exactly one new row, `'a form element'`, count 1, plus the table-length
pin. **If a second hit appears, the mechanism above is wrong and the implementation notes must say so.**

## 3 · Step order — the catalogue goes first, deliberately

T52's **D-T52-4**: writing the suite before the catalogue makes every failure a **type error** on
`en.passwordReset`, which proves nothing. AC15 needs *measurements*.

| Step | | Expected red |
|---|---|---|
| **1** | `catalogue.ts` — the flat `passwordReset` section, seven keys | the **catalogue key-set pin** in `screensRenderThroughDesignSystemPrimitivesOnly` |
| **2** | the named suite | **every case** — `ENOENT` for the source scans, and a route that resolves to nothing |
| **3** | `PasswordResetScreen.tsx` | the **credential scan** (one row) and **T175's census** |
| **4** | `routes.tsx` — `PASSWORD_RESET_PATH` + the element | `publicRouteSetIsExactlyTheDeclaredSet` (set **and** both titles), `routesResolveUnderAppPrefixOnly` |
| **5** | the pin files | the render-site count `12→13` and the union `25→26`, **in the four files grepped** |
| **6** | whole suite, `oxlint`, `tsc` | green |

### Predictions worth being wrong about

| | |
|---|---|
| **P1** | T175's scan fires **the census case only** — T52 measured that a streaming call changes the census alone, while a call *omitting* `parseAs` fails both. **If the invariant also fires, the call is missing the option.** |
| **P2** | The **timer scan needs no entry** — the screen has no timer. The strong half (T52's TR46) is that it would **catch** one. |
| **P3** | The credential scan fires at **step 3**, not step 4 — it reads production source, so the `<Form>` trips it the moment the file exists. T52 predicted step 4 and was wrong. |
| **P4** | **No instrument asserts every catalogue key is rendered.** T52's Phase 5 established this by search; the seven keys are held only by the cases that use them, which is why **AC6's provenance case is load-bearing**. |

## 4 · The screen, as frozen

```ts
const [params] = useSearchParams();
const [password, setPassword] = useState('');
const [status, setStatus] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
const headingRef = useRef<HTMLHeadingElement>(null);          // Heading forwards a ref — verified
```

**One effect for the tokenless arrival** (no `handled` ref — D-T53-1), **one effect for focus** keyed on
`[status]` and skipping `submitting` (D-T53-2), the submit handler re-reading the token, and the success arm
**wrapped in a fragment** (D-T53-3).

## 5 · The suite's shape

Roughly 22 cases: route and public-set; no-session and no-bearer-with-seeded-storage; one click one request
under `StrictMode`; the success copy and **the forbidden-word vocabulary with its control**; provenance at
both ends; the token and the password absent from DOM, both URL halves (each with a control) and both
storages (`Storage.prototype` spy with a control); tokenless arrival; a token arriving after a tokenless one;
focus on mount, on success, on failure, and **not** on `submitting`.

**The control on AC5 is the case that decides whether the task measured anything** — a forbidden-word list
with nothing proving it fires is a negative assertion with no instrument, which is the shape T42's vacuous
storage claim had.

## 6 · Risks

| | |
|---|---|
| **A mirror pin nobody grepped** | mitigated by grepping the numbers, which is how the fifth `12` was identified as a **coincidence** (the edge path map) |
| **The focus case for `submitting`** | it must fail if the effect drops its guard. A mutant that focuses unconditionally has to kill it |
| **`newPassword` in a URL** | nothing today puts it there, so the AC8 case needs its control or it measures a constant |

---

**Phase 5 complete. Next is Phase 6 — Implementation.**
