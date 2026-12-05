<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T69 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/12-specification-verification.md` |

Every clause below was **re-read from `spec/` in this phase**, not carried forward. `spec/` is never
modified; findings are logged.

---

## 1 · Phase 11, verified before acceptance

Kimi recommends acceptance. Its figures reproduce Phase 9 exactly and its **AC table sums correctly to 25**
— an improvement on its T68 review, which claimed 38 against a table summing to 37.

| Claim | Verdict |
|---|---|
| 25 tests across the fifteen ACs, as tabulated | ✅ sums to 25 |
| `TR-T69-3` killed by AC1 | ✅ |
| `TR-T69-13` killed by AC14 | ✅ |
| `TR-T69-25` killed by AC9 | ✅ |
| `TR-T69-9` remains inherited, owned by `signOutClearsMemoryAndEndsSasSession` | ✅ |
| **§3.3 — `FU-T69-1` "is documented in the suite header"** | ❌ **it was not, §1.1** |
| §3.4 — the canary proves the driver's assertion is the only vacuity guard | ⚠️ **imprecise, §1.2** |

### 1.1 · It credited a header note that did not exist — and was right that it should

`FU-T69-1` appeared **nowhere** in the suite; it existed only in Phase 9's artifact. This is the same error
as T68's I14, and it reads identically to having the documentation until somebody needs it.

**The fix was the same: build what the review imagined**, because it was right about where the note belongs.
A phase artifact is not where someone editing `api/crossTabRenewal.ts` will look; the suite header is.
`FU-T69-1` is now written there with its measurement, and **AC12 pins three phrases from it** so it cannot
drift back into an artifact nobody reads.

**That exposed a fault of my own.** AC12 and AC15 both sliced the header with a magic `.slice(0, 6000)`, and
the new note fell past it, so the case failed on arrival. Both now derive the header from the file, slicing
to the harness banner. **A pin anchored on a character count silently stops covering whatever is written
below it** — the same family as deriving a mutant anchor from memory.

### 1.2 · The canary and AC10 guard different things

Kimi's §3.4 says the canary proves the flow driver's rendered-code assertion *"is the only thing preventing
a vacuous pass."* The mechanism is right and the conclusion holds, but the two instruments are distinct:
**the canary proves the assertion FIRES; AC10's source pin is what stops it being DELETED.** `TR-T69-18`
survived until AC10 existed, which is the proof that one does not cover the other.

## 2 · R11 — what T69 closes, and what is still open

`requirements.md:34-36`, re-read in full. R11 is four clauses across five tasks:

| clause | task | state |
|---|---|---|
| show the `otpauth://` URI and QR | T66 | done |
| require a live code to confirm | T67 | done |
| show the 10 recovery codes exactly once | T68 | done |
| *with an explicit acknowledgement* | **T70** | **not built** |
| **SHALL NOT store them afterwards** | **T69** | **done — this task** |

**R11 now has exactly one clause outstanding, and it is T70's.** `tasks.md:135` scopes T69 to *"Recovery
codes are never written to any storage"*, which is clause 5 alone.

## 3 · The task row cites L3; the verification registry does not

| | |
|---|---|
| `tasks.md:135` | *"Cites R11, **L3**"* |
| `package.md:194` | `recoveryCodesNeverPersistedClientSide` → **R11** |
| `design.md:13` (L3) | *"**[ALL] Tokens in memory only.** Access tokens are never written to storage, logs, or analytics."* |

**L3's subject is tokens.** The registry that records what each suite proves names **R11 alone**. T69
enforces R11 clause 5 and borrows L3's *method* — the two-instrument structure, the controls, and the
written statement of limits. **AC15 pins the distinction**, because it is the kind that disappears into
"it's all the same rule really", after which a suite is enforcing a line nobody wrote.

This was decided in Phase 1 by reading L3's text, and confirmed independently in Phase 4 by
`package.md:194`.

## 4 · Standing rules

| Rule | How T69 answers it |
|---|---|
| `agents.md:58` *"Recovery codes are shown exactly once."* | T68's; T69 adds the half that makes "once" meaningful — nothing retains them afterwards |
| `agents.md:82` never log or send to analytics … **recovery codes** … | T68's AC7, which holds the console controls; **cited, not restated** |
| `design.md:58-60` **L16** — the carve-out is four keys and R29 input, *"This list is the entire carve-out"* | **AC1** is the first instrument to check a permitted key's **value**; **AC8** pins that T69 admits no fifth key and no new writer |
| `design.md:128` — `accounts/me/mfa/recovery-codes` is *"Not present in `auth.yaml` (do NOT invent)"* | measured: no production file names it; `TR-T69-11`'s sibling rows cover the invented-endpoint shape |

## 5 · Contract conformance

**T69 adds no request and changes no call.** The only operation in scope is
`POST /accounts/me/mfa/totp/confirm` (`auth.yaml:225`), read in T68. T69's flow driver exercises it and
asserts the codes rendered; nothing else about the contract is this task's.

## 6 · Spec findings — logged, not fixed

Unchanged from T68's Phase 12, and **re-measured as still stale**:

1. **`requirements.md:36`** still reads *"SHALL NOT store them afterwards. **Blocked on Q1.**"* — the clause
   this task verifies is marked blocked, while `auth.yaml:225` declares the endpoint and three tasks have
   shipped against it.
2. **`design.md:127-129`** still lists `accounts/me/mfa/totp/confirm` under *"Not present in `auth.yaml` (do
   NOT invent; each blocks what it names)"*, contradicting `design.md:29-30`.
3. **`design.md:207`** still annotates `mfa/` as `(R11–R13; Q1)`.
4. **`requirements.md:36` states a count (`10`) that `auth.yaml` does not** — raised in T68's Phase 12; T69
   does not touch it.

`spec/` is not modified. T66, T67 and T68 set that precedent.

## 7 · The one surface this task found and did not claim

**`FU-T69-1`.** `api/crossTabRenewal.ts:82, :140` and `api/crossTabSignOut.ts:115-123, :152-156` construct
a `BroadcastChannel` and `postMessage` to sibling tabs — a keyless surface with no key for an inventory to
reject and no `setItem` for an allowlist to catch, and absent from jsdom entirely.

**Nothing sweeps a channel's payload for a recovery code.** T22 covers tokens there; task 26's
`A_RECOVERY_CODE` needle never drives MFA.

**T69 took only the narrow half** — AC9 asserts the two MFA files reach for no channel API — on the same
discipline that kept L3 out of the authority line: R11 clause 5 is about *storing*, and
`crossTabRenewal`'s payload is that module's business and T22's. Logged in the suite header and here.

## 8 · Verdict

| | |
|---|---|
| **Named suite** | 25 / 25 |
| **Whole suite** | **2505 / 2505**, 54 files |
| `tsc` / `oxlint` | exit 0 / exit 0 |
| **Harness** | 25 rows · 24/24 killed · canary killed · 0 survivors · 0 broken · 0 disagreements |
| **Per-case coverage** | 25 / 25, **no exemptions** |
| **R11 clause 5** | **satisfied** |
| **R11 overall** | **one clause outstanding — T70's acknowledgement gate** |

**Phase 12 complete.**
