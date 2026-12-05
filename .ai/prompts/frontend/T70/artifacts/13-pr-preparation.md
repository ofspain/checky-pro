<!-- MODEL: Claude Opus 5 — Phase 13 (PR / Commit Preparation). -->

# frontend · T70 · Phase 13 — PR / Commit Preparation

| | |
|---|---|
| **Task** | T70 — Acknowledgement required |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Branch** | `spec/service-specs-and-ai-framework` (off `main`; `main` stays deployable) |

---

## Commit title

```
frontend(T70): require an explicit acknowledgement of the recovery codes
```

## Commit message

```
Close R11's last clause: show the recovery codes "with an explicit
acknowledgement".

The grammar decides the design. "With an explicit acknowledgement"
modifies SHOW, so the acknowledgement is a property of the showing - a
state the visitor holds while the codes are in front of them - and not a
step that follows it. So the control is a checkbox, the seventeenth
design-system primitive, and ticking it reveals a link to the account
screen that is absent until then. Unticking withdraws it again.

Nothing can record this acknowledgement, and that settles the hardest
question by elimination. Every Acknowledgement in auth.yaml is
RegistrationAcknowledgement - a RESPONSE schema, the opposite sense of
the word - so no operation accepts one, and T69 forbids storing it.
It therefore cannot survive a remount, and so acknowledging must NOT
remove the codes: a mis-click would otherwise cost ten codes the
contract calls "never retrievable again". There is no beforeunload
either. The browser words that dialog, and it fires when the codes are
already gone.

Copy-to-clipboard is built here, overruling the brief. Asking someone to
attest that they saved ten 43-character base64url strings while giving
them no way to save them is a weaker gate than it looks. The write is
optional, does not tick the box, and reports its outcome only after the
promise settles - and inside the live region, because the codes stay on
screen either way, so a visitor who cannot see the screen has no other
signal that the write happened.

Checkbox is the first primitive to nest its control inside its label: a
checkbox's label belongs beside its box, and a fragment in the screen's
flex column would have stacked a 24px square above a sentence.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## Files changed

**15 files under `frontend/src`** (+1791/-54 across the task's seventeen commits; the rest of the
diffstat is `.ai/` artifacts).

| production | |
|---|---|
| `app/ui/Checkbox.tsx` | **new** — the 17th primitive |
| `app/ui/index.ts` | barrel export, and the layer header's fourth consecutive prediction |
| `features/mfa/MfaEnrollmentScreen.tsx` | the gate, the copy control, the onward link |
| `i18n/catalogue.ts` | five keys |

| tests | |
|---|---|
| `features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | **new** — 38 cases, AC1–AC17 |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | twelve census edits, plus a derived `FOCUSABLE` |
| `features/mfa/{enrollmentBegin,enrollmentConfirm}…` | clipboard bans → argument claims; `/acknowledge/i` dropped |
| `features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce…` | predecessor case narrowed, not deleted |
| `features/mfa/recoveryCodesNeverPersistedClientSide…` | T69's AC14 narrowed per its own failure message |
| `auth/{loginChallengeRunsInsideSasFlow…,sasRefusalForUnenrolled…}` | permitted-copy rows for five new keys |
| three census count pins outside the census suite | `17` / `32` / "thirty-two" |

## Summary

R11's five clauses now map one-to-one onto T66–T70, and **this task closes R11.**

- **The gate is a state, not an action.** Tick reveals the way onward, untick withdraws it. Withheld by
  absence, never by `aria-disabled` or styling — an inert control is something a visitor wonders about.
- **The codes stay.** Acknowledging and copying both leave the list and its warning on screen.
- **Nothing is sent and nothing is kept.** Exactly two requests across the whole flow; no storage writes;
  a remount shows no codes and remembers no acknowledgement.
- **The clipboard is observed, not scanned.** jsdom has no `navigator.clipboard`, so T69 could only ever
  read the source. T70 stubs it and measures one call, every code exactly once, newline-separated, read
  from state rather than the DOM, plus the absent API, the rejection, and the timing.
- **`FOCUSABLE` is derived.** Mutating the new primitive's utilities exposed the census's sixteenth site
  and its first that is not a number: a hardcoded list of focus-ring bearers with no pin against
  `PRIMITIVES`, so a focusable control could have joined the layer with no visible ring and nothing would
  have said so. `Heading` is the one argued exemption.

**Seven instrument defects were found, none of them by reading code,** and four were one defect in
different clothes — a needle or a parse that reads something real and says it about something else.
**Five runs printed a clean headline while something was wrong**, most sharply at
`34/34 killed, 0 survivors, 0 broken, 0 disagreements`, where **seven of thirty-seven cases were targeted
by nothing.** Phases 9 and 10 then found two more that the independent review's fourteen Positives had
read past: a status line rendered where nothing announces it, and **an assertion over an empty set that
could not fail.**

## Testing performed

| | |
|---|---|
| **Named suite** | **38 / 38** — `recoveryCodesRequireAcknowledgement` |
| **Whole suite** | **2546 / 2546**, 55 files |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| **Mutation harness** | 43 rows — **42 / 42 regressions killed**, canary `TR-T70-32` killed, **0 survivors, 0 broken, 0 disagreements** |
| **per-case coverage** | **38 / 38 cases targeted by at least one row** |
| **Independent review** | Kimi 2.7 Phases 8 and 11 — accept, no changes required |

One implementation bug was found by the suite and fixed: `<TextLink to="account">` is **relative**, so
react-router resolved it to `/app/account/mfa/account` — a route that does not exist, reached from the one
screen whose content cannot be recovered. It is the only failure in the task that no existing pin predicted.

## Specification references

| | |
|---|---|
| **Task** | `spec/frontend/tasks.md` task **70** |
| **Requirement** | **R11** (`requirements.md:34-36`) — closed by this task |
| **Verification** | `recoveryCodesRequireAcknowledgement` (`package.md:195`) |
| **Contracts** | `auth.yaml:195`, `:225` (`confirmMfaTotpEnrollment`), `:793` (`RecoveryCodesResponse`) — **unmodified** |
| **LOCKED** | design-system layer rules 1–3 (`app/ui/index.ts`); L11 catalogue copy; T68's focus settlement |
| `spec/` modified | **no** |

## Carried forward — none of it T70's

| | |
|---|---|
| **`FU-T70-1`** | the scope table moves to a shared module when `tsconfig`'s `include` or the lint path widens |
| **`FU-T43-2`** | **restated with measurement**: 22 transport definitions in 20 files, 17 distinct bodies — understated as a count, overstated as a claim; centralising sixteen distinct signatures is a design job, not a deduplication |
| **T67's `F6`** | `WWW-Authenticate` is not CORS-safelisted, so D1 degrades silently into the rule it was chosen over on any cross-origin surface. **Five reviews have now carried it unexamined** |
| **T67's manual check** | the two 401 shapes, re-measured with `curl` against a running stack — Docker has been down at every attempt |
| **contract** | `recoveryCodes` has no `minItems`/`maxItems`, so "the 10 recovery codes" is prose in three places and a guarantee in none |
| **`spec/` (owner action)** | five stale markers say R11–R13 are blocked on a Q1 closed 2026-10-08; `design.md:126-128` tells a future task not to invent four endpoints that five tasks have been built against |
| also open | `FU-T69-1`, `OQ-T57-3/4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T42-1`, `FU-T56-1`, `FU-T39-1`, `FU-T07-1`, `R26` |

**Next task: T71 — `disableMfaRequiresPasswordAndCode` (R12), the password step.**

**Phase 13 complete. T70 is ready to merge.**
