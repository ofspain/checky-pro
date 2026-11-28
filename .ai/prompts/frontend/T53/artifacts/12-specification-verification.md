<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T53 · Phase 12 — Specification Verification

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/11-test-review.md` |
| **Produces** | `artifacts/12-specification-verification.md` |

```
44 files · 2193 / 2193 · lint 0 · typecheck 0 · harness 13/13 + canary, 0 survivors, 0 disagreements
```

---

## 1 · Kimi's one novel claim is **false**, and it contradicts itself

Phase 11's verification table reports *"**1 disagreement** (TR62)"*, explained as:

> *"the harness expected TR62 to be killed only inside this task's files … **the attribution is inherited
> rather than own**."*

**The committed run says otherwise**, and it is the evidence:

```
TR62   expected own           got KILLED/own       as expected
disagreements: none
```

And the harness's scoring makes `own` the only possible outcome here:

```python
elif expect == "own" and outcome == "KILLED/inherited":
    flag = "DISAGREES - killed only OUTSIDE this task's files"
```

A disagreement on an `own` row requires `SURVIVED` or `KILLED/**inherited**`. **A cross-file kill alongside
an own-file kill cannot produce one** — `inherited` means killed *only* outside this task's files.

**The finding refutes itself two sentences later**, where Kimi writes: *"The AC8 case and its control in the
named suite both fail as intended."* **That is precisely what makes the attribution `own`.**

Phase 9 said Phase 11 would be the real test because it sees the new cases rather than my account of them.
It was — and the one thing it added beyond confirmation is wrong. **R1–R7 are accurate**; the error is
confined to the verification table and its closing paragraph.

## 2 · The freeze, clause by clause

Unlike T52 — where two frozen clauses were under-delivered by Phase 6 — **every clause here was met**, and
the one that looks short is met by construction.

| Frozen clause | Status |
|---|---|
| Named `passwordResetSuccessSaysSignInOnThisDeviceOnly` | **HELD** |
| **AC5 as a vocabulary, with a control proving it catches a real violation** | **HELD** — 14 words, and TR55 kills that case **alone** |
| **Provenance at both ends** | **HELD** — TR59 kills the literal end |
| **Token and password: not in the DOM, not in either storage (spy + control)** | **HELD** — and TR61 showed **two tree-wide instruments** also hold L16 |
| **…not in any URL, router and window halves, each with a control** | **HELD, but not the way the clause expects.** The **window** half has an explicit control. The **router** half needs none: its assertion is **positive** — `toBe('?token=…')` — so it fails if the router cannot carry a query. A positive assertion is its own control; only a negative one needs a witness that the column can move |
| **Tokenless arrival → uniform failure; token arriving after; one click one request under StrictMode** | **HELD** — TR58, TR56, TR65 |
| **Focus on mount AND on success AND on failure, and NOT on `submitting`** | **HELD** — four cases; TR57 kills the last one alone |
| **Must not regress: four count-mirroring files, both route-set pins, the count-exact credential table, the timer scan, T175's census** | **HELD** |
| **Ten files modified, two created** | **HELD — and predicted.** The first time this pipeline's file count was right in advance |

## 3 · AC1–AC15

| | |
|---|---|
| **AC1, AC11** | resolves under `/app` only; stays in §4c's public set — which this task **completes**: all nine public paths now render |
| **AC2** | no bearer, with and without seeded storage — **TR64 isolates it** |
| **AC3** | one POST with `{token, newPassword}`, token from the query, one request per click under `StrictMode` (TR65, partially — §4) |
| **AC4** | the success state says **sign in again on this device** (R15) — TR53, TR54 |
| **AC5** | **no cross-device claim**, held by a vocabulary — **TR55 kills one case in 2193** |
| **AC6** | catalogue at both ends — TR59 |
| **AC7** | neither credential in storage — TR61, and **three files** catch it |
| **AC8** | neither in any URL — **TR62, which corrected the case it attacks** |
| **AC9** | the token never rendered — **TR66 isolates it** |
| **AC10** | `parseAs: 'stream'` + census — TR52 |
| **AC11** | no timer; the tree-wide scan would catch one |
| **AC12** | one `<h1>`, four focus cases, live region — TR57 |
| **AC13** | primitives only |
| **AC14** | 2193/2193, lint 0, `tsc` 0 |
| **AC15** | 22 of 24 failed before the screen existed; the two that passed are the **pure controls**, by construction |

## 4 · The one thing not independently measured

**AC3's StrictMode clause.** TR65 sends twice unconditionally, so it kills the plain one-request case too. A
mutant that sends once normally and twice *only* under StrictMode would require the submit moved into an
effect — a different screen. **Recorded at Phase 10 and again here:** the clause is asserted, the screen's
shape makes it true, and it is not isolated.

## 5 · R15, verified end to end

The requirement's negative clause is a claim about the **world**, not the copy, and it was checked there:
`auth-decisions.md:386` records D-032 as *decided, not built*, and Spring Session is **not** a dependency of
`services/auth`. **The sentence the screen renders is the only true thing it could say.**

## 6 · Open items

**OQ-T53-5** (R4 and R17 both govern a non-`204` and the client cannot tell them apart — **T54 and T56 meet
here**) · OQ-T52-3 · FU-T52-1 · FU-T43-2 (fifth copy) · OQ-T43-9 · FU-T49-1.

---

**Phase 12 complete. Next is Phase 13 — PR Preparation.**
