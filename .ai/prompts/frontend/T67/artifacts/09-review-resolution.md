<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T67 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/07-mutation-harness.md` (self-review), `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

| | before | after |
|---|---|---|
| named suite | 47 / 47 | **48 / 48** |
| whole suite | 2431 / 2431 | **2432 / 2432**, 52 files |
| harness rows | 29 | **31** (two added for the one accepted change) |
| `tsc` / `oxlint` | 0 / 0 | **0 / 0** |

---

## 1 · Kimi's Phase 8 — sixteen findings, all Positive, nothing to accept or reject

**Every citation was checked against source before this log was written**, because several of Kimi's
findings earlier in this pipeline were factually wrong and its own Phase 3 for *this* task contained a
fabricated call site. This time they are exact:

| Finding | Citation | Verified |
|---|---|---|
| I1 | `client.ts:36-38`, `sessionBoundary.ts:122-124` | ✔ the set declaration and `isFinal401`, line for line |
| I2 | `sessionBoundary.ts:122-124`, suite `:381-469` | ✔ AC4's describe opens at `:381` |
| I3 | suite `:437-463` | ✔ the scoping case opens at `:437` |
| I6 | screen `:142`, `:145` | ✔ the `parseAs` call and the `{ response }` destructure |
| I9 | screen `:105-107`, `:109-111` | ✔ both focus effects |
| I10 | `agents.md:66` | ✔ the RFC 9457 rule |
| I11 | screen `:171-199` | ✔ the render condition |
| I13 | suite `:934-972` | ✔ AC16's describe opens at `:934` |

One imprecision, not a defect: **I3** says TR-T67-5 "is killed by 34 cases across the tree". That was the
**first** run, before the scoping case existed; in the final run it is `KILLED/own`. Kimi is describing
Phase 7 §3's table accurately, and the distinction is one the table itself draws.

**Nothing in Phase 8 requires a change.** Kimi's one forward-looking line — "F1 should be addressed in
Phase 9 as recommended" — agrees with the self-review rather than adding to it.

## 2 · Self-review findings — one accepted, one rejected on the phase's own rule, four no-change

| # | Disposition | What happened |
|---|---|---|
| **F1** confirmed code stays in React state | **ACCEPTED** | §3 |
| **F3** `encodeQr` re-runs on every render | **REJECTED** | Phase 9's rules are explicit: *"do not refactor, do not optimize"*. F3 is an optimisation of a line **T66 wrote**, with no correctness consequence and no measurement behind the claim that it matters. Logged as **FU-T67-1** instead of smuggled in under a review response. |
| **F2** no `live` guard on the confirm promise | no change | a `live` flag in an event handler needs a ref to survive renders; the write is harmless under React 19. Recorded in the self-review with the reason. |
| **F4** a second `createAuthApi` per confirm | no change | the boundary — the part R21 cares about — is a tab singleton. The client-per-call shape is project-wide; changing it here would be T67 refactoring a convention it did not set. |
| **F5** the post-renewal re-send bypasses `isFinal401` | no change | reasoned through and **correct**: the re-sent request's 401 reaches the caller directly, the screen shows the confirm failure line, and the visitor types the current code. |
| **F6** `WWW-Authenticate` is not CORS-safelisted | no change | same-origin today. Carried to Phase 13 as the standing assumption behind D1. |

## 3 · F1, and the thing about it that had to be settled first

**The change** (`MfaEnrollmentScreen.tsx`, in the confirm reply handler):

```ts
if (response.ok) setCode('');
```

The code has been **spent** — `confirmIfUnconfirmed` is a one-shot transition, so a replay answers 409 —
and the 30-second step it belonged to has rolled. Holding it afterwards is the same shape D4 unmounts the
provisioning URI for. **Not cleared on failure**, and that asymmetry is the point: a rejected code is
usually one wrong digit, and wiping it would make the visitor retype a string they can still see and fix.

### The problem worth recording: half of F1 cannot be observed

On success the form unmounts (D4), so there is **no field, no DOM value, no storage write and no transport
consequence** to the code being cleared. React state is not reachable from jsdom. I looked for a
behavioural assertion and there is none — the one render that would show the field after success is itself
a mutant (TR-T67-22).

So the instrument for the positive half is a **source scan**, in the same shape AC12 already uses for
`parseAs`, and it is backed by a row so it cannot be decorative:

| Row | What it does | Killed by |
|---|---|---|
| **TR-T67-30** | removes the clear entirely — F1 reverted | the source scan |
| **TR-T67-31** | clears on **every** reply, rejection included — the careless half of the fix | the behavioural assertion, which **is** observable: the field still holds the rejected code |

The case says this about itself, in the file, rather than leaving a reader to work out why a scan is
standing in for behaviour. **A fix whose only witness is a scan is worth having here** — one line, a real
if small exposure, and a shape the next MFA task will copy — but calling that scan "a test of the
behaviour" would be the kind of claim this pipeline exists to catch.

## 4 · What was not touched

No production file other than the one line above. No contract, no `spec/`, no route, no primitive, no
catalogue key. Kimi's review changed nothing, which it says itself.

## 5 · Carried forward

- **FU-T67-1** — `useMemo` the QR encode (F3). Rejected here as an optimisation, not as a bad idea.
- **F6** — the CORS assumption behind D1, for Phase 13.
- **FU-T43-2** — the typed transport helper's eighth copy.
- The four `Q1` spec findings from Phase 1, still logged and still unfixed, because `spec/` is never modified.

**Phase 9 complete.**
