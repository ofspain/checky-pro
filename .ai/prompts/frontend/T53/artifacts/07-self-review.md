<!-- MODEL: Claude Opus 5 — Phase 7 (Self-Review). -->

# frontend · T53 · Phase 7 — Self-Review

| | |
|---|---|
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-self-review.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |

```
baseline whole suite: 0 failed of 2193, exit 0
regressions: 8/8 killed   canary TR60 died   survivors: none   broken: none   disagreements: none
```

---

## F1 · TR55 kills exactly one case, and that is the whole argument for a vocabulary

```
TR55 the screen renders a SECOND sentence claiming other devices are signed out   (1 failed of 2193)
  └ makes NO cross-device claim, in any of the words that would make one (AC5, R15)
```

**One case in 2193.** A brand-new English sentence is **not** a catalogue value, so provenance's literal scan
cannot see it; it sits inside a `<Text>`, so the bare-element scan cannot either; and the success copy still
matches `en.passwordReset.success`, so every assertion comparing against the catalogue passes. **Only the
vocabulary sees it.**

### And TR54 shows the other end — including a control doing its job

`TR54` grows the claim **inside the catalogue sentence** and kills three, the third being
*"CONTROL: the forbidden vocabulary CATCHES a real cross-device claim"*. **That control failing is correct
behaviour, not collateral**: its last assertion is that no forbidden word is part of R15's own sentence — the
needle-in-the-haystack mistake T52 made twice — and the mutant puts one there. The control detected it.

## F2 · Both of this task's corrections to its own Phase 3 were **defects, not taste**

| Row | Kills | |
|---|---|---|
| **TR56** — reinstates Kimi's `handled` ref, latching on arrival | **1** | *still submits a token that arrives AFTER a tokenless one* |
| **TR57** — drops the `submitting` guard from the focus effect | **1** | *does NOT steal focus while the request is in flight* |

Each has **exactly one** case in the whole suite that catches it, and in both cases that case **exists only
because the deviation was written down**. Had D-T53-1 and D-T53-2 been waved through as preferences, nothing
in 2193 tests would have noticed either.

## F3 · The canary is **narrower than a canary should be** — recorded, not glossed

```
TR60 CANARY the screen renders neither outcome   (1 failed of 2193)
```

**One case.** The mutant suppresses only the **success** branch, so the form and failure states still render
and twenty-three cases pass. Its one job — proving the instrument is not inert — is done, but it proves it for
**one path**. T46's lesson applies: *a mutant that dies can still measure almost nothing.*

**Phase 10 should replace it** with one that blanks the screen outright, so a surviving canary would mean the
suite had stopped seeing the screen at all rather than just its success state.

## F4 · Gaps for Phase 10

| | |
|---|---|
| **AC7 and AC8 have controls but no mutant** | nothing in the table leaks the token or the password into storage or a URL. T52 closed the equivalent gap with TR51 and found the window half carries information the router half cannot. **The sharpest missing row** |
| **AC2 is unmutated** | no row attaches an `Authorization` header to this public call |
| **AC3's StrictMode clause is unmutated** | the case restates its reason (a click, not an effect), and nothing yet proves a double submit would fail it |
| **AC9 is unmutated** | no row renders the token |
| **The canary** | F3 |

## F5 · What the kill list says about the instruments

| | |
|---|---|
| **TR52** | 3 kills in **two files** — the behavioural case **and** both of T175's scan cases. The invariant fired here where T52's streaming-only mutant fired the census alone, which is the predicted asymmetry |
| **TR53** | kills the success case **and** the failure case — inverting `ok` is caught from both sides, so R15's two outcomes are each pinned |
| **TR58** | the tokenless-arrival case, alone — T49's uniformity claim carried into this screen is independently held |
| **TR59** | provenance end two, alone — the same shape as T52's TR50 |

## F6 · Carried open items

**OQ-T53-5** (R4 vs R17 on a non-`204`, for the owner) · **OQ-T52-3** · **FU-T52-1** · **FU-T43-2** (fifth
copy) · **OQ-T43-9**.

---

**Phase 7 complete. Next is Phase 8 — Independent Review (Kimi 2.7). STOP HERE.**
