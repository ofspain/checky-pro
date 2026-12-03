<!-- MODEL: Human Approval — Phase 4 (Freeze Task Brief). -->

# frontend · T58 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7, 14 findings) |
| **Status** | **FROZEN** — 2026-12-03 |

Kimi's fourteen findings were checked against source before any was accepted. **Twelve accepted, one
corrected, one rejected on its evidence.**

---

## 1 · The owner decision

**Kimi's finding 4 is the only one that could have changed production code, and it is correct on the facts.**
`RegisterScreen.tsx:143-147` renders `rejection.message` verbatim for a policy rejection, so a `400` whose
`type` is `validation-error` and whose `detail` reads *"This account has been suspended"* **would be shown
to the visitor** — an account-state leak L4 forbids, from the screen T56 closed one day earlier.

**FROZEN — the owner chose: trust the server, pin the contract.** T58 stays a **measurement task**.

- it pins that `auth.yaml` declares **no state-distinguishing response** on these endpoints, and that
  `ProblemDetail.type` admits exactly two non-state values;
- it **records** that a policy `detail` is rendered verbatim by design, which is R17 and stays intact;
- **no production change.**

The rationale is on the record because a later task will re-ask it: a client-side denylist over server prose
would have to catch every synonym, casing and future translation, and would corrupt legitimate policy copy
whenever it misfired. The trust boundary is the contract and the backend's enumeration safety, not a word
filter in the client.

## 2 · Finding 8 — **rejected on its evidence**, and the correction matters

Kimi wrote that *"T29's suite header says … T173 owns making AC4 non-trivial"* and that *"the three T58
surfaces use no className or inline style today."*

**There is no `T173` reference anywhere in T29's suite.** What T29's AC4 body actually records is the
opposite situation, and it is decisive for T58:

> *"THE PIN FIRED, AND TASK 173 IS THE TASK IT WAS WRITTEN FOR. It read `toEqual([[], [], [], [], []])` …
> The design system landed, so the claim moves from "no styling" to R30's actual words … IT ASSERTS
> SAMENESS **AND** NON-EMPTINESS … Five empty lists satisfy sameness perfectly, which is how this case
> passed for 27 units."*

**T173 has landed.** The screens carry no `className` themselves — they compose `src/app/ui/` primitives,
which do — so **the rendered DOM is richly classed.** Had T58 followed finding 8's evidence it would have
asserted *absence*, reproducing exactly the vacuity T29 spent 27 units unknowingly sitting on.

**FROZEN:** T58's AC4 asserts **sameness AND non-emptiness** over the rendered style attributes.

*Also logged as a spec/code finding, not fixed here:* T29's AC4 `describe` title still reads *"no failure
screen carries a class or an inline style"* while its body now requires the opposite. T58 **does not edit
T29's suite** (§6), so this is reported for the owner.

## 3 · Accepted, and what each changes

| # | Finding | Effect on the freeze |
|---|---|---|
| 1 | the verification name is T29's | **OQ-T58-1 resolved:** T58's suite is `accountStatesProduceIdenticalOutcomesOnPublicForms`. `package.md` §8 maps one name to R30 twice — **recorded as a spec finding; `spec/` is never edited here.** |
| 2 | *"error copy"* is wrong for two surfaces | AC1 is **"identical outcome"** — copy, redirect target, DOM shape. Verified: all three endpoints say *"Always returned regardless of whether the email…"* |
| 3 | the injection strategy | **FROZEN:** AC1's fixtures are **out-of-contract hostile responses**, explicitly labelled as what a misbehaving server or proxy might send. AC3 pins the contract separately. The two claims are never conflated. |
| 5 | the other two screens never read the response | **AC1b added.** Verified: both are `.then(() => setStatus('acknowledged'), () => setStatus(…))` — zero-arg. Their uniformity is a property of **not looking**, so a source scan must prove the handler takes no argument and reads neither status nor body. |
| 6 | do not duplicate T47/T50/T51/T52 | scope note: T58 owns the **account-state dimension** only; existence-based uniformity is cited. |
| 7 | cite T29's tree-wide scans | **AC7**, by exact assertion. T58's own scans are bounded to the three surfaces. |
| 9 | the canary must be load-bearing | **FROZEN:** the canary answers each surface with a response that **would** distinguish states if read. A canary that neutralises every response would leave the absence-assertions passing. |
| 10 | reuse T29's fake-clock approach | AC5 applies T29's pattern to the three surfaces; no new helper. |
| 11 | the T59 boundary | **AC8** — stated in the suite so token states are not silently claimed. |
| 12 | measurement-only must be locked | **LOCKED:** any non-uniformity found is **reported as a finding**; production code changes only on explicit owner approval. §1 is the first application. |
| 13 | the row that matters | **TR-T58-1**: restore a state branch in one of the three screens; **must kill AC1.** |
| 14 | reuse T29's fixture shape | T58 defines its **own** `ACCOUNT_STATES` (response bodies, not OAuth params) **plus a control asserting both arrays enumerate the same five states in the same order.** |

## 4 · Frozen acceptance criteria

| AC | Claim |
|---|---|
| **AC1** | each of the three surfaces produces an **identical outcome** — rendered copy, redirect target, DOM shape — for all five states, injected as out-of-contract hostile responses |
| **AC1b** | on `reset/request` and `resend-verification`, the settle handler **takes no argument** and reads neither status nor body |
| **AC2** | the five fixtures are **genuinely five**, asserted before any equivalence; plus a control that T58's five match T29's five |
| **AC3** | `auth.yaml` declares **no state-distinguishing response** on these endpoints; `ProblemDetail.type` admits exactly two non-state values |
| **AC4** | the rendered style attributes are **identical across the five states and non-empty** |
| **AC5** | every outcome is reached **with the clock at zero**; no lockout timer |
| **AC6** | the SPA has **no ADMIN account-status surface**, pinned so L4's carve-out cannot quietly become live |
| **AC7** | T29's suite is **cited by exact assertion** for the callback and its tree-wide scans |
| **AC8** | the suite states the **T59 boundary** |
| **AC9** | **records** that `RegisterScreen` renders a policy `detail` verbatim by design (§1), so the decision is executable rather than prose |

## 5 · Files

**Create:** `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`
**Modify:** none expected.
**Never:** `spec/**`, `contracts/api/auth.yaml`, and
`src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` — **cited, not edited.**

## 6 · Carried open questions

- **OQ-T58-3** — T58 and T59 share R30 and an instrument shape. **FROZEN as: each owns its own**, because
  T59's fixtures are token states on different surfaces and a shared harness would couple two tasks before
  either has run. T59 may cite T58.
- **Spec finding A** — `package.md` §8 maps `identityErrorsIndistinguishableAcrossAccountStates` to R30 for
  both T29 and T58.
- **Spec finding B** — T29's AC4 `describe` title contradicts its body since T173 landed.

**Phase 4 complete. The brief is FROZEN.**
