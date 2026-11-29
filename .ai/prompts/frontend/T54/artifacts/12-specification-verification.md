<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T54 · Phase 12 — Specification Verification

| | |
|---|---|
| **Consumes** | `artifacts/11-test-review.md` |
| **Produces** | `artifacts/12-specification-verification.md` |

---

## 1 · The requirement text, checked clause by clause

**R15's final sentence**, after the long D-032 note, is verbatim:

> *"On any failure it SHALL show the uniform failure of R4."*

So Phase 1's paraphrase was accurate — **verified against the source, not carried forward.** `tasks.md:103`
and `package.md:181` also match what was built: the task text, the named test, and the `→ R15` mapping.

### R4's **action** clause: the one place T54 does not satisfy a literal reading

R4 requires *"one uniform failure message **with a neutral resend action**."* **T54 ships the message and no
action.** The freeze decided this (OQ-T54-1), on the ground that R4's action is a *resend-verification*
affordance a dead reset link has no use for.

**This is recorded as a deviation, not as compliance.** A literal reading of R15's import would require some
neutral action, and `/app/reset/request` exists and renders (T52). What makes the position defensible rather
than convenient:

- the case `offers NO action on the failure, on every origin (OQ-T54-1)` makes the decision **explicit and
  reversible** — not an omission anyone has to notice;
- **TR77** and **TR72** prove it fires for both shapes an action takes, a `<button>` and an `<a>`;
- so the day the owner reverses it, **exactly one case fails and says why.**

**→ OQ-T54-4 for the owner:** does R15's import of R4 carry the action clause? If yes, the natural action is
a link to `/app/reset/request`, which would also close **OQ-T52-3**.

## 2 · The task's four reasons, and why there are not four cases

`tasks.md:103` names *"a bad, expired, used, or deleted-account token."* **The suite has no case per
reason, and must not.**

Phase 0 measured why: `AccountService.resetPassword` throws **one** `VerificationTokenRejectedException` for
all four, and `AccountExceptionHandler:46-52` maps it to a fixed 400 with no `detail` — *"never distinguishes
'not found' from 'expired' from 'already used' from 'wrong account state'."*

**At the client boundary the four reasons are the same event.** Four cases would be four indistinguishable
fixtures with four different titles — **a case title is a claim with no instrument** (T52's finding). The
claim is therefore discharged in two places: the **server's** single mapping, read in Phase 0, and the
**client's** single rendering, proven across nine statuses and three origins.

## 3 · AC verification

| AC | Held by | Mutant |
|---|---|---|
| **AC1** every status renders the same copy | the nine-row loop · the four origin cases | **TR69** (1 kill: the `429` row) |
| **AC2** `429` included, deliberately | the loop's `429` row, with the `RateLimitNotice` reason in its comment | **TR69** |
| **AC3** names no reason | `names no reason…` + `CONTROL - every reason word…` | **TR68** (3: the case, the guard, and the problem-document case whose needle now matches the screen's own copy) |
| **AC4** three origins byte-identical **and non-empty** | `renders byte-identical markup for all three failure origins, and none of them is empty` | **TR70** (1 kill, every text assertion green — the isolation is the point) |
| **AC5** catalogue, both ends | `takes the failure copy from the catalogue…` | **TR67** (2: both suites' provenance) |
| **AC6** token never rendered | `renders the token nowhere in the failure state` | **TR71** (15) |
| **AC7** no artificial delay | **3 cases inside** + the tree-wide timer scan **outside** | **TR75** (5, across 3 files) |
| **AC8** T53's case rewritten, not left or deleted | the attribution pin in T53's suite | **TR73** (1) |
| **AC9** the action decision held either way | `offers NO action on the failure, on every origin` | **TR72** (`<a>`) **and TR77** (`<button>`) |
| **AC10** suite, lint, types | 2213/2213 · 0 · 0 | — |
| **AC11** every claim fails when its subject breaks | **the harness, and nothing else** (D-T54-2) | 10/10 + canary, **0 survivors, 0 broken, 0 disagreements** |

**Also verified:** the problem-document case renders none of `invalid-token`, `expired`, `already been used`,
`owner@example.com`, `2026-11-28` — so R4's promise holds against a hostile payload carrying two of the four
reasons **and** a third party's address.

## 4 · Locked decisions

**L4** — copy, styling and timing uniform across reasons and account states: AC1/AC3/AC4/AC7, and `agents.md:44`
bounds timing to the SPA's own rendering, which TR75's three inside-kills measure · **L11** — catalogue-only
copy, AC5 · **L14** — no new route, no route file touched · **L16/L3** — the token is not stored and not
rendered, AC6 · **L6** — generated client only, no new call.

## 5 · Two review claims rejected on measurement

Kimi's Phase 11 repeats, for the **second time**, a claim Phase 9 already refuted:

| Claim | The committed run |
|---|---|
| *"**1 disagreement** (TR71 attribution) … classifies it as `inherited` because the kills span task boundaries"* | **`TR71 → expected own, got KILLED/own, as expected`** · **`disagreements: none`** |
| *"TR74 kills **20 of 24**; the **4 survivors** are the source scan, the two pure controls, and the guard"* | 20 named kills, **2 of them in T53's suite** → **18 of T54's 20** died, so **2** survivors: the source scan and the single control |

**The attribution mechanism it describes cannot exist here.** `by_own = bool(own_new)`, and `OWN_TESTS` lists
**both** suites — so `inherited` requires kills *only outside* this task's files. A kill spanning the two
suites is `own` by construction.

**The denominator error is the same one as Phase 8's I9**, where it hid two vacuous cases; T54 has **20**
cases and T53 has 24. Caught both times by splitting the kill list by file. **The findings in both reviews
were sound; the prose around them was not** — which is why each number gets checked against the run rather
than read.

## 6 · Open questions

| | |
|---|---|
| **OQ-T54-4** *(new)* | does R15's import of R4 carry the **action** clause? §1 |
| **OQ-T53-5** | a **contract gap**, not a collision: the server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR` and orders them so they cannot co-occur, yet declares neither. **Task 56** |
| **Honest limits** | TR76 measures the empty-token case's *rendering*, not its `sent` half · only **one** of the loop's nine rows has a dedicated mutant, so **10/10 is not ten statuses** |
| **Carried** | OQ-T52-3 · FU-T52-1 · **FU-T43-2 (sixth copy)** · OQ-T43-9 · FU-T49-1 · **FU-T42-1**, reproduced with its signature recorded |

---

**Phase 12 complete — no specification violation found, one deviation recorded. Next is Phase 13.**
