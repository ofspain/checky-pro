<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T53 · Phase 10 — Test Generation

| | |
|---|---|
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-harness.py`, `10-mutation-run.txt` |

```
suite 2193 / 2193   lint 0   typecheck 0
regressions 13/13 killed · canary killed · 0 survivors · 0 broken · 0 disagreements
```

**No production file changed.** Six rows added, one case corrected — and the correction is the finding.

---

## 1 · Writing the attack found a hole in the case it attacks

Designing **TR62** meant asking what a leaked password would actually look like in a URL. `NEW_PASSWORD`
contains spaces, so it arrives as `a%20new%20password%20nobody%20has%20used` — and the assertion was:

```ts
expect(window.location.href, 'the new password reached the real browser URL').not.toContain(NEW_PASSWORD);
```

**It would have missed it.** The case passed over a real credential leak, because the string it searched for
never appears in an encoded URL. It now decodes first:

```ts
const decode = (url: string) => decodeURIComponent(url).replaceAll('+', ' ');
```

**Reasoning about the assertion would not have found this. Writing the attack did** — and the attack only got
written because Phase 7 named the gap and Kimi's I8 ranked it first.

## 2 · The canary: **1 kill → 19**

| | Kills | |
|---|---|---|
| **TR60** (Phase 7) | **1** of 24 | suppressed the success branch only |
| **TR63** (now) | **19** of 24 | blanks the screen outright |

The five survivors are **exactly** the five cases that never render: the two pure controls, and the three
source scans (provenance, `parseAs`, primitives-only). **Every rendering case dies and every non-rendering
case lives** — which is what a canary should be able to say about itself.

## 3 · What the new rows measured

| Row | Kills | Reading |
|---|---|---|
| **TR61** token → `sessionStorage` | **5, in THREE files** | **AC7 had more backup than I knew.** `sessionStorageHoldsOnlyTheL16Items` and `tokensAreNeverWrittenToAnyStorage` both fire — L16 is held tree-wide, and my case is not its only witness |
| **TR62** password → the real URL | 3 | the AC8 case, plus the control (contamination, as T52's TR51 did) and one unrelated suite the mutated URL leaks into |
| **TR64** a bearer on a `security: []` call | **1** | AC2 isolated exactly |
| **TR66** the token printed in the failure state | **1** | AC9 isolated exactly |
| **TR65** one click, two resets | 4 | kills the plain one-request case **and** the census (a second call site appears in source) |

## 4 · What TR65 **cannot** do, stated rather than papered over

TR65 sends twice unconditionally, so it kills the plain *posts once* case as well as the StrictMode one.
**AC3's StrictMode clause remains unisolated**, because a mutant that sends once normally and twice *only*
under StrictMode is not expressible as a one-line source edit — it would need the submit moved into an
effect, which is a different screen.

So the honest position: **the clause is asserted and the screen's shape makes it true, but the clause itself
is not independently measured.** D-T53-4 restated that case's reason; this records that the restatement is
still a claim about coverage rather than a measurement of it.

## 5 · The gap ledger, closed

| Phase 7 / Kimi | |
|---|---|
| **I8** — AC7/AC8 controls not load-bearing | **CLOSED** by TR61/TR62, and TR62 corrected the case it attacks |
| **I9** — AC2, AC9 unmutated | **CLOSED** by TR64/TR66, each isolating exactly one case |
| **I9** — AC3's StrictMode clause | **PARTIALLY CLOSED** — §4 |
| **I10** — the canary too narrow | **CLOSED** — §2 |

## 6 · Open items carried

**OQ-T53-5** (R4 vs R17 on a non-`204`, for the owner) · **OQ-T52-3** · **FU-T52-1** · **FU-T43-2** (fifth
copy) · **OQ-T43-9** · **FU-T49-1**.

---

**Phase 10 complete. Next is Phase 11 — Test Review (Kimi 2.7). STOP HERE.**
