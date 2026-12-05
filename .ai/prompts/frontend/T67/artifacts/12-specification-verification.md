<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T67 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | every prior artifact |
| **Produces** | `artifacts/12-specification-verification.md` |

**Task statement, verbatim (`spec/frontend/tasks.md:133`):**
> **Confirm needs a live code.** Confirmation succeeds only with a valid live code. Verifies
> `enrollmentConfirmRequiresLiveCode`. Cites R11.

---

## 1 · Kimi's Phase 11, and three things in it that are not true

Kimi's verdict is *accept as it stands, no test changes required*, and its §1-§4 are accurate: it
reproduced 48/48, 2432/2432, 39/39, and describes the three Phase 10 fixes correctly. Its **§5 "minor
observations" contains three factual errors**, recorded here because this pipeline's standing rule is to
check Kimi's claims against source rather than accept them:

| Claim | Measured |
|---|---|
| §5.3 *"TR-T67-20 … fails 41 tests across the tree … broad collateral"* | **1 failed of 2432.** It is one of the **narrowest** rows in the table and was listed in Phase 7 §5 as a single-witness row. Kimi inverted the fact and then reasoned at length about why the breadth is legitimate. |
| §5.1 *"At 973 lines, the test file is long"* | **1048 lines.** |
| §2 AC table | sums to **49**; AC15 is listed separately while already counted inside AC12's three. The suite has **48**. |

None changes the verdict, and the reasoning each error supports happens to be harmless — but a review that
invents a measurement is a review whose other measurements have to be re-checked, which is why they were.

## 2 · Traceability matrix

| Requirement / decision | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| **R11 clause 2** — *"require a live code to confirm"* | yes | `MfaEnrollmentScreen.tsx:113-154` (`confirm()`), `:179-197` (the form) | AC1, AC2, AC5 | — | — |
| **R11** — confirmation succeeds **only** with a valid live code | yes | `:147` — `response.ok ? 'confirmed' : 'failure'`, the single branch | AC2 enumerates 400/401/404/409 + transport | — | — |
| **R11 clause 3** — ten recovery codes shown once | **not this task** (T68) | `:142` `parseAs: 'stream'`; `:145` `{ response }` with no `data` | AC12 | — | deliberate: T67 receives them and must visibly do nothing |
| **R21 / L18** — one renewal per tab, shared | unchanged | `sessionBoundary.ts:74-87`, untouched | AC4's scoping case; six boundary suites | — | — |
| **R29** — only non-sensitive input in `sessionStorage` | yes | nothing written; `:146-153` | AC8 (spies + control + source scan) | — | — |
| **L3** — tokens in memory only | unchanged | `accessToken.ts`, untouched | AC3, AC4 | — | — |
| **L5** — the SPA's own wizard is the bootstrap path | yes | this screen, behind `RequireSession` | AC1's route-table case | — | — |
| **L6** — generated client only | yes | `createAuthApi(...).POST('/accounts/me/mfa/totp/confirm', …)` | AC1, AC9's source scan | — | — |
| **L9** — single origin | yes | no absolute URL in either new file | AC9 (two paths, nine tags, source scan) | — | **AC9's frozen wording said "exactly ONE request"; there are two** — §4 |
| **L11** — accessibility, managed focus across MFA steps | yes | `:105-111` two effects; `TotpCodeField.tsx:62-76` label/`id`/`aria-*` | AC10 (4 cases) | — | — |
| **L14** — route set under `/app`, no new route | yes | `routes.tsx` untouched; confirm extends the screen at `MFA_PATH` | AC1's route-table case | — | — |
| **L16** — the only `sessionStorage` carve-out | yes | nothing added to it | AC8 | — | — |
| **`agents.md:64` (LOCKED)** — *the client boundary owns single-flight 401 renewal; screens do not reimplement them* | yes | the whole of D1 lives in `api/`: `client.ts:36-38`, `sessionBoundary.ts:122-124`. The screen has no `catch` and no mention of renewal | AC3, AC4 (4 cases) | — | — |
| **`agents.md:66`** — RFC 9457, no internals shown | yes | one catalogue line; no `type`, `detail` or status rendered | AC6 (3 cases) | — | — |
| **`agents.md:58`** — the recovery codes' one showing belongs to T68 | yes | never parsed, never read | AC12 | — | — |
| **D1-D12** (Phase 4) | all implemented | see Phase 6 §1 | AC1-AC16 | — | — |

**Every one of the sixteen acceptance criteria has at least one case** (Phase 10 §2). AC15's single case
lives inside AC12's `describe` because both assert the same render, which is called out in both places.

## 3 · The spec's own blocking markers are stale, in four places

Logged in Phase 1 as `Q1`, carried through every phase, and **never fixed, because `spec/` is never
modified**. They matter here because a reader checking T67 against the spec will hit them:

| Location | What it says | What is true |
|---|---|---|
| `requirements.md:36` | R11 is *"Blocked on Q1"* | the endpoints exist and T66 already shipped clause 1 under the same marker |
| `design.md:127-130` | `accounts/me/mfa/totp/confirm` is *"Not present in `auth.yaml` (do NOT invent)"* and *"Blocked on Q1"* | **`contracts/api/auth.yaml:225` declares it**, with a `bearerAuth` security requirement and a `200` |
| `design.md:29-30` | *"**Updated: the self-service endpoints (auth T19) are now built** — `POST .../totp`, `.../confirm` …, all in `auth.yaml`"* | correct — and it **contradicts `:127-130` in the same document** |
| `design.md:207` | same stale blocking language | same |

`tasks.md:133` is live and not struck through, the contract declares the operation, and `design.md:29-30`
says so explicitly. **T66 set the precedent** by building clause 1 against exactly these markers and
closing PASS. T67 follows it. The correct repair is to delete `design.md:127-130`'s MFA bullet, which is
the owner's to make.

## 4 · Deviations, all four recorded where they happened

| # | Deviation | Where |
|---|---|---|
| 1 | **T66's closed suite was edited** — its AC11 forbade the word `confirm` in the screen the two tasks share, and its AC10 asserted `parseAs` was absent from the whole file | Phase 6 §3 |
| 2 | **AC9's frozen wording ("exactly ONE same-origin request") was wrong when frozen** — T67's journey begins with T66's begin call. The case asserts the exact ordered pair, which is stronger | Phase 10 §6 |
| 3 | **The named suite was written in Phase 6**, though the prompt defers tests to Phase 10 — Phase 7 is the mutation harness, and a harness cannot score rows against tests that do not exist. T66's precedent | Phase 6 §3 |
| 4 | **Phase 7's artifact is named `07-mutation-harness.md`, not `07-self-review.md`** | Phase 7 header |

## 5 · The four questions

**(1) Is the task fully complete?** **Yes.** R11 clause 2 is implemented, and the clause's real content —
that confirmation succeeds *only* with a valid live code — is enumerated over every status the server can
answer, not sampled. The one defect found during the work (`parseAs`) was fixed; the one self-review
finding worth acting on (F1) was applied in Phase 9.

**(2) Does it satisfy every acceptance criterion?** **Yes**, all sixteen, measured — and after Phase 10,
measured by cases that die for the right reasons. Three cases were passing for the wrong reason until the
per-case audit; that is now the strongest claim in this task's favour rather than an outstanding risk.

**(3) Does it violate any LOCKED decision?** **No.** The one that governs this task — `agents.md:64` — is
the reason the fix is in `api/` and not in a `catch` in the screen, which is where the obvious
implementation would have put it. L14 is honoured (no new route), L9 and L16 are asserted, L6 is the only
way a call is made.

**(4) Remaining risks.**

| Risk | Standing |
|---|---|
| **D1's second term is a recorded measurement, not a fresh one** | T31 measured both 401 shapes against the live auth service on 2026-10-31 and the suite uses its verbatim header. `docker ps` reports no daemon, so it could not be re-measured. One `curl` against a running stack closes it. **The named manual check for this task.** |
| **`WWW-Authenticate` is not CORS-safelisted** (F6) | same-origin today; any future cross-origin surface needs `Access-Control-Expose-Headers` or D1 degrades silently into the operation-keyed rule the freeze rejected. It degrades *toward* the bug being fixed, not a new one — but silently. |
| **No jsdom suite can prove a real authenticator's code is accepted** | the server holds the secret and the clock. What is proven is that whatever is typed reaches it verbatim and only a `200` is success. |
| **F1's positive half is held by a source scan** | stated in the case itself; the negative half is behavioural. |
| `FU-T67-1` (`useMemo` the QR encode), `FU-T43-2` (the transport helper's eighth copy) | neither blocks merge |

---

**PASS** — R11 clause 2 is implemented at the layer `agents.md:64` requires, every acceptance criterion is
measured by cases the mutation harness shows die for the right reasons, and the only unverified claim is a
server behaviour already measured and recorded in this repository.
