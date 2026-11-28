<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T52 · Phase 12 — Specification Verification

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/11-test-review.md` |
| **Produces** | `artifacts/12-specification-verification.md` |

```
43 files · 2169 / 2169 · lint 0 · typecheck 0 · harness 10/10 + canary, 0 survivors, 0 disagreements
```

---

## 1 · The finding this phase exists for: **the freeze required provenance, and Phase 6 did not ship it**

Phase 7 presented TR47's survival as *a gap discovered*. **It was not a discovery. It was a frozen,
planned requirement that was silently dropped**, and the audit of the brief clause by clause is what says so.

| Phase | What it said |
|---|---|
| **Phase 4, frozen** | *"**Provenance** — The acknowledgement must be shown to come from the **catalogue**, not from a literal that happens to match (T45)"* |
| **Phase 5, the plan** | carried it verbatim into its test table, **and named a mutant for it**: *"TR45 — the email interpolated into the acknowledgement → the AC6 **and provenance** cases"* |
| **Phase 6** | shipped nineteen cases. **None of them was the provenance case.** |
| **Phase 7** | wrote TR45, scored it `KILLED/own`, **"as expected"** — and TR47, the row that proved the gap, was written as though the gap were newly noticed |

**Nothing between the freeze and Phase 10 noticed, and the harness is the reason it was caught at all.**

### Why the expectation table said "as expected" when the prediction had failed

The plan predicted **which case** TR45 would kill. The harness scores only **whether** a row dies and **whose**
cases died — so a row that kills four cases, none of them the predicted one, reads `KILLED/own  as expected`.

This is *read **which** cases die, not how many* (T175) arriving in a new form: **the prediction was about
identity, and the check was about quantity.**

### And the kill list contained the words that should have stopped me

TR45's four kills include:

```
└ replaces the form with a non-empty acknowledgement from the catalogue (AC3)
```

A case whose **title says "from the catalogue"** — and which, as TR50 later proved, **does not hold provenance
at all.** Its assertion is `expect(container.textContent).toContain(ACK_TEXT)`, i.e. *equal to the catalogue's
current English*, which a hardcoded literal satisfies identically.

**So I read a kill list containing the words "from the catalogue" and concluded the ground was covered, one
row before measuring that it wasn't.** A case title is a claim with no instrument — T173's lesson about
comments, now reaching the one piece of prose that *looks* like an assertion.

## 2 · The freeze, clause by clause

| Frozen clause | Status |
|---|---|
| Named `passwordResetRequestAcknowledgementIsUniform` | **HELD** |
| **At least 13 arms**, compared on markup, pathname, focus target, region text | **HELD — 15** |
| Baseline guarded: non-empty, carries the text, **no `<form`** | **HELD** |
| **Provenance from the catalogue (T45)** | **HELD at Phase 10, not Phase 6** — §1 |
| The email: query, hash, full URL, both storages, **each with a control** | **HELD at Phase 10.** Phase 6 shipped the control on storage only; the URL control arrived via Kimi's I11 — **the same clause, missed the same way** |
| No `Authorization` **even with session seeded**; one case with no session | **HELD** — `:204` |
| Must not regress `routesResolveUnderAppPrefixOnly`, *"an independent guard, **unchanged**"* | **VIOLATED, knowingly** — 11 lines added. The freeze's reason was right about `:242` and blind to `SCREENS_ATTACHED_SO_FAR` in the same file (D-T52-5) |
| Must not regress the `h1` pins, the timer scan, T175's scan | **HELD** — and the timer scan proved load-bearing (TR46) |

**Two of the eight clauses were under-delivered by Phase 6 and closed at Phase 10; one was violated
knowingly and recorded.** Both misses are the same shape: **a clause naming an instrument that did not yet
exist**, as against a clause naming a number or a file, which the plan checked properly.

## 3 · AC1–AC13

| | |
|---|---|
| **AC1, AC11** | one POST to `/accounts/password-reset-request`; the path resolves under `/app` only and sits in the public set |
| **AC2** | no `Authorization`, with and without a seeded session |
| **AC3** | the acknowledgement replaces the form — **and now comes from the catalogue provably** (TR50 kills exactly one case) |
| **AC4, R14** | **fifteen** arms byte-identical on markup, pathname, focus target and region text (TR42) |
| **AC5** | nothing the server sent reaches the DOM, guarded against a needle that collides with the screen's own copy |
| **AC6** | the email reaches neither URL channel nor either storage, **each half now with a control** (TR51) |
| **AC7** | `parseAs: 'stream'`, and T175's census carries the row (TR41) |
| **AC8** | no timer exists, and the tree-wide scan **catches one being added** (TR46) |
| **AC9** | one `<h1>`, focus moves to it, in-flight state announced in the live region |
| **AC10** | design-system primitives only; the scan reads code, not comments |
| **AC12** | 2169/2169, lint 0, `tsc` 0 |
| **AC13** | all nineteen original cases failed before the screen existed, with the catalogue written first so they were measurements and not type errors |

## 4 · What shipped

**Production:** one screen (`PasswordResetRequestScreen.tsx`), one catalogue section (seven flat keys), one
route constant plus its element. **Ten files touched in all** — the freeze said six.

## 5 · Open items, unchanged

**OQ-T52-3** · **FU-T52-1** · **FU-T43-2** · **OQ-T43-9** · **OQ-T175-5** · **OQ-T175-6**

---

**Phase 12 complete. Next is Phase 13 — PR Preparation.**
