<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T55 · Phase 12 — Specification Verification

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/11-test-review.md` |
| **Produces** | `artifacts/12-specification-verification.md`, `12-mutation-run.txt` |

## Result

`2238 / 2238`, `tsc` and `oxlint` clean, **18/18 regressions killed, 0 survivors, 0 broken**, one carried
disagreement (TR86). TR81, TR95 and TR96 each still kill **exactly one** case after the focus hardening.

---

## 1 · R16 has TWO clauses, and only one of them is this task's

> **R16.** *WHEN a signed-in user changes their password, THEN the SPA SHALL require the current password
> **and a new password that meets policy**.* (backend R11)

**Clause 1 — require the current password.** Implemented as a guard that returns before any request
leaves (`ChangePasswordScreen.tsx:51-54`), measured by AC5 and killed by TR82. **Held.**

**Clause 2 — a new password that meets policy.** **Not enforced client-side**, and the screen's header
says so at `:28-29`. I verified its factual claim rather than trusting it:

> `ChangePasswordRequest` declares `currentPassword: string` and `newPassword: string` **with no
> `minLength` or `maxLength` at all** (`contracts/api/auth.yaml`, verified by reading the schema).

So the contract this endpoint is generated from **declares no policy**, which means the SPA has nothing to
enforce against. T45 had already settled that a client-side length is advisory rather than blocking (R1
sends the password regardless), so copying that pattern here would add advisory copy about a bound the
contract never states.

**Recorded as a deviation, not a silent omission** — see §3.

## 2 · A contract inconsistency found while verifying that claim

The contract *does* know the bound. `PasswordAndTotpRequest.currentPassword` declares
**`maxLength: 128`** (`contracts/api/auth.yaml:711-718`). `ChangePasswordRequest.currentPassword`
declares nothing.

**Two schemas, the same field name, the same password, one bound between them.** So clause 2's gap is not
that the policy is unknown to the contract — it is that the contract does not declare it *where this
endpoint reads it*. That is the same shape as `OQ-T53-5` (only a `204` declared) on the same endpoint:
**`POST /accounts/me/password` is under-declared in two independent ways.**

Out of scope to fix here — `spec/` and `contracts/` are not this task's to edit — and raised as
**OQ-T55-6** for the owner.

## 3 · Deviations

| | |
|---|---|
| **D-T55-1** | R16 clause 2 ("a new password that meets policy") is **not held by the client**. Cause: the contract declares no bound on `ChangePasswordRequest.newPassword`. Precedent: T45 settled that a client-side length is advisory. Carried to task 56/57 with `OQ-T55-6`. |
| **D-T55-2** | AC7's uniform failure copy is a **contract gap, not L4 uniformity** (`OQ-T53-5`). The server distinguishes `INVALID_TOKEN` / `VALIDATION_ERROR` / `CURRENT_PASSWORD_MISMATCH`; the contract declares only `204`, so the client cannot read any of them. |

Neither is a defect in what shipped; both are the contract's, and both are written down where the next
reader will look.

## 4 · A requirements grep that would have been wrong

`spec/frontend/requirements.md:144` reads *"R16) Blocked on Q2"*. **That is payment-service R16**, cited
by frontend R55 — not the R16 this task implements, which is line 51 and is not blocked. Checked because
a careless grep for `R16` would have reported T55's own requirement as blocked on an unanswered question.

## 5 · Kimi's Phase 11: one accepted and fixed, two not reproduced

### R11 (flakiness) — **ACCEPTED, and fixed**

Kimi saw one whole-suite run fail the success-focus case with focus on `<body>` while the success copy was
already rendered. I did not reproduce it in three consecutive whole-suite runs — **and fixed it anyway**,
because the mechanism is explicable rather than mysterious:

`useEffect` is a **passive** effect. React commits the DOM first, so on success the form unmounts and
focus drops to `<body>` (the visitor was in a field); only afterwards does the effect move focus to the
heading. There is a genuine window in which Kimi's exact symptom is the true state. A fixed two-microtask
`settle()` covers it on an idle machine and need not under load.

`settleUntil()` now flushes until the condition holds, up to a cap. **It is not a weaker assertion:** if
focus never arrives the predicate never holds, the loop exits on its cap, and the assertion fails. Proven
rather than asserted — TR95 and TR96 each still kill exactly their one target case after the change.

The failure-focus case waits for the failure **copy** rather than a focus target, because it claims focus
does *not* move; waiting for focus to arrive would be waiting for the thing it denies.

### TR95 "reported `inherited`" — **NOT REPRODUCED, and it is R11 again, not a second bug**

Three runs report `TR95 expected own got KILLED/own`. `inherited` requires kills **only outside**
`OWN_TESTS`, and TR95's only kill is inside this task's suite, so the label is impossible on a clean
baseline.

It is reachable on a *dirty* one: the harness excludes baseline-failing cases from attribution, so if the
arrival-focus case flaked **in the baseline run**, its kill would be discounted and only outside kills
would remain — printing `inherited`. **Kimi's TR95 observation is therefore a symptom of the flakiness it
reported in R11, not an independent harness defect**, and §5's fix addresses the cause.

### R12 (the harness leaves mutated files behind) — **NOT REPRODUCED**

`git status --porcelain` was clean after every run here. What I did reproduce is adjacent and the
opposite: on one attempt the harness **refused to run**, reporting
`REFUSING TO RUN: a file outside the known environmental set is failing` with 2 baseline failures in
`loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` — a file this task does not touch, green on
the immediately following run. **That is the baseline guard working**: it declined to attribute anything
against a dirty baseline rather than producing a plausible, wrong table.

Kimi's standing advice — check `git status` after a harness run before quoting baseline numbers — is right
regardless of whether it reproduced, and is already project practice.

**FU-T42-1 reproduced twice today**, in two different files (Kimi's success-focus case, my
`loginChallenge` baseline), both under full-suite load. Two files, one symptom class: more evidence it is
parallel-load sensitivity and not any one suite's bug.

## 6 · Acceptance criteria

All eleven ACs plus provenance are implemented, and **every one is killed by at least one targeted row** —
no criterion is held by the canary alone.

| AC | Held by | Targeted row |
|---|---|---|
| AC1 reachable at `/app/account`, gated | 2 cases | TR92, TR90 |
| AC2 two fields, distinguishable labels | 1 case | TR93 |
| AC3 one POST, correct body | 1 case | TR97 |
| AC4 bearer on the request | 1 case | **TR81 (repaired)** |
| AC5 empty current sends nothing | 2 cases | TR82, TR98 |
| AC6 `204` → success copy | 1 case | TR84 |
| AC7 four origins, one generic failure, no reason | 7 cases | TR84, TR86, TR99 |
| AC8 neither password on any surface | 2 cases | TR94 |
| AC9 `parseAs: 'stream'` | 1 case | TR83 |
| AC10 one `<h1>`, focus on arrival/success, not failure/submitting | 3 cases | TR95, TR96, TR87 |
| AC11 one boundary per tab | 2 cases | TR85, TR91 |
| provenance | 1 case | TR88 |

**Phase 12 complete.** No production code changed.
