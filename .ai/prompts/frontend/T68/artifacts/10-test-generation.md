<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T68 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-run.txt` |

| | |
|---|---|
| **Named suite** | **48 / 48** (38 logical cases) |
| **Whole suite** | **2480 / 2480**, 53 files |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | 32 rows · **31 / 31 regressions killed** · canary killed · **0 survivors** · **0 broken** · 1 disagreement (stronger than claimed) |
| **Per-case targeted coverage** | **37 / 38**, one argued exemption |

---

## 1 · What this phase added, and why the audit ran before it rather than after

**In T67 the per-case audit was Phase 10's work and it found seventeen untargeted cases plus three that
passed for the wrong reason.** T68 ran the audit inside Phase 7 instead — and still needed three more
rounds, which is the honest measure of how little a kill count tells you:

| Run | Score as printed | What the audit said |
|---|---|---|
| 1 | `27/27 killed, 0 survivors` | **meaningless** — a mutant I had committed mid-run was the baseline |
| 2 | `25/27`, 2 survivors | the first honest figure; every disagreement was a real gap |
| 3 | `25/26` | `TR-T68-6` survived the case written for it — the term is unkillable behaviourally |
| 4 | `26/27` (1 `BROKEN`) | the `BROKEN` was a transient worker loss, not a load failure |
| 5 | `27/27 killed, 0 survivors` | **5 of 37 cases targeted by no row** |
| 6 | `31/31 killed, 0 survivors` | 36/37 targeted |
| **7 (final)** | **`31/31 killed, 0 survivors`** | **37/38 targeted**, one argued exemption |

Two separate runs printed a perfect `27/27`. Neither was worth anything. **The score and the coverage are
different questions, and only the second one finds a case that is decoration.**

## 2 · The five cases added after the first honest run

| Case | Row it answers | Why nothing else measured it |
|---|---|---|
| *promises no second look, because there is none to promise* | `TR-T68-23` | **every other case compares rendered text to `en.mfa.recoveryCodesWarning`**, so a catalogue mutation moves both sides of the assertion together. D8 was asserted nowhere |
| *never offers the missing-codes line before a confirmation has happened* | `TR-T68-8` | the array is empty from the first paint, so a `codesMissing` without its status term makes "we could not show your codes" the resting state |
| *leaves both predecessors still forbidding everything T68 did not take* | `TR-T68-27` | three tasks narrowed one scan, each leaving a comment rather than a check |
| *derives the empty case rather than storing it* (strengthened to pin the whole expression) | `TR-T68-6` | the status term has **no observable effect**, so only a source pin can hold it |
| *resets the codes on every settled confirm, not only when the reply carried some* | `TR-T68-7` | Phase 8 credited a pin that did not exist; the row's only killer was hit-**count** accounting |

And four rows were added because five cases had no row at all: `TR-T68-29` (confirm re-sent on success),
`TR-T68-30` (a code in the catalogue), `TR-T68-31` (the primitive wrapped in a layout `<div>`),
`TR-T68-32` (the codes POSTed off-origin).

## 3 · The one exemption, argued rather than papered over

**AC14's first case** — *"CITES each later task by the verification name the spec gives it"* — is targeted
by no row and cannot be. Mutating it means editing `spec/frontend/tasks.md`, which `REVERT_PATHS` excludes
and which this project forbids outright. T67 reached the same conclusion for the same case.

**It is the opposite of decoration.** It caught three of the four verification names for T69–T72, which I
had written from memory and got wrong:

| | written from memory | actual |
|---|---|---|
| T70 | `recoveryCodeAcknowledgementGatesCompletion` | `recoveryCodesRequireAcknowledgement` |
| T71 | `mfaDisableRequiresPasswordAndCode` | `disableMfaRequiresPasswordAndCode` |
| T72 | `recoveryCodeRegenerationInvalidatesOldCodes` | `regenerateRecoveryCodesShowsOnce` |

A case with no mutation row can still be the only thing standing between a recited table and the record.

## 4 · Single-witness cases

Each subtle defect with exactly one honest owner — thirteen of the thirty-eight:

`TR-T68-6` → the derivation pin · `TR-T68-7` → the reset pin · `TR-T68-8` → the two
absent-before-confirmation cases · `TR-T68-9` → the persistence scan · `TR-T68-10` → the logging scan ·
`TR-T68-13` → the keying case · `TR-T68-19` → the no-`className` case · `TR-T68-22` → the literal-sentence
scan · `TR-T68-23` → the no-remedy case · `TR-T68-26` → the focus case · `TR-T68-27` → the
predecessor-remainder case · `TR-T68-28` → the fixture guard · `TR-T68-29/30/31` → AC5, AC11 and AC12's
no-bare-element case respectively.

## 5 · Two rows whose limits are written down rather than scored away

- **`TR-T68-6`** is unkillable behaviourally. `codesMissing` is read in exactly one place, inside the
  `status === 'confirmed' ?` branch, so dropping the status term changes nothing any render can observe.
  Its earlier `KILLED/inherited` verdicts came from a **timing-dependent control case in an unrelated
  suite** — an accident being read as coverage. Held now by a source pin, with the argument at the pin.
- **`TR-T68-7`** had a kill that measured nothing (hit-count scans moving). It now has a source pin too,
  built because Phase 8 asserted one already existed. No behavioural case can replace either while D7
  unmounts the form on success.

**`BROKEN` is not counted as killed, and it cannot distinguish a load failure from a worker loss** — so a
`BROKEN` row is re-run before it is believed. `TR-T68-5` printed `BROKEN` once and is `KILLED/own` on
every re-run.

## 6 · Deviation from Phase 7's recorded figures

Phase 7 recorded 47 cases and 36/37 coverage; this phase records 48 and 37/38. The difference is the single
pin added in Phase 9 (§2, last row). Phase 7's numbers were accurate when written and are left as written.

**Phase 10 complete. Stopping at the Phase 11 gate.**
