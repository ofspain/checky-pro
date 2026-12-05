<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T70 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |

| | |
|---|---|
| **Named suite** | `recoveryCodesRequireAcknowledgement` — **34 / 34** |
| **Whole suite** | **2540 / 2540**, 55 files (was 2505 / 2505, 54) |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |

**The plan predicted nine pins and the real number is fifteen, in eight files.** Three of them are in
suites that pin the design-system census **from outside it**, which no artifact in this lineage had
recorded. **And the implementation found one real bug in itself** — §3.

---

## 1 · What was built

| File | |
|---|---|
| `app/ui/Checkbox.tsx` | **new** — the seventeenth primitive |
| `app/ui/index.ts` | export + the header paragraph |
| `i18n/catalogue.ts` | five keys |
| `features/mfa/MfaEnrollmentScreen.tsx` | two states, `copyCodes`, three render additions, two status lines |
| `features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | **new** — the named suite, 34 cases |
| 8 further suites | the fifteen pins and four narrowings |

## 2 · Two deviations from the plan, both measured

### 2.1 The input is NESTED inside the label (plan §1 said the reverse)

The plan argued the control should come **before** the label in source, inverting what the three text
fields assert, because a checkbox's box precedes its sentence. **Both can be true at once and the plan
missed how.** `<label><input/>{label}</label>` renders the box first *visually* while the `<label>` is first
in *source*, needs no wrapper `<div>`, and keeps `htmlFor`/`id` as well as the structural association.

So `Checkbox` **joins** the labelled-pair order case rather than earning an exception in it — which is the
better outcome: that case's neighbour records `I3`/`F3` against a hardcoded list that *read* as though it
covered every labelled control and did not. A fragment would have cost either a third element (the first
primitive to render three, spending a sized exception on a layout detail) or a checkbox stacked above its own
sentence in the screen's flex column.

### 2.2 The scope table lives in the suite, not in a shared module (D9)

Argued in full in plan §4 on three measurements and recorded in the suite's AC12 comment: a `.test.ts`
re-registers its cases inside every importer (vitest collects at import), a plain `.ts` under `src/` joins
`productionFiles()` as production code nothing imports, and a file outside `src/` is neither type-checked nor
linted (`tsconfig.json` includes `["src", "vite.config.ts"]`; the gate is `oxlint src`).

## 3 · The bug the suite found in the implementation

```
expected '/app/account/mfa/account' to be '/app/account'
```

`<TextLink to="account">` is **relative**, so react-router resolved it against this screen's own location.
The way onward from the one screen whose content cannot be recovered would have led to a route that does not
exist. Fixed to `to={`/${ACCOUNT_PATH}`}`, read **inside** the component — which is the property
`routes.tsx:1-9` says the import cycle depends on.

**It is also the one failure of this task that no pin predicted.** Every other red line came from an
instrument already in the tree.

## 4 · Four instrument defects found, in three suites that already passed

### 4.1 T66 and T67 banned the clipboard outright — on a screen the spec requires one on

`enrollmentBeginShowsProvisioningUriAndQr` forbade `/navigator\.clipboard/` and `/writeText/` across every
MFA production file; `enrollmentConfirmRequiresLiveCode` forbade the same two. Deleting the needles gives up
the claim; keeping them blocks R11's last clause. **Neither is right, because neither states what those
suites are about.** T66's subject is the provisioning URI (a secret), T67's is the live code (spent
material). So both became claims with an argument: **exactly one `writeText` call, and its argument is
`recoveryCodes.join('\n')`** — asserted, plus a non-vacuity check that the call exists so the argument claim
is not about an empty list. A ban cannot say that.

### 4.2 T68 forbade `useState(false)` anywhere in the file — for a claim about one declaration

`derives the empty case rather than storing it` asserted
`.not.toMatch(/useState(<[^>]*>)?\(\s*(false|true)\s*\)/)` over the whole screen. Its real claim is that
`codesMissing` is derived rather than stored; it fired on T70's `acknowledged`, which cannot contradict the
codes array. Narrowed to key on the **name** of the declaration.

**This is the recurring defect class, now found three times:** T69's AC8 searched a whole suite for
`/recovery/i` and matched its own prose; this; and §4.3, which I wrote *while fixing* the other two.

### 4.3 T70's own union pin parsed the wrong needle list

AC12's first draft sliced each predecessor from `source.indexOf('for (const forbidden of [')` and reported
T66's **off-origin** scan — `/https?:\/\//`, `/sendBeacon/` — as needles no later task owns. Anchored on the
case title instead. A structural claim parsed from the first textual match reads something real and says it
about something else, which is the same defect as 4.2 in a different shape.

### 4.4 The limits pin matched across the comment's line wrapping

Three of six limit regexes failed on where the prose happened to break. **The header is now flattened**
(`\n\s*\*` → space, whitespace collapsed) before matching sentences. Same family as T69's `.slice(0, 6000)`
anchors: a pin that asserts where a paragraph wraps fails on a re-wrap that changed nothing, and the fix a
hurried reader reaches for is to delete the pin.

## 5 · Two measurements that would have made a case pass for the wrong reason

### 5.1 `window.location` is `/` under a memory router

`expect(window.location.pathname).toBe('/app/account/mfa')` failed with `'/'`. The assertion was meant to
prove ticking the box **did not navigate** — and it would have passed against a router that had navigated
anywhere, because jsdom's location never moves. The suite now holds the router and reads
`router.state.location.pathname`.

### 5.2 react-router registers `pagehide` itself

The unload case swept **every** `window.addEventListener` for `/unload|pagehide|visibilitychange/` and found
`pagehide` — the router's own history bookkeeping. A runtime sweep over the window cannot attribute a
listener to a screen, so the runtime half now forbids the one event that exists to interrupt a departure
(`beforeunload`) and the source scan covers the rest for this file.

## 6 · The census, measured

| pin | was | now |
|---|---|---|
| `PRIMITIVES` length | 16 | **17** |
| bearers of a lowercase tag | 15 | **16** |
| `ELEMENT_COUNT_EXCEPTIONS` size | 6 | **7** |
| **the union of the two pinned lists** | 31 | **32 — printed by the assertion, never typed first** |
| `RENDER_SITES` | 15 | **15**, unchanged as the plan predicted |
| catalogue key set | — | **+5** |

**And three pins live outside that file**, in `homeRouteRendersLandingScreenAndManagesFocus`,
`unauthenticatedRoutesRedirectToSignIn` and `registrationAcceptsTwelveAndOneTwentyEightCodePoints`: each
asserts the census suite still contains the *literal text* of the count pins. No artifact in this lineage
recorded them, and the lineage is long — T45, T47, T48, T49, T50, T52, T68 each discovered a pin the one
before had missed. **The count is twelve in the census file and three outside it.**

Two further allowlists took T70's five keys (`loginChallenge…`'s `PERMITTED_MFA_COPY`,
`sasRefusal…`'s `PERMITTED_COPY`) and one permitted-hit table took three new counts
(`mfa` 28 → **34**, `recovery` 15 → **21** in the screen, `recovery` 7 → **14** in the catalogue), every one
read off the failure.

## 7 · `/acknowledge/i` left all three scans in one edit

Which is the freeze's §4.1 acted on: three suites run three different needle lists against **one file**, so
the effective rule is their union and removing a needle from fewer than all three narrows nothing. T66's
list dropped it, T67's dropped it, T68's dropped it, and T70's AC12 now states the union, **applies** it to
the screen, and pins all three rows in both directions. T68's remainder pin is **narrowed and delegated by
name**, not deleted.

## 8 · Still open

`FU-T43-2` — the transport helper is now at **eleven** copies. `FU-T69-1` (the cross-tab channel payload) and
T67's `F6` are untouched, as the freeze says.

**Phase 6 complete. Phase 7 next: the mutation harness.**
