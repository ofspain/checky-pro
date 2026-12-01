<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T56 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

## Verdict: **BLOCKED pending owner decisions**

Phase 2 cannot be written. The implementable scope depends entirely on how `OQ-T56-1` resolves, and the
three candidate resolutions produce **three different tasks**, not three variants of one.

---

## 1 · The open questions, in the order they must be answered

### `OQ-T56-1` — Does T56 wait for a contract change, or proceed without one?

The contract declares **no `400` and no `problem+json` anywhere**, so the generated client cannot see
`detail`. Options:

| | Consequence |
|---|---|
| **(a) Amend the contract first** | `contracts/api/auth.yaml` gains `400` + problem-detail schemas on the three password endpoints; the client is regenerated; T56 then becomes a normal screen task. **Blocks T56 on backend/contract work outside this task.** |
| **(b) Read the body outside the typed client** | Violates the LOCKED API-access rule (*"No hand-written `fetch` to backend routes"*, and the client "owns … network failure states"). I will not take this without an explicit waiver. |
| **(c) Narrow T56** | Ship only what needs no contract change, and defer clause 1. In practice that leaves **task 57's** claim, which is already its own task — so T56 would have nothing of its own. |

**My recommendation: (a).** It is the only option that satisfies R17 as written, and the contract gap is
already recorded twice independently (`OQ-T53-5`, `OQ-T55-6`).

### `OQ-T56-2` — Does R17 override the LOCKED "never shows … internal detail" rule?

`agents.md:66` is marked **LOCKED, `[ALL]`**. R17 wants the `detail` field displayed. Either the rule's
"internal detail" means implementation leakage (and server-authored user copy is exempt), or R17 cannot be
satisfied. **A LOCKED rule needs the owner, not my reading** — though I note the exemption reading is the
natural one, since the server deliberately authors `detail` as user-facing copy.

### `OQ-T56-3` — On `/app/reset`, does R15 or R17 win?

R15: *"On any failure it SHALL show the uniform failure of R4."* R17: show the server's message. T54 shipped
R15's version and **measured** it — its suite asserts the failure names no reason against a hostile
problem-document fixture, held by TR68 and TR80.

| | Consequence |
|---|---|
| **(a) R15 wins on reset** | T56 applies to **register + change-password only**. T54 stands untouched. |
| **(b) R17 wins on reset** | **T54 must be reopened**: its uniformity cases and two mutants become wrong, and `OQ-T52-3`/`OQ-T54-4`'s settled answer is disturbed. |

**My recommendation: (a).** R15 is specific to one endpoint and names its failure behaviour explicitly;
R17 is general. The specific governs, and it avoids reopening a closed, measured task. A breach rejection
on a *reset* is also the one place where naming the reason is least useful — the visitor arrived from an
email link, not from choosing a password in a form they can reason about.

## 2 · If (a)/(exempt)/(a) — the task T56 becomes

Scope would be **two screens**: `ChangePasswordScreen` and `RegisterScreen`.

- **Change-password** is the clean case. T55's generic `account.failureMessage` is a documented stand-in
  (`D-T55-2`) precisely because the contract hid the problem type. T56 replaces it with the server's
  message and `D-T55-2` closes.
- **Registration is the harder half, and it is not obviously T56's.** `RegisterScreen` shows **no failure
  message at all** — R2's identical acknowledgement means any failure returns to idle silently, so T47
  closed with the acknowledgement being byte-identical whether or not the email exists. Showing a breach
  message there means **adding a failure state to a screen deliberately built without one**, and it risks
  R2's enumeration protection if the new state can be reached by anything other than a policy rejection.
  That deserves its own open question if T56 proceeds: **`OQ-T56-4`**.

## 3 · What is NOT in question

- The server half is complete and correct; nothing backend is needed beyond the contract declaration.
- A breach-check outage **fails open** server-side, so there is no "unavailable" state for the SPA to render.
- `title` is fixed and generic; only `detail` varies. R17's "message" can only mean `detail`.
- **Task 57 is unblocked** and buildable today.

## 4 · Recommendation to the owner

**Answer `OQ-T56-3` first** — it is free, it costs nothing to decide, and (a) keeps a closed task closed.
Then `OQ-T56-2`. If both resolve as recommended, **T56 is still blocked on `OQ-T56-1`**, and the useful
move is to **build task 57 now** (it is independent and unblocked) while the contract change is scheduled.

**Phase 1 complete.** No code changed. **No Phase 2 until `OQ-T56-1` is answered.**
