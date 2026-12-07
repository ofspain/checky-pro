<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation / Audit). -->

# frontend · T72 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md` |
| **Verification** | `regenerateRecoveryCodesShowsOnce` |

## 1 · What this phase is for

As in T70 and T71, **Phase 10 adds no cases. It makes existing ones able to fail.** The question is not
"did every row die?" (Phase 7 ended at 68/68 and Phase 9 at 69/69) but "could this particular assertion
ever have failed, for the reason it states?"

T72 made it three findings. **Two are in instruments built specifically to stop this kind of defect.**

## 2 · Finding 1 — AC12's needle parser stopped at the first `]`

AC12 claims that no predecessor suite still forbids R13's words. It found each predecessor's lists with:

```ts
/for \(const forbidden of (\[[^\]]*\])/g
```

`[^\]]*` ends at the **first** `]`. These are lists **of regexes**, and regexes spell `]` constantly. Measured
across the five suites, the parser truncated T67's `/\[^0-9\]/` list, T68's `/length\s*[=<>!]==?…/` list
and T66's off-origin list. Every needle after the character class was invisible.

**Measured:** appending `/regenerate/i` after `/type="number"/` in T67's list passed **107 / 107**, across
this suite *and T67's own*. A sibling forbade R13's own word, and nothing noticed.

### Fixed

- **`needleLists()`** reads each list to the `]) {` that closes the loop header (allowing `as RegExp[]`).
  This is a lazy match, so a `]` inside a member doesn't end it.
- **It is anchored to the start of a line.** The first draft of the fix over-read badly, because T70 spells
  `'for (const forbidden of ['` inside a **string**, as the anchor of its own scan. The lazy match then
  ran from that string to the next `]) {` in the file.
- **The parser is probed before it is trusted.** A synthetic list with two `]`s before the needle must
  come back whole.

## 3 · Finding 2 — the per-suite "has a list" guard was satisfied by a string fragment

The case guarded each suite with *"has no needle list at all, so the claim below is vacuous"*. With the fixed
parser, **T70 has none.** Its scope rule became the `LATER_TASKS` table, which the next case pins empty, and
its code has no `for (const forbidden of` loop at all.

So the old guard passed for T70 only because the old parser matched T70's **string** and returned
`['));\n const listed = scan.s…` up to the first `]`. **The guard against an empty set was satisfied by a
fragment of a string**, and the needle check then ran over that fragment.

### Fixed

The per-suite guard is gone, because one of the five truthfully has no list. It is replaced by:

- the parser probe above (the parser works), and
- **a count across all five suites**, which must exceed 4. Measured: 4 + 2 + 6 + 0 + 1 = **13**. The parser
  finds real lists in these files.

## 4 · Finding 3 — AC14's guard could not fire

```ts
const row = budget.slice(budget.indexOf("file: '…MfaEnrollmentScreen.tsx',\n    what: 'a form element'"));
expect(row, 'the row for this screen could not be found…').not.toBe('');
```

A missing row gives `indexOf` = `-1`, and **`slice(-1)` is the file's last character, never `''`**. The
guard could never fire. The case was not vacuous: the next line's `/count: 1,/` failed on that one
character. But it would have failed **for the wrong reason, with the wrong message**. The guard now
asserts on the index.

No row for this one: the claim was already falsifiable, and only the message was wrong.

## 5 · Phase 9's finding, for completeness

Phase 9 found the fourth defect of this kind: AC10's success-focus tail was **true before the click**
(`TR-T72-69`, 60/60 before the fix). It is recorded in `09-review-resolution.md` and not repeated here.

## 6 · What was checked and found sound

| Checked | Verdict |
|---|---|
| AC7's storage dump, `JSON.stringify(Object.entries({ ...store }))` | **Sound, and measured.** Spreading jsdom's `Storage` does yield its entries: a sentinel set in both stores came back in the dump. Without that, both "writes nothing" negatives would have been over an empty set. |
| AC11's literal-sentence scan | **Sound.** The four catalogue values are plain ASCII with no interpolation, so a literal copy in JSX would match byte for byte. |
| AC11's bare-element scan (`'<button'` …) | **Sound.** Case-sensitive, so `<Button` (the primitive) does not satisfy or trip it. |
| AC13b's driver slices | **Sound.** A missing start anchor gives `slice(-1, n)` = `''`, which fails the `toContain` guard. Unlike AC14, this guard can fire. |
| AC13's header pin | **Sound.** Read raw, not stripped, per T71's Phase 10 lesson. |

## 7 · Rows added

| Row | Why it exists |
|---|---|
| `TR-T72-70` | Re-forbids `/regenerate/i` in T67, **after** a regex that spells `]`. This is the row that found finding 1. |
| `TR-T72-71` | Reverts the parser to `\[[^\]]*\]`. The synthetic probe is what makes this falsifiable. |
| `TR-T72-72` | Drops the line anchor. T70's string spelling then becomes a "list". |

## 8 · Evidence

| | |
|---|---|
| Named suite | **60 / 60** |
| Whole suite | **2659 / 2659**, 57 files (harness baseline, 0 failing) |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| `TR-T72-70` | Measured by hand before the fix: **107 / 107 passed** across this suite and T67's |
| **72-row table (complete run)** | **70 / 70 regressions killed**, 2 canaries killed, **0 survivors**, **0 broken**, **0 disagreements** |
| **Per-case coverage** | **60 / 60 cases targeted**; all 72 rows are killed with this task's own suite among the failing files |

## 9 · Per-case coverage

Row numbers are `TR-T72-` suffixes. Derived from the run's attribution lines by script, not by hand
(`recited-tables-are-wrong`). The audit looks for an **empty** column, and there is none.

| Case | Killed by |
|---|---|
| pins every measured problem type and the disjointness the replacement claim rests on | 51 |
| offers it on the enrolled view, which is where a 409 puts the visitor | 65 |
| offers nothing to regenerate on the enrollment path, where no codes exist yet | 66 |
| withdraws it once the form it opens is on screen | 65, 67 |
| offers nothing beside the gate for a set the visitor has not yet saved | 17 |
| withdraws it when the reply carried no codes at all | 10, 11, 13, 21, 42, 65 |
| sends nothing when neither credential is given, and says which are needed | 1, 7, 8, 9, 13, 65 |
| sends nothing with a password and no code | 1, 2, 7, 8, 9, 13, 65 |
| sends nothing with a code and no password | 1, 2, 7, 8, 9, 13, 65 |
| refuses a whitespace-only code locally, which is what keeps a measured 400 unreachable | 1, 2, 3, 7, 8, 9, 13, 65 |
| sends a whitespace-only PASSWORD, because only the server may judge one | 4, 6, 10, 12, 13, 65 |
| leaves the form usable after a local refusal, which a latched guard would not | 1, 2, 8, 10, 13, 14, 65 |
| posts once to the recovery-codes path with both credentials and the code trimmed | 6, 10, 12, 13, 65 |
| trims the code it sends, so a pasted value with a newline is still the code | 5, 6, 10, 12, 13, 65 |
| refuses a second submit while the first is in flight, which a render guard could not | 10, 13, 65 |
| renders all ten new codes, each exactly once | 10, 11, 13, 20, 42, 65 |
| announces the new set in the live region, in its own words | 10, 11, 13, 36, 40, 65 |
| announces the in-flight state before the reply arrives | 10, 35, 65 |
| renders the second set and not one code of the first | 10, 11, 13, 15, 16, 18, 20, 40, 42, 65 |
| clears the previous set when the new reply carries none, rather than keeping it | 10, 11, 13, 15, 16, 18, 19, 20, 21, 40, 42, 65 |
| offers the action again after a regeneration, so a third set is reachable | 10, 11, 13, 16, 40, 65 |
| clears both credentials in the success arm (source, because the form unmounts) | 20, 25, 26, 40 |
| does not touch the disable credentials, which share the one form | 26 |
| unticks the acknowledgement the visitor gave for the previous set | 10, 11, 13, 15, 16, 20, 22, 24, 40, 42, 65 |
| resets the copy outcome, so "Copied" does not describe the previous set | 10, 11, 13, 15, 16, 20, 23, 40, 42, 65 |
| copies the new codes, not the ones the clipboard was last given | 10, 11, 13, 15, 16, 18, 20, 40, 42, 65 |
| writes no code to any browser store | 10, 11, 13, 20, 42, 52, 65 |
| names no storage API on the screen at all | 52 |
| puts no credential and no code in the URL | 10, 11, 13, 20, 42, 53, 65 |
| leaves no old code in the DOM, in any attribute, after the replacement | 10, 11, 13, 15, 16, 18, 20, 40, 42, 65 |
| reads a 400 by problem TYPE, so current-password-mismatch blames the password | 10, 13, 29, 32, 51, 65 |
| does NOT blame the password for the other measured 400, which is a validation error | 13, 28, 29, 32, 65 |
| blames the code on the measured 401 | 10, 13, 30, 32, 47, 65 |
| says the account is not enrolled on the measured 404, and does not say "try again" | 10, 13, 31, 32, 37, 63, 65 |
| falls back to the unknown arm on an undeclared status | 13, 65 |
| reports a transport failure as unknown, never as success | 13, 33, 65 |
| keeps both typed values after a failure, which is what a retry is made of | 27, 33, 47, 64, 65 |
| keeps the form and the typed code usable after a server refusal | 10, 11, 13, 15, 20, 32, 42, 47, 64, 65 |
| declares the operation final-401 at the boundary | 47 |
| does not renew on a 401 with no challenge header, which is what was measured | 47 |
| still treats a 401 CARRYING a challenge header as renewable, which is the other half | 54 |
| heads the regenerate view with its own heading, and focuses it | 46, 65 |
| focuses the password on a password rejection and marks only that field invalid | 10, 13, 29, 32, 39, 44, 51, 65 |
| focuses the code on a code rejection and marks only that field invalid | 10, 13, 30, 32, 44, 45, 47, 65 |
| wires both fields to the one failure line, and focuses the heading on success | 1, 2, 7, 8, 9, 10, 11, 13, 29, 30, 31, 32, 36, 37, 38, 40, 47, 51, 65, 69 |
| uses exactly the mfa.regenerate keys the catalogue declares, in both directions | 34, 35, 36, 37, 55 |
| renders no literal sentence of its own | 55 |
| adds no route, and renders through the design system only | 56 |
| no longer forbids the words R13 required, in any of the five | 59, 70, 71, 72 |
| states in T70 why the empty table is empty, naming both later tasks that mention MFA | 60 |
| leaves the three MFA paths the contract declares, and no fourth | 10 |
| quotes R13 and records the measurements the client cannot derive | 61, 62 |
| records that the budget rows were measured rather than recited | 48, 49 |
| pins the enrolled driver to a probe that the affordance really rendered | 50 |
| pins the form driver to probes for both fields and the submit | 68 |
| spells <Form> exactly once, for three different submits | 57 |
| still permits exactly one form for this file in the budget | 58 |
| says nothing about having just set up an authenticator app | 10, 11, 13, 36, 40, 43, 65 |
| does not head the replacement with the enrollment heading | 40, 65 |
| keeps the two states separate in source, and derives the shared display from both | 40, 41, 42, 43 |

**Ready for Phase 11 (Kimi 2.7 — test review).**
