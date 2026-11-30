<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T55 · Phase 9 — Review Resolution

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/08-independent-review.md` |
| **Produces** | `artifacts/09-review-resolution.md` |

Kimi's Phase 8 returned **15 findings: 13 Positive, 2 Observations, zero defects and zero
recommendations.** A review that asks for nothing is the shape most worth auditing, so every citation
was checked against source and every quantitative claim re-measured.

---

## 1 · The citations are accurate — all of them

Nine `file:line` ranges were checked (`tabSession.ts:17-18`, `:20-26`, `:55-58`;
`ChangePasswordScreen.tsx:39-45`, `:47-54`, `:56`, `:57`; suite `:184-194`, `:228-236`, `:240-258`,
`:361-396`, `:399-409`, `:421-455`, `:459-467`, `:469-477`). **Every one points at what the finding says
it points at.** This is the first Phase 8 in this project where that has been true of the whole set.

## 2 · ACCEPTED: I1–I4, I6, I9–I12, I15

Correct as stated, and nothing to do.

## 3 · ACCEPTED as carried: I13, I14

`OQ-T55-5` (rate-limit notice unwired) and `FU-T43-2` (sixth copy of the transport helper) stay open.
I13's reasoning is right: the first authenticated screen does not automatically own app-wide notice
wiring, so this is a deliberate open question rather than a defect.

## 4 · CORRECTED: I7's denominator and survivor set are both wrong

> *"TR89 blanks the screen and kills 18 of 22 named cases. The four survivors are source scans or the pure
> boundary identity/control cases."*

Measured: the suite runs **24** cases (20 literal `it()` plus one templated `it()` inside a four-row
loop). The canary kills 18 and **six survive, not four**:

| Canary survivor | Kimi lists it? |
|---|---|
| `asks for a stream…` (source scan) | yes |
| `holds no English of its own (L11)` (source scan) | yes |
| `hands the same boundary object to two separate mounts` | yes |
| `CONTROL: the reason vocabulary catches a real violation` | yes |
| **`redirects to sign-in when the tab holds NO token, so the gate is real`** | **no** |
| **`builds a NEW one after sign-out dropped the old`** | **no** |

`22` is my own **pre-TR90/TR91** figure, reproduced from my Phase 7 prose rather than from the run Kimi
says it executed. The two omitted survivors are **exactly the two cases TR90 and TR91 were added for** —
so the review praises those rows in I3 and I4 and then silently drops their targets from I7's arithmetic.
The verdict survives (all six survivors are legitimate), but the account is wrong, and this is the same
denominator error class as T54's Phase 8, which memory records as what had hidden two vacuous cases.

The characterisation is wrong too: `redirects to sign-in…` is a full behavioural case that mounts the real
route table. It is neither a source scan nor a pure control. It survives the canary because **a blanked
screen still redirects** — correct, but for a reason I7 does not contain.

## 5 · CORRECTED, and this one is serious: TR81 does not compile, so AC4 is UNMEASURED

> **I5:** *"Phase 7's TR81 swaps `createAuthApi` for `createPublicAuthApi` and kills only this case."*
>
> **My own Phase 7 §5:** *"TR81 … kills exactly one case — the bearer assertion. Everything else stays
> green."*

**Both are false.** TR81 kills **eleven** cases at 13 failures of 2238, and
`lintRejectsHandWrittenBackendFetch` — the end-to-end build gate — is among the files.

The cause: `createPublicAuthApi` **is not imported** in `ChangePasswordScreen.tsx`. The mutant replaces
the call without adding the import, so the identifier does not exist. Vitest does not typecheck, so
instead of a compile failure the screen throws a `ReferenceError` the moment anything submits — which is
why every submitting case died.

**The bearer assertion died from a missing identifier, not from a missing header.** So:

- **AC4 — that the first authenticated request in this SPA carries `Authorization: Bearer <token>` — is
  measured by nothing.** The implementation plan named TR81 "the only row AC4 can be killed by", and that
  row never tested it.
- This is the **fourth** time this project has credited a broken mutant as a kill (T36, T173, TR91's first
  version, and now TR81) and the **second in this task**. TR91 was caught by its kill breadth; TR81 was
  not, because eleven kills on a screen-wide change looks ordinary.
- I wrote the false claim first, from the plan's expectation, without reading TR81's kill list. Kimi then
  repeated it while reporting that it had run the harness and had the list in front of it. **A row's
  expectation label is not evidence of what it did.**

## 6 · FOUND INDEPENDENTLY: five cases are killed ONLY by the canary

Neither review asked the sharper question. Phase 7 checked *"does any row kill this case"* — counting the
canary. The question that matters is *"does any **targeted** row kill it"*, because a canary that blanks
the screen kills every rendering case regardless of what each one claims.

Five cases fail that test:

| Case | Claim nothing targeted measures |
|---|---|
| `renders the form through the real route table when the tab holds a token` | AC1's signed-in half |
| `renders exactly two, and the labels name which is which` | AC2 — two fields, and **distinct labels** |
| `writes neither password to storage, and the spy proves it can see one` | AC8 — the storage half |
| `renders exactly one h1 and focuses it on arrival` | AC10 — arrival focus |
| `moves focus to the heading on success, where the form the visitor was in has gone` | AC10 — success focus |

This is T173's lesson by a different road: *16/16 killed and the visual contract was still unmeasured,
because not one row touched it.* A kill count — and a clean canary — says nothing about which specific
claims are held.

## 7 · Phase 10's work

1. **Repair TR81** so it compiles (add the import alongside the swap), and re-measure what it actually
   kills. AC4 is unmeasured until this row works.
2. **Add five targeted rows** for §6's cases.
3. Re-run and confirm TR81's repaired kill set is the isolated one the plan claimed.

**Phase 9 complete.** No code changed.
