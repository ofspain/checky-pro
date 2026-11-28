<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T53 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |

```
suite 2193 / 2193  (44 files, +24 cases, +1 suite)  ·  lint 0  ·  typecheck 0
ten files modified, two created — exactly as predicted
```

---

## 1 · AC15 — twenty-two of twenty-four failed before the screen existed

```
Tests  22 failed | 2 passed (24)
```

The two that passed are the **pure controls** — the forbidden-word vocabulary and the
`window.location` mobility check — which touch no screen by construction. **That they pass early is the
point**; a control that only works once the subject exists cannot tell you the subject's absence from the
instrument's silence.

**The step order was the frozen one** (catalogue → suite → screen → route → pins), so each failure above is a
**measurement** rather than a type error on `en.passwordReset` (T52's D-T52-4).

## 2 · The file count was right, and that is the news

| | |
|---|---|
| T52 | freeze said **six**, truth was **ten** |
| T53 | brief said **ten modified + two created**, truth was **ten + two** |

The only change in method: **Phase 2 grepped the numbers** — the render-site count `12` and the union `25` —
instead of enumerating each file's pins by case title. It also correctly classified a **fifth file holding a
`12`** as a coincidence (the service worker counts `design.md`'s edge path map), with `agents.md:88`'s
never-cached list as the reason rather than a hunch.

## 3 · Every Phase 5 prediction held, including two that contradicted earlier phases of this task

| | |
|---|---|
| **P1 — T175's scan fires the census case only** | **HELD.** A streaming call changes the census alone; one omitting `parseAs` fails both |
| **P2 — the timer scan needs no entry** | **HELD.** No timer, and nothing fired |
| **P3 — the credential scan fires at the SCREEN step, not the route step** | **HELD.** T52 predicted the route step and was wrong; this scan reads production source, so `<Form>` trips it the moment the file exists |
| **P4 — no instrument asserts every catalogue key is rendered** | **HELD.** Which is why AC6's provenance case is load-bearing |
| **One credential row, not two** | **HELD, against my own TIB and Kimi's design.** Both predicted a second row for the `<PasswordField>`. `RegisterScreen` renders one and carries **one** row: the scan reads **source**, so a screen names `<PasswordField>` while `type="password"` lives in the primitive's own file, which has its own row. The third pattern wants a **hyphenated** `new-password`; the contract body key is camelCase `newPassword` |
| **Kimi's "eleventh edit" does not exist** | **HELD.** `routesResolveUnderAppPrefixOnly` needed only `SCREENS_ATTACHED_SO_FAR`; its `/app/reset?token=abc` case uses `matchRoutes`, which never renders |

## 4 · One bug of my own, and the lesson is the **error message**

```
TypeError: 'set value' called on an object that is not a valid instance of HTMLInputElement.
```

**`router.navigate`'s target is basename-relative.** Passing `${APP_BASENAME}/reset?token=…` resolved to
`/app/app/reset`, so the form never appeared, `field(container)` returned `null`, and the failure surfaced
from a helper three functions away **saying nothing whatsoever about the cause.** T41 learned the same
asymmetry from the other side: `useLocation().pathname` is basename-relative while
`router.state.location.pathname` carries it. The comment on the case now names the trap.

## 5 · A case failed for a reason its own title never claimed

`finds exactly twelve files bearing a lowercase tag, in all of src/` failed — **and the lowercase-tag count
genuinely stayed at twelve.** It failed on a *union = 25* assertion that lives inside it.

This is **the mirror image of T52's finding**: there, a case title *claimed* something it did not hold (*"from
the catalogue"*). Here, a case *holds* something its title never mentions. Both make the title useless as a
map, and both are only visible by reading the assertion that fired.

## 6 · Where the pins fired

| Step | What fired |
|---|---|
| **1** catalogue | the catalogue key-set pin — **alone**, exactly as predicted |
| **2** suite | 22 of 24 cases |
| **3** screen | T175's census, the credential scan, the **barrel-import** list, and the end-to-end build gate (a consequence of `tsc` failing on the not-yet-existing `PASSWORD_RESET_PATH`) |
| **4** route | `publicRouteSetIsExactlyTheDeclaredSet` (set **and** both titles), `routesResolveUnderAppPrefixOnly` |
| **5** the lists | the render-site count `12→13`, the union `25→26`, the credential table length `5→6`, **then** the three mirrors in a second wave |

**The mirrors fire only after the owner's number moves** — so a single whole-suite run after step 4 could not
have found them. T52 measured the same ordering.

## 7 · Deviations

| | |
|---|---|
| **D-T53-5** | The barrel-import pin was **not** in the brief's list. It fired at step 3. (T43 recorded that this scan *failed to fire* when it should have, because its regex knew two directory depths; it has since been widened, and now it works.) |
| **D-T53-6** | `routesResolveUnderAppPrefixOnly` needed **no** transport stub — Kimi's addition withdrawn by measurement at Phase 5, confirmed here |
| **D-T53-7** | One credential row, not two (§3) |

**Nothing in the frozen screen changed**: the tokenless-arrival effect with no `handled` ref (D-T53-1), the
focus effect keyed on `[status]` and skipping `submitting` (D-T53-2), the fragment (D-T53-3), the StrictMode
case with its restated reason (D-T53-4), `parseAs: 'stream'`, `response.ok` for the branch, and all seven
flat catalogue keys.

## 8 · Open items

**OQ-T53-5** (R4 and R17 both govern a non-`204` here and the client cannot tell them apart — for the owner),
**OQ-T52-3** (and note this screen **does** have a way in: the reset email), **FU-T52-1**, **FU-T43-2** (this
is now the **fifth** copy of the transport helper), **OQ-T43-9**.

---

**Phase 6 complete. Next is Phase 7 — Self-Review and the mutation harness.**
